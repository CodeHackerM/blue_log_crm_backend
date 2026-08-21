const express = require('express');
const router = express.Router();
const {
  getProjects, getProject, createProject, updateProject, changeStage, deleteProject,
} = require('../controllers/project.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/').get(getProjects).post(createProject);
router.route('/:id').get(getProject).put(updateProject).delete(deleteProject);
router.patch('/:id/stage', changeStage);

module.exports = router;
