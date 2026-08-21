const mongoose = require('mongoose');

/*
  A named pay structure staff are attached to, e.g. "Grade A - 15,000".
  Basic pay is the anchor; the rest are the usual Indian payslip components.
  Gross and net are derived so a grade can never drift out of sync with itself.
*/

const salaryGradeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Pay structure name is required'],
      trim: true,
    },
    basicPay: {
      type: Number,
      required: [true, 'Basic pay is required'],
      min: [0, 'Basic pay cannot be negative'],
      default: 0,
    },
    hra: {
      type: Number,
      min: [0, 'HRA cannot be negative'],
      default: 0,
    },
    conveyance: {
      type: Number,
      min: [0, 'Conveyance cannot be negative'],
      default: 0,
    },
    medical: {
      type: Number,
      min: [0, 'Medical allowance cannot be negative'],
      default: 0,
    },
    specialAllowance: {
      type: Number,
      min: [0, 'Special allowance cannot be negative'],
      default: 0,
    },
    // Monthly deductions
    pf: {
      type: Number,
      min: [0, 'PF cannot be negative'],
      default: 0,
    },
    esi: {
      type: Number,
      min: [0, 'ESI cannot be negative'],
      default: 0,
    },
    professionalTax: {
      type: Number,
      min: [0, 'Professional tax cannot be negative'],
      default: 0,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: Number,
      enum: [0, 1, 2],
      default: 0,
    },
  },
  { timestamps: true }
);

// Monthly earnings before deductions
salaryGradeSchema.virtual('grossPay').get(function () {
  return (
    (this.basicPay || 0) +
    (this.hra || 0) +
    (this.conveyance || 0) +
    (this.medical || 0) +
    (this.specialAllowance || 0)
  );
});

salaryGradeSchema.virtual('totalDeductions').get(function () {
  return (this.pf || 0) + (this.esi || 0) + (this.professionalTax || 0);
});

// What actually reaches the staff member each month
salaryGradeSchema.virtual('netPay').get(function () {
  return this.grossPay - this.totalDeductions;
});

salaryGradeSchema.virtual('annualCtc').get(function () {
  return this.grossPay * 12;
});

salaryGradeSchema.set('toJSON', { virtuals: true });
salaryGradeSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('SalaryGrade', salaryGradeSchema);
