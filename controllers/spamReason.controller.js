const SpamReason = require('../models/SpamReason.model');

// Seed default Spam Reasons if database is empty
const seedInitialSpamReasons = async () => {
  try {
    const count = await SpamReason.countDocuments({ status: { $ne: 2 } });
    if (count === 0) {
      await SpamReason.insertMany([
        { name: 'Invalid Mobile Number', description: 'Phone number does not exist or is invalid format', status: 0 },
        { name: 'Wrong Contact Info', description: 'Person denies creating an account or lead enquiry', status: 0 },
        { name: 'Fake Registration', description: 'Submitted dummy or bot text', status: 0 },
        { name: 'Marketing Telecaller', description: 'Competitor or promotional telecaller', status: 0 },
      ]);
      console.log('Seeded initial Spam Reasons.');
    }
  } catch (err) {
    console.error('Error seeding Spam Reasons:', err);
  }
};

seedInitialSpamReasons();

// GET all non-deleted Spam Reasons
exports.getSpamReasons = async (req, res) => {
  try {
    const reasons = await SpamReason.find({ status: { $ne: 2 } }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: reasons.length,
      data: reasons,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch Spam Reasons',
      error: error.message,
    });
  }
};

// CREATE Spam Reason
exports.createSpamReason = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Spam Reason Name is required',
      });
    }

    const existing = await SpamReason.findOne({
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
      status: { $ne: 2 },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Spam Reason with this name already exists',
      });
    }

    const newReason = await SpamReason.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      status: 0,
    });

    return res.status(201).json({
      success: true,
      message: 'Spam Reason created successfully',
      data: newReason,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create Spam Reason',
      error: error.message,
    });
  }
};

// UPDATE Spam Reason
exports.updateSpamReason = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, status } = req.body;

    const reason = await SpamReason.findOne({ _id: id, status: { $ne: 2 } });
    if (!reason) {
      return res.status(404).json({
        success: false,
        message: 'Spam Reason not found',
      });
    }

    if (name && name.trim()) {
      const existing = await SpamReason.findOne({
        _id: { $ne: id },
        name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
        status: { $ne: 2 },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Spam Reason with this name already exists',
        });
      }
      reason.name = name.trim();
    }

    if (description !== undefined) {
      reason.description = description.trim();
    }

    if (status !== undefined && [0, 1].includes(Number(status))) {
      reason.status = Number(status);
    }

    await reason.save();

    return res.status(200).json({
      success: true,
      message: 'Spam Reason updated successfully',
      data: reason,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update Spam Reason',
      error: error.message,
    });
  }
};

// DELETE (Soft Delete - status = 2)
exports.deleteSpamReason = async (req, res) => {
  try {
    const { id } = req.params;
    const reason = await SpamReason.findOne({ _id: id, status: { $ne: 2 } });

    if (!reason) {
      return res.status(404).json({
        success: false,
        message: 'Spam Reason not found',
      });
    }

    reason.status = 2; // Soft delete
    await reason.save();

    return res.status(200).json({
      success: true,
      message: 'Spam Reason deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete Spam Reason',
      error: error.message,
    });
  }
};
