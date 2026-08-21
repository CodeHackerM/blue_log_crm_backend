const Staff = require('../models/Staff.model');

const EXIT_TYPES = ['Resigned', 'Terminated', 'Absconded', 'Retired', 'Contract Ended'];

// Fields copied straight off the payload when present
const EDITABLE_FIELDS = [
  'name', 'photo', 'gender', 'bloodGroup', 'maritalStatus',
  'phone', 'altPhone', 'email', 'address', 'city', 'state', 'pincode',
  'emergencyContactName', 'emergencyContactRelation', 'emergencyContactPhone',
  'department', 'designation', 'employmentType', 'reportingTo', 'workLocation',
  'salaryGrade', 'bankName', 'accountNumber', 'ifscCode', 'panNumber',
  'aadharNumber', 'notes',
];

const DATE_FIELDS = ['dob', 'dateOfJoining', 'contractEndDate'];
const NUMBER_FIELDS = ['basicPay', 'grossPay'];

const sanitiseExperiences = (rows) =>
  Array.isArray(rows)
    ? rows
        .filter((r) => r && ((r.companyName || '').trim() || (r.designation || '').trim()))
        .map((r) => ({
          companyName: (r.companyName || '').trim(),
          designation: (r.designation || '').trim(),
          fromDate: r.fromDate ? new Date(r.fromDate) : null,
          toDate: r.toDate ? new Date(r.toDate) : null,
          years: r.years !== undefined && r.years !== '' ? Number(r.years) : 0,
          lastSalary: r.lastSalary !== undefined && r.lastSalary !== '' ? Number(r.lastSalary) : 0,
          reasonForLeaving: (r.reasonForLeaving || '').trim(),
        }))
    : [];

const sanitiseEducations = (rows) =>
  Array.isArray(rows)
    ? rows
        .filter((r) => r && ((r.qualification || '').trim() || (r.institution || '').trim()))
        .map((r) => ({
          qualification: (r.qualification || '').trim(),
          institution: (r.institution || '').trim(),
          yearOfPassing: (r.yearOfPassing || '').trim(),
          percentage: (r.percentage || '').trim(),
        }))
    : [];

const sanitiseDocuments = (rows) =>
  Array.isArray(rows)
    ? rows
        .filter((r) => r && (r.file || '').trim())
        .map((r) => ({
          name: (r.name || '').trim(),
          type: (r.type || '').trim(),
          file: r.file,
          uploadedAt: r.uploadedAt ? new Date(r.uploadedAt) : new Date(),
        }))
    : [];

// Apply the shared field groups from a payload onto a staff document
const applyPayload = (staff, body) => {
  EDITABLE_FIELDS.forEach((field) => {
    if (body[field] !== undefined) {
      staff[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
    }
  });

  DATE_FIELDS.forEach((field) => {
    if (body[field] !== undefined) {
      staff[field] = body[field] ? new Date(body[field]) : null;
    }
  });

  NUMBER_FIELDS.forEach((field) => {
    if (body[field] !== undefined && body[field] !== '') {
      staff[field] = Number(body[field]);
    }
  });

  if (body.experiences !== undefined) staff.experiences = sanitiseExperiences(body.experiences);
  if (body.educations !== undefined) staff.educations = sanitiseEducations(body.educations);
  if (body.documents !== undefined) staff.documents = sanitiseDocuments(body.documents);
};

// @desc    List staff
// @route   GET /api/staff
// @access  Private
const getStaff = async (req, res) => {
  try {
    const { search, status, department, designation, view } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { staffId: { $regex: term, $options: 'i' } },
        { phone: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
      ];
    }

    // "Exited" is its own view rather than a status filter so the default
    // listing only shows people who currently work here
    if (view === 'exited') {
      query.hasExited = true;
    } else if (view === 'active' || !view) {
      query.hasExited = false;
    }

    if (status !== undefined && status !== '') query.status = Number(status);
    if (department && department.trim() !== '') query.department = department.trim();
    if (designation && designation.trim() !== '') query.designation = designation.trim();

    const staff = await Staff.find(query).sort({ createdAt: -1 });

    // Totals are computed across everyone, not just the current view
    const all = await Staff.find({ status: { $ne: 2 } });
    const monthlyPayroll = all
      .filter((s) => !s.hasExited && s.status === 0)
      .reduce((sum, s) => sum + (s.grossPay || s.basicPay || 0), 0);

    res.status(200).json({
      success: true,
      count: staff.length,
      totals: {
        totalStaff: all.filter((s) => !s.hasExited).length,
        activeStaff: all.filter((s) => !s.hasExited && s.status === 0).length,
        inactiveStaff: all.filter((s) => !s.hasExited && s.status === 1).length,
        exitedStaff: all.filter((s) => s.hasExited).length,
        monthlyPayroll,
      },
      data: staff,
    });
  } catch (error) {
    console.error('Error getting staff:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch staff' });
  }
};

