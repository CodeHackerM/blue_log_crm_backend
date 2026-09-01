const mongoose = require('mongoose');
const { nextSequentialId } = require('../utils/sequentialId');

const leadSchema = new mongoose.Schema(
  {
    customLeadId: {
      type: String,
      unique: true,
      trim: true,
    },
    leadName: {
      type: String,
      required: [true, 'Lead name is required'],
      trim: true,
    },
    leadPhone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    // Often the same digits as leadPhone, but not always - kept separate so a
    // lead reachable only on WhatsApp is not lost behind the calling number
    leadWhatsapp: {
      type: String,
      trim: true,
      default: '',
    },
    leadEmail: {
      type: String,
      trim: true,
      default: '',
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', 'Others', ''],
      default: '',
    },
    dob: {
      type: Date,
      default: null,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    // Legacy single-service field, kept so existing leads keep their value
    productType: {
      type: String,
      trim: true,
      default: '',
    },

    // Services the lead is interested in - drives proposal generation
    services: {
      type: [String],
      default: [],
    },
    // What the lead actually asked for, in their own words. Distinct from
    // `comments`, which is the sales team's own running notes.
    requirement: {
      type: String,
      trim: true,
      default: '',
    },
    potentialType: {
      type: String,
      trim: true,
      default: 'Medium Potential',
    },
    leadType: {
      type: String,
      trim: true,
      default: '',
    },
    leadSource: {
      type: String,
      trim: true,
      default: 'Web Enquiry',
    },
    comments: {
      type: String,
      trim: true,
      default: '',
    },
    logo: {
      type: String,
      trim: true,
      default: '',
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    companyPhone: {
      type: String,
      trim: true,
      default: '',
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    lastFollowupDate: {
      type: Date,
      default: Date.now,
    },
    salesPerson: {
      type: String,
      trim: true,
      default: 'Superadmin',
    },
    /*
      0 - Active
      1 - Inactive
      2 - Delete
      3 - New Lead
      4 - Spam Lead
      5 - Dead Lead
      6 - Customer
      7 - Followup Scheduled
      8 - Inactivate
      9 - Interested
      10 - Not Interested
    */
    status: {
      type: Number,
      default: 3, // 3: New Lead
    },
    category: {
      type: String,
      default: 'Lead',
    },
    spamReason: {
      type: String,
      trim: true,
      default: '',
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

// Auto-generate customLeadId (LED-01000/26) before saving if not present
leadSchema.pre('save', async function () {
  if (!this.customLeadId) {
    this.customLeadId = await nextSequentialId('Lead', 'customLeadId', 'LED');
  }
});

module.exports = mongoose.model('Lead', leadSchema);
