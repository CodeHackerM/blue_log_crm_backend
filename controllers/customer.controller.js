const Customer = require('../models/Customer.model');
const Lead = require('../models/Lead.model');
const Settings = require('../models/Settings.model');
const Project = require('../models/Project.model');

const DEFAULT_LINK_VALID_DAYS = 30;

// @desc    List customers (read-only in the UI)
// @route   GET /api/customers
// @access  Private
const getCustomers = async (req, res) => {
  try {
    const { search, agreementStatus } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { customerName: { $regex: term, $options: 'i' } },
        { companyName: { $regex: term, $options: 'i' } },
        { customerId: { $regex: term, $options: 'i' } },
        { phone: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
      ];
    }

    if (agreementStatus && agreementStatus.trim() !== '') {
      query.agreementStatus = agreementStatus.trim();
    }

    const customers = await Customer.find(query).sort({ createdAt: -1 });

    const all = await Customer.find({ status: { $ne: 2 } });
    const totalValue = all.reduce((sum, c) => sum + (c.totalAmount || 0), 0);
    const collected = all.reduce((sum, c) => sum + c.paidAmount, 0);

    res.status(200).json({
      success: true,
      count: customers.length,
      totals: {
        totalCustomers: all.length,
        signedAgreements: all.filter((c) => c.agreementStatus === 'Signed').length,
        pendingSignature: all.filter((c) => c.agreementStatus === 'Sent').length,
        totalValue,
        collected,
        outstanding: Math.max(totalValue - collected, 0),
      },
      data: customers,
    });
  } catch (error) {
    console.error('Error getting customers:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch customers' });
  }
};

// @desc    Get one customer
// @route   GET /api/customers/:id
// @access  Private
const getCustomer = async (req, res) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    console.error('Error getting customer:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch customer' });
  }
};

// @desc    Convert a lead into a customer and issue the agreement link
// @route   POST /api/customers/convert/:leadId
// @access  Private
const convertLead = async (req, res) => {
  try {
    const {
      customerName,
      companyName,
      phone,
      email,
      address,
      gstNumber,
      serviceName,
      packageName,
      scopeSummary,
      totalAmount,
      advancePercent,
      advanceAmount,
      linkValidDays,
      notes,
    } = req.body;

    const lead = await Lead.findOne({ _id: req.params.leadId, isSoftDeleted: false });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    const existing = await Customer.findOne({ lead: lead._id, status: { $ne: 2 } });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `This lead was already converted (${existing.customerId})`,
      });
    }

    const total = totalAmount !== undefined && totalAmount !== '' ? Number(totalAmount) : 0;
    if (total <= 0) {
      return res
        .status(400)
        .json({ success: false, message: 'Total agreement amount must be greater than zero' });
    }

    const percent =
      advancePercent !== undefined && advancePercent !== '' ? Number(advancePercent) : 50;
    if (percent < 0 || percent > 100) {
      return res
        .status(400)
        .json({ success: false, message: 'Advance percentage must be between 0 and 100' });
    }

    // An explicit advance amount wins; otherwise derive it from the percentage
    const advance =
      advanceAmount !== undefined && advanceAmount !== ''
        ? Number(advanceAmount)
        : Math.round((total * percent) / 100);

    if (advance > total) {
      return res
        .status(400)
        .json({ success: false, message: 'Advance cannot be more than the total amount' });
    }

    const customer = new Customer({
      lead: lead._id,
      customLeadId: lead.customLeadId || '',
      customerName: (customerName || lead.leadName || '').trim(),
      companyName: (companyName || lead.companyName || '').trim(),
      phone: (phone || lead.leadPhone || '').trim(),
      email: (email || lead.leadEmail || '').trim(),
      address: (address || lead.address || '').trim(),
      gstNumber: (gstNumber || '').trim(),
      serviceName: (serviceName || lead.productType || '').trim(),
      packageName: (packageName || '').trim(),
      scopeSummary: (scopeSummary || '').trim(),
      totalAmount: total,
      advancePercent: percent,
      advanceAmount: advance,
      convertedBy: req.user?.name || '',
      notes: (notes || '').trim(),
    });

    if (!customer.customerName) {
      return res.status(400).json({ success: false, message: 'Customer name is required' });
    }

    const validDays =
      linkValidDays !== undefined && linkValidDays !== '' ? Number(linkValidDays) : DEFAULT_LINK_VALID_DAYS;
    customer.issueAgreementLink(validDays);

    await customer.save();

    // Mark the originating lead as converted (status 6 = Customer)
    lead.status = 6;
    await lead.save();

    /*
      Open the delivery project straight away so the work is trackable the
      moment the customer exists - this is the hand-off from sales to delivery.
    */
    const project = await Project.create({
      customer: customer._id,
      customerName: customer.customerName,
      customerCode: customer.customerId,
      title: `${customer.serviceName || 'Project'} - ${customer.companyName || customer.customerName}`,
      description: customer.scopeSummary || '',
      serviceName: customer.serviceName,
      packageName: customer.packageName,
      stage: 'Not Started',
    });

    res.status(201).json({
      success: true,
      message: `${customer.customerName} converted to customer ${customer.customerId}`,
      data: customer,
      project,
    });
  } catch (error) {
    console.error('Error converting lead:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to convert lead' });
  }
};