// @desc    Get one staff member
// @route   GET /api/staff/:id
// @access  Private
const getStaffMember = async (req, res) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff not found' });
    }
    res.status(200).json({ success: true, data: staff });
  } catch (error) {
    console.error('Error getting staff member:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch staff member' });
  }
};

// @desc    Create staff
// @route   POST /api/staff
// @access  Private
const createStaff = async (req, res) => {
  try {
    const { name, phone } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Staff name is required' });
    }
    if (!phone || !phone.trim()) {
      return res.status(400).json({ success: false, message: 'Phone number is required' });
    }

    const existing = await Staff.findOne({ phone: phone.trim(), status: { $ne: 2 } });
    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: 'A staff member with this phone number already exists' });
    }

    const staff = new Staff({});
    applyPayload(staff, req.body);
    if (req.body.status !== undefined) staff.status = Number(req.body.status);
    await staff.save();

    res.status(201).json({ success: true, message: 'Staff created successfully', data: staff });
  } catch (error) {
    console.error('Error creating staff:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create staff' });
  }
};

// @desc    Update staff
// @route   PUT /api/staff/:id
// @access  Private
const updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff not found' });
    }

    if (req.body.phone && req.body.phone.trim() !== staff.phone) {
      const existing = await Staff.findOne({
        phone: req.body.phone.trim(),
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });
      if (existing) {
        return res
          .status(400)
          .json({ success: false, message: 'A staff member with this phone number already exists' });
      }
    }

    applyPayload(staff, req.body);
    if (req.body.status !== undefined) staff.status = Number(req.body.status);
    await staff.save();

    res.status(200).json({ success: true, message: 'Staff updated successfully', data: staff });
  } catch (error) {
    console.error('Error updating staff:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update staff' });
  }
};

// @desc    Soft delete staff
// @route   DELETE /api/staff/:id
// @access  Private
const deleteStaff = async (req, res) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res
        .status(404)
        .json({ success: false, message: 'Staff not found or already deleted' });
    }

    staff.status = 2;
    await staff.save();

    res.status(200).json({ success: true, message: 'Staff deleted successfully' });
  } catch (error) {
    console.error('Error deleting staff:', error);
    res.status(500).json({ success: false, message: 'Failed to delete staff' });
  }
};

// @desc    Toggle Active <-> Inactive
// @route   PATCH /api/staff/:id/status
// @access  Private
const toggleStaffStatus = async (req, res) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff not found' });
    }

    // An exited staff member has to be re-joined before the toggle means anything
    if (staff.hasExited) {
      return res.status(400).json({
        success: false,
        message: 'This staff member has exited. Use Re-join to bring them back first.',
      });
    }

    staff.status = staff.status === 0 ? 1 : 0;
    await staff.save();

    res.status(200).json({
      success: true,
      message: `Staff marked as ${staff.status === 0 ? 'Active' : 'Inactive'}`,
      data: staff,
    });
  } catch (error) {
    console.error('Error toggling staff status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle status' });
  }
};

