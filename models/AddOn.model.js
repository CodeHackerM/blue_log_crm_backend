const mongoose = require('mongoose');

/*
  Add-ons are the extras sold alongside a package - hosting, domain, SSL,
  extra pages, AMC and so on. They are kept in their own collection because
  the same add-on is usually offered across several services.
*/

const addOnSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Add-on name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    billingCycle: {
      type: String,
      enum: ['One Time', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'],
      default: 'Yearly',
    },
    // How the add-on is counted when quoting, e.g. per page / per user / per GB
    unit: {
      type: String,
      trim: true,
      default: '',
    },
    // Which services this add-on applies to. Empty = available on all services.
    services: {
      type: [String],
      default: [],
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

module.exports = mongoose.model('AddOn', addOnSchema);
