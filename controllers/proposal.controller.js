const Proposal = require('../models/Proposal.model');
const Service = require('../models/Service.model');
const Package = require('../models/Package.model');
const Lead = require('../models/Lead.model');
const Settings = require('../models/Settings.model');

const DEFAULT_VALID_DAYS = 30;

/*
  Packages live in their own collection, so a Service loaded here has none
  attached. Hang the active tiers off each service before snapshotting, in the
  display order the proposal prints them in.
*/
const withPackages = async (services) => {
  const list = Array.isArray(services) ? services : [services];
  const packages = await Package.find({
    service: { $in: list.map((s) => s._id) },
    isActive: true,
  }).sort({ displayOrder: 1, price: 1, createdAt: 1 });

  const decorated = list.map((s) => {
    const own = packages
      .filter((p) => String(p.service) === String(s._id))
      .map((p) => p.toJSON());

    // proposalReady is a Service virtual that can only be answered with the join
    return {
      ...s.toJSON(),
      packages: own,
      packageCount: own.length,
      startingPrice: own.length > 0 ? Math.min(...own.map((p) => p.price || 0)) : null,
      // kept apart so a failure can name the part that is actually missing
      hasProposalContent: (s.proposal?.executiveSummary || []).length > 0,
      proposalReady: Boolean(
        (s.proposal?.executiveSummary || []).length > 0 && own.length > 0
      ),
    };
  });

  return Array.isArray(services) ? decorated : decorated[0];
};

// Freeze a service's proposal content onto the proposal document
const snapshotService = (service) => {
  const p = service.proposal || {};
  return {
    serviceId: service._id,
    name: service.name,
    headline: p.headline || service.name,
    executiveSummary: p.executiveSummary || [],
    whyChooseUs: p.whyChooseUs || [],
    aboutText: p.aboutText || '',
    companyFacts: p.companyFacts || [],
    corePrinciples: p.corePrinciples || [],
    industries: p.industries || '',
    capabilities: p.capabilities || [],
    keyObjectives: p.keyObjectives || [],
    featureGroups: p.featureGroups || [],
    approach: p.approach || [],
    phases: p.phases || [],
    team: p.team || [],
    successMetrics: p.successMetrics || [],
    technicalSpecs: p.technicalSpecs || [],
    deliverables: p.deliverables || [],
    timeline: p.timeline || [],
    paymentMilestones: p.paymentMilestones || [],
    packagesIntro: p.packagesIntro || '',
    /*
      Packages come from the Package collection now. The caller loads them and
      hangs them off the service, so the snapshot below is unchanged - the
      proposal keeps storing tier details by value.
    */
    packages: (service.packages || [])
      .filter((pkg) => pkg.isActive !== false && pkg.status !== 1)
      .map((pkg) => ({
        name: pkg.name,
        targetReach: pkg.targetReach || '',
        features: pkg.deliverables || pkg.features || [],
        description: pkg.description || '',
        price: pkg.price || 0,
        priceType: pkg.priceType || 'fixed',
        billingCycle: pkg.billingCycle || 'One Time',
        recurringPrice: pkg.recurringPrice || 0,
        recurringCycle: pkg.recurringCycle || '',
        deliveryDays: pkg.deliveryDays || 0,
        isPopular: Boolean(pkg.isPopular),
      })),
    addOns: p.addOns || [],
    supportPlan: p.supportPlan || [],
    caseStudies: p.caseStudies || [],
    faqs: p.faqs || [],
    assumptions: p.assumptions || [],
    exclusions: p.exclusions || [],
    termsAndConditions: p.termsAndConditions || [],
    acceptanceNote: p.acceptanceNote || '',
  };
};

