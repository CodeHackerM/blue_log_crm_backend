const express = require('express');
const router = express.Router();
const {
  staffAttendanceReport,
  monthAttendanceReport,
} = require('../controllers/report.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

/*
  Report Management. Attendance is the first sub-module; anything added later
  hangs off /api/reports/<area> so the routes stay grouped the way the screens
  are.
*/
router.get('/attendance/month', monthAttendanceReport);
router.get('/attendance/staff/:staffId', staffAttendanceReport);

module.exports = router;
