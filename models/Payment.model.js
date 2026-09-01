const mongoose = require('mongoose');
const { nextPairedId } = require('../utils/sequentialId');

/*
  A Payment is money actually received from a customer. Every payment gets an
  invoice number the moment it is recorded, and that number is what the
  generated invoice PDF is built from - so the PDF can always be re-issued
  identically, even years later.

  The customer's billing details are snapshotted onto the payment. An invoice
  must keep showing the address and GSTIN that were true on the day it was
  raised, not whatever the customer record says today.
*/

const PAYMENT_TYPES = ['Advance', 'Milestone', 'Balance', 'Full Payment', 'Other'];
const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'];

const paymentSchema = new mongoose.Schema(
  {
    paymentId: { type: String, unique: true, trim: true },
    invoiceNumber: { type: String, unique: true, trim: true },

    // ── Who paid ──
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required'],
    },
    customerName: { type: String, trim: true, default: '' },
    customerCode: { type: String, trim: true, default: '' },

    // Billing snapshot - frozen at the moment the invoice is raised
    billTo: {
      companyName: { type: String, trim: true, default: '' },
      contactName: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      gstNumber: { type: String, trim: true, default: '' },
    },

    // ── What it is for ──
    // Set when the payment settles a scheduled instalment from Manage Harvesting
    harvesting: { type: mongoose.Schema.Types.ObjectId, ref: 'Harvesting', default: null },
    milestoneName: { type: String, trim: true, default: '' },
    serviceName: { type: String, trim: true, default: '' },
    packageName: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },

    paymentType: { type: String, enum: PAYMENT_TYPES, default: 'Advance' },

    // ── Money ──
    /*
      The agreement value this payment is part of, snapshotted at the time.
      The invoice shows the project total and subtracts what has been paid
      from it, so it has to keep showing the figure that was contracted -
      not whatever the customer record is edited to later.
    */
    agreementTotal: { type: Number, min: 0, default: 0 },
    amount: { type: Number, min: 0, required: [true, 'Amount is required'] },
    taxPercent: { type: Number, min: 0, max: 100, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, default: 0 },

    mode: { type: String, enum: PAYMENT_MODES, default: 'UPI' },
    reference: { type: String, trim: true, default: '' },
    paidOn: { type: Date, default: Date.now },

    notes: { type: String, trim: true, default: '' },
    receivedBy: { type: String, trim: true, default: '' },

    /*
      The matching sub-document id inside Customer.payments. The customer
      record keeps its own embedded list (that is what drives the collected /
      outstanding figures on Manage Customers), so the two are kept in step
      and this id is how a Payment finds its twin to update or remove it.
    */
    customerPaymentId: { type: mongoose.Schema.Types.ObjectId, default: null },

    invoiceGeneratedAt: { type: Date, default: null },

    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Cancelled, 2 = Deleted
      default: 0,
    },
  },
  { timestamps: true }
);

paymentSchema.set('toJSON', { virtuals: true });
paymentSchema.set('toObject', { virtuals: true });

// Tax and grand total are always derived - never trusted from the client
paymentSchema.methods.recalculateTotals = function () {
  const base = Number(this.amount) || 0;
  const percent = Number(this.taxPercent) || 0;
  this.taxAmount = Math.round(((base * percent) / 100) * 100) / 100;
  this.totalAmount = Math.round((base + this.taxAmount) * 100) / 100;
};

paymentSchema.pre('validate', function () {
  this.recalculateTotals();
});

// A payment and the invoice raised for it carry the same running number
paymentSchema.pre('save', async function () {
  if (!this.paymentId || !this.invoiceNumber) {
    const { id, sibling } = await nextPairedId('Payment', 'paymentId', 'PAY', 'INV');
    if (!this.paymentId) this.paymentId = id;
    if (!this.invoiceNumber) this.invoiceNumber = sibling;
  }
});

module.exports = mongoose.model('Payment', paymentSchema);
module.exports.PAYMENT_TYPES = PAYMENT_TYPES;
module.exports.PAYMENT_MODES = PAYMENT_MODES;
