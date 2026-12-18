const express = require('express');
const {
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
} = require('../controllers/projectController');
const validate = require('../middleware/validate');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(validate(listProjectsSchema), listProjects)
  .post(requireRole('admin'), validate(createProjectSchema), createProject);

router
  .route('/:id')
  .get(validate(projectIdSchema), getProject)
  .put(requireRole('admin'), validate(updateProjectSchema), updateProject)
  .delete(requireRole('admin'), validate(projectIdSchema), deleteProject);

router.post('/:id/members', requireRole('admin'), validate(memberSchema), addMember);
router.delete('/:id/members', requireRole('admin'), validate(memberSchema), removeMember);

module.exports = router;
