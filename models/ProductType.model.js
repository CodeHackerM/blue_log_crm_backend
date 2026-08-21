const mongoose = require('mongoose');

const productTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product Type name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: Number,
      enum: [0, 1, 2], // 0 = Active, 1 = Inactive, 2 = Deleted (Soft delete)
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ProductType', productTypeSchema);
