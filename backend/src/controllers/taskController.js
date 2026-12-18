const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const escapeRegex = require('../utils/escapeRegex');
const isProjectParticipant = require('../utils/projectMembership');
const { emitToAdmins, emitToUser } = require('../config/socket');

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');
const dueDateSchema = z
  .string()
  .refine((value) => {
    if (value === '') return true;
    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return parsedDate.toISOString().slice(0, 10) === value;
    }
    return true;
  }, 'Invalid due date')
  .optional()
  .nullable();

const createTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, 'Title is required').max(200),
    description: z.string().max(2000).optional(),
    project: objectId,
    assignee: objectId.optional().nullable(),
    teamMember: objectId.optional().nullable(),
    status: z.enum(['todo', 'in-progress', 'review', 'done']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    dueDate: dueDateSchema,
    tags: z.array(z.string().trim()).optional(),
  }),
});

const updateTaskSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    assignee: objectId.optional().nullable(),
    teamMember: objectId.optional().nullable(),
    status: z.enum(['todo', 'in-progress', 'review', 'done']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    dueDate: dueDateSchema,
    tags: z.array(z.string().trim()).optional(),
  }),
});

const updateTaskStatusSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(['todo', 'in-progress', 'review', 'done']),
  }),
});

const taskIdSchema = z.object({
  params: z.object({ id: objectId }),
});

const listTasksSchema = z.object({
  query: z.object({
    project: objectId.optional(),
    status: z.enum(['todo', 'in-progress', 'review', 'done']).optional(),
    assignee: objectId.optional(),
    search: z.string().max(100, 'Search must be 100 characters or fewer').optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  }),
});

const USER_ALLOWED_STATUSES = ['todo', 'in-progress', 'done'];
const ADMIN_ONLY_TASK_FIELDS = [
  'title',
  'description',
  'assignee',
  'teamMember',
  'priority',
  'dueDate',
  'tags',
];

const isAdmin = (user) => user?.role === 'admin';
const assigneeFieldsFor = (user) => (isAdmin(user) ? 'name email' : 'name');
const sameId = (a, b) => Boolean(a && b && a.toString().toLowerCase() === b.toString().toLowerCase());

const populateTask = (query, user) =>
  query.populate('project', 'name').populate('assignee', assigneeFieldsFor(user));

const getAccessibleProjectIds = async (userId) => {
  const projects = await Project.find({
    $or: [{ owner: userId }, { members: userId }],
  }).select('_id');
  return projects.map((p) => p._id);
};

const validateAssignee = async (project, assigneeId, res) => {
  if (!assigneeId) return undefined;

  if (!isProjectParticipant(project, assigneeId)) {
    res.status(400);
    throw new Error('Assignee must be a member of this project');
  }

  const assignee = await User.findOne({ _id: assigneeId, status: { $ne: 'inactive' } }).select(
    '_id'
  );
  if (!assignee) {
    res.status(400);
    throw new Error('Assignee must be an active user');
  }

  return assignee._id;
};

const ensureUserCanAccessAssignedTask = async (task, user, res) => {
  if (!sameId(task.assignee?._id || task.assignee, user._id)) {
    res.status(403);
    throw new Error('Not authorized to access this task');
  }
  const project = await Project.findById(task.project?._id || task.project);
  if (!project || !isProjectParticipant(project, user._id)) {
    res.status(403);
    throw new Error('Not authorized to access this task');
  }
  return project;
};

const createTask = asyncHandler(async (req, res) => {
  if (!isAdmin(req.user)) {
    res.status(403);
    throw new Error('Only admins can create tasks');
  }

  const project = await Project.findById(req.body.project);
  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  const requestedMember =
    req.body.teamMember !== undefined ? req.body.teamMember : req.body.assignee;
  const assigneeObjectId = await validateAssignee(project, requestedMember, res);

  const dueDate =
    req.body.dueDate === '' || req.body.dueDate === null || req.body.dueDate === undefined
      ? undefined
      : new Date(req.body.dueDate);

  const task = await Task.create({
    title: req.body.title,
    description: req.body.description || '',
    project: project._id,
    assignee: assigneeObjectId,
    status: req.body.status || 'todo',
    priority: req.body.priority || 'medium',
    dueDate,
    tags: req.body.tags || [],
  });

  const populated = await populateTask(Task.findById(task._id), req.user);

  emitToAdmins('task:created', {
    taskId: task._id,
    title: task.title,
    projectId: project._id,
    projectName: populated?.project?.name || project.name,
    actorId: req.user._id,
  });
  if (assigneeObjectId) {
    emitToUser(assigneeObjectId, 'task:assigned', {
      taskId: task._id,
      title: task.title,
      projectId: project._id,
      projectName: populated?.project?.name || project.name,
      actorId: req.user._id,
      actorName: req.user.name,
    });
  }

  res.status(201).json({ task: populated });
});