// @desc    Re-issue an agreement link (new token, fresh window)
// @route   PATCH /api/customers/:id/reissue-link
// @access  Private
const reissueAgreementLink = async (req, res) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    if (customer.agreementStatus === 'Signed') {
      return res.status(400).json({
        success: false,
        message: 'This agreement is already signed and cannot be re-issued',
      });
    }

    const validDays =
      req.body?.linkValidDays !== undefined && req.body.linkValidDays !== ''
        ? Number(req.body.linkValidDays)
        : DEFAULT_LINK_VALID_DAYS;

    customer.issueAgreementLink(validDays);
    await customer.save();

    res.status(200).json({
      success: true,
      message: 'A new signing link has been issued. The previous link no longer works.',
      data: customer,
    });
  } catch (error) {
    console.error('Error re-issuing agreement link:', error);
    res.status(500).json({ success: false, message: 'Failed to re-issue link' });
  }
};

// @desc    Record a payment against a customer
// @route   POST /api/customers/:id/payments
// @access  Private
const addPayment = async (req, res) => {
  try {
    const { label, amount, mode, reference, paidOn } = req.body;

    const customer = await Customer.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const value = amount !== undefined && amount !== '' ? Number(amount) : 0;
    if (value <= 0) {
      return res
        .status(400)
        .json({ success: false, message: 'Payment amount must be greater than zero' });
    }

    customer.payments.push({
      label: (label || '').trim(),
      amount: value,
      mode: mode || '',
      reference: (reference || '').trim(),
      paidOn: paidOn ? new Date(paidOn) : new Date(),
    });

    await customer.save();

    res.status(201).json({ success: true, message: 'Payment recorded', data: customer });
  } catch (error) {
    console.error('Error recording payment:', error);
    res.status(500).json({ success: false, message: 'Failed to record payment' });
  }
};

/* ─────────────────────────────────────────────────────────────
   PUBLIC endpoints - the customer has no CRM login, so these are
   reachable only with the random agreement token.
   ───────────────────────────────────────────────────────────── */

// Only what the signing page needs - never the whole customer record
const buildPublicAgreement = (customer, company) => ({
  agreementNumber: customer.agreementNumber,
  customerName: customer.customerName,
  companyName: customer.companyName,
  address: customer.address,
  email: customer.email,
  phone: customer.phone,
  gstNumber: customer.gstNumber,
  serviceName: customer.serviceName,
  packageName: customer.packageName,
  scopeSummary: customer.scopeSummary,
  totalAmount: customer.totalAmount,
  advancePercent: customer.advancePercent,
  advanceAmount: customer.advanceAmount,
  balanceAmount: Math.max((customer.totalAmount || 0) - (customer.advanceAmount || 0), 0),
  agreementStatus: customer.agreementStatus,
  agreementSentAt: customer.agreementSentAt,
  agreementExpiresAt: customer.agreementExpiresAt,
  agreementSignedAt: customer.agreementSignedAt,
  signerName: customer.signerName,
  signatureImage: customer.signatureImage,
  provider: company
    ? {
        title: company.title || '',
        registeredName: company.registeredName || '',
        address: company.address || '',
        pincode: company.pincode || '',
        email: company.email || '',
        phone: company.phone || '',
        website: company.website || '',
        logo: company.logo || '',
      }
    : null,
});

