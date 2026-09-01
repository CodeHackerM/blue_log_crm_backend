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

    /*
      Self check-in. The photo is what makes the record evidence rather than a
      claim, so the exact instant is stored alongside it - `checkIn` above is
      only the wall-clock string the register displays and can be edited by an
      admin, while these two are written once by the person themselves.

      markedVia records who put the row there: an admin filling the register
      afterwards is a different fact from someone standing at the door.
    */
    checkInPhoto: { type: String, trim: true, default: '' },
    checkOutPhoto: { type: String, trim: true, default: '' },
    checkInAt: { type: Date, default: null },
    checkOutAt: { type: Date, default: null },
    markedVia: {
      type: String,
      enum: ['self', 'admin'],
      default: 'admin',
    },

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

// Both halves captured with a photo - what a complete self-marked day looks like
attendanceSchema.virtual('selfComplete').get(function () {
  return Boolean(this.checkInPhoto && this.checkOutPhoto);
});

attendanceSchema.set('toJSON', { virtuals: true });
attendanceSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
module.exports.ATTENDANCE_STATUSES = ATTENDANCE_STATUSES;
