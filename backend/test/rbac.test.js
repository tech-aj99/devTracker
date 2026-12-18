const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const generateToken = require('../src/utils/generateToken');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Task = require('../src/models/Task');
const { registerSchema } = require('../src/controllers/authController');

const adminId = '507f1f77bcf86cd799439001';
const userId = '507f1f77bcf86cd799439002';
const otherUserId = '507f1f77bcf86cd799439003';
const assignedProjectId = '507f1f77bcf86cd799439011';
const unassignedProjectId = '507f1f77bcf86cd799439012';
const assignedTaskId = '507f1f77bcf86cd799439021';
const otherTaskId = '507f1f77bcf86cd799439022';

const adminUser = {
  _id: adminId,
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'admin',
  status: 'active',
};

const memberUser = {
  _id: userId,
  name: 'Team Member',
  email: 'member@example.com',
  role: 'user',
  status: 'active',
};

const makeChain = (result) => {
  const chain = {
    select: () => chain,
    populate: () => chain,
    sort: async () => result,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return chain;
};

const startServer = async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};

const request = async (baseUrl, path, { method = 'GET', token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
};

test('registerSchema accepts user and admin roles and defaults to user', () => {
  const defaultParsed = registerSchema.safeParse({
    body: { name: 'A', email: 'a@example.com', password: 'password123' },
  });
  assert.equal(defaultParsed.success, true);
  assert.equal(defaultParsed.data.body.role, 'user');

  const adminParsed = registerSchema.safeParse({
    body: { name: 'B', email: 'b@example.com', password: 'password123', role: 'admin' },
  });
  assert.equal(adminParsed.success, true);
  assert.equal(adminParsed.data.body.role, 'admin');

  const invalidParsed = registerSchema.safeParse({
    body: { name: 'C', email: 'c@example.com', password: 'password123', role: 'superadmin' },
  });
  assert.equal(invalidParsed.success, false);
});

test('RBAC blocks unauthenticated and unauthorized user access across admin and cross-user routes', async (t) => {
  const originalUserFindById = User.findById;
  const originalUserFind = User.find;
  const originalProjectFind = Project.find;
  const originalProjectFindById = Project.findById;
  const originalTaskFind = Task.find;
  const originalTaskFindById = Task.findById;

  const assignedProject = {
    _id: assignedProjectId,
    name: 'Assigned Project',
    description: 'Accessible to member',
    owner: adminId,
    members: [userId],
    status: 'active',
  };

  const unassignedProject = {
    _id: unassignedProjectId,
    name: 'Private Project',
    description: 'Not accessible to member',
    owner: adminId,
    members: [otherUserId],
    status: 'active',
  };

  let lastProjectQuery = null;
  let lastTaskQuery = null;
  let savedStatus = null;

  User.findById = async (id) => {
    if (id === adminId) return adminUser;
    if (id === userId) return memberUser;
    return null;
  };
  User.find = () => makeChain([adminUser, memberUser]);
  Project.find = (query) => {
    lastProjectQuery = query;
    return makeChain([assignedProject]);
  };
  Project.findById = (id) => {
    if (id === assignedProjectId) return makeChain(assignedProject);
    if (id === unassignedProjectId) return makeChain(unassignedProject);
    return makeChain(null);
  };
  Task.find = (query) => {
    lastTaskQuery = query;
    return makeChain([]);
  };
  Task.findById = (id) => {
    if (id === assignedTaskId) {
      return makeChain({
        _id: assignedTaskId,
        title: 'User task',
        project: assignedProjectId,
        assignee: userId,
        status: savedStatus || 'todo',
        async save() {
          savedStatus = this.status;
        },
      });
    }
    if (id === otherTaskId) {
      return makeChain({
        _id: otherTaskId,
        title: 'Other user task',
        project: assignedProjectId,
        assignee: otherUserId,
        status: 'todo',
        async save() {},
      });
    }
    return makeChain(null);
  };

  const srv = await startServer();
  t.after(async () => {
    User.findById = originalUserFindById;
    User.find = originalUserFind;
    Project.find = originalProjectFind;
    Project.findById = originalProjectFindById;
    Task.find = originalTaskFind;
    Task.findById = originalTaskFindById;
    await srv.close();
  });

  const adminToken = generateToken(adminId);
  const userToken = generateToken(userId);

  // Unauthenticated access blocked
  const unauthRes = await request(srv.baseUrl, '/api/projects');
  assert.equal(unauthRes.status, 401);

  // Admin-only user list
  const userListBlocked = await request(srv.baseUrl, '/api/users', { token: userToken });
  assert.equal(userListBlocked.status, 403);
  const userListAllowed = await request(srv.baseUrl, '/api/users', { token: adminToken });
  assert.equal(userListAllowed.status, 200);

  // Admin-only project mutations blocked for regular users
  const createProjBlocked = await request(srv.baseUrl, '/api/projects', {
    method: 'POST',
    token: userToken,
    body: { name: 'Hack', description: 'Should fail' },
  });
  assert.equal(createProjBlocked.status, 403);

  const updateProjBlocked = await request(srv.baseUrl, `/api/projects/${assignedProjectId}`, {
    method: 'PUT',
    token: userToken,
    body: { name: 'Renamed' },
  });
  assert.equal(updateProjBlocked.status, 403);

  const deleteProjBlocked = await request(srv.baseUrl, `/api/projects/${assignedProjectId}`, {
    method: 'DELETE',
    token: userToken,
  });
  assert.equal(deleteProjBlocked.status, 403);

  const addMemberBlocked = await request(
    srv.baseUrl,
    `/api/projects/${assignedProjectId}/members`,
    {
      method: 'POST',
      token: userToken,
      body: { userId: otherUserId },
    }
  );
  assert.equal(addMemberBlocked.status, 403);

  const removeMemberBlocked = await request(
    srv.baseUrl,
    `/api/projects/${assignedProjectId}/members`,
    {
      method: 'DELETE',
      token: userToken,
      body: { userId },
    }
  );
  assert.equal(removeMemberBlocked.status, 403);

  // Project listing & detail scoping
  await request(srv.baseUrl, '/api/projects', { token: adminToken });
  assert.deepEqual(lastProjectQuery, {});

  await request(srv.baseUrl, '/api/projects', { token: userToken });
  assert.ok(lastProjectQuery.$or);

  const unassignedProjBlocked = await request(srv.baseUrl, `/api/projects/${unassignedProjectId}`, {
    token: userToken,
  });
  assert.equal(unassignedProjBlocked.status, 403);

  const unassignedProjAdmin = await request(srv.baseUrl, `/api/projects/${unassignedProjectId}`, {
    token: adminToken,
  });
  assert.equal(unassignedProjAdmin.status, 200);

  // Admin-only task create/delete blocked for regular users
  const createTaskBlocked = await request(srv.baseUrl, '/api/tasks', {
    method: 'POST',
    token: userToken,
    body: { title: 'Unauthorized task', project: assignedProjectId },
  });
  assert.equal(createTaskBlocked.status, 403);

  const deleteTaskBlocked = await request(srv.baseUrl, `/api/tasks/${assignedTaskId}`, {
    method: 'DELETE',
    token: userToken,
  });
  assert.equal(deleteTaskBlocked.status, 403);

  // Task listing scoping
  await request(srv.baseUrl, '/api/tasks', { token: userToken });
  assert.equal(lastTaskQuery.assignee, userId);

  const otherAssigneeFilter = await request(
    srv.baseUrl,
    `/api/tasks?assignee=${otherUserId}`,
    { token: userToken }
  );
  assert.equal(otherAssigneeFilter.status, 403);

  // Task detail isolation
  const otherTaskBlocked = await request(srv.baseUrl, `/api/tasks/${otherTaskId}`, {
    token: userToken,
  });
  assert.equal(otherTaskBlocked.status, 403);

  const ownTaskAllowed = await request(srv.baseUrl, `/api/tasks/${assignedTaskId}`, {
    token: userToken,
  });
  assert.equal(ownTaskAllowed.status, 200);

  // Task update restrictions for users
  const editOtherFieldBlocked = await request(srv.baseUrl, `/api/tasks/${assignedTaskId}`, {
    method: 'PUT',
    token: userToken,
    body: { priority: 'urgent', status: 'in-progress', teamMember: otherUserId },
  });
  assert.equal(editOtherFieldBlocked.status, 403);

  const updateOtherUsersTaskBlocked = await request(srv.baseUrl, `/api/tasks/${otherTaskId}/status`, {
    method: 'PATCH',
    token: userToken,
    body: { status: 'done' },
  });
  assert.equal(updateOtherUsersTaskBlocked.status, 403);

  const invalidUserStatus = await request(srv.baseUrl, `/api/tasks/${assignedTaskId}/status`, {
    method: 'PATCH',
    token: userToken,
    body: { status: 'review' },
  });
  assert.equal(invalidUserStatus.status, 400);

  const validUserStatus = await request(srv.baseUrl, `/api/tasks/${assignedTaskId}/status`, {
    method: 'PATCH',
    token: userToken,
    body: { status: 'done' },
  });
  assert.equal(validUserStatus.status, 200);
  assert.equal(savedStatus, 'done');
});

test('addMember stores ObjectId, preserves existing members, prevents duplicates, and populates members', async (t) => {
  const mongoose = require('mongoose');
  const originalUserFindById = User.findById;
  const originalUserFindOne = User.findOne;
  const originalProjectFindById = Project.findById;
  const originalProjectUpdateOne = Project.updateOne;

  const rohitObjectId = new mongoose.Types.ObjectId(userId);
  const rajObjectId = new mongoose.Types.ObjectId(otherUserId);
  const ownerObjectId = new mongoose.Types.ObjectId(adminId);

  const storedMembers = [rajObjectId];
  let lastUpdateArgs = null;

  User.findById = async (id) => (id === adminId ? adminUser : null);
  User.findOne = (query) => {
    if (query._id === userId) {
      return makeChain({ _id: rohitObjectId, name: 'Rohit', email: 'rohit@example.com' });
    }
    return makeChain(null);
  };
  Project.findById = (id) => {
    if (id !== assignedProjectId) return makeChain(null);
    return {
      populate(field) {
        if (field === 'owner') {
          return {
            populate: async () => ({
              _id: assignedProjectId,
              name: 'new project of rohit',
              owner: { _id: ownerObjectId, name: 'yash', email: 'yash@example.com' },
              members: storedMembers.map((memberId) =>
                memberId.equals(rohitObjectId)
                  ? { _id: rohitObjectId, name: 'Rohit', email: 'rohit@example.com' }
                  : { _id: rajObjectId, name: 'raj', email: 'raj@example.com' }
              ),
            }),
          };
        }
        return this;
      },
      then: (resolve, reject) =>
        Promise.resolve({
          _id: assignedProjectId,
          owner: ownerObjectId,
          members: [...storedMembers],
        }).then(resolve, reject),
    };
  };
  Project.updateOne = async (filter, update) => {
    lastUpdateArgs = { filter, update };
    const added = update.$addToSet?.members;
    if (added && !storedMembers.some((m) => m.equals(added))) {
      storedMembers.push(added);
    }
    return { modifiedCount: 1 };
  };

  const srv = await startServer();
  t.after(async () => {
    User.findById = originalUserFindById;
    User.findOne = originalUserFindOne;
    Project.findById = originalProjectFindById;
    Project.updateOne = originalProjectUpdateOne;
    await srv.close();
  });

  const adminToken = generateToken(adminId);

  // Add Rohit to a project that already has raj
  const addRes = await request(srv.baseUrl, `/api/projects/${assignedProjectId}/members`, {
    method: 'POST',
    token: adminToken,
    body: { userId },
  });
  assert.equal(addRes.status, 200);
  assert.equal(lastUpdateArgs.update.$addToSet.members instanceof mongoose.Types.ObjectId, true);
  assert.equal(addRes.data.project.members.length, 2);
  assert.deepEqual(
    addRes.data.project.members.map((m) => m.name),
    ['raj', 'Rohit']
  );

  // Prevent duplicate addition
  const dupRes = await request(srv.baseUrl, `/api/projects/${assignedProjectId}/members`, {
    method: 'POST',
    token: adminToken,
    body: { userId },
  });
  assert.equal(dupRes.status, 400);
  assert.match(dupRes.data.message, /already a member/);
});

test('tasks assigned by admin Ajay to member Raj appear in Raj dashboard, task list, and can update status', async (t) => {
  const mongoose = require('mongoose');
  const originalUserFindById = User.findById;
  const originalUserFindOne = User.findOne;
  const originalProjectFind = Project.find;
  const originalProjectFindById = Project.findById;
  const originalProjectCountDocuments = Project.countDocuments;
  const originalTaskCreate = Task.create;
  const originalTaskFind = Task.find;
  const originalTaskFindById = Task.findById;
  const originalTaskCountDocuments = Task.countDocuments;

  const ajayId = new mongoose.Types.ObjectId(adminId);
  const rajId = new mongoose.Types.ObjectId(userId);
  const otherMemberId = new mongoose.Types.ObjectId(otherUserId);
  const projId = new mongoose.Types.ObjectId(assignedProjectId);
  const createdTasks = [];

  const ajay = { _id: ajayId, name: 'Ajay Parale', email: 'ajay@example.com', role: 'admin', status: 'active' };
  const raj = { _id: rajId, name: 'raj khabale', email: 'raj99@gmail.com', role: 'user', status: 'active' };
  const projectDoc = {
    _id: projId,
    name: 'Management of the application',
    owner: ajayId,
    members: [rajId, otherMemberId],
    status: 'active',
  };

  User.findById = async (id) => {
    if (id === adminId) return ajay;
    if (id === userId) return raj;
    if (id === otherUserId) return { ...raj, _id: otherMemberId, name: 'Other Member' };
    return null;
  };
  User.findOne = (query) => {
    if (query._id && query._id.toString() === rajId.toString()) {
      return makeChain({ _id: rajId, name: raj.name });
    }
    if (query._id && query._id.toString() === otherMemberId.toString()) {
      return makeChain({ _id: otherMemberId, name: 'Other Member' });
    }
    return makeChain(null);
  };
  Project.find = () => makeChain([projectDoc]);
  Project.findById = (id) => (id?.toString() === projId.toString() ? makeChain(projectDoc) : makeChain(null));
  Project.countDocuments = async () => 1;

  Task.create = async (doc) => {
    assert.equal(doc.project instanceof mongoose.Types.ObjectId, true);
    assert.equal(doc.assignee instanceof mongoose.Types.ObjectId, true);
    const saved = {
      _id: new mongoose.Types.ObjectId(),
      ...doc,
      async save() {},
      set(field, value) {
        this[field] = value;
      },
    };
    createdTasks.push(saved);
    return saved;
  };

  const populateMockTask = (task) => ({
    ...task,
    project: { _id: projId, name: projectDoc.name },
    assignee: task.assignee
      ? task.assignee.toString() === otherMemberId.toString()
        ? { _id: otherMemberId, name: 'Other Member' }
        : { _id: rajId, name: raj.name }
      : undefined,
  });

  Task.find = (query) => {
    const matched = createdTasks.filter((task) => {
      if (query.assignee && (!task.assignee || task.assignee.toString() !== query.assignee.toString())) {
        return false;
      }
      if (query.project && query.project.$in) {
        return query.project.$in.some((id) => id.toString() === task.project.toString());
      }
      if (query.project && task.project.toString() !== query.project.toString()) {
        return false;
      }
      return true;
    });
    return makeChain(matched.map(populateMockTask));
  };

  Task.findById = (id) => {
    const found = createdTasks.find((task) => task._id.toString() === id.toString());
    if (!found) return makeChain(null);
    return {
      populate() {
        return {
          populate: async () => populateMockTask(found),
        };
      },
      then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
    };
  };

  Task.countDocuments = async (query) =>
    createdTasks.filter((task) => {
      if (query.assignee && (!task.assignee || task.assignee.toString() !== query.assignee.toString())) {
        return false;
      }
      if (query.status && typeof query.status === 'string' && task.status !== query.status) {
        return false;
      }
      return true;
    }).length;

  const srv = await startServer();
  t.after(async () => {
    User.findById = originalUserFindById;
    User.findOne = originalUserFindOne;
    Project.find = originalProjectFind;
    Project.findById = originalProjectFindById;
    Project.countDocuments = originalProjectCountDocuments;
    Task.create = originalTaskCreate;
    Task.find = originalTaskFind;
    Task.findById = originalTaskFindById;
    Task.countDocuments = originalTaskCountDocuments;
    await srv.close();
  });

  const ajayToken = generateToken(adminId);
  const rajToken = generateToken(userId);

  // Ajay assigns two tasks to Raj
  const t1 = await request(srv.baseUrl, '/api/tasks', {
    method: 'POST',
    token: ajayToken,
    body: { title: 'do the remaining work !', project: assignedProjectId, teamMember: userId },
  });
  const t2 = await request(srv.baseUrl, '/api/tasks', {
    method: 'POST',
    token: ajayToken,
    body: { title: 'check the application', project: assignedProjectId, assignee: userId },
  });
  assert.equal(t1.status, 201);
  assert.equal(t2.status, 201);
  assert.equal(createdTasks[0].assignee.toString(), rajId.toString());

  // Admin edits a task assignment using the Team Member field; the selection is persisted.
  const reassignRes = await request(srv.baseUrl, `/api/tasks/${createdTasks[0]._id}`, {
    method: 'PUT',
    token: ajayToken,
    body: { teamMember: otherUserId },
  });
  assert.equal(reassignRes.status, 200);
  assert.equal(createdTasks[0].assignee.toString(), otherMemberId.toString());

  const otherMemberToken = generateToken(otherUserId);
  const otherMemberTasks = await request(srv.baseUrl, '/api/tasks', { token: otherMemberToken });
  assert.equal(otherMemberTasks.status, 200);
  assert.equal(otherMemberTasks.data.tasks.length, 1);
  const otherMemberStats = await request(srv.baseUrl, '/api/tasks/stats/dashboard', {
    token: otherMemberToken,
  });
  assert.equal(otherMemberStats.status, 200);
  assert.equal(otherMemberStats.data.stats.totalTasks, 1);

  const restoreAssignment = await request(srv.baseUrl, `/api/tasks/${createdTasks[0]._id}`, {
    method: 'PUT',
    token: ajayToken,
    body: { teamMember: userId },
  });
  assert.equal(restoreAssignment.status, 200);
  assert.equal(createdTasks[0].assignee.toString(), rajId.toString());

  // Raj checks dashboard stats and assigned tasks
  const rajStats = await request(srv.baseUrl, '/api/tasks/stats/dashboard', { token: rajToken });
  assert.equal(rajStats.status, 200);
  assert.equal(rajStats.data.stats.totalProjects, 1);
  assert.equal(rajStats.data.stats.totalTasks, 2);
  assert.equal(rajStats.data.stats.todoTasks, 2);

  const rajTasks = await request(srv.baseUrl, '/api/tasks', { token: rajToken });
  assert.equal(rajTasks.status, 200);
  assert.equal(rajTasks.data.tasks.length, 2);
  assert.deepEqual(
    rajTasks.data.tasks.map((task) => task.title),
    ['do the remaining work !', 'check the application']
  );

  // Raj updates task status to in-progress
  const statusRes = await request(srv.baseUrl, `/api/tasks/${createdTasks[0]._id}/status`, {
    method: 'PATCH',
    token: rajToken,
    body: { status: 'in-progress' },
  });
  assert.equal(statusRes.status, 200);
  assert.equal(createdTasks[0].status, 'in-progress');
});
