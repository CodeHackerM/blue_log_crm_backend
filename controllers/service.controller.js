const Service = require('../models/Service.model');

// Normalise a package payload coming from the client
const sanitisePackage = (pkg = {}) => ({
  name: (pkg.name || '').trim(),
  price: pkg.price !== undefined && pkg.price !== '' ? Number(pkg.price) : 0,
  billingCycle: pkg.billingCycle || 'One Time',
  recurringPrice:
    pkg.recurringPrice !== undefined && pkg.recurringPrice !== '' ? Number(pkg.recurringPrice) : 0,
  recurringCycle: pkg.recurringCycle || '',
  deliveryDays:
    pkg.deliveryDays !== undefined && pkg.deliveryDays !== '' ? Number(pkg.deliveryDays) : 0,
  features: Array.isArray(pkg.features)
    ? pkg.features.map((f) => String(f).trim()).filter(Boolean)
    : [],
  description: (pkg.description || '').trim(),
  isPopular: Boolean(pkg.isPopular),
  status: pkg.status !== undefined ? Number(pkg.status) : 0,
});

const sanitisePackages = (packages) =>
  Array.isArray(packages)
    ? packages.filter((p) => p && (p.name || '').trim()).map(sanitisePackage)
    : [];

// @desc    List services (excluding soft-deleted)
// @route   GET /api/services
// @access  Private
const getServices = async (req, res) => {
  try {
    const { search, status, category } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { code: { $regex: term, $options: 'i' } },
        { category: { $regex: term, $options: 'i' } },
      ];
    }

    if (status !== undefined && status !== '') {
      query.status = Number(status);
    }

    if (category && category.trim() !== '') {
      query.category = category.trim();
    }

    const services = await Service.find(query).sort({ displayOrder: 1, createdAt: -1 });

    // Totals for the summary ribbon
    const activePackages = services.reduce(
      (sum, s) => sum + (s.packages || []).filter((p) => p.status === 0).length,
      0
    );

    res.status(200).json({
      success: true,
      count: services.length,
      totals: {
        totalServices: services.length,
        activeServices: services.filter((s) => s.status === 0).length,
        totalPackages: activePackages,
        categories: [...new Set(services.map((s) => s.category).filter(Boolean))].length,
      },
      data: services,
    });
  } catch (error) {
    console.error('Error getting services:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch services' });
  }
};

// @desc    Get a single service
// @route   GET /api/services/:id
// @access  Private
const getService = async (req, res) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    res.status(200).json({ success: true, data: service });
  } catch (error) {
    console.error('Error getting service:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch service' });
  }
};

// @desc    Create a service (with its packages)
// @route   POST /api/services
// @access  Private
const createService = async (req, res) => {
  try {
    const { name, code, category, description, highlights, packages, displayOrder, status } =
      req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Service name is required' });
    }

    const existing = await Service.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: 'A service with this name already exists' });
    }

    const service = await Service.create({
      name: name.trim(),
      code: (code || '').trim().toUpperCase(),
      category: (category || '').trim(),
      description: (description || '').trim(),
      highlights: Array.isArray(highlights)
        ? highlights.map((h) => String(h).trim()).filter(Boolean)
        : [],
      packages: sanitisePackages(packages),
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
      status: status !== undefined ? Number(status) : 0,
    });

    res
      .status(201)
      .json({ success: true, message: 'Service created successfully', data: service });
  } catch (error) {
    console.error('Error creating service:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to create service' });
  }
};

// @desc    Update a service (replaces its package list)
// @route   PUT /api/services/:id
// @access  Private
const updateService = async (req, res) => {
  try {
    const { name, code, category, description, highlights, packages, displayOrder, status } =
      req.body;

    const service = await Service.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    if (name && name.trim() !== service.name) {
      const existing = await Service.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });
      if (existing) {
        return res
          .status(400)
          .json({ success: false, message: 'A service with this name already exists' });
      }
      service.name = name.trim();
    }

    if (code !== undefined) service.code = code.trim().toUpperCase();
    if (category !== undefined) service.category = category.trim();
    if (description !== undefined) service.description = description.trim();
    if (highlights !== undefined) {
      service.highlights = Array.isArray(highlights)
        ? highlights.map((h) => String(h).trim()).filter(Boolean)
        : [];
    }
    if (packages !== undefined) service.packages = sanitisePackages(packages);
    if (displayOrder !== undefined) service.displayOrder = Number(displayOrder);
    if (status !== undefined) service.status = Number(status);

    await service.save();

    res.status(200).json({ success: true, message: 'Service updated successfully', data: service });
  } catch (error) {
    console.error('Error updating service:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to update service' });
  }
};

// @desc    Soft delete a service
// @route   DELETE /api/services/:id
// @access  Private
const deleteService = async (req, res) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!service) {
      return res
        .status(404)
        .json({ success: false, message: 'Service not found or already deleted' });
    }

    service.status = 2;
    await service.save();

    res.status(200).json({ success: true, message: 'Service deleted successfully' });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({ success: false, message: 'Failed to delete service' });
  }
};

// @desc    Toggle a service between Active and Inactive
// @route   PATCH /api/services/:id/status
// @access  Private
const toggleServiceStatus = async (req, res) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    service.status = service.status === 0 ? 1 : 0;
    await service.save();

    res.status(200).json({
      success: true,
      message: `Service marked as ${service.status === 0 ? 'Active' : 'Inactive'}`,
      data: service,
    });
  } catch (error) {
    console.error('Error toggling service status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle status' });
  }
};

// @desc    Add a single package to a service
// @route   POST /api/services/:id/packages
// @access  Private
const addPackage = async (req, res) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    if (!req.body?.name || !req.body.name.trim()) {
      return res.status(400).json({ success: false, message: 'Package name is required' });
    }

    service.packages.push(sanitisePackage(req.body));
    await service.save();

    res.status(201).json({ success: true, message: 'Package added successfully', data: service });
  } catch (error) {
    console.error('Error adding package:', error);
    res.status(500).json({ success: false, message: 'Failed to add package' });
  }
};

// @desc    Remove a package from a service
// @route   DELETE /api/services/:id/packages/:packageId
// @access  Private
const deletePackage = async (req, res) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    const pkg = service.packages.id(req.params.packageId);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    pkg.deleteOne();
    await service.save();

    res.status(200).json({ success: true, message: 'Package removed successfully', data: service });
  } catch (error) {
    console.error('Error deleting package:', error);
    res.status(500).json({ success: false, message: 'Failed to remove package' });
  }
};

module.exports = {
  getServices,
  getService,
  createService,
  updateService,
  deleteService,
  toggleServiceStatus,
  addPackage,
  deletePackage,
};
