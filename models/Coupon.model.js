const mongoose = require('mongoose');
const { nextSequentialId } = require('../utils/sequentialId');

/*
  A discount coupon issued against a lead or a quote.

  Coupons are create-and-delete only: once a code is out in the world, editing
  its value or its limits would silently change the deal someone was already
  offered. To change the terms you issue a new coupon and delete the old one.

  Every redemption is appended to `usages`, which is what the Usage History
  screen reads - so there is always an answer to "where was this used".
*/

const DISCOUNT_TYPES = ['Rupee', 'Percentage'];
const DURATION_UNITS = ['Days', 'Weeks', 'Months', 'Years'];

const DURATION_IN_DAYS = { Days: 1, Weeks: 7, Months: 30, Years: 365 };

const usageSchema = new mongoose.Schema(
  {
    // What the coupon was applied to. Kept loose so it can cover leads,
    // quotes or customers as the module gets wired in.
    appliedToType: { type: String, trim: true, default: '' },
    appliedToId: { type: mongoose.Schema.Types.ObjectId, default: null },
    appliedToLabel: { type: String, trim: true, default: '' },

    // Frozen at redemption - the coupon's terms could be deleted later
    orderAmount: { type: Number, min: 0, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    finalAmount: { type: Number, min: 0, default: 0 },

    usedByName: { type: String, trim: true, default: '' },
    usedOn: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const couponSchema = new mongoose.Schema(
  {
    couponId: { type: String, unique: true, trim: true },

    name: {
      type: String,
      required: [true, 'Coupon name is required'],
      trim: true,
    },

    // ── What it takes off ──
    discountType: { type: String, enum: DISCOUNT_TYPES, default: 'Rupee' },
    discountValue: {
      type: Number,
      required: [true, 'Coupon value is required'],
      min: [0, 'Value cannot be negative'],
    },

    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      trim: true,
      uppercase: true,
      unique: true,
    },

    // ── How many times ──
    isUnlimited: { type: Boolean, default: false },
    maxUsageCount: { type: Number, min: 0, default: 0 },
    usedCount: { type: Number, min: 0, default: 0 },

    // ── How long ──
    noExpiry: { type: Boolean, default: false },
    durationValue: { type: Number, min: 0, default: 0 },
    durationUnit: { type: String, enum: DURATION_UNITS, default: 'Days' },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },

    // Public coupons can be advertised; private ones are handed out directly
    isPublic: { type: Boolean, default: false },

    isActive: { type: Boolean, default: true },

    usages: { type: [usageSchema], default: [] },

    createdByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

/* ── Derived state ── */

couponSchema.virtual('isExpired').get(function () {
  if (this.noExpiry || !this.endDate) return false;
  return new Date(this.endDate) < new Date();
});

// null means unlimited, which is not the same as "none left"
couponSchema.virtual('remainingUses').get(function () {
  if (this.isUnlimited) return null;
  return Math.max((this.maxUsageCount || 0) - (this.usedCount || 0), 0);
});

couponSchema.virtual('isExhausted').get(function () {
  return !this.isUnlimited && this.remainingUses <= 0;
});

// The single question every caller actually asks
couponSchema.virtual('isRedeemable').get(function () {
  return Boolean(this.isActive) && !this.isExpired && !this.isExhausted;
});

// What the status column shows - the first reason it cannot be used
couponSchema.virtual('state').get(function () {
  if (!this.isActive) return 'Inactive';
  if (this.isExpired) return 'Expired';
  if (this.isExhausted) return 'Exhausted';
  return 'Active';
});

couponSchema.set('toJSON', { virtuals: true });
couponSchema.set('toObject', { virtuals: true });

/*
  The end date is derived from the duration rather than typed, which is what
  the create form shows back to the user before they commit.
*/
couponSchema.statics.resolveEndDate = function ({
  noExpiry,
  durationValue,
  durationUnit,
  startDate,
}) {
  if (noExpiry) return null;
  const value = Number(durationValue) || 0;
  if (value <= 0) return null;

  const from = startDate ? new Date(startDate) : new Date();
  const days = value * (DURATION_IN_DAYS[durationUnit] || 1);
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
};

// What this coupon takes off a given amount, never more than the amount itself
couponSchema.methods.discountFor = function (orderAmount) {
  const amount = Number(orderAmount) || 0;
  const raw =
    this.discountType === 'Percentage'
      ? (amount * (this.discountValue || 0)) / 100
      : this.discountValue || 0;

  const discount = Math.min(Math.round(raw * 100) / 100, amount);
  return {
    orderAmount: amount,
    discountAmount: discount,
    finalAmount: Math.round((amount - discount) * 100) / 100,
  };
};

couponSchema.pre('save', async function () {
  if (!this.couponId) {
    this.couponId = await nextSequentialId('Coupon', 'couponId', 'CPN');
  }
});

module.exports = mongoose.model('Coupon', couponSchema);
module.exports.DISCOUNT_TYPES = DISCOUNT_TYPES;
module.exports.DURATION_UNITS = DURATION_UNITS;
