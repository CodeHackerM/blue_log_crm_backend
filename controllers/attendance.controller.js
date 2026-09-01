const Attendance = require('../models/Attendance.model');
const Staff = require('../models/Staff.model');
const { uploadToCloudinary } = require('../utils/cloudinary');

// Normalise any incoming date to local midnight so one day is one row
const atMidnight = (value) => {
  const d = value ? new Date(value) : new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

// "09:30" / "18:15" -> worked hours, rounded to 2dp
const computeWorkedHours = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0;
  const parse = (t) => {
    const [h, m] = String(t).split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  };
  const inM = parse(checkIn);
  const outM = parse(checkOut);
  if (inM === null || outM === null || outM <= inM) return 0;
  return Math.round(((outM - inM) / 60) * 100) / 100;
};

/* ─────────────────────────────────────────────────────────────
   SELF SERVICE - a staff member marking their own day with a photo
   ───────────────────────────────────────────────────────────── */

const hhmm = (d) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/*
  The staff record behind the logged-in user. Logins and staff records are
  separate collections joined by User.staff, and a login with no staff record
  (the Super Admin, for one) has no day to mark - saying so plainly beats a
  cast error further down.
*/
const resolveOwnStaff = async (req) => {
  if (!req.user?.staff) return null;
  return Staff.findOne({ _id: req.user.staff, status: { $ne: 2 } });
};

// @desc    Today's own attendance, plus the last fortnight
// @route   GET /api/attendance/me
// @access  Private
const getMyAttendance = async (req, res) => {
  try {
    const staff = await resolveOwnStaff(req);
    if (!staff) {
      return res.status(200).json({
        success: true,
        linked: false,
        message: 'This login is not linked to a staff record, so there is no attendance to mark.',
        data: { today: null, recent: [] },
      });
    }

    const today = atMidnight();
    const since = new Date(today);
    since.setDate(since.getDate() - 14);

    const [todayRow, recent] = await Promise.all([
      Attendance.findOne({ staff: staff._id, date: today }),
      Attendance.find({ staff: staff._id, date: { $gte: since } }).sort({ date: -1 }),
    ]);

    res.status(200).json({
      success: true,
      linked: true,
      staff: {
        _id: staff._id,
        name: staff.name,
        department: staff.department,
        designation: staff.designation,
        photo: staff.photo || '',
      },
      data: { today: todayRow, recent },
    });
  } catch (error) {
    console.error('Error loading own attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to load your attendance' });
  }
};

// @desc    Check in for today with a photo
// @route   POST /api/attendance/check-in
// @access  Private
const checkIn = async (req, res) => {
  try {
    const { photo } = req.body;
    if (!photo || !String(photo).startsWith('data:image/')) {
      return res
        .status(400)
        .json({ success: false, message: 'A photo is required to check in.' });
    }

    const staff = await resolveOwnStaff(req);
    if (!staff) {
      return res.status(400).json({
        success: false,
        message: 'This login is not linked to a staff record. Ask an administrator to link it.',
      });
    }

    const date = atMidnight();
    const existing = await Attendance.findOne({ staff: staff._id, date });
    if (existing?.checkInAt) {
      return res.status(400).json({
        success: false,
        message: `Already checked in today at ${existing.checkIn}.`,
      });
    }

    // upload before writing, so a failed upload never leaves a photoless row
    const upload = await uploadToCloudinary(photo, 'bluelog_crm/attendance');

    const now = new Date();
    const row =
      existing ||
      new Attendance({
        staff: staff._id,
        staffName: staff.name,
        department: staff.department,
        date,
      });

    row.staffName = staff.name;
    row.department = staff.department;
    row.attendanceStatus = 'Present';
    row.checkIn = hhmm(now);
    row.checkInAt = now;
    row.checkInPhoto = upload.url;
    row.markedVia = 'self';
    row.markedBy = req.user?.name || staff.name;
    await row.save();

    res.status(200).json({
      success: true,
      message: `Checked in at ${row.checkIn}`,
      data: row,
    });
  } catch (error) {
    console.error('Error checking in:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to check in' });
  }
};

// @desc    Check out for today with a photo
// @route   POST /api/attendance/check-out
// @access  Private
const checkOut = async (req, res) => {
  try {
    const { photo } = req.body;
    if (!photo || !String(photo).startsWith('data:image/')) {
      return res
        .status(400)
        .json({ success: false, message: 'A photo is required to check out.' });
    }

    const staff = await resolveOwnStaff(req);
    if (!staff) {
      return res.status(400).json({
        success: false,
        message: 'This login is not linked to a staff record. Ask an administrator to link it.',
      });
    }

    const date = atMidnight();
    const row = await Attendance.findOne({ staff: staff._id, date });

    if (!row?.checkInAt) {
      return res
        .status(400)
        .json({ success: false, message: 'Check in first - there is no open day to close.' });
    }
    if (row.checkOutAt) {
      return res.status(400).json({
        success: false,
        message: `Already checked out today at ${row.checkOut}.`,
      });
    }

    const upload = await uploadToCloudinary(photo, 'bluelog_crm/attendance');

    const now = new Date();
    row.checkOut = hhmm(now);
    row.checkOutAt = now;
    row.checkOutPhoto = upload.url;
    row.workedHours = computeWorkedHours(row.checkIn, row.checkOut);
    await row.save();

    res.status(200).json({
      success: true,
      message: `Checked out at ${row.checkOut} - ${row.workedHours} hours`,
      data: row,
    });
  } catch (error) {
    console.error('Error checking out:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to check out' });
  }
};

