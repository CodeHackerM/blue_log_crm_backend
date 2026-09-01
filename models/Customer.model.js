const mongoose = require('mongoose');
const { nextPairedId } = require('../utils/sequentialId');
const crypto = require('crypto');

/*
  A Customer is created by converting a Lead. The record is read-only in the
  CRM UI - everything on it is set at conversion time or by the customer
  signing the agreement.
*/

const paymentSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: '' },
    amount: { type: Number, min: 0, default: 0 },
    mode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other', ''],
      default: '',
    },
    reference: { type: String, trim: true, default: '' },
    paidOn: { type: Date, default: Date.now },
  },
  { _id: true }
);

const customerSchema = new mongoose.Schema(
  {
    customerId: { type: String, unique: true, trim: true },

    // Where this customer came from
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    customLeadId: { type: String, trim: true, default: '' },

    // ── Customer details, snapshotted from the lead at conversion ──
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    companyName: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    gstNumber: { type: String, trim: true, uppercase: true, default: '' },

    // ── What they bought ──
    serviceName: { type: String, trim: true, default: '' },
    packageName: { type: String, trim: true, default: '' },
    scopeSummary: { type: String, trim: true, default: '' },

    /*
      The priced breakdown behind totalAmount, frozen at conversion. Without
      this the agreement can only state a lump sum, and a customer who bought
      three add-ons has no way to see what each of them cost.
    */
    packagePrice: { type: Number, min: 0, default: 0 },
    lineItems: {
      type: [
        {
          name: { type: String, trim: true, default: '' },
          unitPrice: { type: Number, min: 0, default: 0 },
          unitLabel: { type: String, trim: true, default: '' },
          quantity: { type: Number, min: 0, default: 1 },
          lineTotal: { type: Number, min: 0, default: 0 },
          _id: false,
        },
      ],
      default: [],
    },

    // ── Money ──
    /*
      grossAmount is what was quoted, totalAmount is what is actually owed
      after any coupon. With no coupon the two are equal, which is what every
      customer created before coupons existed looks like.
    */
    grossAmount: { type: Number, min: 0, default: 0 },
    coupon: {
      couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
      code: { type: String, trim: true, uppercase: true, default: '' },
      discountAmount: { type: Number, min: 0, default: 0 },
    },
    totalAmount: { type: Number, min: 0, default: 0 },
    advancePercent: { type: Number, min: 0, max: 100, default: 50 },
    advanceAmount: { type: Number, min: 0, default: 0 },
    payments: { type: [paymentSchema], default: [] },

    // ── Agreement & e-signature ──
    agreementNumber: { type: String, trim: true, default: '' },
    /*
      Random, unguessable token used in the public signing URL. It is the only
      credential on that route, so it is generated with crypto and never
      derived from the customer id.
    */
    agreementToken: { type: String, default: '', index: true },
    agreementStatus: {
      type: String,
      enum: ['Draft', 'Sent', 'Signed', 'Expired', 'Cancelled'],
      default: 'Draft',
    },
    agreementSentAt: { type: Date, default: null },
    agreementExpiresAt: { type: Date, default: null },
    agreementSignedAt: { type: Date, default: null },
    // Data URL of the drawn signature
    signatureImage: { type: String, default: '' },
    signerName: { type: String, trim: true, default: '' },
    signerIp: { type: String, trim: true, default: '' },
    signerAgreed: { type: Boolean, default: false },

    convertedOn: { type: Date, default: Date.now },
    convertedBy: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },

    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Inactive, 2 = Deleted
      default: 0,
    },
  },
  { timestamps: true }
);

// Amount still owed after recorded payments
customerSchema.virtual('paidAmount').get(function () {
  return (this.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
});

customerSchema.virtual('balanceAmount').get(function () {
  return Math.max((this.totalAmount || 0) - this.paidAmount, 0);
});

customerSchema.virtual('paymentStatus').get(function () {
  const paid = this.paidAmount;
  if (paid <= 0) return 'Unpaid';
  if (paid >= (this.totalAmount || 0)) return 'Fully Paid';
  if (paid >= (this.advanceAmount || 0)) return 'Advance Paid';
  return 'Part Paid';
});

// A link is only usable while it is Sent and still inside its window
customerSchema.virtual('isAgreementLinkLive').get(function () {
  if (this.agreementStatus !== 'Sent') return false;
  if (!this.agreementExpiresAt) return false;
  return new Date(this.agreementExpiresAt) > new Date();
});

customerSchema.set('toJSON', { virtuals: true });
customerSchema.set('toObject', { virtuals: true });

// Auto-generate customerId (CUS-01000/26) and its matching agreement number
customerSchema.pre('save', async function () {
  if (!this.customerId) {
    const { id, sibling } = await nextPairedId('Customer', 'customerId', 'CUS', 'AGR');
    this.customerId = id;
    if (!this.agreementNumber) {
      this.agreementNumber = sibling;
    }
  }
});

// Issue a fresh signing token and expiry window
customerSchema.methods.issueAgreementLink = function (validDays = 30) {
  this.agreementToken = crypto.randomBytes(32).toString('hex');
  this.agreementStatus = 'Sent';
  this.agreementSentAt = new Date();
  this.agreementExpiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);
  return this.agreementToken;
};

module.exports = mongoose.model('Customer', customerSchema);
