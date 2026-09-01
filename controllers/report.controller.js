const Attendance = require('../models/Attendance.model');
const Staff = require('../models/Staff.model');

/*
  Reporting reads. Nothing here writes, and nothing recomputes what attendance
  already recorded - a report that disagrees with the register it is drawn from
  is worse than no report, so the day rows are the single source of truth and
  this only groups and totals them.
*/

const atMidnight = (value) => {
  const d = value ? new Date(value) : new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/*
  A day, keyed as a local calendar string.

  Attendance rows in this database were written under two conventions: the
  register stores local midnight, while older rows sit at UTC midnight - the
  same calendar day, five and a half hours apart, and therefore two distinct
  values that the unique index on {staff, date} does not catch. Keying on the
  timestamp made those look like different days; keying on the local Y-M-D
  puts them back on the day a person would call it.
*/
const dayKey = (value) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/*
  Where a day ended up with more than one row, keep the fuller one. A
  self-marked row carries photos and a real clock-in, so it beats a register
  row written after the fact.
*/
const richerOf = (a, b) => {
  if (!a) return b;
  if (!b) return a;
  const score = (r) =>
    (r.checkInPhoto ? 4 : 0) + (r.checkOutPhoto ? 2 : 0) + (r.markedVia === 'self' ? 1 : 0);
  return score(b) > score(a) ? b : a;
};

// One row per calendar day, whichever convention it was stored under
const dedupeByDay = (rows) => {
  const byDay = new Map();
  rows.forEach((r) => {
    const k = dayKey(r.date);
    byDay.set(k, richerOf(byDay.get(k), r));
  });
  return byDay;
};

// First and last instant of a calendar month, in local time
const monthRange = (year, month) => {
  const from = new Date(year, month - 1, 1);
  const to = new Date(year, month, 0, 23, 59, 59, 999);
  return { from, to };
};

/*
  How much each status counts toward payable days. Mirrors the virtual on the
  Attendance model; kept here too because these are aggregated in bulk and
  loading every document as a mongoose instance to read one virtual would be
  the slow way round.
*/
const payableFor = (status) => {
  if (status === 'Present') return 1;
  if (status === 'Half Day') return 0.5;
  if (status === 'Week Off' || status === 'Holiday') return 1;
  return 0;
};

const blankTotals = () => ({
  present: 0,
  absent: 0,
  halfDay: 0,
  leave: 0,
  weekOff: 0,
  holiday: 0,
  payableDays: 0,
  workedHours: 0,
  lateDays: 0,
  selfMarked: 0,
  photoDays: 0,
});

const addToTotals = (t, row) => {
  switch (row.attendanceStatus) {
    case 'Present': t.present += 1; break;
    case 'Absent': t.absent += 1; break;
    case 'Half Day': t.halfDay += 1; break;
    case 'Leave': t.leave += 1; break;
    case 'Week Off': t.weekOff += 1; break;
    case 'Holiday': t.holiday += 1; break;
    default: break;
  }
  t.payableDays += payableFor(row.attendanceStatus);
  t.workedHours += row.workedHours || 0;
  if ((row.lateByMinutes || 0) > 0) t.lateDays += 1;
  if (row.markedVia === 'self') t.selfMarked += 1;
  if (row.checkInPhoto) t.photoDays += 1;
  return t;
};

const round = (n) => Math.round(n * 100) / 100;

// @desc    Attendance report - one staff member across a month, day by day
// @route   GET /api/reports/attendance/staff/:staffId?year=2026&month=9
// @access  Private
const staffAttendanceReport = async (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || now.getMonth() + 1;

    if (month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Month must be between 1 and 12' });
    }

    const staff = await Staff.findOne({ _id: req.params.staffId, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff member not found' });
    }

    const { from, to } = monthRange(year, month);
    const rows = await Attendance.find({
      staff: staff._id,
      date: { $gte: from, $lte: to },
    })
      .sort({ date: 1 })
      .lean();

    const byDay = dedupeByDay(rows);
    const daysInMonth = new Date(year, month, 0).getDate();
    const totals = blankTotals();

    /*
      Every day of the month is emitted, not only the days with a row. A month
      with three records should read as three days marked out of thirty, which
      it cannot do if the unmarked days are simply missing.
    */
    const days = [];
    for (let d = 1; d <= daysInMonth; d += 1) {
      const date = new Date(year, month - 1, d);
      const row = byDay.get(dayKey(date));
      if (row) addToTotals(totals, row);

      days.push({
        date,
        day: d,
        weekday: date.toLocaleDateString('en-GB', { weekday: 'short' }),
        marked: Boolean(row),
        attendanceStatus: row?.attendanceStatus || '',
        checkIn: row?.checkIn || '',
        checkOut: row?.checkOut || '',
        workedHours: row?.workedHours || 0,
        checkInPhoto: row?.checkInPhoto || '',
        checkOutPhoto: row?.checkOutPhoto || '',
        markedVia: row?.markedVia || '',
        remarks: row?.remarks || '',
      });
    }

    totals.workedHours = round(totals.workedHours);
    totals.payableDays = round(totals.payableDays);

    res.status(200).json({
      success: true,
      data: {
        staff: {
          _id: staff._id,
          name: staff.name,
          department: staff.department,
          designation: staff.designation,
        },
        period: { year, month, daysInMonth, label: from.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) },
        // distinct days, not row count - two rows for one day is still one day
      totals: { ...totals, daysMarked: byDay.size, daysInMonth },
        days,
      },
    });
  } catch (error) {
    console.error('Error building staff attendance report:', error);
    res.status(500).json({ success: false, message: 'Failed to build the report' });
  }
};

