const express = require('express');
const router = express.Router();
const {
  getStaff,
  getStaffMember,
  createStaff,
  updateStaff,
  deleteStaff,
  toggleStaffStatus,
  exitStaff,
  renewStaff,
  rejoinStaff,
} = require('../controllers/staff.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getStaff)
  .post(createStaff);

router.route('/:id')
  .get(getStaffMember)
  .put(updateStaff)
  .delete(deleteStaff);

router.patch('/:id/status', toggleStaffStatus);
router.patch('/:id/exit', exitStaff);
router.patch('/:id/renew', renewStaff);
router.patch('/:id/rejoin', rejoinStaff);

module.exports = router;
