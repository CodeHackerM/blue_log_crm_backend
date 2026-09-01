const mongoose = require('mongoose');
const { nextSequentialId } = require('../utils/sequentialId');
const crypto = require('crypto');

/*
  A Proposal is generated for a Lead from one or more Services. The service
  content is SNAPSHOTTED at generation time, so editing a service later never
  rewrites a proposal that has already gone out to a client.
*/

const snapshotPackageSchema = new mongoose.Schema(
  {
    name: String,
    targetReach: String,
    features: [String],
    description: String,
    price: Number,
    billingCycle: String,
    recurringPrice: Number,
    recurringCycle: String,
    deliveryDays: Number,
    isPopular: Boolean,
  },
  { _id: false }
);

const snapshotServiceSchema = new mongoose.Schema(
  {
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
    name: String,
    headline: String,
    executiveSummary: [String],
    whyChooseUs: [{ title: String, description: String, _id: false }],
    aboutText: String,
    companyFacts: [{ title: String, description: String, _id: false }],
    corePrinciples: [{ title: String, description: String, _id: false }],
    industries: String,
    capabilities: [String],
    keyObjectives: [String],
    featureGroups: [{ title: String, items: [String], _id: false }],
    approach: [{ title: String, description: String, _id: false }],
    phases: [{ name: String, activities: [String], deliverables: [String], _id: false }],
    team: [{ role: String, focus: String, _id: false }],
    successMetrics: [{ metric: String, target: String, measuredBy: String, _id: false }],
    technicalSpecs: [{ title: String, items: [String], _id: false }],
    deliverables: [String],
    timeline: [{ stage: String, duration: String, milestones: [String], _id: false }],
    paymentMilestones: [{ stage: String, percentage: String, trigger: String, _id: false }],
    packagesIntro: String,
    packages: [snapshotPackageSchema],
    addOns: [{ name: String, price: Number, unit: String, description: String, _id: false }],
    supportPlan: [{ title: String, description: String, _id: false }],
    caseStudies: [
      { title: String, industry: String, challenge: String, solution: String, result: String, _id: false },
    ],
    faqs: [{ question: String, answer: String, _id: false }],
    assumptions: [String],
    exclusions: [String],
    termsAndConditions: [{ title: String, description: String, _id: false }],
    acceptanceNote: String,
  },
  { _id: false }
);

const proposalSchema = new mongoose.Schema(
  {
    proposalId: { type: String, unique: true, trim: true },

    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    customLeadId: { type: String, trim: true, default: '' },
    // "Prepared for" on the cover
    preparedFor: { type: String, required: true, trim: true },
    contactPhone: { type: String, trim: true, default: '' },
    contactEmail: { type: String, trim: true, default: '' },

    services: { type: [snapshotServiceSchema], default: [] },

    // Public share link, same pattern as the agreement
    token: { type: String, default: '', index: true },
    expiresAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    viewedAt: { type: Date, default: null },
    viewCount: { type: Number, default: 0 },

    proposalStatus: {
      type: String,
      enum: ['Draft', 'Sent', 'Viewed', 'Accepted', 'Expired'],
      default: 'Draft',
    },

    createdBy: { type: String, trim: true, default: '' },
    status: { type: Number, enum: [0, 1, 2], default: 0 },
  },
  { timestamps: true }
);

// Lowest price across every quoted package, for the listing
proposalSchema.virtual('startingPrice').get(function () {
  const prices = (this.services || []).flatMap((s) => (s.packages || []).map((p) => p.price || 0));
  return prices.length ? Math.min(...prices) : 0;
});

proposalSchema.virtual('serviceNames').get(function () {
  return (this.services || []).map((s) => s.name).filter(Boolean);
});

proposalSchema.virtual('isLinkLive').get(function () {
  if (!this.token || !this.expiresAt) return false;
  return new Date(this.expiresAt) > new Date();
});

proposalSchema.set('toJSON', { virtuals: true });
proposalSchema.set('toObject', { virtuals: true });

proposalSchema.methods.issueLink = function (validDays = 30) {
  this.token = crypto.randomBytes(32).toString('hex');
  this.proposalStatus = 'Sent';
  this.sentAt = new Date();
  this.expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);
  return this.token;
};

proposalSchema.pre('save', async function () {
  if (!this.proposalId) {
    this.proposalId = await nextSequentialId('Proposal', 'proposalId', 'PRP');
  }
});

module.exports = mongoose.model('Proposal', proposalSchema);
