const express = require('express');
const router = express.Router();
const { list, create, update, remove, toggleStatus } = require('../controllers/employmentType.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(list)
  .post(create);

router.route('/:id')
  .put(update)
  .delete(remove);

router.patch('/:id/status', toggleStatus);

module.exports = router;