// @desc    Record an exit
// @route   PATCH /api/staff/:id/exit
// @access  Private
const exitStaff = async (req, res) => {
  try {
    const {
      exitType,
      exitDate,
      lastWorkingDate,
      exitReason,
      noticePeriodServed,
      settlementAmount,
      rehireEligible,
    } = req.body;

    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff not found' });
    }

    if (!exitType || !EXIT_TYPES.includes(exitType)) {
      return res.status(400).json({
        success: false,
        message: `Exit type must be one of: ${EXIT_TYPES.join(', ')}`,
      });
    }

    if (staff.hasExited) {
      return res
        .status(400)
        .json({ success: false, message: 'This staff member has already exited' });
    }

    staff.hasExited = true;
    staff.status = 3;
    staff.exitType = exitType;
    staff.exitDate = exitDate ? new Date(exitDate) : new Date();
    staff.lastWorkingDate = lastWorkingDate ? new Date(lastWorkingDate) : staff.exitDate;
    staff.exitReason = (exitReason || '').trim();
    staff.noticePeriodServed = Boolean(noticePeriodServed);
    staff.settlementAmount =
      settlementAmount !== undefined && settlementAmount !== '' ? Number(settlementAmount) : 0;
    // Someone who absconded or was terminated is not rehireable by default
    staff.rehireEligible =
      rehireEligible !== undefined
        ? Boolean(rehireEligible)
        : !['Terminated', 'Absconded'].includes(exitType);

    await staff.save();

    res.status(200).json({
      success: true,
      message: `${staff.name} marked as ${exitType}`,
      data: staff,
    });
  } catch (error) {
    console.error('Error exiting staff:', error);
    res.status(500).json({ success: false, message: 'Failed to record exit' });
  }
};

// @desc    Renew a contract (extends the end date, keeps them active)
// @route   PATCH /api/staff/:id/renew
// @access  Private
const renewStaff = async (req, res) => {
  try {
    const { newEndDate, note } = req.body;

    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff not found' });
    }

    if (!newEndDate) {
      return res.status(400).json({ success: false, message: 'New contract end date is required' });
    }

    const parsedEnd = new Date(newEndDate);
    if (Number.isNaN(parsedEnd.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid contract end date' });
    }

    staff.renewalHistory.push({
      renewedOn: new Date(),
      previousEndDate: staff.contractEndDate,
      newEndDate: parsedEnd,
      note: (note || '').trim(),
    });

    staff.contractEndDate = parsedEnd;

    // Renewing brings a contract-ended staff member back onto the active roll
    if (staff.hasExited && staff.exitType === 'Contract Ended') {
      staff.hasExited = false;
      staff.exitType = '';
      staff.exitDate = null;
      staff.lastWorkingDate = null;
      staff.exitReason = '';
    }
    staff.status = 0;

    await staff.save();

    res.status(200).json({
      success: true,
      message: `Contract renewed for ${staff.name}`,
      data: staff,
    });
  } catch (error) {
    console.error('Error renewing staff contract:', error);
    res.status(500).json({ success: false, message: 'Failed to renew contract' });
  }
};

// @desc    Bring an exited staff member back
// @route   PATCH /api/staff/:id/rejoin
// @access  Private
const rejoinStaff = async (req, res) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff not found' });
    }

    if (!staff.hasExited) {
      return res
        .status(400)
        .json({ success: false, message: 'This staff member has not exited' });
    }

    if (!staff.rehireEligible) {
      return res.status(400).json({
        success: false,
        message: `${staff.name} is marked as not eligible for rehire. Edit the record first if this has changed.`,
      });
    }

    staff.hasExited = false;
    staff.status = 0;
    staff.exitType = '';
    staff.exitDate = null;
    staff.lastWorkingDate = null;
    staff.exitReason = '';
    if (req.body?.dateOfJoining) staff.dateOfJoining = new Date(req.body.dateOfJoining);

    await staff.save();

    res.status(200).json({ success: true, message: `${staff.name} re-joined`, data: staff });
  } catch (error) {
    console.error('Error re-joining staff:', error);
    res.status(500).json({ success: false, message: 'Failed to re-join staff' });
  }
};

module.exports = {
  getStaff,
  getStaffMember,
  createStaff,
  updateStaff,
  deleteStaff,
  toggleStaffStatus,
  exitStaff,
  renewStaff,
  rejoinStaff,
  EXIT_TYPES,
};
