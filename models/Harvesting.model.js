const mongoose = require('mongoose');
const { nextSequentialId } = require('../utils/sequentialId');

/*
  A Harvesting entry is one planned instalment on a customer's payment
  schedule - "40% on design sign-off, due 12 Sep". It says what the business
  expects to collect and when.

  Manage Payment collects *against* these milestones: recording a payment
  linked to a milestone rolls its collectedAmount forward, and the stage moves

    Pending -> Partially Collected -> Collected
       |
       +-> Overdue   (past dueDate with money still outstanding)

  Overdue is derived on read, never stored, so a schedule cannot go stale.
*/

const MILESTONE_TYPES = ['Advance', 'Milestone', 'Balance', 'Full Payment', 'Other'];
const HARVESTING_STAGES = ['Pending', 'Partially Collected', 'Collected', 'Cancelled'];

const harvestingSchema = new mongoose.Schema(
  {
    harvestingId: { type: String, unique: true, trim: true },

    // ── Who owes it ──
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required'],
    },
    customerName: { type: String, trim: true, default: '' },
    customerCode: { type: String, trim: true, default: '' },
    companyName: { type: String, trim: true, default: '' },
    serviceName: { type: String, trim: true, default: '' },

    // ── The instalment ──
    milestoneName: {
      type: String,
      required: [true, 'Milestone name is required'],
      trim: true,
    },
    milestoneType: { type: String, enum: MILESTONE_TYPES, default: 'Milestone' },
    // Ordering on the schedule; 1 is the first instalment due
    sequence: { type: Number, min: 1, default: 1 },
    percent: { type: Number, min: 0, max: 100, default: 0 },
    expectedAmount: { type: Number, min: 0, default: 0 },
    dueDate: { type: Date, default: null },

    // Rolled forward from the payments recorded against this milestone
    collectedAmount: { type: Number, min: 0, default: 0 },

    stage: { type: String, enum: HARVESTING_STAGES, default: 'Pending' },

    notes: { type: String, trim: true, default: '' },
    createdByName: { type: String, trim: true, default: '' },

    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Archived, 2 = Deleted
      default: 0,
    },
  },
  { timestamps: true }
);

harvestingSchema.virtual('pendingAmount').get(function () {
  return Math.max((this.expectedAmount || 0) - (this.collectedAmount || 0), 0);
});

/*
  Compared by calendar day, not by timestamp - a milestone due today is due,
  not late, however many hours ago the due date was stamped.
  Nothing left to collect means the stage never reads as overdue either.
*/
harvestingSchema.virtual('isOverdue').get(function () {
  if (this.stage === 'Collected' || this.stage === 'Cancelled') return false;
  if (!this.dueDate) return false;
  const atMidnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return atMidnight(new Date(this.dueDate)) < atMidnight(new Date()) && this.pendingAmount > 0;
});

// What the UI shows - the stored stage, plus the derived Overdue state
harvestingSchema.virtual('displayStage').get(function () {
  return this.isOverdue ? 'Overdue' : this.stage;
});

harvestingSchema.virtual('daysToDue').get(function () {
  if (!this.dueDate || ['Collected', 'Cancelled'].includes(this.stage)) return null;
  const atMidnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((atMidnight(new Date(this.dueDate)) - atMidnight(new Date())) / 86400000);
});

harvestingSchema.set('toJSON', { virtuals: true });
harvestingSchema.set('toObject', { virtuals: true });

// Keep the stage honest whenever collectedAmount moves
harvestingSchema.methods.refreshStage = function () {
  if (this.stage === 'Cancelled') return;
  const collected = this.collectedAmount || 0;
  const expected = this.expectedAmount || 0;
  if (collected <= 0) this.stage = 'Pending';
  else if (collected >= expected) this.stage = 'Collected';
  else this.stage = 'Partially Collected';
};

harvestingSchema.pre('save', async function () {
  if (!this.harvestingId) {
    this.harvestingId = await nextSequentialId('Harvesting', 'harvestingId', 'HRV');
  }
});

module.exports = mongoose.model('Harvesting', harvestingSchema);
module.exports.MILESTONE_TYPES = MILESTONE_TYPES;
module.exports.HARVESTING_STAGES = HARVESTING_STAGES;
