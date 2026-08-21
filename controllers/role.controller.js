const Role = require('../models/Role.model');
const User = require('../models/User.model');
const {
  PERMISSION_REGISTRY,
  ACTION_LABELS,
  sanitisePermissions,
  allPermissions,
} = require('../config/permissionRegistry');

// @desc    The module / submodule / action tree the matrix is built from
// @route   GET /api/permissions/registry
// @access  Private
const getRegistry = async (req, res) => {
  res.status(200).json({
    success: true,
    data: { modules: PERMISSION_REGISTRY, actionLabels: ACTION_LABELS },
  });
};

// @desc    List roles
// @route   GET /api/settings/roles
// @access  Private
const getRoles = async (req, res) => {
  try {
    const { search, status } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }
    if (status !== undefined && status !== '') query.status = Number(status);

    const roles = await Role.find(query).sort({ name: 1 });

    // How many users sit on each role, so the table can warn before deleting
    const counts = await User.aggregate([
      { $match: { roleRef: { $ne: null } } },
      { $group: { _id: '$roleRef', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    const data = roles.map((r) => ({
      ...r.toJSON(),
      userCount: countMap.get(String(r._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      count: data.length,
      totals: {
        totalRoles: data.length,
        activeRoles: data.filter((r) => r.status === 0).length,
        systemRoles: data.filter((r) => r.isSystem).length,
        assignedUsers: counts.reduce((sum, c) => sum + c.count, 0),
      },
      data,
    });
  } catch (error) {
    console.error('Error getting roles:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch roles' });
  }
};

// @desc    Create a role
// @route   POST /api/settings/roles
// @access  Private
const createRole = async (req, res) => {
  try {
    const { name, description, permissions } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Role name is required' });
    }

    const existing = await Role.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });
    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: 'A role with this name already exists' });
    }

    const role = await Role.create({
      name: name.trim(),
      description: (description || '').trim(),
      permissions: sanitisePermissions(permissions),
    });

    res.status(201).json({ success: true, message: 'Role created successfully', data: role });
  } catch (error) {
    console.error('Error creating role:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create role' });
  }
};

// @desc    Update a role's details
// @route   PUT /api/settings/roles/:id
// @access  Private
const updateRole = async (req, res) => {
  try {
    const { name, description, status } = req.body;

    const role = await Role.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    if (role.isSystem && name && name.trim() !== role.name) {
      return res
        .status(400)
        .json({ success: false, message: 'A system role cannot be renamed' });
    }

    if (name && name.trim() !== role.name) {
      const existing = await Role.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });
      if (existing) {
        return res
          .status(400)
          .json({ success: false, message: 'A role with this name already exists' });
      }
      role.name = name.trim();
    }

    if (description !== undefined) role.description = description.trim();

    if (status !== undefined) {
      if (role.isSystem && Number(status) !== 0) {
        return res
          .status(400)
          .json({ success: false, message: 'A system role cannot be deactivated' });
      }
      role.status = Number(status);
    }

    await role.save();

    // Keep the denormalised name on users in step
    await User.updateMany({ roleRef: role._id }, { $set: { roleName: role.name } });

    res.status(200).json({ success: true, message: 'Role updated successfully', data: role });
  } catch (error) {
    console.error('Error updating role:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update role' });
  }
};

// @desc    Save a role's permission matrix
// @route   PUT /api/settings/roles/:id/permissions
// @access  Private
const updatePermissions = async (req, res) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    if (role.isSystem) {
      return res.status(400).json({
        success: false,
        message: `${role.name} always holds every permission and cannot be limited.`,
      });
    }

    role.permissions = sanitisePermissions(req.body?.permissions);
    await role.save();

    res.status(200).json({
      success: true,
      message: `Permissions saved for ${role.name}`,
      data: role,
    });
  } catch (error) {
    console.error('Error updating permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to save permissions' });
  }
};

// @desc    Soft delete a role
// @route   DELETE /api/settings/roles/:id
// @access  Private
const deleteRole = async (req, res) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found or already deleted' });
    }

    if (role.isSystem) {
      return res.status(400).json({ success: false, message: 'A system role cannot be deleted' });
    }

    // Deleting a role out from under live users would leave them with no rights
    const inUse = await User.countDocuments({ roleRef: role._id });
    if (inUse > 0) {
      return res.status(400).json({
        success: false,
        message: `${inUse} user${inUse === 1 ? ' is' : 's are'} still on this role. Move them to another role first.`,
      });
    }

    role.status = 2;
    await role.save();

    res.status(200).json({ success: true, message: 'Role deleted successfully' });
  } catch (error) {
    console.error('Error deleting role:', error);
    res.status(500).json({ success: false, message: 'Failed to delete role' });
  }
};

// @desc    Toggle Active / Inactive
// @route   PATCH /api/settings/roles/:id/status
// @access  Private
const toggleRoleStatus = async (req, res) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }
    if (role.isSystem) {
      return res
        .status(400)
        .json({ success: false, message: 'A system role cannot be deactivated' });
    }

    role.status = role.status === 0 ? 1 : 0;
    await role.save();

    res.status(200).json({
      success: true,
      message: `Role marked as ${role.status === 0 ? 'Active' : 'Inactive'}`,
      data: role,
    });
  } catch (error) {
    console.error('Error toggling role status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle status' });
  }
};

// @desc    Grant a role every permission in the registry
// @route   PATCH /api/settings/roles/:id/grant-all
// @access  Private
const grantAll = async (req, res) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    role.permissions = allPermissions();
    await role.save();

    res.status(200).json({
      success: true,
      message: `${role.name} now has full access`,
      data: role,
    });
  } catch (error) {
    console.error('Error granting all permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to grant permissions' });
  }
};

module.exports = {
  getRegistry,
  getRoles,
  createRole,
  updateRole,
  updatePermissions,
  deleteRole,
  toggleRoleStatus,
  grantAll,
};
