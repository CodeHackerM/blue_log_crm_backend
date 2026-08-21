const express = require('express');
const router = express.Router();
const {
  getLeadTypes,
  createLeadType,
  updateLeadType,
  toggleLeadTypeStatus,
  deleteLeadType,
} = require('../controllers/leadType.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getLeadTypes)
  .post(createLeadType);

router.route('/:id')
  .put(updateLeadType)
  .delete(deleteLeadType);

router.patch('/:id/status', toggleLeadTypeStatus);

module.exports = router;
