const express = require('express');
const router = express.Router();
const {
  getLeadPotentialTypes,
  createLeadPotentialType,
  updateLeadPotentialType,
  toggleLeadPotentialTypeStatus,
  deleteLeadPotentialType,
} = require('../controllers/leadPotentialType.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getLeadPotentialTypes)
  .post(createLeadPotentialType);

router.route('/:id')
  .put(updateLeadPotentialType)
  .delete(deleteLeadPotentialType);

router.patch('/:id/status', toggleLeadPotentialTypeStatus);

module.exports = router;
