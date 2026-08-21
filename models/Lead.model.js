const mongoose = require('mongoose');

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
    productType: {
      type: String,
      trim: true,
      default: 'Website - 1',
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

// Auto-generate customLeadId (LED-00001/26) before saving if not present
leadSchema.pre('save', async function () {
  if (!this.customLeadId) {
    const currentYear = new Date().getFullYear();
    const yearSuffix = String(currentYear).slice(-2); // e.g. '26'
    
    // Find highest existing customLeadId for the current year
    const regexPattern = new RegExp(`^LED-\\d{5}/${yearSuffix}$`);
    const countCurrentYear = await mongoose.model('Lead').countDocuments({
      customLeadId: { $regex: regexPattern }
    });

    const nextSeq = countCurrentYear + 1;
    this.customLeadId = `LED-${String(nextSeq).padStart(5, '0')}/${yearSuffix}`;
  }
});

module.exports = mongoose.model('Lead', leadSchema);
