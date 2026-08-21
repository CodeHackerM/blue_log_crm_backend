const mongoose = require('mongoose');

/*
  A Project is the work owed to a Customer after conversion. It carries the
  delivery lifecycle the business actually runs:

    Not Started -> In Progress -> Completed -> Delivered
                        ^             |
                        +-- Revision <+

  Tasks hang off a Project and are what staff actually get assigned.
*/

const revisionSchema = new mongoose.Schema(
  {
    reason: { type: String, trim: true, default: '' },
    requestedBy: { type: String, trim: true, default: '' },
    requestedOn: { type: Date, default: Date.now },
    resolvedOn: { type: Date, default: null },
  },
  { _id: true }
);

const PROJECT_STAGES = [
  'Not Started',
  'In Progress',
  'Completed',
  'Revision',
  'Delivered',
  'On Hold',
  'Cancelled',
];

const projectSchema = new mongoose.Schema(
  {
    projectId: { type: String, unique: true, trim: true },

    // ── Who it is for ──
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    customerName: { type: String, trim: true, default: '' },
    customerCode: { type: String, trim: true, default: '' },

    // ── What is being built ──
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
    },
    description: { type: String, trim: true, default: '' },
    serviceName: { type: String, trim: true, default: '' },
    packageName: { type: String, trim: true, default: '' },

    // ── Who is doing it ──
    projectLead: { type: String, trim: true, default: '' },
    teamMembers: { type: [String], default: [] },

    // ── Dates ──
    startDate: { type: Date, default: null },
    dueDate: { type: Date, default: null },
    completedOn: { type: Date, default: null },
    deliveredOn: { type: Date, default: null },

    stage: {
      type: String,
      enum: PROJECT_STAGES,
      default: 'Not Started',
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
    },

    revisions: { type: [revisionSchema], default: [] },

    deliveryNote: { type: String, trim: true, default: '' },
    deliveryLink: { type: String, trim: true, default: '' },

    // Denormalised task counters, refreshed whenever a task changes
    taskStats: {
      total: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
    },

    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Archived, 2 = Deleted
      default: 0,
    },
  },
  { timestamps: true }
);

projectSchema.virtual('progressPercent').get(function () {
  const total = this.taskStats?.total || 0;
  if (total === 0) return this.stage === 'Delivered' ? 100 : 0;
  return Math.round(((this.taskStats.completed || 0) / total) * 100);
});

projectSchema.virtual('revisionCount').get(function () {
  return (this.revisions || []).length;
});

// Negative = overdue. Null when there is no due date or it is already done.
projectSchema.virtual('daysToDue').get(function () {
  if (!this.dueDate || ['Delivered', 'Cancelled'].includes(this.stage)) return null;
  const atMidnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((atMidnight(new Date(this.dueDate)) - atMidnight(new Date())) / 86400000);
});

projectSchema.set('toJSON', { virtuals: true });
projectSchema.set('toObject', { virtuals: true });

projectSchema.pre('save', async function () {
  if (!this.projectId) {
    const yearSuffix = String(new Date().getFullYear()).slice(-2);
    const pattern = new RegExp(`^PRJ-\\d{5}/${yearSuffix}$`);
    const count = await mongoose.model('Project').countDocuments({ projectId: { $regex: pattern } });
    this.projectId = `PRJ-${String(count + 1).padStart(5, '0')}/${yearSuffix}`;
  }
});

module.exports = mongoose.model('Project', projectSchema);
module.exports.PROJECT_STAGES = PROJECT_STAGES;
