const Payment = require('../models/Payment.model');
const Harvesting = require('../models/Harvesting.model');
const Customer = require('../models/Customer.model');
const Settings = require('../models/Settings.model');
const { buildInvoicePdf } = require('../utils/invoicePdf');
const { syncMilestoneCollected } = require('./harvesting.controller');

/*
  Manage Payment - money actually received.

  Recording a payment does three things at once:
    1. writes the Payment (which mints its own invoice number),
    2. mirrors it into Customer.payments so the collected / outstanding
       figures on Manage Customers stay right,
    3. rolls the linked Harvesting milestone forward.

  The invoice PDF is then available at /api/payments/:id/invoice for the
  advance, for each milestone, for the balance - for every payment recorded.
*/

const buildTotals = (rows) => {
  const collected = rows.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
  const now = new Date();
  const thisMonth = rows.filter((p) => {
    const d = new Date(p.paidOn);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  return {
    totalPayments: rows.length,
    totalCollected: collected,
    monthPayments: thisMonth.length,
    monthCollected: thisMonth.reduce((sum, p) => sum + (p.totalAmount || 0), 0),
    advanceCount: rows.filter((p) => p.paymentType === 'Advance').length,
    taxCollected: rows.reduce((sum, p) => sum + (p.taxAmount || 0), 0),
  };
};

// @desc    List payments
// @route   GET /api/payments
// @access  Private
const getPayments = async (req, res) => {
  try {
    const { search, customer, paymentType, mode } = req.query;
    const query = { status: 0 };

    if (customer && customer.trim() !== '') query.customer = customer.trim();
    if (paymentType && paymentType.trim() !== '' && paymentType !== 'All') {
      query.paymentType = paymentType.trim();
    }
    if (mode && mode.trim() !== '' && mode !== 'All') query.mode = mode.trim();

    if (search && search.trim() !== '') {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [
        { paymentId: regex },
        { invoiceNumber: regex },
        { customerName: regex },
        { customerCode: regex },
        { 'billTo.companyName': regex },
        { reference: regex },
        { milestoneName: regex },
      ];
    }

    const payments = await Payment.find(query).sort({ paidOn: -1, createdAt: -1 });
    const all = await Payment.find({ status: 0 });

    res.status(200).json({
      success: true,
      count: payments.length,
      totals: buildTotals(all),
      data: payments,
    });
  } catch (error) {
    console.error('Error getting payments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payments' });
  }
};

// @desc    Get one payment
// @route   GET /api/payments/:id
// @access  Private
const getPayment = async (req, res) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    res.status(200).json({ success: true, data: payment });
  } catch (error) {
    console.error('Error getting payment:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payment' });
  }
};

