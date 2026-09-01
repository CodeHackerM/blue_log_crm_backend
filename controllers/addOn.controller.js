const AddOn = require('../models/AddOn.model');

// Normalise the scoping + unit fields shared by create and update
const sanitiseScope = (body) => {
  const out = {};

  if (body.unit !== undefined) {
    out.unit = body.unit === 'per_unit' ? 'per_unit' : 'flat';
  }
  if (body.unitLabel !== undefined) {
    out.unitLabel = String(body.unitLabel || '').trim();
  }
  if (body.services !== undefined) {
    out.services = Array.isArray(body.services) ? body.services.filter(Boolean) : [];
  }
  if (body.applicablePackages !== undefined) {
    out.applicablePackages = Array.isArray(body.applicablePackages)
      ? body.applicablePackages.filter(Boolean)
      : [];
  }

  // A flat charge has nothing to label
  if (out.unit === 'flat') out.unitLabel = '';

  return out;
};

// @desc    List add-ons (excluding soft-deleted)
// @route   GET /api/add-ons
// @access  Private
const getAddOns = async (req, res) => {
  try {
    const { search, status, service, package: packageId } = req.query;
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

    /*
      Scoping to a package is a second, narrower filter: an add-on qualifies
      if it names this package, or names none at all (meaning it applies to
      every package under its services).
    */
    if (packageId && packageId.trim() !== '') {
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { applicablePackages: packageId.trim() },
            { applicablePackages: { $size: 0 } },
          ],
        },
      ];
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
    const { name, description, price, billingCycle, status } = req.body;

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
      status: status !== undefined ? Number(status) : 0,
      unit: 'flat',
      unitLabel: '',
      services: [],
      applicablePackages: [],
      ...sanitiseScope(req.body),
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
    const { name, description, price, billingCycle, status } = req.body;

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
    if (status !== undefined) addOn.status = Number(status);

    Object.assign(addOn, sanitiseScope(req.body));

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
