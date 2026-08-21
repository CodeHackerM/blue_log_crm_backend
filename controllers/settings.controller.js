const Settings = require('../models/Settings.model');
const { uploadToCloudinary, deleteFromCloudinary } = require('../utils/cloudinary');

// @desc    Get general settings
// @route   GET /api/settings/general
// @access  Private
const getGeneralSettings = async (req, res) => {
  try {
    const settings = await Settings.findOne();
    res.status(200).json({
      success: true,
      isExisting: !!settings,
      data: settings || null,
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch settings',
    });
  }
};

// @desc    Update general settings
// @route   PUT /api/settings/general
// @access  Private (Admin)
const updateGeneralSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();

    if (!settings) {
      settings = new Settings({});
    }

    const { logo, favicon, ...otherFields } = req.body;

    // Apply other fields
    Object.assign(settings, otherFields);

    // Process Logo upload / removal
    if (logo !== undefined) {
      if (logo && logo.startsWith('data:image/')) {
        // New image uploaded -> delete old image if it was on Cloudinary
        if (settings.logo && settings.logo.includes('cloudinary.com')) {
          await deleteFromCloudinary(settings.logo);
        }
        // Upload new image to Cloudinary
        const result = await uploadToCloudinary(logo, 'bluelog_crm/logo');
        settings.logo = result.url;
      } else if (!logo) {
        // Logo cleared/removed -> delete old image from Cloudinary
        if (settings.logo && settings.logo.includes('cloudinary.com')) {
          await deleteFromCloudinary(settings.logo);
        }
        settings.logo = '';
      }
    }

    // Process Favicon upload / removal
    if (favicon !== undefined) {
      if (favicon && favicon.startsWith('data:image/')) {
        // New image uploaded -> delete old image if it was on Cloudinary
        if (settings.favicon && settings.favicon.includes('cloudinary.com')) {
          await deleteFromCloudinary(settings.favicon);
        }
        // Upload new image to Cloudinary
        const result = await uploadToCloudinary(favicon, 'bluelog_crm/favicon');
        settings.favicon = result.url;
      } else if (!favicon) {
        // Favicon cleared/removed -> delete old image from Cloudinary
        if (settings.favicon && settings.favicon.includes('cloudinary.com')) {
          await deleteFromCloudinary(settings.favicon);
        }
        settings.favicon = '';
      }
    }

    await settings.save();

    res.status(200).json({
      success: true,
      message: 'General settings saved successfully',
      isExisting: true,
      data: settings,
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to save settings',
    });
  }
};

module.exports = {
  getGeneralSettings,
  updateGeneralSettings,
};
