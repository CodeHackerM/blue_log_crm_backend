const mongoose = require('mongoose');

/*
  A Package is one buyable tier of a Service - Starter / Business / Premium.

    Service  ->  many Packages  ->  many linked Add-ons

  Packages used to live as an embedded array on Service. They were promoted to
  their own collection so add-ons can point at a specific tier, and so a quote
  can reference a package by id. scripts/migratePackages.js moves the embedded
  rows across, keeping their original _id - anything already holding a package
  id keeps working.

  The field list is deliberately wider than a minimal tier record: the proposal
  PDF prints billing cycles, recurring fees, delivery times and the
  "Recommended" flag, so those all live here rather than being lost.
*/

const PRICE_TYPES = ['fixed', 'starting_from'];
const BILLING_CYCLES = ['One Time', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'];
const RECURRING_CYCLES = ['', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'];

const packageSchema = new mongoose.Schema(
  {
    /*
      Owning service. Aliased as `serviceId` so either name works when reading
      or writing - the rest of the codebase names refs after the model.
    */
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Service is required'],
      index: true,
      alias: 'serviceId',
    },

    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },

    // ── Pricing ──
    price: {
      type: Number,
      required: [true, 'Package price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    /*
      'starting_from' means the figure is indicative - the quote screen and the
      proposal both flag that the final price depends on scope and add-ons.
    */
    priceType: {
      type: String,
      enum: PRICE_TYPES,
      default: 'fixed',
    },
    billingCycle: {
      type: String,
      enum: BILLING_CYCLES,
      default: 'One Time',
    },
    // Optional recurring charge running alongside a one-time build fee
    recurringPrice: {
      type: Number,
      min: [0, 'Recurring price cannot be negative'],
      default: 0,
    },
    recurringCycle: {
      type: String,
      enum: RECURRING_CYCLES,
      default: '',
    },

    // ── What the client gets ──
    // Bullet points shown to the client, e.g. "5 Pages", "1 Year Support"
    deliverables: {
      type: [String],
      default: [],
    },
    deliveryDays: {
      type: Number,
      min: [0, 'Delivery days cannot be negative'],
      default: 0,
    },
    // The "Target Reach" column in the proposal table, e.g. "Local / 5 keywords"
    targetReach: {
      type: String,
      trim: true,
      default: '',
    },

    // Highlights one tier as the recommended option
    isPopular: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Sort order within the service (lower shows first)
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// One tier name per service, so a quote can never be ambiguous
packageSchema.index({ service: 1, name: 1 }, { unique: true });

/*
  The proposal renderer and the seed scripts speak in `features`. That is the
  same list as `deliverables`, so it is exposed as a read/write alias rather
  than duplicated into a second field that could drift.
*/
packageSchema
  .virtual('features')
  .get(function () {
    return this.deliverables || [];
  })
  .set(function (value) {
    this.deliverables = Array.isArray(value) ? value : [];
  });

// Embedded packages used status 0 = Active; keep that readable for old callers
packageSchema.virtual('status').get(function () {
  return this.isActive ? 0 : 1;
});

packageSchema.set('toJSON', { virtuals: true });
packageSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Package', packageSchema);
module.exports.PRICE_TYPES = PRICE_TYPES;
module.exports.BILLING_CYCLES = BILLING_CYCLES;
module.exports.RECURRING_CYCLES = RECURRING_CYCLES;
