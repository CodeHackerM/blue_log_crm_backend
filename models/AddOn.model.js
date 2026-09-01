const mongoose = require('mongoose');

/*
  Add-ons are the extras sold alongside a package - hosting, domain, SSL,
  extra pages, AMC and so on. They are kept in their own collection because
  the same add-on is usually offered across several services.

  Scoping works at two levels:

    services           which services the add-on is offered under
                       (empty = every service)
    applicablePackages which tiers under those services it can be attached to
                       (empty = every package under the matching services)

  Leaving both empty makes an add-on globally available, which is how every
  add-on behaved before packages existed.
*/

const ADDON_UNITS = ['flat', 'per_unit'];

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

    /*
      How the add-on is charged on a quote.

        flat      one charge however much is ordered; quantity is pinned to 1
        per_unit  price is multiplied by the quantity entered

      `unitLabel` is what that unit is called on screen and on the quote -
      "per page", "per user", "per GB".
    */
    unit: {
      type: String,
      enum: ADDON_UNITS,
      default: 'flat',
    },
    unitLabel: {
      type: String,
      trim: true,
      default: '',
    },

    // Which services this add-on applies to. Empty = available on all services.
    services: {
      type: [String],
      default: [],
    },
    /*
      Which package tiers it can be attached to. Empty means "any package under
      the services above" - that is the state every add-on migrates into, so
      nothing narrows until someone deliberately scopes it.
    */
    applicablePackages: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Package' }],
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

// A flat add-on is always billed once, whatever quantity is asked for
addOnSchema.methods.lineTotalFor = function (quantity) {
  const qty = this.unit === 'per_unit' ? Math.max(Number(quantity) || 1, 1) : 1;
  return { quantity: qty, lineTotal: Math.round((this.price || 0) * qty * 100) / 100 };
};

addOnSchema.set('toJSON', { virtuals: true });
addOnSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('AddOn', addOnSchema);
module.exports.ADDON_UNITS = ADDON_UNITS;
