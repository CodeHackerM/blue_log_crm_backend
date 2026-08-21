const mongoose = require('mongoose');

const spamReasonSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Spam Reason Name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: Number,
      default: 0, // 0: Active, 1: Inactive, 2: Soft Deleted
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('SpamReason', spamReasonSchema);
