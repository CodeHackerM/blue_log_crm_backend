const mongoose = require('mongoose');

/* Previous employment - repeatable on the staff form */
const experienceSchema = new mongoose.Schema(
  {
    companyName: { type: String, trim: true, default: '' },
    designation: { type: String, trim: true, default: '' },
    fromDate: { type: Date, default: null },
    toDate: { type: Date, default: null },
    // Kept alongside the dates so hand-entered totals survive missing dates
    years: { type: Number, min: 0, default: 0 },
    lastSalary: { type: Number, min: 0, default: 0 },
    reasonForLeaving: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

/* Qualifications - repeatable on the staff form */
const educationSchema = new mongoose.Schema(
  {
    qualification: { type: String, trim: true, default: '' },
    institution: { type: String, trim: true, default: '' },
    yearOfPassing: { type: String, trim: true, default: '' },
    percentage: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

/* Uploaded proofs, stored as data URLs like the logo in General Settings */
const documentSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    type: { type: String, trim: true, default: '' },
    file: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const staffSchema = new mongoose.Schema(
  {
    // Auto-generated, e.g. STF-00001/26
    staffId: {
      type: String,
      unique: true,
      trim: true,
    },

    // ── Personal ──
    name: {
      type: String,
      required: [true, 'Staff name is required'],
      trim: true,
    },
    photo: {
      type: String,
      default: '',
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', ''],
      default: '',
    },
    dob: { type: Date, default: null },
    bloodGroup: { type: String, trim: true, default: '' },
    maritalStatus: {
      type: String,
      enum: ['Single', 'Married', 'Other', ''],
      default: '',
    },

    // ── Contact ──
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    altPhone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
    emergencyContactName: { type: String, trim: true, default: '' },
    emergencyContactRelation: { type: String, trim: true, default: '' },
    emergencyContactPhone: { type: String, trim: true, default: '' },

    // ── Employment ──
    // Free text so these stay in step with HR Settings without hard refs
    department: { type: String, trim: true, default: '' },
    designation: { type: String, trim: true, default: '' },
    employmentType: { type: String, trim: true, default: '' },
    dateOfJoining: { type: Date, default: Date.now },
    // Only meaningful for contract / probation types
    contractEndDate: { type: Date, default: null },
    reportingTo: { type: String, trim: true, default: '' },
    workLocation: { type: String, trim: true, default: '' },

    // ── Pay ──
    salaryGrade: { type: String, trim: true, default: '' },
    // Snapshot at the time of assignment so later grade edits do not silently
    // rewrite what an existing staff member was hired on
    basicPay: { type: Number, min: 0, default: 0 },
    grossPay: { type: Number, min: 0, default: 0 },

    // ── Bank ──
    bankName: { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' },
    ifscCode: { type: String, trim: true, uppercase: true, default: '' },
    panNumber: { type: String, trim: true, uppercase: true, default: '' },
    aadharNumber: { type: String, trim: true, default: '' },

    // ── Repeatable sections ──
    experiences: { type: [experienceSchema], default: [] },
    educations: { type: [educationSchema], default: [] },
    documents: { type: [documentSchema], default: [] },

    notes: { type: String, trim: true, default: '' },

    /*
      0 - Active
      1 - Inactive (on hold, not exited)
      2 - Deleted (soft delete)
      3 - Exited
    */
    status: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
    },

    // ── Exit ──
    hasExited: { type: Boolean, default: false },
    exitType: {
      type: String,
      enum: ['', 'Resigned', 'Terminated', 'Absconded', 'Retired', 'Contract Ended'],
      default: '',
    },
    exitDate: { type: Date, default: null },
    lastWorkingDate: { type: Date, default: null },
    exitReason: { type: String, trim: true, default: '' },
    noticePeriodServed: { type: Boolean, default: false },
    settlementAmount: { type: Number, min: 0, default: 0 },
    // Whether the company would take them back
    rehireEligible: { type: Boolean, default: true },

    // Audit trail of contract renewals
    renewalHistory: {
      type: [
        {
          renewedOn: { type: Date, default: Date.now },
          previousEndDate: { type: Date, default: null },
          newEndDate: { type: Date, default: null },
          note: { type: String, trim: true, default: '' },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

// Total prior experience in years, summed from the experience rows
staffSchema.virtual('totalExperience').get(function () {
  return (this.experiences || []).reduce((sum, e) => sum + (e.years || 0), 0);
});

// Completed years with the company
staffSchema.virtual('tenureYears').get(function () {
  if (!this.dateOfJoining) return 0;
  const end = this.hasExited && this.lastWorkingDate ? new Date(this.lastWorkingDate) : new Date();
  const ms = end - new Date(this.dateOfJoining);
  if (ms < 0) return 0;
  return Math.floor(ms / (365.25 * 24 * 60 * 60 * 1000));
});

staffSchema.set('toJSON', { virtuals: true });
staffSchema.set('toObject', { virtuals: true });

// Auto-generate staffId (STF-00001/26) on first save
staffSchema.pre('save', async function () {
  if (!this.staffId) {
    const yearSuffix = String(new Date().getFullYear()).slice(-2);
    const regexPattern = new RegExp(`^STF-\\d{5}/${yearSuffix}$`);
    const countCurrentYear = await mongoose.model('Staff').countDocuments({
      staffId: { $regex: regexPattern },
    });
    this.staffId = `STF-${String(countCurrentYear + 1).padStart(5, '0')}/${yearSuffix}`;
  }
});

module.exports = mongoose.model('Staff', staffSchema);
