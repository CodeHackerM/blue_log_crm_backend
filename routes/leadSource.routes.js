const express = require('express');
const router = express.Router();
const {
  getLeadSources,
  createLeadSource,
  updateLeadSource,
  toggleLeadSourceStatus,
  deleteLeadSource,
} = require('../controllers/leadSource.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getLeadSources)
  .post(createLeadSource);

router.route('/:id')
  .put(updateLeadSource)
  .delete(deleteLeadSource);

router.patch('/:id/status', toggleLeadSourceStatus);

module.exports = router;
