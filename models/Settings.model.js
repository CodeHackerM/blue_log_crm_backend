const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      default: '',
    },
    website: {
      type: String,
      default: '',
    },
    email: {
      type: String,
      default: '',
    },
    phone: {
      type: String,
      default: '',
    },
    whatsapp: {
      type: String,
      default: '',
    },
    dateFormat: {
      type: String,
      enum: ['dd-mm-yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd', 'dd/mm/yyyy'],
      default: 'dd-mm-yyyy',
    },
    registeredName: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    pincode: {
      type: String,
      default: '',
    },
    instagram: {
      type: String,
      default: '',
    },
    facebook: {
      type: String,
      default: '',
    },
    logo: {
      type: String,
      default: '',
    },
    favicon: {
      type: String,
      default: '',
    },
    /*
      The authorised signatory's signature, printed in the provider box on
      every agreement. Optional - without it the box is left blank for a wet
      signature, which is what happened before this existed.
    */
    signature: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Settings', settingsSchema);
