const mongoose = require('mongoose');

const designationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Designation name is required'],
      trim: true,
    },
    // Which department this role normally sits in (free text to stay in step
    // with Settings -> Department without a hard reference)
    department: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Seniority ordering, 1 = junior most. Used for sorting org listings.
    level: {
      type: Number,
      default: 1,
      min: [1, 'Level must be 1 or more'],
    },
    status: {
      type: Number,
      enum: [0, 1, 2],
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Designation', designationSchema);
