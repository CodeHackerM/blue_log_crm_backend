const LeadType = require('../models/LeadType.model');

// @desc    Get all active/inactive lead types (excluding soft-deleted status = 2)
// @route   GET /api/settings/lead-types
// @access  Private
const getLeadTypes = async (req, res) => {
  try {
    const { search } = req.query;
    let query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    const leadTypes = await LeadType.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: leadTypes.length,
      data: leadTypes,
    });
  } catch (error) {
    console.error('Error getting lead types:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch lead types',
    });
  }
};

// @desc    Create new lead type (status defaults to 0 = Active)
// @route   POST /api/settings/lead-types
// @access  Private
const createLeadType = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead Type name is required',
      });
    }

    const existing = await LeadType.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Lead Type with this name already exists',
      });
    }

    const leadType = await LeadType.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      status: 0,
    });

    res.status(201).json({
      success: true,
      message: 'Lead Type created successfully',
      data: leadType,
    });
  } catch (error) {
    console.error('Error creating lead type:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create lead type',
    });
  }
};

// @desc    Update lead type
// @route   PUT /api/settings/lead-types/:id
// @access  Private
const updateLeadType = async (req, res) => {
  try {
    const { name, description } = req.body;

    let leadType = await LeadType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadType) {
      return res.status(404).json({
        success: false,
        message: 'Lead Type not found',
      });
    }

    if (name && name.trim() !== leadType.name) {
      const existing = await LeadType.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Lead Type with this name already exists',
        });
      }
      leadType.name = name.trim();
    }

    if (description !== undefined) {
      leadType.description = description.trim();
    }

    await leadType.save();

    res.status(200).json({
      success: true,
      message: 'Lead Type updated successfully',
      data: leadType,
    });
  } catch (error) {
    console.error('Error updating lead type:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lead type',
    });
  }
};

// @desc    Toggle lead type status (0 = Active, 1 = Inactive)
// @route   PATCH /api/settings/lead-types/:id/status
// @access  Private
const toggleLeadTypeStatus = async (req, res) => {
  try {
    const leadType = await LeadType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadType) {
      return res.status(404).json({
        success: false,
        message: 'Lead Type not found',
      });
    }

    leadType.status = leadType.status === 0 ? 1 : 0;
    await leadType.save();

    res.status(200).json({
      success: true,
      message: `Lead Type status changed to ${leadType.status === 0 ? 'Active' : 'Inactive'}`,
      data: leadType,
    });
  } catch (error) {
    console.error('Error toggling status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update status',
    });
  }
};

// @desc    Soft Delete lead type (set status = 2)
// @route   DELETE /api/settings/lead-types/:id
// @access  Private
const deleteLeadType = async (req, res) => {
  try {
    const leadType = await LeadType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadType) {
      return res.status(404).json({
        success: false,
        message: 'Lead Type not found',
      });
    }

    leadType.status = 2;
    await leadType.save();

    res.status(200).json({
      success: true,
      message: 'Lead Type deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting lead type:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete lead type',
    });
  }
};

module.exports = {
  getLeadTypes,
  createLeadType,
  updateLeadType,
  toggleLeadTypeStatus,
  deleteLeadType,
};