const listTasks = asyncHandler(async (req, res) => {
  const filter = {};

  if (isAdmin(req.user)) {
    if (req.query.project) filter.project = req.query.project;
    if (req.query.assignee) filter.assignee = req.query.assignee;
  } else {
    const accessibleIds = await getAccessibleProjectIds(req.user._id);
    if (req.query.assignee && !sameId(req.query.assignee, req.user._id)) {
      res.status(403);
      throw new Error('Users can only view their own assigned tasks');
    }
    filter.project = { $in: accessibleIds };
    filter.assignee = req.user._id;

    if (req.query.project) {
      if (!accessibleIds.some((id) => sameId(id, req.query.project))) {
        res.status(403);
        throw new Error('Not authorized for this project');
      }
      filter.project = req.query.project;
    }
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.search) {
    filter.title = { $regex: escapeRegex(req.query.search), $options: 'i' };
  }

  const tasks = await populateTask(Task.find(filter), req.user).sort({ updatedAt: -1 });

  res.json({ tasks });
});

const getTask = asyncHandler(async (req, res) => {
  const task = await populateTask(Task.findById(req.params.id), req.user);

  if (!task) {
    res.status(404);
    throw new Error('Task not found');
  }

  if (!isAdmin(req.user)) {
    await ensureUserCanAccessAssignedTask(task, req.user, res);
  }

  res.json({ task });
});

const applyUserStatusUpdate = (task, status, res) => {
  if (!status || !USER_ALLOWED_STATUSES.includes(status)) {
    res.status(400);
    throw new Error('Users can only set status to To Do, In Progress, or Completed');
  }
  task.status = status;
};

const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    res.status(404);
    throw new Error('Task not found');
  }

  if (!isAdmin(req.user)) {
    await ensureUserCanAccessAssignedTask(task, req.user, res);

    const attemptedRestrictedField = ADMIN_ONLY_TASK_FIELDS.some(
      (field) => req.body[field] !== undefined
    );
    if (attemptedRestrictedField) {
      res.status(403);
      throw new Error('Users can only update task status');
    }

    applyUserStatusUpdate(task, req.body.status, res);
    await task.save();

    const populated = await populateTask(Task.findById(task._id), req.user);
    emitToAdmins('task:updated', {
      taskId: task._id,
      title: task.title,
      status: task.status,
      actorId: req.user._id,
      actorName: req.user.name,
    });
    return res.json({ task: populated });
  }

  const project = await Project.findById(task.project);
  if (!project) {
    res.status(404);
    throw new Error('Project not found');
  }

  const previousAssignee = task.assignee ? task.assignee.toString() : null;
  const requestedMember =
    req.body.teamMember !== undefined ? req.body.teamMember : req.body.assignee;
  let assigneeObjectId;
  if (requestedMember !== undefined) {
    assigneeObjectId = await validateAssignee(project, requestedMember, res);
  }

  const fields = ['title', 'description', 'status', 'priority', 'tags'];
  fields.forEach((field) => {
    if (req.body[field] !== undefined) task[field] = req.body[field];
  });

  if (requestedMember !== undefined) {
    task.set('assignee', assigneeObjectId || undefined);
  }

  if (req.body.dueDate !== undefined) {
    task.dueDate =
      req.body.dueDate === '' || req.body.dueDate === null
        ? undefined
        : new Date(req.body.dueDate);
  }

  await task.save();

  const populated = await populateTask(Task.findById(task._id), req.user);
  const currentAssignee = task.assignee ? task.assignee.toString() : null;
  const eventPayload = {
    taskId: task._id,
    title: task.title,
    status: task.status,
    projectName: populated?.project?.name || project.name,
    actorId: req.user._id,
    actorName: req.user.name,
  };

  emitToAdmins('task:updated', eventPayload);
  if (previousAssignee && !sameId(previousAssignee, currentAssignee)) {
    emitToUser(previousAssignee, 'task:unassigned', eventPayload);
  }
  if (currentAssignee && !sameId(previousAssignee, currentAssignee)) {
    emitToUser(currentAssignee, 'task:assigned', eventPayload);
  } else if (currentAssignee) {
    emitToUser(currentAssignee, 'task:updated', eventPayload);
  }

  return res.json({ task: populated });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    res.status(404);
    throw new Error('Task not found');
  }

  if (!isAdmin(req.user)) {
    await ensureUserCanAccessAssignedTask(task, req.user, res);
    applyUserStatusUpdate(task, req.body.status, res);
  } else {
    task.status = req.body.status;
  }

  await task.save();
  const populated = await populateTask(Task.findById(task._id), req.user);
  const eventPayload = {
    taskId: task._id,
    title: task.title,
    status: task.status,
    projectName: populated?.project?.name,
    actorId: req.user._id,
    actorName: req.user.name,
  };
  emitToAdmins('task:updated', eventPayload);
  if (task.assignee) {
    emitToUser(task.assignee, 'task:updated', eventPayload);
  }
  res.json({ task: populated });
});

