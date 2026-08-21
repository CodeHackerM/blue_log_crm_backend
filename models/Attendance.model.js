const mongoose = require('mongoose');

/*
  One row per staff member per day. The compound unique index is what stops
  the same day being marked twice for one person.
*/

const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Half Day', 'Leave', 'Week Off', 'Holiday'];

const attendanceSchema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true },
    staffName: { type: String, trim: true, default: '' },
    staffCode: { type: String, trim: true, default: '' },
    department: { type: String, trim: true, default: '' },

    // Always stored at local midnight so a day compares cleanly
    date: { type: Date, required: true },

    attendanceStatus: {
      type: String,
      enum: ATTENDANCE_STATUSES,
      default: 'Present',
    },

    checkIn: { type: String, trim: true, default: '' },   // "09:30"
    checkOut: { type: String, trim: true, default: '' },  // "18:30"
    workedHours: { type: Number, min: 0, default: 0 },
    lateByMinutes: { type: Number, min: 0, default: 0 },
    remarks: { type: String, trim: true, default: '' },
    markedBy: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

attendanceSchema.index({ staff: 1, date: 1 }, { unique: true });

// How much a day counts toward payable days
attendanceSchema.virtual('payableDay').get(function () {
  if (this.attendanceStatus === 'Present') return 1;
  if (this.attendanceStatus === 'Half Day') return 0.5;
  if (['Week Off', 'Holiday'].includes(this.attendanceStatus)) return 1;
  return 0;
});

attendanceSchema.set('toJSON', { virtuals: true });
attendanceSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
module.exports.ATTENDANCE_STATUSES = ATTENDANCE_STATUSES;
