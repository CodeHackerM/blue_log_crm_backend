const mongoose = require('mongoose');

/*
  A Task is a unit of work under a Project, assigned to a staff member.
  Its lifecycle mirrors the project one so a revision at either level is
  expressed the same way:

    To Do -> In Progress -> Completed -> Approved
                  ^              |
                  +-- Revision <-+
*/

const TASK_STATUSES = ['To Do', 'In Progress', 'Completed', 'Revision', 'Approved'];

const revisionNoteSchema = new mongoose.Schema(
  {
    note: { type: String, trim: true, default: '' },
    raisedBy: { type: String, trim: true, default: '' },
    raisedOn: { type: Date, default: Date.now },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    taskId: { type: String, unique: true, trim: true },

    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    projectTitle: { type: String, trim: true, default: '' },
    projectCode: { type: String, trim: true, default: '' },
    customerName: { type: String, trim: true, default: '' },

    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: { type: String, trim: true, default: '' },

    // Assigned staff - id for lookups, name snapshot for display
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', default: null },
    assignedToName: { type: String, trim: true, default: '' },
    assignedBy: { type: String, trim: true, default: '' },

    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
    },
    taskStatus: {
      type: String,
      enum: TASK_STATUSES,
      default: 'To Do',
    },

    dueDate: { type: Date, default: null },
    startedOn: { type: Date, default: null },
    completedOn: { type: Date, default: null },

    estimatedHours: { type: Number, min: 0, default: 0 },
    actualHours: { type: Number, min: 0, default: 0 },

    revisionNotes: { type: [revisionNoteSchema], default: [] },

    // Manual position within its board column. Lower sorts first; new tasks
    // go to the bottom of "To Do".
    boardOrder: { type: Number, default: 0 },

    status: {
      type: Number,
      enum: [0, 1, 2],
      default: 0,
    },
  },
  { timestamps: true }
);

taskSchema.virtual('revisionCount').get(function () {
  return (this.revisionNotes || []).length;
});

taskSchema.virtual('isOverdue').get(function () {
  if (!this.dueDate || ['Completed', 'Approved'].includes(this.taskStatus)) return false;
  return new Date(this.dueDate) < new Date(new Date().toDateString());
});

taskSchema.set('toJSON', { virtuals: true });
taskSchema.set('toObject', { virtuals: true });

taskSchema.pre('save', async function () {
  if (!this.taskId) {
    const yearSuffix = String(new Date().getFullYear()).slice(-2);
    const pattern = new RegExp(`^TSK-\\d{5}/${yearSuffix}$`);
    const count = await mongoose.model('Task').countDocuments({ taskId: { $regex: pattern } });
    this.taskId = `TSK-${String(count + 1).padStart(5, '0')}/${yearSuffix}`;
  }
});

module.exports = mongoose.model('Task', taskSchema);
module.exports.TASK_STATUSES = TASK_STATUSES;
