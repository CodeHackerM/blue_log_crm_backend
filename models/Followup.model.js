const mongoose = require('mongoose');

const followupSchema = new mongoose.Schema(
  {
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: [true, 'Lead ID is required'],
    },
    customLeadId: {
      type: String,
      trim: true,
      default: '',
    },
    leadName: {
      type: String,
      required: [true, 'Lead Name is required'],
      trim: true,
    },
    leadMobile: {
      type: String,
      required: [true, 'Lead Mobile is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    nextFollowupDate: {
      type: Date,
      default: Date.now,
    },
    nextFollowupTime: {
      type: String,
      default: '12:00 PM',
      trim: true,
    },
    scheduledBy: {
      type: String,
      default: 'Superadmin',
    },
    progressed: {
      type: String,
      enum: ['Yes', 'No', ''],
      default: 'Yes',
    },
    conversationMessage: {
      type: String,
      enum: ['Positive', 'Negative', 'Neutral', ''],
      default: 'Positive',
    },
    rescheduleCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      default: 'New Followup',
    },
    isSoftDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Followup', followupSchema);
