const Lead = require('../models/Lead.model');
const Customer = require('../models/Customer.model');

/*
  STATUS CODES:
  0 - Active
  1 - Inactive
  2 - Delete (Soft deleted)
  3 - New Lead
  4 - Spam Lead
  5 - Dead Lead
  6 - Customer
  7 - Followup Scheduled
  8 - Inactivate
  9 - Interested
  10 - Not Interested
*/

// Pre-populate sample leads matching the reference screenshot if collection is empty
const seedSampleLeads = async () => {
  const count = await Lead.countDocuments({ isSoftDeleted: false });
  if (count === 0) {
    const sampleLeads = [
      {
        companyName: 'Gen Z Digital Inst...',
        companyPhone: '+91 8595015283',
        leadName: 'Gen Z Digital Inst...',
        leadPhone: '+91 8595015283',
        leadEmail: 'contact@genzdigital.com',
        gender: 'Male',
        dob: new Date('1998-05-15'),
        address: 'Bangalore, Karnataka',
        productType: 'Website - 1',
        registrationDate: new Date('2026-08-10'),
        lastFollowupDate: new Date('2026-08-11'),
        salesPerson: 'Hariharan PS',
        leadSource: 'Facebook Ads',
        potentialType: 'High Potential',
        status: 3, // New Lead
        category: 'Lead',
      },
      {
        companyName: 'Fashion hub',
        companyPhone: '+91 9004030555',
        leadName: 'Unknown',
        leadPhone: '+91 9004030555',
        leadEmail: 'info@fashionhub.in',
        gender: 'Female',
        dob: new Date('1995-10-20'),
        address: 'Mumbai, Maharashtra',
        productType: 'SEO - 2',
        registrationDate: new Date('2026-08-08'),
        lastFollowupDate: new Date('2026-08-10'),
        salesPerson: 'Hari Vignesh S',
        leadSource: 'Facebook Ads',
        potentialType: 'Medium Potential',
        status: 3, // New Lead
        category: 'Lead',
      },
      {
        companyName: 'Whatsapp Lead',
        companyPhone: '+1 7542079053',
        leadName: 'Unknown',
        leadPhone: '+1 7542079053',
        leadEmail: '',
        productType: 'Website - 1',
        registrationDate: new Date('2026-08-08'),
        lastFollowupDate: new Date('2026-08-10'),
        salesPerson: 'Hari Vignesh S',
        leadSource: 'Facebook Ads',
        potentialType: 'High Potential',
        status: 3, // New Lead
        category: 'Lead',
      },
      {
        companyName: 'Whatsapp Lead',
        companyPhone: '+91 9820502745',
        leadName: 'Manoj',
        leadPhone: '+91 9820502745',
        leadEmail: 'manoj@gmail.com',
        productType: 'SEO - 2',
        registrationDate: new Date('2026-08-08'),
        lastFollowupDate: new Date('2026-08-08'),
        salesPerson: 'Hari Vignesh S',
        leadSource: 'Facebook Ads',
        potentialType: 'High Potential',
        status: 3, // New Lead
        category: 'Lead',
      },
      {
        companyName: 'Whatsapp Lead',
        companyPhone: '+968 78584572',
        leadName: 'Unknown',
        leadPhone: '+968 78584572',
        leadEmail: '',
        productType: 'Website - 1',
        registrationDate: new Date('2026-08-08'),
        lastFollowupDate: new Date('2026-08-10'),
        salesPerson: 'Hari Vignesh S',
        leadSource: 'Facebook Ads',
        potentialType: 'Medium Potential',
        status: 3, // New Lead
        category: 'Lead',
      },
    ];

    await Lead.insertMany(sampleLeads);
    console.log('Seeded initial Manage Lead sample data with numeric status codes.');
  }
};

