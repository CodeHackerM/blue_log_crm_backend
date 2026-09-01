const Package = require('../models/Package.model');
const Service = require('../models/Service.model');
const AddOn = require('../models/AddOn.model');

/*
  Quote maths, done on the server so the figure that reaches an agreement is
  never whatever the browser happened to compute.

    select Service -> select one Package -> add zero or more Add-ons
    total = package.price + Σ (addon.price × quantity)

  A 'starting_from' package makes the whole quote indicative: the response
  says so, and both the quote screen and the proposal print the caveat.
*/

/*
  Whether an add-on may be attached to a package. Both scopes are opt-in
  narrowings - an empty list means "no restriction at this level", which is
  the state every add-on migrates into.
*/
const isCompatible = (addOn, pkg, service) => {
  const scopedToService = (addOn.services || []).length > 0;
  if (scopedToService && !addOn.services.includes(service.name)) return false;

  const scopedToPackages = (addOn.applicablePackages || []).length > 0;
  if (!scopedToPackages) return true;

  return addOn.applicablePackages.some((id) => String(id) === String(pkg._id));
};

// @desc    List the add-ons that can be attached to a given package
// @route   GET /api/quotes/compatible-addons/:packageId
// @access  Private
const getCompatibleAddOns = async (req, res) => {
  try {
    const pkg = await Package.findById(req.params.packageId);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    const service = await Service.findById(pkg.service);
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    const addOns = await AddOn.find({ status: 0 }).sort({ name: 1 });
    const compatible = addOns.filter((a) => isCompatible(a, pkg, service));

    res.status(200).json({
      success: true,
      count: compatible.length,
      data: compatible,
    });
  } catch (error) {
    console.error('Error listing compatible add-ons:', error);
    res.status(500).json({ success: false, message: 'Failed to load add-ons' });
  }
};

// @desc    Price a quote
// @route   POST /api/quotes/calculate
// @access  Private
const calculateQuote = async (req, res) => {
  try {
    const { packageId, addOns: requested } = req.body;

    if (!packageId) {
      return res.status(400).json({ success: false, message: 'Select a package first' });
    }

    const pkg = await Package.findById(packageId);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }
    if (!pkg.isActive) {
      return res
        .status(400)
        .json({ success: false, message: `"${pkg.name}" is inactive and cannot be quoted` });
    }

    const service = await Service.findOne({ _id: pkg.service, status: { $ne: 2 } });
    if (!service) {
      return res
        .status(404)
        .json({ success: false, message: 'The service this package belongs to no longer exists' });
    }

    // A quote is always for exactly one package under one service
    const lines = [];
    let addOnTotal = 0;

    for (const row of Array.isArray(requested) ? requested : []) {
      const id = row?.addOnId || row?._id;
      if (!id) continue;

      const addOn = await AddOn.findOne({ _id: id, status: 0 });
      if (!addOn) {
        return res
          .status(404)
          .json({ success: false, message: 'One of the selected add-ons no longer exists' });
      }

      if (!isCompatible(addOn, pkg, service)) {
        return res.status(400).json({
          success: false,
          message: `"${addOn.name}" is not available on the ${pkg.name} package`,
        });
      }

      const { quantity, lineTotal } = addOn.lineTotalFor(row.quantity);
      addOnTotal += lineTotal;

      lines.push({
        addOnId: addOn._id,
        name: addOn.name,
        unitPrice: addOn.price || 0,
        unit: addOn.unit,
        unitLabel: addOn.unitLabel || '',
        billingCycle: addOn.billingCycle,
        quantity,
        lineTotal,
      });
    }

    const packagePrice = pkg.price || 0;
    const total = Math.round((packagePrice + addOnTotal) * 100) / 100;
    const isIndicative = pkg.priceType === 'starting_from';

    res.status(200).json({
      success: true,
      data: {
        service: { _id: service._id, name: service.name, code: service.code },
        package: {
          _id: pkg._id,
          name: pkg.name,
          price: packagePrice,
          priceType: pkg.priceType,
          billingCycle: pkg.billingCycle,
          recurringPrice: pkg.recurringPrice || 0,
          recurringCycle: pkg.recurringCycle || '',
          deliveryDays: pkg.deliveryDays || 0,
        },
        addOns: lines,
        packagePrice,
        addOnTotal: Math.round(addOnTotal * 100) / 100,
        total,
        isIndicative,
        /*
          Recurring charges are quoted but deliberately kept out of the total -
          the total is the amount that goes onto the agreement up front.
        */
        recurring:
          pkg.recurringPrice > 0
            ? { amount: pkg.recurringPrice, cycle: pkg.recurringCycle || 'Monthly' }
            : null,
        note: isIndicative
          ? 'This package is priced "starting from" — the figure is indicative and subject to final scope and add-ons.'
          : '',
      },
    });
  } catch (error) {
    console.error('Error calculating quote:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to calculate quote' });
  }
};

module.exports = { calculateQuote, getCompatibleAddOns, isCompatible };