// @desc    Record a payment (and mint its invoice)
// @route   POST /api/payments
// @access  Private
const createPayment = async (req, res) => {
  try {
    const {
      customer: customerId,
      harvesting: harvestingId,
      paymentType,
      description,
      amount,
      taxPercent,
      mode,
      reference,
      paidOn,
      notes,
    } = req.body;

    if (!customerId) {
      return res.status(400).json({ success: false, message: 'Customer is required' });
    }

    const customer = await Customer.findOne({ _id: customerId, status: { $ne: 2 } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const value = amount !== undefined && amount !== '' ? Number(amount) : 0;
    if (!(value > 0)) {
      return res
        .status(400)
        .json({ success: false, message: 'Payment amount must be greater than zero' });
    }

    // A payment may settle a scheduled milestone, or stand on its own
    let milestone = null;
    if (harvestingId) {
      milestone = await Harvesting.findOne({ _id: harvestingId, status: { $ne: 2 } });
      if (!milestone) {
        return res.status(404).json({ success: false, message: 'Milestone not found' });
      }
      if (String(milestone.customer) !== String(customer._id)) {
        return res.status(400).json({
          success: false,
          message: 'That milestone belongs to a different customer',
        });
      }
      if (value > milestone.pendingAmount) {
        return res.status(400).json({
          success: false,
          message: `Only ${milestone.pendingAmount} is outstanding on "${milestone.milestoneName}"`,
        });
      }
    }

    const payment = new Payment({
      customer: customer._id,
      customerName: customer.customerName || '',
      customerCode: customer.customerId || '',
      billTo: {
        companyName: customer.companyName || '',
        contactName: customer.customerName || '',
        address: customer.address || '',
        phone: customer.phone || '',
        email: customer.email || '',
        gstNumber: customer.gstNumber || '',
      },
      harvesting: milestone?._id || null,
      milestoneName: milestone?.milestoneName || '',
      serviceName: customer.serviceName || '',
      packageName: customer.packageName || '',
      description: (description || '').trim(),
      paymentType: paymentType || (milestone?.milestoneType === 'Advance' ? 'Advance' : 'Other'),
      agreementTotal: customer.totalAmount || 0,
      amount: value,
      taxPercent: taxPercent !== undefined && taxPercent !== '' ? Number(taxPercent) : 0,
      mode: mode || 'UPI',
      reference: (reference || '').trim(),
      paidOn: paidOn ? new Date(paidOn) : new Date(),
      notes: (notes || '').trim(),
      receivedBy: req.user?.name || '',
      invoiceGeneratedAt: new Date(),
    });

    await payment.save();

    /*
      Mirror into the customer's embedded list. Manage Customers computes
      collected / outstanding from that array, so skipping this would make the
      two screens disagree.
    */
    customer.payments.push({
      label: payment.description || payment.milestoneName || payment.paymentType,
      amount: payment.amount,
      mode: payment.mode,
      reference: payment.reference,
      paidOn: payment.paidOn,
    });
    await customer.save();
    payment.customerPaymentId = customer.payments[customer.payments.length - 1]._id;
    await payment.save();

    if (milestone) await syncMilestoneCollected(milestone._id);

    res.status(201).json({
      success: true,
      message: `Payment recorded — invoice ${payment.invoiceNumber} generated`,
      data: payment,
    });
  } catch (error) {
    console.error('Error recording payment:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to record payment' });
  }
};

// @desc    Update a payment
// @route   PUT /api/payments/:id
// @access  Private
const updatePayment = async (req, res) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    const { description, amount, taxPercent, mode, reference, paidOn, notes, paymentType } = req.body;

    if (amount !== undefined && amount !== '') {
      const value = Number(amount);
      if (!(value > 0)) {
        return res
          .status(400)
          .json({ success: false, message: 'Payment amount must be greater than zero' });
      }

      // Editing must not push the milestone past what it expects
      if (payment.harvesting) {
        const milestone = await Harvesting.findOne({
          _id: payment.harvesting,
          status: { $ne: 2 },
        });
        if (milestone) {
          const otherCollected = (milestone.collectedAmount || 0) - (payment.amount || 0);
          if (otherCollected + value > (milestone.expectedAmount || 0)) {
            return res.status(400).json({
              success: false,
              message: `That would exceed the amount expected on "${milestone.milestoneName}"`,
            });
          }
        }
      }

      payment.amount = value;
    }

    if (description !== undefined) payment.description = (description || '').trim();
    if (taxPercent !== undefined && taxPercent !== '') payment.taxPercent = Number(taxPercent);
    if (mode !== undefined) payment.mode = mode;
    if (paymentType !== undefined) payment.paymentType = paymentType;
    if (reference !== undefined) payment.reference = (reference || '').trim();
    if (paidOn !== undefined) payment.paidOn = paidOn ? new Date(paidOn) : payment.paidOn;
    if (notes !== undefined) payment.notes = (notes || '').trim();

    await payment.save();

    // Keep the customer's embedded copy in step
    const customer = await Customer.findOne({ _id: payment.customer, status: { $ne: 2 } });
    if (customer && payment.customerPaymentId) {
      const mirrored = customer.payments.id(payment.customerPaymentId);
      if (mirrored) {
        mirrored.label = payment.description || payment.milestoneName || payment.paymentType;
        mirrored.amount = payment.amount;
        mirrored.mode = payment.mode;
        mirrored.reference = payment.reference;
        mirrored.paidOn = payment.paidOn;
        await customer.save();
      }
    }

    if (payment.harvesting) await syncMilestoneCollected(payment.harvesting);

    res.status(200).json({
      success: true,
      message: `Payment updated — invoice ${payment.invoiceNumber} re-issued`,
      data: payment,
    });
  } catch (error) {
    console.error('Error updating payment:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to update payment' });
  }
};

// @desc    Soft-delete a payment
// @route   DELETE /api/payments/:id
// @access  Private
const deletePayment = async (req, res) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    payment.status = 2;
    await payment.save();

    // Pull the mirrored entry so the customer's collected total drops with it
    const customer = await Customer.findOne({ _id: payment.customer, status: { $ne: 2 } });
    if (customer && payment.customerPaymentId) {
      const mirrored = customer.payments.id(payment.customerPaymentId);
      if (mirrored) {
        mirrored.deleteOne();
        await customer.save();
      }
    }

    if (payment.harvesting) await syncMilestoneCollected(payment.harvesting);

    res.status(200).json({ success: true, message: 'Payment deleted' });
  } catch (error) {
    console.error('Error deleting payment:', error);
    res.status(500).json({ success: false, message: 'Failed to delete payment' });
  }
};

// @desc    Download the invoice PDF for a payment
// @route   GET /api/payments/:id/invoice
// @access  Private
const downloadInvoice = async (req, res) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    const company = await Settings.findOne();
    const fileName = `${(payment.invoiceNumber || 'invoice').replace(/[^\w.-]+/g, '-')}.pdf`;

    /*
      What the customer had already paid on this project before this invoice.
      Worked out live rather than snapshotted, so an invoice stays arithmetically
      correct after an earlier payment is corrected or removed.
    */
    const earlier = await Payment.find({
      customer: payment.customer,
      status: 0,
      _id: { $ne: payment._id },
      createdAt: { $lt: payment.createdAt },
    }).select('amount');
    const paidBefore = earlier.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    if (!payment.invoiceGeneratedAt) {
      payment.invoiceGeneratedAt = new Date();
      await payment.save();
    }

    await buildInvoicePdf(payment, company, res, { paidBefore });
  } catch (error) {
    console.error('Error generating invoice:', error);
    // Headers may already be on the wire once the PDF starts streaming
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to generate invoice' });
    } else {
      res.end();
    }
  }
};

module.exports = {
  getPayments,
  getPayment,
  createPayment,
  updatePayment,
  deletePayment,
  downloadInvoice,
};
