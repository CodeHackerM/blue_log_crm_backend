const Harvesting = require('../models/Harvesting.model');
const Payment = require('../models/Payment.model');
const Customer = require('../models/Customer.model');

/*
  Manage Harvesting - the planned instalment schedule per customer.

  Manage Payment collects against these rows, so a milestone's collectedAmount
  is never edited by hand: it is always recomputed from the payments linked to
  it. That keeps the schedule and the cash in agreement no matter which screen
  the user worked from.
*/

// Recompute a milestone's collected total from the payments pointing at it
const syncMilestoneCollected = async (harvestingId) => {
  const milestone = await Harvesting.findOne({ _id: harvestingId, status: { $ne: 2 } });
  if (!milestone) return null;

  const linked = await Payment.find({ harvesting: milestone._id, status: 0 });
  milestone.collectedAmount = linked.reduce((sum, p) => sum + (p.amount || 0), 0);
  milestone.refreshStage();
  await milestone.save();
  return milestone;
};

const buildTotals = (rows) => {
  const expected = rows.reduce((sum, r) => sum + (r.expectedAmount || 0), 0);
  const collected = rows.reduce((sum, r) => sum + (r.collectedAmount || 0), 0);
  return {
    totalMilestones: rows.length,
    pending: rows.filter((r) => r.displayStage === 'Pending').length,
    partial: rows.filter((r) => r.displayStage === 'Partially Collected').length,
    collectedCount: rows.filter((r) => r.displayStage === 'Collected').length,
    overdue: rows.filter((r) => r.displayStage === 'Overdue').length,
    expectedValue: expected,
    collectedValue: collected,
    outstandingValue: Math.max(expected - collected, 0),
  };
};

// @desc    List harvesting milestones
// @route   GET /api/harvestings
// @access  Private
const getHarvestings = async (req, res) => {
  try {
    const { search, customer, stage } = req.query;
    const query = { status: { $ne: 2 } };

    if (customer && customer.trim() !== '') {
      query.customer = customer.trim();
    }

    if (search && search.trim() !== '') {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [
        { harvestingId: regex },
        { customerName: regex },
        { companyName: regex },
        { customerCode: regex },
        { milestoneName: regex },
        { serviceName: regex },
      ];
    }

    const all = await Harvesting.find({ status: { $ne: 2 } }).sort({ dueDate: 1, sequence: 1 });

    let rows = await Harvesting.find(query).sort({ dueDate: 1, sequence: 1 });

    /*
      Overdue is derived, not stored, so it cannot be filtered in the query -
      narrow it here instead.
    */
    if (stage && stage.trim() !== '' && stage !== 'All') {
      rows = rows.filter((r) => r.displayStage === stage.trim());
    }

    res.status(200).json({
      success: true,
      count: rows.length,
      totals: buildTotals(all),
      data: rows,
    });
  } catch (error) {
    console.error('Error getting harvestings:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch harvesting schedule' });
  }
};

// @desc    Get one harvesting milestone with its payments
// @route   GET /api/harvestings/:id
// @access  Private
const getHarvesting = async (req, res) => {
  try {
    const milestone = await Harvesting.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!milestone) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    const payments = await Payment.find({ harvesting: milestone._id, status: 0 }).sort({
      paidOn: -1,
    });

    res.status(200).json({ success: true, data: milestone, payments });
  } catch (error) {
    console.error('Error getting harvesting:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch milestone' });
  }
};

// Copy the customer snapshot fields onto a milestone
const applyCustomerSnapshot = (milestone, customer) => {
  milestone.customer = customer._id;
  milestone.customerName = customer.customerName || '';
  milestone.customerCode = customer.customerId || '';
  milestone.companyName = customer.companyName || '';
  milestone.serviceName = customer.serviceName || '';
};

