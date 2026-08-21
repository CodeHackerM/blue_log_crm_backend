const express = require('express');
const router = express.Router();
const {
  getTasks, createTask, updateTask, changeTaskStatus, deleteTask, reorderTasks,
} = require('../controllers/task.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/').get(getTasks).post(createTask);
// Must sit before /:id so "reorder" is not read as an id
router.patch('/reorder', reorderTasks);
router.route('/:id').put(updateTask).delete(deleteTask);
router.patch('/:id/status', changeTaskStatus);

module.exports = router;
