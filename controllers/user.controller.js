const User = require('../models/User.model');
const Role = require('../models/Role.model');
const Staff = require('../models/Staff.model');

/*
  Login accounts. Passwords are hashed by the User model and are never
  returned by these endpoints - the list screen shows who can log in and on
  what role, and an admin can reset a password rather than read it.
*/

// @desc    List users
// @route   GET /api/users
// @access  Private
const getUsers = async (req, res) => {
  try {
    const { search, roleRef, isActive } = req.query;
    const query = {};

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { username: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
      ];
    }
    if (roleRef && roleRef.trim() !== '') query.roleRef = roleRef.trim();
    if (isActive !== undefined && isActive !== '') query.isActive = isActive === 'true';

    // select excludes password by default, but be explicit about it
    const users = await User.find(query).select('-password').sort({ createdAt: -1 });
    const all = await User.find().select('-password');

    res.status(200).json({
      success: true,
      count: users.length,
      totals: {
        totalUsers: all.length,
        activeUsers: all.filter((u) => u.isActive).length,
        inactiveUsers: all.filter((u) => !u.isActive).length,
        withoutRole: all.filter((u) => !u.roleRef).length,
      },
      data: users,
    });
  } catch (error) {
    console.error('Error getting users:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
};

// @desc    Create a user
// @route   POST /api/users
// @access  Private
const createUser = async (req, res) => {
  try {
    const { username, name, email, password, roleRef, phone, staff, isActive } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ success: false, message: 'Username is required' });
    }
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const clash = await User.findOne({
      $or: [{ username: username.trim().toLowerCase() }, { email: email.trim().toLowerCase() }],
    });
    if (clash) {
      return res.status(400).json({
        success: false,
        message:
          clash.username === username.trim().toLowerCase()
            ? 'That username is already taken'
            : 'That email is already registered',
      });
    }

    let roleDoc = null;
    if (roleRef) {
      roleDoc = await Role.findOne({ _id: roleRef, status: { $ne: 2 } });
      if (!roleDoc) {
        return res.status(404).json({ success: false, message: 'Role not found' });
      }
    }

    let staffDoc = null;
    if (staff) {
      staffDoc = await Staff.findOne({ _id: staff, status: { $ne: 2 } });
      if (!staffDoc) {
        return res.status(404).json({ success: false, message: 'Staff member not found' });
      }
    }

    const user = await User.create({
      username: username.trim().toLowerCase(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      roleRef: roleDoc?._id || null,
      roleName: roleDoc?.name || '',
      staff: staffDoc?._id || null,
      phone: (phone || '').trim(),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    const safe = user.toObject();
    delete safe.password;

    res.status(201).json({ success: true, message: 'User created successfully', data: safe });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create user' });
  }
};

// @desc    Update a user (not the password - that has its own route)
// @route   PUT /api/users/:id
// @access  Private
const updateUser = async (req, res) => {
  try {
    const { username, name, email, roleRef, phone, staff, isActive } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (username && username.trim().toLowerCase() !== user.username) {
      const clash = await User.findOne({
        username: username.trim().toLowerCase(),
        _id: { $ne: user._id },
      });
      if (clash) {
        return res.status(400).json({ success: false, message: 'That username is already taken' });
      }
      user.username = username.trim().toLowerCase();
    }

    if (email && email.trim().toLowerCase() !== user.email) {
      const clash = await User.findOne({
        email: email.trim().toLowerCase(),
        _id: { $ne: user._id },
      });
      if (clash) {
        return res
          .status(400)
          .json({ success: false, message: 'That email is already registered' });
      }
      user.email = email.trim().toLowerCase();
    }

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();

    if (roleRef !== undefined) {
      if (roleRef) {
        const roleDoc = await Role.findOne({ _id: roleRef, status: { $ne: 2 } });
        if (!roleDoc) {
          return res.status(404).json({ success: false, message: 'Role not found' });
        }
        user.roleRef = roleDoc._id;
        user.roleName = roleDoc.name;
      } else {
        user.roleRef = null;
        user.roleName = '';
      }
    }

    if (staff !== undefined) user.staff = staff || null;

    if (isActive !== undefined) {
      // Never let the last active login be switched off
      if (!isActive && user.isActive) {
        const activeCount = await User.countDocuments({ isActive: true });
        if (activeCount <= 1) {
          return res.status(400).json({
            success: false,
            message: 'This is the only active login left - it cannot be deactivated.',
          });
        }
      }
      user.isActive = Boolean(isActive);
    }

    await user.save();

    const safe = user.toObject();
    delete safe.password;

    res.status(200).json({ success: true, message: 'User updated successfully', data: safe });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update user' });
  }
};

// @desc    Reset a user's password
// @route   PATCH /api/users/:id/password
// @access  Private
const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const user = await User.findById(req.params.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Assigning triggers the model's pre-save hash
    user.password = password;
    await user.save();

    res.status(200).json({
      success: true,
      message: `Password reset for ${user.name}`,
    });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password' });
  }
};

// @desc    Delete a user
// @route   DELETE /api/users/:id
// @access  Private
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (String(user._id) === String(req.user?._id)) {
      return res
        .status(400)
        .json({ success: false, message: 'You cannot delete your own login' });
    }

    const activeCount = await User.countDocuments({ isActive: true });
    if (user.isActive && activeCount <= 1) {
      return res.status(400).json({
        success: false,
        message: 'This is the only active login left - it cannot be deleted.',
      });
    }

    await User.deleteOne({ _id: user._id });

    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ success: false, message: 'Failed to delete user' });
  }
};

module.exports = {
  getUsers,
  createUser,
  updateUser,
  resetPassword,
  deleteUser,
};