// @desc    Attendance report - every staff member summarised for one month
// @route   GET /api/reports/attendance/month?year=2026&month=9
// @access  Private
const monthAttendanceReport = async (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || now.getMonth() + 1;

    if (month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Month must be between 1 and 12' });
    }

    const { from, to } = monthRange(year, month);
    const daysInMonth = new Date(year, month, 0).getDate();

    const [staffList, rows] = await Promise.all([
      Staff.find({ status: { $ne: 2 } }).sort({ name: 1 }).lean(),
      Attendance.find({ date: { $gte: from, $lte: to } }).lean(),
    ]);

    const byStaff = new Map();
    rows.forEach((r) => {
      const key = String(r.staff);
      if (!byStaff.has(key)) byStaff.set(key, []);
      byStaff.get(key).push(r);
    });

    /*
      How much of the month has actually happened. A percentage measured
      against all thirty days would read as failure on the second of the
      month, so the current month is measured against the days elapsed and a
      past month against its full length.
    */
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
    const daysElapsed = isCurrentMonth ? now.getDate() : daysInMonth;

    const staffRows = staffList.map((s) => {
      const mine = [...dedupeByDay(byStaff.get(String(s._id)) || []).values()];
      const totals = mine.reduce(addToTotals, blankTotals());
      const workedDays = totals.present + totals.halfDay;

      return {
        staff: {
          _id: s._id,
          name: s.name,
          staffId: s.staffId || '',
          department: s.department,
          designation: s.designation,
          photo: s.photo || '',
        },
        ...totals,
        workedHours: round(totals.workedHours),
        payableDays: round(totals.payableDays),
        daysMarked: mine.length,
        // share of the month accounted for, and the average length of a worked day
        attendancePct: daysElapsed > 0 ? Math.round((totals.payableDays / daysElapsed) * 100) : 0,
        avgHours: workedDays > 0 ? round(totals.workedHours / workedDays) : 0,
      };
    });

    // Company-wide line at the foot of the table
    const company = staffRows.reduce(
      (acc, r) => {
        Object.keys(acc).forEach((k) => {
          acc[k] += r[k] || 0;
        });
        return acc;
      },
      { ...blankTotals(), daysMarked: 0 }
    );
    company.workedHours = round(company.workedHours);
    company.payableDays = round(company.payableDays);
    /*
      Averaged across the team, not summed - adding percentages together would
      produce a headline figure in the hundreds.
    */
    company.attendancePct = staffRows.length
      ? Math.round(staffRows.reduce((n, r) => n + r.attendancePct, 0) / staffRows.length)
      : 0;

    res.status(200).json({
      success: true,
      data: {
        period: {
          year,
          month,
          daysInMonth,
          daysElapsed,
          label: from.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        },
        staffCount: staffList.length,
        rows: staffRows,
        company,
      },
    });
  } catch (error) {
    console.error('Error building monthly attendance report:', error);
    res.status(500).json({ success: false, message: 'Failed to build the report' });
  }
};

module.exports = { staffAttendanceReport, monthAttendanceReport };