// @desc    Attendance for one day, with every working staff member included
// @route   GET /api/attendance/day?date=YYYY-MM-DD
// @access  Private
const getDayAttendance = async (req, res) => {
  try {
    const day = atMidnight(req.query.date);

    const staff = await Staff.find({ status: { $ne: 2 }, hasExited: false }).sort({ name: 1 });
    const records = await Attendance.find({ date: day });

    const byStaff = new Map(records.map((r) => [String(r.staff), r]));

    // Every working staff member appears, marked or not, so the day can be
    // filled in from a single screen
    const rows = staff.map((s) => {
      const record = byStaff.get(String(s._id));
      return {
        staffId: s._id,
        staffCode: s.staffId,
        staffName: s.name,
        department: s.department,
        designation: s.designation,
        photo: s.photo,
        marked: Boolean(record),
        recordId: record?._id || null,
        attendanceStatus: record?.attendanceStatus || 'Present',
        checkIn: record?.checkIn || '',
        checkOut: record?.checkOut || '',
        workedHours: record?.workedHours || 0,
        remarks: record?.remarks || '',
      };
    });

    const marked = rows.filter((r) => r.marked);
    const countBy = (s) => marked.filter((r) => r.attendanceStatus === s).length;

    res.status(200).json({
      success: true,
      date: day,
      totals: {
        totalStaff: rows.length,
        marked: marked.length,
        unmarked: rows.length - marked.length,
        present: countBy('Present'),
        absent: countBy('Absent'),
        halfDay: countBy('Half Day'),
        leave: countBy('Leave'),
      },
      data: rows,
    });
  } catch (error) {
    console.error('Error getting day attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch attendance' });
  }
};

// @desc    Mark / update attendance for a day (one or many staff at once)
// @route   POST /api/attendance/mark
// @access  Private
const markAttendance = async (req, res) => {
  try {
    const { date, entries } = req.body;
    const day = atMidnight(date);

    if (day > atMidnight(new Date())) {
      return res
        .status(400)
        .json({ success: false, message: 'Attendance cannot be marked for a future date' });
    }

    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ success: false, message: 'No attendance entries sent' });
    }

    const results = { saved: 0, skipped: [] };

    for (const entry of entries) {
      if (!entry?.staffId) continue;

      const staffDoc = await Staff.findOne({ _id: entry.staffId, status: { $ne: 2 } });
      if (!staffDoc) {
        results.skipped.push({ staffId: entry.staffId, reason: 'Staff not found' });
        continue;
      }
      if (staffDoc.hasExited) {
        results.skipped.push({ staffId: entry.staffId, reason: `${staffDoc.name} has exited` });
        continue;
      }
      // Nobody can be marked before they joined
      if (staffDoc.dateOfJoining && day < atMidnight(staffDoc.dateOfJoining)) {
        results.skipped.push({
          staffId: entry.staffId,
          reason: `${staffDoc.name} had not joined on this date`,
        });
        continue;
      }

      const checkIn = (entry.checkIn || '').trim();
      const checkOut = (entry.checkOut || '').trim();

      // upsert keeps the one-row-per-day guarantee even on a re-submit
      await Attendance.updateOne(
        { staff: staffDoc._id, date: day },
        {
          $set: {
            staffName: staffDoc.name,
            staffCode: staffDoc.staffId || '',
            department: staffDoc.department || '',
            attendanceStatus: entry.attendanceStatus || 'Present',
            checkIn,
            checkOut,
            workedHours: computeWorkedHours(checkIn, checkOut),
            remarks: (entry.remarks || '').trim(),
            markedBy: req.user?.name || '',
          },
        },
        { upsert: true }
      );
      results.saved += 1;
    }

    res.status(200).json({
      success: true,
      message: `Attendance saved for ${results.saved} staff${
        results.skipped.length ? `, ${results.skipped.length} skipped` : ''
      }`,
      data: results,
    });
  } catch (error) {
    console.error('Error marking attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to save attendance' });
  }
};

// @desc    Monthly register - one row per staff, one column per day
// @route   GET /api/attendance/month?year=2026&month=8
// @access  Private
const getMonthAttendance = async (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || now.getMonth() + 1;

    if (month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Month must be between 1 and 12' });
    }

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);
    const daysInMonth = new Date(year, month, 0).getDate();

    const staff = await Staff.find({ status: { $ne: 2 }, hasExited: false }).sort({ name: 1 });
    const records = await Attendance.find({ date: { $gte: start, $lt: end } });

    const rows = staff.map((s) => {
      const mine = records.filter((r) => String(r.staff) === String(s._id));
      const byDay = {};
      mine.forEach((r) => {
        byDay[new Date(r.date).getDate()] = r.attendanceStatus;
      });
      const payableDays = mine.reduce((sum, r) => sum + r.payableDay, 0);

      return {
        staffId: s._id,
        staffCode: s.staffId,
        staffName: s.name,
        department: s.department,
        days: byDay,
        present: mine.filter((r) => r.attendanceStatus === 'Present').length,
        absent: mine.filter((r) => r.attendanceStatus === 'Absent').length,
        halfDay: mine.filter((r) => r.attendanceStatus === 'Half Day').length,
        leave: mine.filter((r) => r.attendanceStatus === 'Leave').length,
        payableDays,
        totalHours: Math.round(mine.reduce((sum, r) => sum + (r.workedHours || 0), 0) * 100) / 100,
      };
    });

    res.status(200).json({
      success: true,
      year,
      month,
      daysInMonth,
      data: rows,
    });
  } catch (error) {
    console.error('Error getting month attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch monthly attendance' });
  }
};

module.exports = {
  getMyAttendance,
  checkIn,
  checkOut,
  getDayAttendance,
  markAttendance,
  getMonthAttendance,
  computeWorkedHours,
};