// @desc    Add a milestone to a customer's schedule
// @route   POST /api/harvestings
// @access  Private
const createHarvesting = async (req, res) => {
  try {
    const {
      customer: customerId,
      milestoneName,
      milestoneType,
      sequence,
      percent,
      expectedAmount,
      dueDate,
      notes,
    } = req.body;

    if (!customerId) {
      return res.status(400).json({ success: false, message: 'Customer is required' });
    }

    const customer = await Customer.findOne({ _id: customerId, status: { $ne: 2 } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    if (!milestoneName || !milestoneName.trim()) {
      return res.status(400).json({ success: false, message: 'Milestone name is required' });
    }

    const amount = expectedAmount !== undefined && expectedAmount !== '' ? Number(expectedAmount) : 0;
    if (!(amount > 0)) {
      return res
        .status(400)
        .json({ success: false, message: 'Expected amount must be greater than zero' });
    }

    // Next in line unless the caller pinned a position
    const existingCount = await Harvesting.countDocuments({
      customer: customer._id,
      status: { $ne: 2 },
    });

    const milestone = new Harvesting({
      milestoneName: milestoneName.trim(),
      milestoneType: milestoneType || 'Milestone',
      sequence: sequence !== undefined && sequence !== '' ? Number(sequence) : existingCount + 1,
      percent: percent !== undefined && percent !== '' ? Number(percent) : 0,
      expectedAmount: amount,
      dueDate: dueDate ? new Date(dueDate) : null,
      notes: (notes || '').trim(),
      createdByName: req.user?.name || '',
    });
    applyCustomerSnapshot(milestone, customer);

    await milestone.save();

    res.status(201).json({
      success: true,
      message: `Milestone ${milestone.harvestingId} added to the schedule`,
      data: milestone,
    });
  } catch (error) {
    console.error('Error creating harvesting:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to add milestone' });
  }
};

// @desc    Update a milestone
// @route   PUT /api/harvestings/:id
// @access  Private
const updateHarvesting = async (req, res) => {
  try {
    const milestone = await Harvesting.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!milestone) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    const { milestoneName, milestoneType, sequence, percent, expectedAmount, dueDate, notes, stage } =
      req.body;

    if (milestoneName !== undefined) {
      if (!milestoneName.trim()) {
        return res.status(400).json({ success: false, message: 'Milestone name is required' });
      }
      milestone.milestoneName = milestoneName.trim();
    }
    if (milestoneType !== undefined) milestone.milestoneType = milestoneType;
    if (sequence !== undefined && sequence !== '') milestone.sequence = Number(sequence);
    if (percent !== undefined && percent !== '') milestone.percent = Number(percent);
    if (expectedAmount !== undefined && expectedAmount !== '') {
      const amount = Number(expectedAmount);
      if (!(amount > 0)) {
        return res
          .status(400)
          .json({ success: false, message: 'Expected amount must be greater than zero' });
      }
      if (amount < (milestone.collectedAmount || 0)) {
        return res.status(400).json({
          success: false,
          message: 'Expected amount cannot be less than what has already been collected',
        });
      }
      milestone.expectedAmount = amount;
    }
    if (dueDate !== undefined) milestone.dueDate = dueDate ? new Date(dueDate) : null;
    if (notes !== undefined) milestone.notes = (notes || '').trim();

    // Cancelling is the only stage the user sets directly; the rest follow the money
    if (stage === 'Cancelled' || (stage && milestone.stage === 'Cancelled')) {
      milestone.stage = stage;
    }
    if (milestone.stage !== 'Cancelled') milestone.refreshStage();

    await milestone.save();

    res.status(200).json({ success: true, message: 'Milestone updated', data: milestone });
  } catch (error) {
    console.error('Error updating harvesting:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to update milestone' });
  }
};

// @desc    Soft-delete a milestone
// @route   DELETE /api/harvestings/:id
// @access  Private
const deleteHarvesting = async (req, res) => {
  try {
    const milestone = await Harvesting.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!milestone) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    const linked = await Payment.countDocuments({ harvesting: milestone._id, status: 0 });
    if (linked > 0) {
      return res.status(400).json({
        success: false,
        message: `${linked} payment(s) are recorded against this milestone — it cannot be deleted`,
      });
    }

    milestone.status = 2;
    await milestone.save();

    res.status(200).json({ success: true, message: 'Milestone deleted' });
  } catch (error) {
    console.error('Error deleting harvesting:', error);
    res.status(500).json({ success: false, message: 'Failed to delete milestone' });
  }
};

/*
  Build a starting schedule straight from the agreement: the advance the
  customer signed up to, then the balance. It saves typing the two rows every
  business has on every deal, and the user is free to edit or extend it after.
*/
// @desc    Generate a default schedule for a customer
// @route   POST /api/harvestings/generate/:customerId
// @access  Private
const generateSchedule = async (req, res) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.customerId, status: { $ne: 2 } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const existing = await Harvesting.countDocuments({
      customer: customer._id,
      status: { $ne: 2 },
    });
    if (existing > 0) {
      return res.status(400).json({
        success: false,
        message: `${customer.customerName} already has a schedule — add milestones to it instead`,
      });
    }

    const total = customer.totalAmount || 0;
    if (!(total > 0)) {
      return res.status(400).json({
        success: false,
        message: 'This customer has no agreement value to build a schedule from',
      });
    }

    const advance = Math.min(customer.advanceAmount || 0, total);
    const balance = Math.max(total - advance, 0);
    const balanceDays = Number(req.body?.balanceDueInDays) || 30;

    const rows = [];

    if (advance > 0) {
      rows.push({
        milestoneName: 'Advance on agreement',
        milestoneType: 'Advance',
        sequence: 1,
        percent: customer.advancePercent || Math.round((advance / total) * 100),
        expectedAmount: advance,
        dueDate: new Date(),
      });
    }

    if (balance > 0) {
      rows.push({
        milestoneName: 'Balance on delivery',
        milestoneType: 'Balance',
        sequence: rows.length + 1,
        percent: Math.round((balance / total) * 100),
        expectedAmount: balance,
        dueDate: new Date(Date.now() + balanceDays * 24 * 60 * 60 * 1000),
      });
    }

    const created = [];
    // Saved one at a time so each row runs the pre-save hook that assigns its id
    for (const row of rows) {
      const milestone = new Harvesting({ ...row, createdByName: req.user?.name || '' });
      applyCustomerSnapshot(milestone, customer);
      await milestone.save();
      created.push(milestone);
    }

    res.status(201).json({
      success: true,
      message: `${created.length} milestone(s) created for ${customer.customerName}`,
      data: created,
    });
  } catch (error) {
    console.error('Error generating schedule:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to generate schedule' });
  }
};

module.exports = {
  getHarvestings,
  getHarvesting,
  createHarvesting,
  updateHarvesting,
  deleteHarvesting,
  generateSchedule,
  syncMilestoneCollected,
};