// @desc    Fetch an agreement for signing
// @route   GET /api/agreements/:token
// @access  Public (token only)
const getPublicAgreement = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token || token.length < 32) {
      return res.status(404).json({ success: false, message: 'Invalid agreement link' });
    }

    const customer = await Customer.findOne({ agreementToken: token, status: { $ne: 2 } });
    if (!customer) {
      return res
        .status(404)
        .json({ success: false, message: 'This agreement link is not valid.' });
    }

    // Expire lazily on read so a stale link cannot be signed
    if (
      customer.agreementStatus === 'Sent' &&
      customer.agreementExpiresAt &&
      new Date(customer.agreementExpiresAt) <= new Date()
    ) {
      customer.agreementStatus = 'Expired';
      await customer.save();
    }

    const company = await Settings.findOne();

    res.status(200).json({
      success: true,
      expired: customer.agreementStatus === 'Expired',
      signed: customer.agreementStatus === 'Signed',
      cancelled: customer.agreementStatus === 'Cancelled',
      data: buildPublicAgreement(customer, company),
    });
  } catch (error) {
    console.error('Error fetching public agreement:', error);
    res.status(500).json({ success: false, message: 'Failed to load agreement' });
  }
};

// @desc    Sign an agreement
// @route   POST /api/agreements/:token/sign
// @access  Public (token only)
const signPublicAgreement = async (req, res) => {
  try {
    const { token } = req.params;
    const { signerName, signatureImage, agreed } = req.body;

    const customer = await Customer.findOne({ agreementToken: token, status: { $ne: 2 } });
    if (!customer) {
      return res
        .status(404)
        .json({ success: false, message: 'This agreement link is not valid.' });
    }

    if (customer.agreementStatus === 'Signed') {
      return res
        .status(400)
        .json({ success: false, message: 'This agreement has already been signed.' });
    }

    if (customer.agreementStatus === 'Cancelled') {
      return res
        .status(400)
        .json({ success: false, message: 'This agreement has been cancelled.' });
    }

    if (
      !customer.agreementExpiresAt ||
      new Date(customer.agreementExpiresAt) <= new Date()
    ) {
      customer.agreementStatus = 'Expired';
      await customer.save();
      return res.status(400).json({
        success: false,
        message: 'This signing link has expired. Please ask for a new one.',
      });
    }

    if (!agreed) {
      return res
        .status(400)
        .json({ success: false, message: 'Please tick the box to accept the terms.' });
    }
    if (!signerName || !signerName.trim()) {
      return res.status(400).json({ success: false, message: 'Please type your full name.' });
    }
    if (!signatureImage || !String(signatureImage).startsWith('data:image/')) {
      return res.status(400).json({ success: false, message: 'Please draw your signature.' });
    }

    customer.agreementStatus = 'Signed';
    customer.agreementSignedAt = new Date();
    customer.signerName = signerName.trim();
    customer.signatureImage = signatureImage;
    customer.signerAgreed = true;
    customer.signerIp = (
      req.headers['x-forwarded-for']?.split(',')[0] ||
      req.socket?.remoteAddress ||
      ''
    ).trim();

    // The token is spent once signed, so the link cannot be reused
    customer.agreementToken = '';

    await customer.save();

    res.status(200).json({
      success: true,
      message: 'Agreement signed successfully',
    });
  } catch (error) {
    console.error('Error signing agreement:', error);
    res.status(500).json({ success: false, message: 'Failed to sign agreement' });
  }
};

module.exports = {
  getCustomers,
  getCustomer,
  convertLead,
  reissueAgreementLink,
  addPayment,
  getPublicAgreement,
  signPublicAgreement,
};