const deleteTask = asyncHandler(async (req, res) => {
  if (!isAdmin(req.user)) {
    res.status(403);
    throw new Error('Only admins can delete tasks');
  }

  const task = await Task.findById(req.params.id);
  if (!task) {
    res.status(404);
    throw new Error('Task not found');
  }

  const assigneeId = task.assignee;
  const title = task.title;
  await task.deleteOne();

  const eventPayload = {
    taskId: task._id,
    title,
    actorId: req.user._id,
  };
  emitToAdmins('task:deleted', eventPayload);
  if (assigneeId) {
    emitToUser(assigneeId, 'task:deleted', eventPayload);
  }

  res.json({ message: 'Task deleted' });
});

const getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();

  if (isAdmin(req.user)) {
    const [
      totalProjects,
      totalTasks,
      todoTasks,
      inProgressTasks,
      completedTasks,
      overdueTasks,
      totalMembers,
      projects,
      projectAgg,
    ] = await Promise.all([
      Project.countDocuments({}),
      Task.countDocuments({}),
      Task.countDocuments({ status: 'todo' }),
      Task.countDocuments({ status: 'in-progress' }),
      Task.countDocuments({ status: 'done' }),
      Task.countDocuments({ status: { $ne: 'done' }, dueDate: { $lt: now } }),
      User.countDocuments({ role: 'user', status: 'active' }),
      Project.find({}).select('name status').sort({ updatedAt: -1 }).limit(6),
      Task.aggregate([
        {
          $group: {
            _id: '$project',
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const aggByProject = new Map(projectAgg.map((row) => [row._id.toString(), row]));
    const projectProgress = projects.map((project) => {
      const counts = aggByProject.get(project._id.toString()) || {
        totalTasks: 0,
        completedTasks: 0,
      };
      return {
        _id: project._id,
        name: project.name,
        status: project.status,
        totalTasks: counts.totalTasks,
        completedTasks: counts.completedTasks,
      };
    });

    return res.json({
      stats: {
        totalProjects,
        totalTasks,
        todoTasks,
        inProgressTasks,
        completedTasks,
        overdueTasks,
        totalMembers,
        projectProgress,
      },
    });
  }

  const accessibleIds = await getAccessibleProjectIds(req.user._id);
  const userTaskScope = { project: { $in: accessibleIds }, assignee: req.user._id };

  const [totalProjects, totalTasks, todoTasks, inProgressTasks, completedTasks, overdueTasks] =
    await Promise.all([
      Project.countDocuments({
        $or: [{ owner: req.user._id }, { members: req.user._id }],
      }),
      Task.countDocuments(userTaskScope),
      Task.countDocuments({ ...userTaskScope, status: 'todo' }),
      Task.countDocuments({ ...userTaskScope, status: 'in-progress' }),
      Task.countDocuments({ ...userTaskScope, status: 'done' }),
      Task.countDocuments({
        ...userTaskScope,
        status: { $ne: 'done' },
        dueDate: { $lt: now },
      }),
    ]);

  return res.json({
    stats: {
      totalProjects,
      totalTasks,
      todoTasks,
      inProgressTasks,
      completedTasks,
      overdueTasks,
    },
  });
});

module.exports = {
  createTask,
  listTasks,
  getTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
  getDashboardStats,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  taskIdSchema,
  listTasksSchema,
};
