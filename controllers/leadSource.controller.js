const LeadSource = require('../models/LeadSource.model');

// @desc    Get all active/inactive lead sources (excluding soft-deleted status = 2)
// @route   GET /api/settings/lead-sources
// @access  Private
const getLeadSources = async (req, res) => {
  try {
    const { search } = req.query;
    let query = { status: { $ne: 2 } }; // Exclude status = 2 (deleted)

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    const leadSources = await LeadSource.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: leadSources.length,
      data: leadSources,
    });
  } catch (error) {
    console.error('Error getting lead sources:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch lead sources',
    });
  }
};

// @desc    Create new lead source (status defaults to 0 = Active)
// @route   POST /api/settings/lead-sources
// @access  Private
const createLeadSource = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead Source name is required',
      });
    }

    // Check duplicate among non-deleted items
    const existing = await LeadSource.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Lead Source with this name already exists',
      });
    }

    const leadSource = await LeadSource.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      status: 0, // 0 = Active
    });

    res.status(201).json({
      success: true,
      message: 'Lead Source created successfully',
      data: leadSource,
    });
  } catch (error) {
    console.error('Error creating lead source:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create lead source',
    });
  }
};

// @desc    Update lead source
// @route   PUT /api/settings/lead-sources/:id
// @access  Private
const updateLeadSource = async (req, res) => {
  try {
    const { name, description } = req.body;

    let leadSource = await LeadSource.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadSource) {
      return res.status(404).json({
        success: false,
        message: 'Lead Source not found',
      });
    }

    if (name && name.trim() !== leadSource.name) {
      const existing = await LeadSource.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Lead Source with this name already exists',
        });
      }
      leadSource.name = name.trim();
    }

    if (description !== undefined) {
      leadSource.description = description.trim();
    }

    await leadSource.save();

    res.status(200).json({
      success: true,
      message: 'Lead Source updated successfully',
      data: leadSource,
    });
  } catch (error) {
    console.error('Error updating lead source:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lead source',
    });
  }
};

// @desc    Toggle lead source status (0 = Active, 1 = Inactive)
// @route   PATCH /api/settings/lead-sources/:id/status
// @access  Private
const toggleLeadSourceStatus = async (req, res) => {
  try {
    const leadSource = await LeadSource.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadSource) {
      return res.status(404).json({
        success: false,
        message: 'Lead Source not found',
      });
    }

    // Toggle: 0 (Active) <-> 1 (Inactive)
    leadSource.status = leadSource.status === 0 ? 1 : 0;
    await leadSource.save();

    res.status(200).json({
      success: true,
      message: `Lead Source status changed to ${leadSource.status === 0 ? 'Active' : 'Inactive'}`,
      data: leadSource,
    });
  } catch (error) {
    console.error('Error toggling status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update status',
    });
  }
};

// @desc    Soft Delete lead source (set status = 2)
// @route   DELETE /api/settings/lead-sources/:id
// @access  Private
const deleteLeadSource = async (req, res) => {
  try {
    const leadSource = await LeadSource.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!leadSource) {
      return res.status(404).json({
        success: false,
        message: 'Lead Source not found',
      });
    }

    // Soft delete: set status to 2
    leadSource.status = 2;
    await leadSource.save();

    res.status(200).json({
      success: true,
      message: 'Lead Source deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting lead source:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete lead source',
    });
  }
};

module.exports = {
  getLeadSources,
  createLeadSource,
  updateLeadSource,
  toggleLeadSourceStatus,
  deleteLeadSource,
};
