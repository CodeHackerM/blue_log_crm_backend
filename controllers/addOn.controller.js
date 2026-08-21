const AddOn = require('../models/AddOn.model');

// @desc    List add-ons (excluding soft-deleted)
// @route   GET /api/add-ons
// @access  Private
const getAddOns = async (req, res) => {
  try {
    const { search, status, service } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    if (status !== undefined && status !== '') {
      query.status = Number(status);
    }

    // Add-ons with an empty services list apply to every service
    if (service && service.trim() !== '') {
      query.$or = [{ services: service.trim() }, { services: { $size: 0 } }];
    }

    const addOns = await AddOn.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: addOns.length,
      totals: {
        totalAddOns: addOns.length,
        activeAddOns: addOns.filter((a) => a.status === 0).length,
        recurringAddOns: addOns.filter((a) => a.billingCycle !== 'One Time').length,
      },
      data: addOns,
    });
  } catch (error) {
    console.error('Error getting add-ons:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch add-ons' });
  }
};

// @desc    Create an add-on
// @route   POST /api/add-ons
// @access  Private
const createAddOn = async (req, res) => {
  try {
    const { name, description, price, billingCycle, unit, services, status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Add-on name is required' });
    }

    const existing = await AddOn.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: 'An add-on with this name already exists' });
    }

    const addOn = await AddOn.create({
      name: name.trim(),
      description: (description || '').trim(),
      price: price !== undefined && price !== '' ? Number(price) : 0,
      billingCycle: billingCycle || 'Yearly',
      unit: (unit || '').trim(),
      services: Array.isArray(services) ? services.filter(Boolean) : [],
      status: status !== undefined ? Number(status) : 0,
    });

    res.status(201).json({ success: true, message: 'Add-on created successfully', data: addOn });
  } catch (error) {
    console.error('Error creating add-on:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create add-on' });
  }
};

// @desc    Update an add-on
// @route   PUT /api/add-ons/:id
// @access  Private
const updateAddOn = async (req, res) => {
  try {
    const { name, description, price, billingCycle, unit, services, status } = req.body;

    const addOn = await AddOn.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!addOn) {
      return res.status(404).json({ success: false, message: 'Add-on not found' });
    }

    if (name && name.trim() !== addOn.name) {
      const existing = await AddOn.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });
      if (existing) {
        return res
          .status(400)
          .json({ success: false, message: 'An add-on with this name already exists' });
      }
      addOn.name = name.trim();
    }

    if (description !== undefined) addOn.description = description.trim();
    if (price !== undefined && price !== '') addOn.price = Number(price);
    if (billingCycle !== undefined) addOn.billingCycle = billingCycle;
    if (unit !== undefined) addOn.unit = unit.trim();
    if (services !== undefined) {
      addOn.services = Array.isArray(services) ? services.filter(Boolean) : [];
    }
    if (status !== undefined) addOn.status = Number(status);

    await addOn.save();

    res.status(200).json({ success: true, message: 'Add-on updated successfully', data: addOn });
  } catch (error) {
    console.error('Error updating add-on:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update add-on' });
  }
};

// @desc    Soft delete an add-on
// @route   DELETE /api/add-ons/:id
// @access  Private
const deleteAddOn = async (req, res) => {
  try {
    const addOn = await AddOn.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!addOn) {
      return res
        .status(404)
        .json({ success: false, message: 'Add-on not found or already deleted' });
    }

    addOn.status = 2;
    await addOn.save();

    res.status(200).json({ success: true, message: 'Add-on deleted successfully' });
  } catch (error) {
    console.error('Error deleting add-on:', error);
    res.status(500).json({ success: false, message: 'Failed to delete add-on' });
  }
};

// @desc    Toggle an add-on between Active and Inactive
// @route   PATCH /api/add-ons/:id/status
// @access  Private
const toggleAddOnStatus = async (req, res) => {
  try {
    const addOn = await AddOn.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!addOn) {
      return res.status(404).json({ success: false, message: 'Add-on not found' });
    }

    addOn.status = addOn.status === 0 ? 1 : 0;
    await addOn.save();

    res.status(200).json({
      success: true,
      message: `Add-on marked as ${addOn.status === 0 ? 'Active' : 'Inactive'}`,
      data: addOn,
    });
  } catch (error) {
    console.error('Error toggling add-on status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle status' });
  }
};

module.exports = {
  getAddOns,
  createAddOn,
  updateAddOn,
  deleteAddOn,
  toggleAddOnStatus,
};