// @desc    Get all leads with filtering, search, and pagination
// @route   GET /api/leads
// @access  Private
const getLeads = async (req, res) => {
  try {

    const { search, category, status } = req.query;
    let query = { isSoftDeleted: false, status: { $ne: 2 } };

    if (category && category.trim() !== '' && category !== 'All') {
      query.category = category;
    }

    if (status && status.trim() !== '') {
      if (status === 'Spam Lead' || status === 'Spam Leads' || status === '4') {
        query.status = 4;
      } else if (status === 'New Lead' || status === '3') {
        query.status = 3;
      } else if (status === 'Dead Lead' || status === '5') {
        query.status = 5;
      } else if (status === 'Customer' || status === '6') {
        query.status = 6;
      } else if (status === 'Followup Scheduled' || status === '7') {
        query.status = 7;
      } else if (status === 'Inactivate' || status === '8') {
        query.status = 8;
      } else if (status === 'Interested' || status === '9') {
        query.status = 9;
      } else if (status === 'Not Interested' || status === '10') {
        query.status = 10;
      } else {
        // Match string potentialType or leadType
        query.$or = [
          { status: Number(status) || 3 },
          { potentialType: status },
          { leadType: status }
        ];
      }
    }

    if (search && search.trim() !== '') {
      const regex = { $regex: search.trim(), $options: 'i' };
      const searchOr = [
        { companyName: regex },
        { companyPhone: regex },
        { leadName: regex },
        { leadPhone: regex },
        { leadEmail: regex },
        { salesPerson: regex },
        { leadSource: regex },
        { productType: regex },
        { address: regex },
      ];

      if (query.$or) {
        query = { $and: [{ $or: query.$or }, { $or: searchOr }], isSoftDeleted: false, status: { $ne: 2 } };
      } else {
        query.$or = searchOr;
      }
    }

    const leads = await Lead.find(query).sort({ createdAt: -1 });

    // Calculate metrics summary counts
    const totalLeads = await Lead.countDocuments({ isSoftDeleted: false, status: { $ne: 2 } });
    const monthLeads = await Lead.countDocuments({
      isSoftDeleted: false,
      status: { $ne: 2 },
      createdAt: {
        $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      },
    });

    const categoryCounts = {
      'Raw Lead': await Lead.countDocuments({ isSoftDeleted: false, status: { $ne: 2 }, category: 'Raw Lead' }),
      Lead: await Lead.countDocuments({ isSoftDeleted: false, status: 3 }),
      'Spam Lead': await Lead.countDocuments({ isSoftDeleted: false, status: 4 }),
      'Dead Lead': await Lead.countDocuments({ isSoftDeleted: false, status: 5 }),
    };

    // Calculate real dynamic followup counts from database
    const Followup = require('../models/Followup.model');
    const totalFollowups = await Followup.countDocuments({ isSoftDeleted: false });
    const rescheduleFollowups = await Followup.countDocuments({ 
      isSoftDeleted: false, 
      status: { $in: ['Rescheduled', 'Reschedule Followup'] } 
    });
    const pendingFollowups = await Followup.countDocuments({ 
      isSoftDeleted: false, 
      status: { $in: ['New Followup', 'Scheduled', 'Followup Scheduled', 'Today Followup'] } 
    });

    // Aggregate individual followup stats for each lead
    const leadIds = leads.map((l) => l._id);
    const followupStats = await Followup.aggregate([
      { $match: { leadId: { $in: leadIds }, isSoftDeleted: false } },
      {
        $group: {
          _id: '$leadId',
          totalCount: { $sum: 1 },
          pendingCount: {
            $sum: {
              $cond: [
                { $in: ['$status', ['New Followup', 'Scheduled', 'Rescheduled', 'Followup Scheduled', 'Today Followup']] },
                1,
                0,
              ],
            },
          },
          closedCount: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Closed'] }, 1, 0],
            },
          },
        },
      },
    ]);

    const statsMap = {};
    followupStats.forEach((stat) => {
      statsMap[stat._id.toString()] = stat;
    });

    const formattedLeads = leads.map((lead) => {
      const plainLead = lead.toObject();
      const stat = statsMap[lead._id.toString()] || { totalCount: 0, pendingCount: 0, closedCount: 0 };
      plainLead.followupCount = stat.totalCount;

      // Complete if followups exist, at least 1 closed followup exists, and 0 pending followups remain
      const hasClosed = stat.closedCount > 0;
      const hasPending = stat.pendingCount > 0;
      const isComplete = !hasPending && (stat.totalCount > 0 && hasClosed);

      plainLead.isFollowupComplete = isComplete;
      return plainLead;
    });

    res.status(200).json({
      success: true,
      count: formattedLeads.length,
      totals: {
        totalLeads,
        monthLeads,
        conversion: '0%',
        acr: '0%',
        totalFollowups,
        rescheduleFollowups,
        pendingFollowups,
      },
      categoryCounts,
      data: formattedLeads,
    });
  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch leads',
    });
  }
};

// @desc    Create new lead
// @route   POST /api/leads
// @access  Private
const createLead = async (req, res) => {
  try {
    const {
      leadName,
      leadPhone,
      leadWhatsapp,
      leadEmail,
      gender,
      dob,
      address,
      productType,
      services,
      requirement,
      potentialType,
      leadType,
      leadSource,
      comments,
      logo,
      companyName,
      companyPhone,
    } = req.body;

    if (!leadName || !leadName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead name is required',
      });
    }

    if (!leadPhone || !leadPhone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead phone number is required',
      });
    }

    // Clean phone digits for duplicate check
    const cleanPhone = leadPhone.replace(/\D/g, '');
    const existingLead = await Lead.findOne({
      isSoftDeleted: false,
      status: { $ne: 2 },
      $or: [
        { leadPhone: { $regex: cleanPhone } },
        { companyPhone: { $regex: cleanPhone } },
      ],
    });

    if (existingLead) {
      return res.status(400).json({
        success: false,
        message: `Mobile number ${leadPhone.trim()} is already registered as a lead or marked as spam.`,
      });
    }

    const newLead = await Lead.create({
      leadName: leadName.trim(),
      leadPhone: leadPhone.trim(),
      leadWhatsapp: leadWhatsapp ? leadWhatsapp.trim() : '',
      leadEmail: leadEmail ? leadEmail.trim() : '',
      gender: gender || '',
      dob: dob ? new Date(dob) : null,
      address: address ? address.trim() : '',
      productType: productType || '',
      services: Array.isArray(services) ? services.filter(Boolean) : [],
      requirement: requirement ? requirement.trim() : '',
      potentialType: potentialType || 'Medium Potential',
      leadType: leadType ? leadType.trim() : '',
      leadSource: leadSource || 'Web Enquiry',
      comments: comments ? comments.trim() : '',
      logo: logo ? logo.trim() : '',
      companyName: companyName ? companyName.trim() : leadName.trim(),
      companyPhone: companyPhone ? companyPhone.trim() : leadPhone.trim(),
      salesPerson: 'Superadmin',
      status: 3, // 3: New Lead
      category: 'Lead',
    });

    res.status(201).json({
      success: true,
      message: 'Lead created successfully',
      data: newLead,
    });
  } catch (error) {
    console.error('Error creating lead:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create lead',
    });
  }
};

