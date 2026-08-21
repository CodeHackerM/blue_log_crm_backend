const Followup = require('../models/Followup.model');
const Lead = require('../models/Lead.model');

// @desc    Create a new followup or submit followup report & update lead status
// @route   POST /api/followups
// @access  Private
const createFollowup = async (req, res) => {
  try {
    const { 
      leadId,
      followupId,
      description, 
      nextFollowupDate, 
      nextFollowupTime,
      reportStatus,
      progressed,
      conversationMessage
    } = req.body;

    if (!leadId) {
      return res.status(400).json({
        success: false,
        message: 'Lead ID is required',
      });
    }

    const descText = (description && description.trim()) ? description.trim() : 'Followup Scheduled';

    if (progressed && !['Yes', 'No'].includes(progressed)) {
      return res.status(400).json({
        success: false,
        message: 'Progressed must be selected as Yes or No',
      });
    }

    if (conversationMessage && !['Positive', 'Negative', 'Neutral'].includes(conversationMessage)) {
      return res.status(400).json({
        success: false,
        message: 'Conversation Message type must be Positive, Negative, or Neutral',
      });
    }

    // Find target Lead
    const lead = await Lead.findOne({ _id: leadId, isSoftDeleted: false });
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    // Determine status numeric code for Lead
    let numericStatus = 7; // Default 7: Followup Scheduled
    let statusText = reportStatus || 'Followup Scheduled';

    if (statusText === 'Inactivate' || statusText === 8) {
      numericStatus = 8;
      statusText = 'Inactivate';
    } else if (statusText === 'Activate' || statusText === 3) {
      numericStatus = 3;
      statusText = 'New Lead';
    } else if (statusText === 'Interested' || statusText === 9) {
      numericStatus = 9;
      statusText = 'Interested';
    } else if (statusText === 'Completed' || statusText === 'Complete') {
      numericStatus = 9;
      statusText = 'Completed';
    } else if (statusText === 'Not Interested' || statusText === 10) {
      numericStatus = 10;
      statusText = 'Not Interested';
    } else if (statusText === 'Followup Scheduled' || statusText === 7) {
      numericStatus = 7;
      statusText = 'Followup Scheduled';
    }

    // Check if there is an existing active open followup for this lead
    let activeFollowup = null;
    if (followupId && !followupId.startsWith('unf_')) {
      activeFollowup = await Followup.findOne({ _id: followupId, isSoftDeleted: false });
    }
    if (!activeFollowup) {
      activeFollowup = await Followup.findOne({ 
        leadId: lead._id, 
        isSoftDeleted: false,
        status: { $ne: 'Closed' } 
      }).sort({ createdAt: -1 });
    }

    // Count existing followups for this lead
    const existingCount = await Followup.countDocuments({ leadId: lead._id, isSoftDeleted: false });

    // Case 1: Initial Schedule from Manage Lead (No report status provided yet)
    if (!reportStatus && !activeFollowup) {
      const scheduledDate = nextFollowupDate ? new Date(nextFollowupDate) : new Date();
      const initialFollowup = await Followup.create({
        leadId: lead._id,
        customLeadId: lead.customLeadId || '',
        leadName: lead.leadName,
        leadMobile: lead.leadPhone || lead.companyPhone,
        description: descText,
        nextFollowupDate: scheduledDate,
        nextFollowupTime: nextFollowupTime ? nextFollowupTime.trim() : '12:00 PM',
        scheduledBy: req.user?.name || 'Superadmin',
        progressed: progressed || 'Yes',
        conversationMessage: conversationMessage || 'Positive',
        rescheduleCount: 0,
        status: 'New Followup',
      });

      // Update lastFollowupDate without modifying lead.status
      lead.lastFollowupDate = scheduledDate;
      await lead.save();

      return res.status(201).json({
        success: true,
        message: 'Followup scheduled successfully!',
        data: initialFollowup,
      });
    }

    // Case 2: Submitting a Followup Report (Complete or Reschedule)
    let closedReport = null;
    if (activeFollowup) {
      // Update existing active followup record to Closed with report details
      activeFollowup.description = descText;
      activeFollowup.progressed = progressed || 'Yes';
      activeFollowup.conversationMessage = conversationMessage || 'Positive';
      activeFollowup.status = 'Closed';
      await activeFollowup.save();
      closedReport = activeFollowup;
    } else {
      // Create single closed report document
      closedReport = await Followup.create({
        leadId: lead._id,
        customLeadId: lead.customLeadId || '',
        leadName: lead.leadName,
        leadMobile: lead.leadPhone || lead.companyPhone,
        description: descText,
        nextFollowupDate: new Date(),
        nextFollowupTime: nextFollowupTime ? nextFollowupTime.trim() : '12:00 PM',
        scheduledBy: req.user?.name || 'Superadmin',
        progressed: progressed || 'Yes',
        conversationMessage: conversationMessage || 'Positive',
        rescheduleCount: existingCount,
        status: 'Closed',
      });
    }

    // If nextFollowupDate is provided, create 1 next scheduled Followup item
    let newScheduledFollowup = null;
    if (nextFollowupDate) {
      const scheduledDate = new Date(nextFollowupDate);
      newScheduledFollowup = await Followup.create({
        leadId: lead._id,
        customLeadId: lead.customLeadId || '',
        leadName: lead.leadName,
        leadMobile: lead.leadPhone || lead.companyPhone,
        description: `Scheduled next followup: ${descText}`,
        nextFollowupDate: scheduledDate,
        nextFollowupTime: nextFollowupTime ? nextFollowupTime.trim() : '12:00 PM',
        scheduledBy: req.user?.name || 'Superadmin',
        progressed: 'Yes',
        conversationMessage: 'Positive',
        rescheduleCount: existingCount,
        status: 'Rescheduled',
      });
      lead.lastFollowupDate = scheduledDate;
    }

    // Save lead (lastFollowupDate updated, lead.status remains completely untouched)
    await lead.save();

    res.status(200).json({
      success: true,
      message: `Followup report submitted! Moved to Closed Followup and Reschedule Followup. Lead status updated to ${statusText}.`,
      data: {
        closedReport,
        newScheduledFollowup,
      },
    });
  } catch (error) {
    console.error('Error submitting followup report:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit followup report',
    });
  }
};