// @desc    List proposals
// @route   GET /api/proposals
// @access  Private
const getProposals = async (req, res) => {
  try {
    const { search, lead } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { preparedFor: { $regex: term, $options: 'i' } },
        { proposalId: { $regex: term, $options: 'i' } },
      ];
    }
    if (lead && lead.trim() !== '') query.lead = lead.trim();

    const proposals = await Proposal.find(query).sort({ createdAt: -1 });
    const all = await Proposal.find({ status: { $ne: 2 } });

    res.status(200).json({
      success: true,
      count: proposals.length,
      totals: {
        totalProposals: all.length,
        sent: all.filter((p) => p.proposalStatus === 'Sent').length,
        viewed: all.filter((p) => p.proposalStatus === 'Viewed').length,
        accepted: all.filter((p) => p.proposalStatus === 'Accepted').length,
      },
      data: proposals,
    });
  } catch (error) {
    console.error('Error getting proposals:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch proposals' });
  }
};

// @desc    Generate a proposal for a lead from the chosen services
// @route   POST /api/proposals/generate/:leadId
// @access  Private
const generateProposal = async (req, res) => {
  try {
    const { serviceIds, validDays } = req.body;

    const lead = await Lead.findOne({ _id: req.params.leadId, isSoftDeleted: false });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    // Fall back to whatever services are already saved on the lead
    const ids = Array.isArray(serviceIds) && serviceIds.length ? serviceIds : null;
    let services = [];

    if (ids) {
      services = await Service.find({ _id: { $in: ids }, status: { $ne: 2 } });
    } else if ((lead.services || []).length) {
      services = await Service.find({ name: { $in: lead.services }, status: { $ne: 2 } });
    }

    services = services.length ? await withPackages(services) : [];

    if (services.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one service to build the proposal from.',
      });
    }

    /*
      Every service the lead asked for goes into ONE proposal document, but a
      service with no proposal content contributes nothing to it - it would
      still be named on the cover and in the contents while its chapter came
      out blank. Drop those, and say which ones were left out.
    */
    const notReady = services.filter((s) => !s.proposalReady);
    if (notReady.length === services.length) {
      /*
        Two different things make a service unquotable and the fix differs, so
        say which one it is rather than blaming the content every time.
      */
      const noContent = notReady.filter((s) => !s.hasProposalContent);
      const noPackages = notReady.filter((s) => s.hasProposalContent && !s.packageCount);

      const reasons = [];
      if (noContent.length) {
        reasons.push(
          `no proposal content written for ${noContent.map((s) => s.name).join(', ')}`
        );
      }
      if (noPackages.length) {
        reasons.push(
          `no active package priced for ${noPackages.map((s) => s.name).join(', ')}`
        );
      }

      return res.status(400).json({
        success: false,
        message: `Cannot build the proposal: ${reasons.join('; ')}.`,
        missingContent: noContent.map((s) => s.name),
        missingPackages: noPackages.map((s) => s.name),
      });
    }

    const quoted = services.filter((s) => s.proposalReady);

    const proposal = new Proposal({
      lead: lead._id,
      customLeadId: lead.customLeadId || '',
      preparedFor: (lead.companyName || lead.leadName || '').trim(),
      contactPhone: lead.leadPhone || '',
      contactEmail: lead.leadEmail || '',
      services: quoted.map(snapshotService),
      createdBy: req.user?.name || '',
    });

    proposal.issueLink(
      validDays !== undefined && validDays !== '' ? Number(validDays) : DEFAULT_VALID_DAYS
    );

    await proposal.save();

    const built =
      quoted.length > 1
        ? `Proposal ${proposal.proposalId} created for ${proposal.preparedFor}, covering ${quoted.length} services in one document`
        : `Proposal ${proposal.proposalId} created for ${proposal.preparedFor}`;

    res.status(201).json({
      success: true,
      message: notReady.length
        ? `${built}. Left out (no proposal content): ${notReady.map((s) => s.name).join(', ')}.`
        : built,
      skipped: notReady.map((s) => s.name),
      data: proposal,
    });
  } catch (error) {
    console.error('Error generating proposal:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to generate proposal' });
  }
};

