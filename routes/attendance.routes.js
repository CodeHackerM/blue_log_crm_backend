const express = require('express');
const router = express.Router();
const {
  getDayAttendance, markAttendance, getMonthAttendance,
  getMyAttendance, checkIn, checkOut,
} = require('../controllers/attendance.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

// Self service - the signed-in staff member marking their own day
router.get('/me', getMyAttendance);
router.post('/check-in', checkIn);
router.post('/check-out', checkOut);

// Admin register
router.get('/day', getDayAttendance);
router.get('/month', getMonthAttendance);
router.post('/mark', markAttendance);

module.exports = router;
