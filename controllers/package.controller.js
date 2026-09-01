const Package = require('../models/Package.model');
const Service = require('../models/Service.model');
const AddOn = require('../models/AddOn.model');

/*
  Packages are the buyable tiers under a Service. They are managed from the
  Packages tab on Manage Service, and referenced by add-ons and quotes.
*/

// Normalise a package payload coming from the client
const sanitisePackage = (body = {}) => {
  const out = {
    name: (body.name || '').trim(),
    description: (body.description || '').trim(),
    price: body.price !== undefined && body.price !== '' ? Number(body.price) : 0,
    priceType: body.priceType === 'starting_from' ? 'starting_from' : 'fixed',
    billingCycle: body.billingCycle || 'One Time',
    recurringPrice:
      body.recurringPrice !== undefined && body.recurringPrice !== ''
        ? Number(body.recurringPrice)
        : 0,
    recurringCycle: body.recurringCycle || '',
    deliveryDays:
      body.deliveryDays !== undefined && body.deliveryDays !== '' ? Number(body.deliveryDays) : 0,
    targetReach: (body.targetReach || '').trim(),
    isPopular: Boolean(body.isPopular),
    displayOrder: body.displayOrder !== undefined && body.displayOrder !== ''
      ? Number(body.displayOrder)
      : 0,
  };

  // `features` is the proposal-side name for the same list
  const list = body.deliverables !== undefined ? body.deliverables : body.features;
  if (list !== undefined) {
    out.deliverables = Array.isArray(list)
      ? list.map((f) => String(f).trim()).filter(Boolean)
      : String(list)
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean);
  }

  if (body.isActive !== undefined) out.isActive = Boolean(body.isActive);
  // Old callers still send status 0/1
  else if (body.status !== undefined) out.isActive = Number(body.status) === 0;

  return out;
};

// Only one tier per service can wear the "Recommended" flag
const clearOtherPopular = async (serviceId, keepId) => {
  await Package.updateMany(
    { service: serviceId, _id: { $ne: keepId }, isPopular: true },
    { $set: { isPopular: false } }
  );
};

// @desc    List packages, optionally for one service
// @route   GET /api/packages
// @access  Private
const getPackages = async (req, res) => {
  try {
    const { service, serviceId, isActive, search } = req.query;
    const query = {};

    const owner = service || serviceId;
    if (owner && owner.trim() !== '') query.service = owner.trim();
    if (isActive !== undefined && isActive !== '') query.isActive = isActive === 'true';
    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    const packages = await Package.find(query).sort({ displayOrder: 1, price: 1, createdAt: 1 });

    res.status(200).json({
      success: true,
      count: packages.length,
      totals: {
        totalPackages: packages.length,
        activePackages: packages.filter((p) => p.isActive).length,
      },
      data: packages,
    });
  } catch (error) {
    console.error('Error getting packages:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch packages' });
  }
};

// @desc    Get one package
// @route   GET /api/packages/:id
// @access  Private
const getPackage = async (req, res) => {
  try {
    const pkg = await Package.findById(req.params.id);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }
    res.status(200).json({ success: true, data: pkg });
  } catch (error) {
    console.error('Error getting package:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch package' });
  }
};

// @desc    Create a package under a service
// @route   POST /api/packages
// @access  Private
const createPackage = async (req, res) => {
  try {
    const serviceId = req.body.service || req.body.serviceId;
    if (!serviceId) {
      return res.status(400).json({ success: false, message: 'Service is required' });
    }

    const service = await Service.findOne({ _id: serviceId, status: { $ne: 2 } });
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    const payload = sanitisePackage(req.body);
    if (!payload.name) {
      return res.status(400).json({ success: false, message: 'Package name is required' });
    }

    const clash = await Package.findOne({
      service: service._id,
      name: { $regex: `^${payload.name}$`, $options: 'i' },
    });
    if (clash) {
      return res.status(400).json({
        success: false,
        message: `"${service.name}" already has a package called ${payload.name}`,
      });
    }

    const pkg = await Package.create({ ...payload, service: service._id });
    if (pkg.isPopular) await clearOtherPopular(service._id, pkg._id);

    res.status(201).json({ success: true, message: 'Package created successfully', data: pkg });
  } catch (error) {
    console.error('Error creating package:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to create package' });
  }
};

// @desc    Update a package
// @route   PUT /api/packages/:id
// @access  Private
const updatePackage = async (req, res) => {
  try {
    const pkg = await Package.findById(req.params.id);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    const payload = sanitisePackage(req.body);

    if (req.body.name !== undefined) {
      if (!payload.name) {
        return res.status(400).json({ success: false, message: 'Package name is required' });
      }
      const clash = await Package.findOne({
        service: pkg.service,
        _id: { $ne: pkg._id },
        name: { $regex: `^${payload.name}$`, $options: 'i' },
      });
      if (clash) {
        return res
          .status(400)
          .json({ success: false, message: 'This service already has a package with that name' });
      }
    }

    // Only overwrite what the caller actually sent
    Object.keys(payload).forEach((key) => {
      const sentDeliverables = key === 'deliverables';
      const sent =
        req.body[key] !== undefined ||
        (sentDeliverables && (req.body.deliverables !== undefined || req.body.features !== undefined));
      if (sent) pkg[key] = payload[key];
    });

    await pkg.save();
    if (pkg.isPopular) await clearOtherPopular(pkg.service, pkg._id);

    res.status(200).json({ success: true, message: 'Package updated successfully', data: pkg });
  } catch (error) {
    console.error('Error updating package:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to update package' });
  }
};

// @desc    Delete a package
// @route   DELETE /api/packages/:id
// @access  Private
const deletePackage = async (req, res) => {
  try {
    const pkg = await Package.findById(req.params.id);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    /*
      Proposals snapshot package details by value, so removing a package never
      orphans one. Add-ons do hold live references, so unscope them first -
      dropping the id leaves the add-on applying to the whole service rather
      than pointing at a package that is gone.
    */
    const { modifiedCount } = await AddOn.updateMany(
      { applicablePackages: pkg._id },
      { $pull: { applicablePackages: pkg._id } }
    );

    await pkg.deleteOne();

    res.status(200).json({
      success: true,
      message:
        modifiedCount > 0
          ? `Package deleted. ${modifiedCount} add-on(s) now apply to the whole service.`
          : 'Package deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting package:', error);
    res.status(500).json({ success: false, message: 'Failed to delete package' });
  }
};

// @desc    Toggle a package between Active and Inactive
// @route   PATCH /api/packages/:id/status
// @access  Private
const togglePackageStatus = async (req, res) => {
  try {
    const pkg = await Package.findById(req.params.id);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    pkg.isActive = !pkg.isActive;
    await pkg.save();

    res.status(200).json({
      success: true,
      message: `Package marked as ${pkg.isActive ? 'Active' : 'Inactive'}`,
      data: pkg,
    });
  } catch (error) {
    console.error('Error toggling package status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle status' });
  }
};

module.exports = {
  getPackages,
  getPackage,
  createPackage,
  updatePackage,
  deletePackage,
  togglePackageStatus,
  sanitisePackage,
};
