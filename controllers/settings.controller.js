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

    /*
      Every image field behaves the same way: a data URL means a new upload
      (and the old Cloudinary asset is deleted so it does not linger), an
      empty value means the user cleared it, and undefined means the form did
      not touch it at all. One loop rather than a near-identical block each.
    */
    const IMAGE_FIELDS = [
      { key: 'logo', folder: 'bluelog_crm/logo' },
      { key: 'favicon', folder: 'bluelog_crm/favicon' },
      { key: 'signature', folder: 'bluelog_crm/signature' },
    ];

    const images = {};
    const otherFields = { ...req.body };
    IMAGE_FIELDS.forEach(({ key }) => {
      images[key] = otherFields[key];
      delete otherFields[key];
    });

    // Apply everything that is not an image
    Object.assign(settings, otherFields);

    for (const { key, folder } of IMAGE_FIELDS) {
      const value = images[key];
      if (value === undefined) continue;

      const previous = settings[key];
      const isCloudinary = previous && previous.includes('cloudinary.com');

      if (value && value.startsWith('data:image/')) {
        if (isCloudinary) await deleteFromCloudinary(previous);
        const result = await uploadToCloudinary(value, folder);
        settings[key] = result.url;
      } else if (!value) {
        if (isCloudinary) await deleteFromCloudinary(previous);
        settings[key] = '';
      }
      // an unchanged http(s) url falls through untouched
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