// @desc    Create Spam Lead
// @route   POST /api/leads/spam
// @access  Private
const createSpamLead = async (req, res) => {
  try {
    const { leadName, leadPhone, spamReason } = req.body;

    if (!leadName || !leadName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead Name is required',
      });
    }

    if (!leadPhone || !leadPhone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Mobile Number is required',
      });
    }

    if (!spamReason || !spamReason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Reason is required',
      });
    }

    // Clean phone digits for duplicate check
    const cleanPhone = leadPhone.replace(/\D/g, '');
    const existingLead = await Lead.findOne({
      isSoftDeleted: false,
      status: { $ne: 2 },
      $or: [
        { leadPhone: { $regex: cleanPhone } },
        { companyPhone: { $regex: cleanPhone } },
      ],
    });

    if (existingLead) {
      return res.status(400).json({
        success: false,
        message: `Mobile number ${leadPhone.trim()} is already registered as a lead or marked as spam.`,
      });
    }

    const spamLead = await Lead.create({
      companyName: leadName.trim(),
      companyPhone: leadPhone.trim(),
      leadName: leadName.trim(),
      leadPhone: leadPhone.trim(),
      salesPerson: 'Superadmin',
      leadSource: 'Manual Entry',
      potentialType: 'Low Potential',
      status: 4, // 4: Spam Lead
      category: 'Spam Lead',
      spamReason: spamReason.trim(),
    });

    return res.status(201).json({
      success: true,
      message: 'Spam Lead added successfully',
      data: spamLead,
    });
  } catch (error) {
    console.error('Error creating spam lead:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to add spam lead',
    });
  }
};

// @desc    Get a single lead
// @route   GET /api/leads/:id
// @access  Private
const getLead = async (req, res) => {
  try {
    const lead = await Lead.findOne({ _id: req.params.id, isSoftDeleted: false });
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    res.status(200).json({ success: true, data: lead });
  } catch (error) {
    console.error('Error getting lead:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch lead',
    });
  }
};

// @desc    Update lead
// @route   PUT /api/leads/:id
// @access  Private
const updateLead = async (req, res) => {
  try {
    let lead = await Lead.findOne({ _id: req.params.id, isSoftDeleted: false });
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    /*
      A converted lead is done moving. There is a signed-or-pending agreement
      and a delivery project hanging off it, so letting someone flip it back to
      Dead or Hot would leave the customer record describing a lead that is no
      longer one. Other edits - a corrected phone number, say - still go through.
    */
    if (req.body?.status !== undefined && Number(req.body.status) !== lead.status) {
      // look the customer up either way, so the refusal can name it
      const customer = await Customer.findOne({
        lead: lead._id,
        status: { $ne: 2 },
      }).select('customerId');

      if (customer || lead.status === 6) {
        return res.status(400).json({
          success: false,
          message: `${lead.leadName} has already been converted to a customer${
            customer ? ` (${customer.customerId})` : ''
          }. Its lead status can no longer be changed.`,
        });
      }
    }

    Object.assign(lead, req.body);
    await lead.save();

    res.status(200).json({
      success: true,
      message: 'Lead updated successfully',
      data: lead,
    });
  } catch (error) {
    console.error('Error updating lead:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lead',
    });
  }
};

// @desc    Soft Delete lead (set status = 2)
// @route   DELETE /api/leads/:id
// @access  Private
const deleteLead = async (req, res) => {
  try {
    const lead = await Lead.findOne({ _id: req.params.id, isSoftDeleted: false });
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    lead.status = 2; // 2: Delete
    lead.isSoftDeleted = true;
    await lead.save();

    res.status(200).json({
      success: true,
      message: 'Lead deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting lead:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete lead',
    });
  }
};

module.exports = {
  getLeads,
  getLead,
  createLead,
  createSpamLead,
  updateLead,
  deleteLead,
};
