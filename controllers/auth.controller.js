const User = require('../models/User.model');
const Role = require('../models/Role.model');
const generateToken = require('../utils/generateToken');
const { allPermissions } = require('../config/permissionRegistry');

/*
  The shape the client gets back on login and on /auth/me.

  It carries the resolved permission list, because the browser needs to know
  what to render before it makes a single request. Two things always hold
  every permission: a role flagged isSystem (Super Admin), and the legacy
  `admin` enum - without that second case an install with no configured role
  would lock itself out of the screen where roles are configured.

  `roleName` is the configurable role - Designer, Accountant. `role` is the
  old three-value enum that still defaults to sales_rep on every new user, so
  it is not something to show a human.
*/
const buildAuthUser = async (user) => {
  const role = user.roleRef ? await Role.findOne({ _id: user.roleRef, status: { $ne: 2 } }) : null;

  const isSuperAdmin = user.role === 'admin' || Boolean(role?.isSystem);
  const permissions = isSuperAdmin
    ? allPermissions()
    : (role?.permissions || []).map((p) => ({
        module: p.module,
        submodule: p.submodule,
        actions: p.actions || [],
      }));

  return {
    _id: user._id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    roleName: role?.name || user.roleName || '',
    isSuperAdmin,
    permissions,
    avatar: user.avatar,
  };
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide username and password',
      });
    }

    // Find user by username (case-insensitive)
    const user = await User.findOne({
      username: username.toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Contact administrator.',
      });
    }

    // Check password
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Generate token
    const token = generateToken(user._id);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      token,
      user: await buildAuthUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    /*
      Re-resolved on every call rather than read from the token, so a
      permission change takes effect on the user's next page load instead of
      waiting for them to log out and back in.
    */
    const user = await User.findById(req.user._id);
    res.status(200).json({
      success: true,
      user: await buildAuthUser(user),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res) => {
  res.cookie('token', '', {
    httpOnly: true,
    expires: new Date(0),
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

module.exports = { login, getMe, logout };