// @desc    Preview a service's proposal without saving anything
// @route   GET /api/proposals/preview/:serviceId
// @access  Private
const previewProposal = async (req, res) => {
  try {
    const found = await Service.findOne({ _id: req.params.serviceId, status: { $ne: 2 } });
    if (!found) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    const service = await withPackages(found);

    const company = await Settings.findOne();

    res.status(200).json({
      success: true,
      preview: true,
      data: {
        proposalId: 'PREVIEW',
        preparedFor: req.query.preparedFor || 'Sample Client',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + DEFAULT_VALID_DAYS * 86400000),
        services: [snapshotService(service)],
        provider: buildProvider(company),
        ready: service.proposalReady,
      },
    });
  } catch (error) {
    console.error('Error previewing proposal:', error);
    res.status(500).json({ success: false, message: 'Failed to build preview' });
  }
};

const buildProvider = (company) =>
  company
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
    : null;

// @desc    Re-issue a proposal's share link
// @route   PATCH /api/proposals/:id/reissue-link
// @access  Private
const reissueLink = async (req, res) => {
  try {
    const proposal = await Proposal.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Proposal not found' });
    }

    proposal.issueLink(
      req.body?.validDays !== undefined && req.body.validDays !== ''
        ? Number(req.body.validDays)
        : DEFAULT_VALID_DAYS
    );
    await proposal.save();

    res.status(200).json({
      success: true,
      message: 'A new proposal link has been issued. The previous one no longer works.',
      data: proposal,
    });
  } catch (error) {
    console.error('Error re-issuing proposal link:', error);
    res.status(500).json({ success: false, message: 'Failed to re-issue link' });
  }
};

// @desc    Soft delete a proposal
// @route   DELETE /api/proposals/:id
// @access  Private
const deleteProposal = async (req, res) => {
  try {
    const proposal = await Proposal.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Proposal not found' });
    }
    proposal.status = 2;
    await proposal.save();
    res.status(200).json({ success: true, message: 'Proposal deleted' });
  } catch (error) {
    console.error('Error deleting proposal:', error);
    res.status(500).json({ success: false, message: 'Failed to delete proposal' });
  }
};

/* ─────────────────────────────────────────────
   PUBLIC - the client opens this from the link
   ───────────────────────────────────────────── */

// @desc    Fetch a proposal by its share token
// @route   GET /api/public-proposals/:token
// @access  Public (token only)
const getPublicProposal = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token || token.length < 32) {
      return res.status(404).json({ success: false, message: 'Invalid proposal link' });
    }

    const proposal = await Proposal.findOne({ token, status: { $ne: 2 } });
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'This proposal link is not valid.' });
    }

    if (proposal.expiresAt && new Date(proposal.expiresAt) <= new Date()) {
      proposal.proposalStatus = 'Expired';
      await proposal.save();
      return res.status(200).json({ success: true, expired: true, data: null });
    }

    // Track that the client opened it
    proposal.viewCount += 1;
    if (!proposal.viewedAt) proposal.viewedAt = new Date();
    if (proposal.proposalStatus === 'Sent') proposal.proposalStatus = 'Viewed';
    await proposal.save();

    const company = await Settings.findOne();

    res.status(200).json({
      success: true,
      expired: false,
      data: {
        proposalId: proposal.proposalId,
        preparedFor: proposal.preparedFor,
        createdAt: proposal.createdAt,
        expiresAt: proposal.expiresAt,
        services: proposal.services,
        provider: buildProvider(company),
      },
    });
  } catch (error) {
    console.error('Error fetching public proposal:', error);
    res.status(500).json({ success: false, message: 'Failed to load proposal' });
  }
};

module.exports = {
  getProposals,
  generateProposal,
  previewProposal,
  reissueLink,
  deleteProposal,
  getPublicProposal,
};
