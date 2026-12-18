const express = require('express');
const {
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
} = require('../controllers/taskController');
const validate = require('../middleware/validate');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/stats/dashboard', getDashboardStats);

router
  .route('/')
  .get(validate(listTasksSchema), listTasks)
  .post(requireRole('admin'), validate(createTaskSchema), createTask);

router.patch('/:id/status', validate(updateTaskStatusSchema), updateTaskStatus);

router
  .route('/:id')
  .get(validate(taskIdSchema), getTask)
  .put(validate(updateTaskSchema), updateTask)
  .delete(requireRole('admin'), validate(taskIdSchema), deleteTask);

module.exports = router;
