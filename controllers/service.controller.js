const Service = require('../models/Service.model');
const Package = require('../models/Package.model');
const AddOn = require('../models/AddOn.model');
const { sanitisePackage } = require('./package.controller');

/*
  Packages live in their own collection. Services are still the parent, so
  every read here attaches the service's packages onto the response under the
  same `packages` key the UI and the proposal builder already expect.
*/
const attachPackages = async (services) => {
  const list = Array.isArray(services) ? services : [services];
  const ids = list.map((s) => s._id);
  const packages = await Package.find({ service: { $in: ids } }).sort({
    displayOrder: 1,
    price: 1,
    createdAt: 1,
  });

  const byService = new Map();
  packages.forEach((pkg) => {
    const key = String(pkg.service);
    if (!byService.has(key)) byService.set(key, []);
    byService.get(key).push(pkg.toJSON());
  });

  const decorated = list.map((s) => {
    const own = byService.get(String(s._id)) || [];
    const active = own.filter((p) => p.isActive);

    /*
      packageCount / startingPrice / proposalReady are virtuals on Service that
      used to read the embedded array. With packages in their own collection
      only this join can answer them, so they are recomputed here.
    */
    return {
      ...s.toJSON(),
      packages: own,
      packageCount: active.length,
      startingPrice: active.length > 0 ? Math.min(...active.map((p) => p.price || 0)) : null,
      proposalReady: Boolean(
        (s.proposal?.executiveSummary || []).length > 0 && active.length > 0
      ),
    };
  });

  return Array.isArray(services) ? decorated : decorated[0];
};

/*
  Creating or editing a service can still carry its packages inline - that is
  how the Manage Service form has always posted. Each row is written through
  to the Package collection: matched by name so an edit updates rather than
  duplicates, and anything dropped from the form is removed.
*/
const syncPackages = async (serviceId, packages) => {
  if (!Array.isArray(packages)) return;

  const rows = packages.filter((p) => p && (p.name || '').trim());
  const existing = await Package.find({ service: serviceId });
  const byName = new Map(existing.map((p) => [p.name.toLowerCase(), p]));
  const kept = [];

  for (const row of rows) {
    const payload = sanitisePackage(row);
    const match = row._id
      ? existing.find((p) => String(p._id) === String(row._id))
      : byName.get(payload.name.toLowerCase());

    if (match) {
      Object.assign(match, payload);
      await match.save();
      kept.push(String(match._id));
    } else {
      const created = await Package.create({ ...payload, service: serviceId });
      kept.push(String(created._id));
    }
  }

  const removed = existing.filter((p) => !kept.includes(String(p._id)));
  for (const pkg of removed) {
    await AddOn.updateMany(
      { applicablePackages: pkg._id },
      { $pull: { applicablePackages: pkg._id } }
    );
    await pkg.deleteOne();
  }
};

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
    const decorated = await attachPackages(services);

    // Totals for the summary ribbon
    const activePackages = decorated.reduce(
      (sum, s) => sum + (s.packages || []).filter((p) => p.isActive).length,
      0
    );

    res.status(200).json({
      success: true,
      count: decorated.length,
      totals: {
        totalServices: decorated.length,
        activeServices: decorated.filter((s) => s.status === 0).length,
        totalPackages: activePackages,
        categories: [...new Set(decorated.map((s) => s.category).filter(Boolean))].length,
      },
      data: decorated,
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
    res.status(200).json({ success: true, data: await attachPackages(service) });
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
    const { name, code, category, description, highlights, packages, proposal, displayOrder, status } =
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
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
      status: status !== undefined ? Number(status) : 0,
      ...(proposal && typeof proposal === 'object' ? { proposal } : {}),
    });

    await syncPackages(service._id, packages);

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
    const { name, code, category, description, highlights, packages, proposal, displayOrder, status } =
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
    if (displayOrder !== undefined) service.displayOrder = Number(displayOrder);
    if (status !== undefined) service.status = Number(status);

    /*
      The proposal block is MERGED, not replaced: it is edited a tab at a time,
      and a save that carried only the sections on screen would otherwise wipe
      every section that was not.
    */
    if (proposal && typeof proposal === 'object') {
      const current = service.proposal
        ? typeof service.proposal.toObject === 'function'
          ? service.proposal.toObject()
          : service.proposal
        : {};
      service.proposal = { ...current, ...proposal };
      service.markModified('proposal');
    }

    await service.save();
    if (packages !== undefined) await syncPackages(service._id, packages);

    res.status(200).json({
      success: true,
      message: 'Service updated successfully',
      data: await attachPackages(service),
    });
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

/*
  The nested /services/:id/packages routes predate the Package collection.
  They are kept so existing callers do not break, and simply write through to
  it - /api/packages is the fuller interface.
*/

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

    await Package.create({ ...sanitisePackage(req.body), service: service._id });

    res.status(201).json({
      success: true,
      message: 'Package added successfully',
      data: await attachPackages(service),
    });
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

    const pkg = await Package.findOne({ _id: req.params.packageId, service: service._id });
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    await AddOn.updateMany(
      { applicablePackages: pkg._id },
      { $pull: { applicablePackages: pkg._id } }
    );
    await pkg.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Package removed successfully',
      data: await attachPackages(service),
    });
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