// @desc    Get all followups (including automatic UnFollowup detection for leads > 7 days old)
// @route   GET /api/followups
// @access  Private
const getFollowups = async (req, res) => {
  try {
    const { leadId, search, status } = req.query;

    // Calculate cutoff date for 7 days ago
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Find all leads created/registered > 7 days ago that have NO recorded followups
    const overdueLeads = await Lead.find({
      isSoftDeleted: false,
      status: { $in: [3, 0] }, // Active or New Lead
      $or: [
        { registrationDate: { $lt: sevenDaysAgo } },
        { createdAt: { $lt: sevenDaysAgo } }
      ]
    });

    const leadIdsWithFollowup = await Followup.distinct('leadId', { isSoftDeleted: false });
    const leadIdsWithFollowupSet = new Set(leadIdsWithFollowup.map(id => id.toString()));

    const unfollowupLeadsList = overdueLeads.filter(l => !leadIdsWithFollowupSet.has(l._id.toString()));

    let query = { isSoftDeleted: false };
    if (leadId) query.leadId = leadId;

    if (status && status.trim() !== '') {
      if (status === 'Followup' || status === 'Today Followup') {
        query.status = { $in: ['New Followup', 'Scheduled', 'Followup Scheduled', 'Today Followup'] };
      } else if (status === 'Closed' || status === 'Closed Followup') {
        query.status = 'Closed';
      } else if (status === 'Rescheduled' || status === 'Reschedule Followup') {
        query.status = { $in: ['Rescheduled', 'Reschedule Followup'] };
      } else if (status === 'UnFollowup') {
        query.status = 'UnFollowup';
      } else {
        query.status = status;
      }
    }

    if (search && search.trim() !== '') {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [
        { leadName: regex },
        { leadMobile: regex },
        { customLeadId: regex },
        { description: regex },
        { scheduledBy: regex },
      ];
    }

    let followups = await Followup.find(query)
      .populate('leadId')
      .sort({ createdAt: -1 });

    // If viewing UnFollowup tab, include overdue leads with no followups
    if (status === 'UnFollowup') {
      const formattedUnfollowupLeads = unfollowupLeadsList.map(lead => ({
        _id: `unf_${lead._id}`,
        leadId: lead,
        customLeadId: lead.customLeadId || '',
        leadName: lead.leadName,
        leadMobile: lead.leadPhone || lead.companyPhone,
        description: 'No followup done (> 7 days since registration)',
        nextFollowupDate: lead.registrationDate || lead.createdAt,
        nextFollowupTime: '-',
        scheduledBy: 'System',
        status: 'UnFollowup',
      }));

      // Filter by search if provided
      let listToAdd = formattedUnfollowupLeads;
      if (search && search.trim() !== '') {
        const s = search.trim().toLowerCase();
        listToAdd = listToAdd.filter(l => 
          l.leadName.toLowerCase().includes(s) || 
          l.leadMobile.includes(s) || 
          l.customLeadId.toLowerCase().includes(s)
        );
      }

      followups = [...followups, ...listToAdd];
    }

    const totalActiveFollowupCount = await Followup.countDocuments({ 
      isSoftDeleted: false, 
      status: { $in: ['New Followup', 'Scheduled', 'Followup Scheduled', 'Today Followup'] } 
    });
    const closedCount = await Followup.countDocuments({ isSoftDeleted: false, status: 'Closed' });
    const rescheduleCount = await Followup.countDocuments({ isSoftDeleted: false, status: { $in: ['Rescheduled', 'Reschedule Followup'] } });
    const explicitUnFollowupCount = await Followup.countDocuments({ isSoftDeleted: false, status: 'UnFollowup' });
    const unFollowupCount = explicitUnFollowupCount + unfollowupLeadsList.length;

    res.status(200).json({
      success: true,
      count: followups.length,
      totals: {
        followup: totalActiveFollowupCount,
        closed: closedCount,
        reschedule: rescheduleCount,
        unFollowup: unFollowupCount,
      },
      data: followups,
    });
  } catch (error) {
    console.error('Error fetching followups:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch followups',
    });
  }
};

module.exports = {
  createFollowup,
  getFollowups,
};
