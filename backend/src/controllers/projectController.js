const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const escapeRegex = require('../utils/escapeRegex');
const isProjectParticipant = require('../utils/projectMembership');
const { emitToAdmins, emitToUser, emitToUsers } = require('../config/socket');

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

const createProjectSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Project name is required').max(100),
    description: z.string().trim().min(1, 'Description is required').max(500),
    status: z.enum(['active', 'archived', 'completed']).optional(),
    members: z.array(objectId).max(100).optional(),
  }),
});

const updateProjectSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().min(1).max(500).optional(),
    status: z.enum(['active', 'archived', 'completed']).optional(),
  }),
});

const projectIdSchema = z.object({
  params: z.object({ id: objectId }),
});

const memberSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    userId: objectId,
  }),
});

const listProjectsSchema = z.object({
  query: z.object({
    search: z.string().max(100, 'Search must be 100 characters or fewer').optional(),
    status: z.enum(['active', 'archived', 'completed']).optional(),
  }),
});

const isAdmin = (user) => user?.role === 'admin';
const memberFieldsFor = (user) => (isAdmin(user) ? 'name email' : 'name');

const requireAdminAccess = (user, res, message) => {
  if (!isAdmin(user)) {
    res.status(403);
    throw new Error(message);
  }
};

const populateProject = (query, user) => {
  const fields = memberFieldsFor(user);
  return query.populate('owner', fields).populate('members', fields);
};

const validateActiveMembers = async (memberIds, res) => {
  const uniqueIds = [...new Set(memberIds.map((id) => id.toLowerCase()))];
  if (uniqueIds.length === 0) return [];

  const activeUsers = await User.find({
    _id: { $in: uniqueIds },
    status: { $ne: 'inactive' },
  }).select('_id');

  if (activeUsers.length !== uniqueIds.length) {
    res.status(400);
    throw new Error('All project members must be active users');
  }

  return activeUsers.map((user) => user._id);
};

const createProject = asyncHandler(async (req, res) => {
  requireAdminAccess(req.user, res, 'Only admins can create projects');

  const { name, description, status, members = [] } = req.body;
  const validatedMembers = await validateActiveMembers(members, res);
  const ownerIdStr = req.user._id.toString().toLowerCase();

  const project = await Project.create({
    name,
    description,
    status: status || 'active',
    owner: req.user._id,
    members: validatedMembers.filter((id) => id.toString().toLowerCase() !== ownerIdStr),
  });

  const populated = await populateProject(Project.findById(project._id), req.user);

  emitToAdmins('project:created', {
    projectId: project._id,
    projectName: project.name,
    actorId: req.user._id,
  });
  emitToUsers(project.members || [], 'project:assigned', {
    projectId: project._id,
    projectName: project.name,
    actorId: req.user._id,
  });

  res.status(201).json({ project: populated });
});

const listProjects = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const filter = isAdmin(req.user)
    ? {}
    : {
        $or: [{ owner: req.user._id }, { members: req.user._id }],
      };

  if (status) filter.status = status;
  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: 'i' };
  }

  const projects = await populateProject(Project.find(filter), req.user).sort({ updatedAt: -1 });

  res.json({ projects });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await populateProject(Project.findById(req.params.id), req.user);

  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  if (!isAdmin(req.user) && !isProjectParticipant(project, req.user._id)) {
    res.status(403);
    throw new Error('Not authorized to view this project');
  }

  res.json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  requireAdminAccess(req.user, res, 'Only admins can update projects');

  const project = await Project.findById(req.params.id);

  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  const { name, description, status } = req.body;
  if (name !== undefined) project.name = name;
  if (description !== undefined) project.description = description;
  if (status !== undefined) project.status = status;

  await project.save();

  const populated = await populateProject(Project.findById(project._id), req.user);

  const eventPayload = {
    projectId: project._id,
    projectName: project.name,
    actorId: req.user._id,
  };
  emitToAdmins('project:updated', eventPayload);
  emitToUsers(project.members || [], 'project:updated', eventPayload);

  res.json({ project: populated });
});

const deleteProject = asyncHandler(async (req, res) => {
  requireAdminAccess(req.user, res, 'Only admins can delete projects');

  const project = await Project.findById(req.params.id);

  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  const memberIds = [...(project.members || [])];
  const projectName = project.name;

  await Task.deleteMany({ project: project._id });
  await project.deleteOne();

  const eventPayload = {
    projectId: project._id,
    projectName,
    actorId: req.user._id,
  };
  emitToAdmins('project:deleted', eventPayload);
  emitToUsers(memberIds, 'project:deleted', eventPayload);

  res.json({ message: 'Project deleted' });
});

const addMember = asyncHandler(async (req, res) => {
  requireAdminAccess(req.user, res, 'Only admins can manage project members');

  const project = await Project.findById(req.params.id);

  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  const { userId } = req.body;
  const normalizedUserId = userId.toLowerCase();
  const user = await User.findOne({ _id: normalizedUserId, status: { $ne: 'inactive' } }).select('_id');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (project.owner.toString().toLowerCase() === normalizedUserId) {
    res.status(400);
    throw new Error('Owner is already part of the project');
  }

  if (project.members.some((m) => m.toString().toLowerCase() === normalizedUserId)) {
    res.status(400);
    throw new Error('User is already a member');
  }

  await Project.updateOne({ _id: project._id }, { $addToSet: { members: user._id } });

  const populated = await populateProject(Project.findById(project._id), req.user);

  emitToAdmins('project:member_added', {
    projectId: project._id,
    projectName: populated?.name || project.name,
    memberId: user._id,
    actorId: req.user._id,
  });
  emitToUser(user._id, 'project:assigned', {
    projectId: project._id,
    projectName: populated?.name || project.name,
    actorId: req.user._id,
  });

  res.json({ project: populated });
});

const removeMember = asyncHandler(async (req, res) => {
  requireAdminAccess(req.user, res, 'Only admins can manage project members');

  const project = await Project.findById(req.params.id);

  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  const { userId } = req.body;
  const normalizedUserId = userId.toLowerCase();
  if (project.owner.toString().toLowerCase() === normalizedUserId) {
    res.status(400);
    throw new Error('Project owner cannot be removed');
  }
  if (!project.members.some((member) => member.toString().toLowerCase() === normalizedUserId)) {
    res.status(404);
    throw new Error('User is not a project member');
  }
  project.members = project.members.filter(
    (member) => member.toString().toLowerCase() !== normalizedUserId
  );
  await project.save();
  await Task.updateMany(
    { project: project._id, assignee: normalizedUserId },
    { $unset: { assignee: 1 } }
  );

  const populated = await populateProject(Project.findById(project._id), req.user);

  emitToAdmins('project:member_removed', {
    projectId: project._id,
    projectName: populated?.name || project.name,
    memberId: normalizedUserId,
    actorId: req.user._id,
  });
  emitToUser(normalizedUserId, 'project:removed', {
    projectId: project._id,
    projectName: populated?.name || project.name,
    actorId: req.user._id,
  });

  res.json({ project: populated });
});

module.exports = {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
  addMember,
  removeMember,
  createProjectSchema,
  updateProjectSchema,
  projectIdSchema,
  memberSchema,
  listProjectsSchema,
};
