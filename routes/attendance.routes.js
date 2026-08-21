const express = require('express');
const router = express.Router();
const {
  getDayAttendance, markAttendance, getMonthAttendance,
} = require('../controllers/attendance.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/day', getDayAttendance);
router.get('/month', getMonthAttendance);
router.post('/mark', markAttendance);

module.exports = router;
