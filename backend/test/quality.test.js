const test = require('node:test');
const assert = require('node:assert/strict');
const escapeRegex = require('../src/utils/escapeRegex');
const isProjectParticipant = require('../src/utils/projectMembership');
const {
  createTask,
  createTaskSchema,
  listTasksSchema,
} = require('../src/controllers/taskController');
const Project = require('../src/models/Project');
const Task = require('../src/models/Task');

const projectId = '507f1f77bcf86cd799439011';

test('escapes regex metacharacters in literal search text', () => {
  assert.equal(escapeRegex('feature+(1)'), 'feature\\+\\(1\\)');
});

test('recognizes project owner and members but not unrelated users', () => {
  const project = {
    owner: '507f1f77bcf86cd799439011',
    members: ['507f1f77bcf86cd799439012'],
  };

  assert.equal(isProjectParticipant(project, project.owner), true);
  assert.equal(isProjectParticipant(project, project.members[0]), true);
  assert.equal(isProjectParticipant(project, '507f1f77bcf86cd799439013'), false);
});

test('rejects task assignment to someone outside the project', async () => {
  const originalFindById = Project.findById;
  const originalCreate = Task.create;
  const ownerId = '507f1f77bcf86cd799439011';
  const outsiderId = '507f1f77bcf86cd799439013';
  let createdTask = false;
  let responseStatus = 200;
  let receivedError;

  Project.findById = async () => ({ owner: ownerId, members: [] });
  Task.create = async () => {
    createdTask = true;
  };

  try {
    await createTask(
      {
        body: {
          title: 'Review release',
          project: projectId,
          assignee: outsiderId,
        },
        user: { _id: ownerId, role: 'admin' },
      },
      {
        status(status) {
          responseStatus = status;
          return this;
        },
      },
      (error) => {
        receivedError = error;
      }
    );

    assert.equal(responseStatus, 400);
    assert.match(receivedError.message, /member of this project/);
    assert.equal(createdTask, false);
  } finally {
    Project.findById = originalFindById;
    Task.create = originalCreate;
  }
});

test('rejects invalid calendar dates while accepting valid and empty dates', () => {
  const taskBody = (dueDate) => ({
    body: {
      title: 'Review release',
      project: projectId,
      dueDate,
    },
  });

  assert.equal(createTaskSchema.safeParse(taskBody('2024-02-29')).success, true);
  assert.equal(createTaskSchema.safeParse(taskBody('')).success, true);
  assert.equal(createTaskSchema.safeParse(taskBody('2025-02-29')).success, false);
});

test('rejects search strings longer than the supported maximum', () => {
  const result = listTasksSchema.safeParse({
    query: { search: 'a'.repeat(101) },
  });

  assert.equal(result.success, false);
});
