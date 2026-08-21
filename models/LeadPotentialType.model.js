const mongoose = require('mongoose');

const leadPotentialTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Lead Potential Type name is required'],
      trim: true,
    },
    image: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Inactive, 2 = Deleted (Soft delete)
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('LeadPotentialType', leadPotentialTypeSchema);
