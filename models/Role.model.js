const mongoose = require('mongoose');

/*
  A Role is created in Settings -> HR -> Role (CEO, Designer, SEO Executive...)
  and its permission matrix is mapped in User Management -> Roles & Permissions.
  Users are attached to a role, and the role decides what they can reach.
*/

const permissionSchema = new mongoose.Schema(
  {
    module: { type: String, required: true, trim: true },
    submodule: { type: String, required: true, trim: true },
    actions: { type: [String], default: [] },
  },
  { _id: false }
);

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Role name is required'],
      trim: true,
    },
    description: { type: String, trim: true, default: '' },

    permissions: { type: [permissionSchema], default: [] },

    /*
      System roles (Super Admin) always hold every permission and cannot be
      deleted or have their rights stripped, so an install can never be
      locked out of its own admin screens.
    */
    isSystem: { type: Boolean, default: false },

    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Inactive, 2 = Deleted
      default: 0,
    },
  },
  { timestamps: true }
);

// How many individual actions this role holds - shown in the roles table
roleSchema.virtual('permissionCount').get(function () {
  return (this.permissions || []).reduce((sum, p) => sum + (p.actions?.length || 0), 0);
});

roleSchema.virtual('moduleCount').get(function () {
  return new Set((this.permissions || []).map((p) => p.module)).size;
});

roleSchema.methods.can = function (module, submodule, action) {
  if (this.isSystem) return true;
  const entry = (this.permissions || []).find(
    (p) => p.module === module && p.submodule === submodule
  );
  return Boolean(entry && entry.actions.includes(action));
};

roleSchema.set('toJSON', { virtuals: true });
roleSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Role', roleSchema);
