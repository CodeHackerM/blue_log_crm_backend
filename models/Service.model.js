const mongoose = require('mongoose');

/*
  A Service is something Blue Log sells (Website Development, CRM, SEO, ...).
  Each Service owns one or more Packages - the tiers a client actually buys
  (Starter / Business / Premium), each with its own price and feature list.
*/

/*
  Packages used to be embedded here. They now live in their own collection
  (models/Package.model.js) so add-ons and quotes can reference a tier by id.
  Service is still the parent - see scripts/migratePackages.js for the move.
*/

/* A titled bullet: "Data-Driven Strategy — Every recommendation is backed by..." */
const titledPointSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/* One row of the "Scope of Work & Deliverables" table */
const phaseSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    activities: { type: [String], default: [] },
    deliverables: { type: [String], default: [] },
  },
  { _id: false }
);

/* A titled block of bullets: the numbered "Core Features & Capabilities" cards */
const groupSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    items: { type: [String], default: [] },
  },
  { _id: false }
);

/* One row of the project timeline */
const timelineSchema = new mongoose.Schema(
  {
    stage: { type: String, trim: true, default: '' },
    duration: { type: String, trim: true, default: '' },
    milestones: { type: [String], default: [] },
  },
  { _id: false }
);

/* One row of the payment schedule */
const milestoneSchema = new mongoose.Schema(
  {
    stage: { type: String, trim: true, default: '' },
    percentage: { type: String, trim: true, default: '' },
    trigger: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/* One row of the "How We Measure Success" table */
const metricSchema = new mongoose.Schema(
  {
    metric: { type: String, trim: true, default: '' },
    target: { type: String, trim: true, default: '' },
    measuredBy: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/* One member of the delivery team shown under "Your Team" */
const teamSchema = new mongoose.Schema(
  {
    role: { type: String, trim: true, default: '' },
    focus: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/* A proof point: what the client had, what we did, what changed */
const caseStudySchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    industry: { type: String, trim: true, default: '' },
    challenge: { type: String, trim: true, default: '' },
    solution: { type: String, trim: true, default: '' },
    result: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/* One question the client usually asks before signing */
const faqSchema = new mongoose.Schema(
  {
    question: { type: String, trim: true, default: '' },
    answer: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/* A chargeable extra that sits outside the package price */
const addOnSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    price: { type: Number, min: 0, default: 0 },
    unit: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

/*
  Everything the generated client proposal needs beyond the packages.
  Section names follow the reference quotation documents so the rendered
  PDF matches them one to one.
*/
const proposalSchema = new mongoose.Schema(
  {
    // Headline under "Business Proposal", e.g. "Search Engine Optimization (SEO)"
    headline: { type: String, trim: true, default: '' },
    // Section 1
    executiveSummary: { type: [String], default: [] },
    // Section 2
    whyChooseUs: { type: [titledPointSchema], default: [] },
    // Section 3
    aboutText: { type: String, trim: true, default: '' },
    // Headline numbers about the company: "8+ Years", "120+ Projects"
    companyFacts: { type: [titledPointSchema], default: [] },
    corePrinciples: { type: [titledPointSchema], default: [] },
    industries: { type: String, trim: true, default: '' },
    capabilities: { type: [String], default: [] },
    // What the engagement sets out to achieve
    keyObjectives: { type: [String], default: [] },
    // The numbered capability cards - the bulk of a detailed proposal
    featureGroups: { type: [groupSchema], default: [] },
    // How we work - the methodology behind the phases
    approach: { type: [titledPointSchema], default: [] },
    // Section 4
    phases: { type: [phaseSchema], default: [] },
    // Who the client works with day to day
    team: { type: [teamSchema], default: [] },
    // The KPIs the engagement is judged on
    successMetrics: { type: [metricSchema], default: [] },
    // Stack / platform detail, grouped
    technicalSpecs: { type: [groupSchema], default: [] },
    // What the client receives at handover
    deliverables: { type: [String], default: [] },
    // Schedule and payment split
    timeline: { type: [timelineSchema], default: [] },
    paymentMilestones: { type: [milestoneSchema], default: [] },
    // Section 5 intro line above the package table
    packagesIntro: { type: String, trim: true, default: '' },
    // Chargeable extras quoted alongside the packages
    addOns: { type: [addOnSchema], default: [] },
    // What happens after handover
    supportPlan: { type: [titledPointSchema], default: [] },
    // Proof points and the questions clients ask before signing
    caseStudies: { type: [caseStudySchema], default: [] },
    faqs: { type: [faqSchema], default: [] },
    // What we are taking for granted, and what the price does not cover
    assumptions: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    // Section 6
    termsAndConditions: { type: [titledPointSchema], default: [] },
    // Line printed above the signature block on the acceptance page
    acceptanceNote: { type: String, trim: true, default: '' },
    // How long the quoted pricing stands
    validityDays: { type: Number, min: 1, default: 30 },
  },
  { _id: false }
);

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
    },
    // Short code used on quotes / lead records, e.g. WEB, CRM, SEO
    code: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    // Free text so it stays in step with Settings -> Service Category
    category: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Sales-facing summary of what the service delivers
    highlights: {
      type: [String],
      default: [],
    },
    // Client-facing proposal content for this service
    proposal: {
      type: proposalSchema,
      default: () => ({}),
    },
    // Sort order in listings (lower shows first)
    displayOrder: {
      type: Number,
      default: 0,
    },
    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Inactive, 2 = Deleted (soft delete)
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

/*
  Packages are a separate collection now, so a bare Service document cannot
  answer these on its own. The service controller attaches the packages and
  recomputes all three - these definitions are the empty-handed fallback, and
  keep the fields present on any response that skips the join.
*/
serviceSchema.virtual('packageCount').get(function () {
  return 0;
});

serviceSchema.virtual('startingPrice').get(function () {
  return null;
});

// A proposal also needs at least one active package, which the controller checks
serviceSchema.virtual('proposalReady').get(function () {
  return false;
});

serviceSchema.set('toJSON', { virtuals: true });
serviceSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Service', serviceSchema);
