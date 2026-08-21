const LeadPotentialType = require('../models/LeadPotentialType.model');
const { uploadToCloudinary, deleteFromCloudinary } = require('../utils/cloudinary');

// @desc    Get all active/inactive lead potential types (excluding soft-deleted status = 2)
// @route   GET /api/settings/lead-potential-types
// @access  Private
const getLeadPotentialTypes = async (req, res) => {
  try {
    const { search } = req.query;
    let query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    const leadPotentialTypes = await LeadPotentialType.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: leadPotentialTypes.length,
      data: leadPotentialTypes,
    });
  } catch (error) {
    console.error('Error getting lead potential types:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch lead potential types',
    });
  }
};

// @desc    Create new lead potential type
// @route   POST /api/settings/lead-potential-types
// @access  Private
const createLeadPotentialType = async (req, res) => {
  try {
    const { name, image, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead Potential Type name is required',
      });
    }

    const existing = await LeadPotentialType.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Lead Potential Type with this name already exists',
      });
    }

    let imageUrl = '';
    if (image && image.startsWith('data:image')) {
      const uploadRes = await uploadToCloudinary(image, 'bluelog_crm/potential_types');
      imageUrl = uploadRes.url;
    } else if (image) {
      imageUrl = image;
    }

    const leadPotentialType = await LeadPotentialType.create({
      name: name.trim(),
      image: imageUrl,
      description: description ? description.trim() : '',
      status: 0,
    });

    res.status(201).json({
      success: true,
      message: 'Lead Potential Type created successfully',
      data: leadPotentialType,
    });
  } catch (error) {
    console.error('Error creating lead potential type:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create lead potential type',
    });
  }
};

// @desc    Update lead potential type
// @route   PUT /api/settings/lead-potential-types/:id
// @access  Private
const updateLeadPotentialType = async (req, res) => {
  try {
    const { name, image, description } = req.body;

    let leadPotentialType = await LeadPotentialType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadPotentialType) {
      return res.status(404).json({
        success: false,
        message: 'Lead Potential Type not found',
      });
    }

    if (name && name.trim() !== leadPotentialType.name) {
      const existing = await LeadPotentialType.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Lead Potential Type with this name already exists',
        });
      }
      leadPotentialType.name = name.trim();
    }

    if (image && image.startsWith('data:image')) {
      if (leadPotentialType.image) {
        await deleteFromCloudinary(leadPotentialType.image).catch(() => {});
      }
      const uploadRes = await uploadToCloudinary(image, 'bluelog_crm/potential_types');
      leadPotentialType.image = uploadRes.url;
    } else if (image === '') {
      if (leadPotentialType.image) {
        await deleteFromCloudinary(leadPotentialType.image).catch(() => {});
      }
      leadPotentialType.image = '';
    }

    if (description !== undefined) {
      leadPotentialType.description = description.trim();
    }

    await leadPotentialType.save();

    res.status(200).json({
      success: true,
      message: 'Lead Potential Type updated successfully',
      data: leadPotentialType,
    });
  } catch (error) {
    console.error('Error updating lead potential type:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lead potential type',
    });
  }
};

// @desc    Toggle status (0 = Active, 1 = Inactive)
// @route   PATCH /api/settings/lead-potential-types/:id/status
// @access  Private
const toggleLeadPotentialTypeStatus = async (req, res) => {
  try {
    const leadPotentialType = await LeadPotentialType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadPotentialType) {
      return res.status(404).json({
        success: false,
        message: 'Lead Potential Type not found',
      });
    }

    leadPotentialType.status = leadPotentialType.status === 0 ? 1 : 0;
    await leadPotentialType.save();

    res.status(200).json({
      success: true,
      message: `Status changed to ${leadPotentialType.status === 0 ? 'Active' : 'Inactive'}`,
      data: leadPotentialType,
    });
  } catch (error) {
    console.error('Error toggling status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update status',
    });
  }
};

// @desc    Soft Delete (status = 2)
// @route   DELETE /api/settings/lead-potential-types/:id
// @access  Private
const deleteLeadPotentialType = async (req, res) => {
  try {
    const leadPotentialType = await LeadPotentialType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadPotentialType) {
      return res.status(404).json({
        success: false,
        message: 'Lead Potential Type not found',
      });
    }

    leadPotentialType.status = 2;
    await leadPotentialType.save();

    res.status(200).json({
      success: true,
      message: 'Lead Potential Type deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting lead potential type:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete lead potential type',
    });
  }
};

module.exports = {
  getLeadPotentialTypes,
  createLeadPotentialType,
  updateLeadPotentialType,
  toggleLeadPotentialTypeStatus,
  deleteLeadPotentialType,
};
