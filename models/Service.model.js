const mongoose = require('mongoose');

/*
  A Service is something Blue Log sells (Website Development, CRM, SEO, ...).
  Each Service owns one or more Packages - the tiers a client actually buys
  (Starter / Business / Premium), each with its own price and feature list.
*/

const packageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Package price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    // What the client pays on top of / instead of the one-time price
    billingCycle: {
      type: String,
      enum: ['One Time', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'],
      default: 'One Time',
    },
    // Optional recurring charge that runs alongside a one-time build fee
    recurringPrice: {
      type: Number,
      min: [0, 'Recurring price cannot be negative'],
      default: 0,
    },
    recurringCycle: {
      type: String,
      enum: ['', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'],
      default: '',
    },
    deliveryDays: {
      type: Number,
      min: [0, 'Delivery days cannot be negative'],
      default: 0,
    },
    // Bullet points shown to the client, e.g. "5 Pages", "1 Year Support"
    features: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Highlights one tier as the recommended option
    isPopular: {
      type: Boolean,
      default: false,
    },
    status: {
      type: Number,
      enum: [0, 1], // 0 = Active, 1 = Inactive
      default: 0,
    },
  },
  { _id: true, timestamps: false }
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
    packages: {
      type: [packageSchema],
      default: [],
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

// Convenience fields for list views - cheapest package and how many tiers exist
serviceSchema.virtual('packageCount').get(function () {
  return (this.packages || []).filter((p) => p.status === 0).length;
});

serviceSchema.virtual('startingPrice').get(function () {
  const active = (this.packages || []).filter((p) => p.status === 0);
  if (active.length === 0) return null;
  return Math.min(...active.map((p) => p.price || 0));
});

serviceSchema.set('toJSON', { virtuals: true });
serviceSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Service', serviceSchema);
