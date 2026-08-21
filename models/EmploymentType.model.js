const mongoose = require('mongoose');

/*
  Full Time / Part Time / Intern / Contract / Probation.
  Drives the contract-renewal flow: types flagged isContract carry an end date
  on the staff record and can be renewed rather than only exited.
*/

const employmentTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Employment type name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Contract-based types get an end date and a Renew action
    isContract: {
      type: Boolean,
      default: false,
    },
    // Default contract / probation length in months (0 = open ended)
    defaultDurationMonths: {
      type: Number,
      default: 0,
      min: [0, 'Duration cannot be negative'],
    },
    status: {
      type: Number,
      enum: [0, 1, 2],
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('EmploymentType', employmentTypeSchema);
