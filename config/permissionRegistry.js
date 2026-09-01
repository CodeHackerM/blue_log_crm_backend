/*
  The single source of truth for what can be permissioned.

  The Roles & Permissions screen renders its checkbox matrix straight from
  this tree, and the server validates incoming permissions against it - so a
  role can never be given rights to a module that does not exist. When a new
  screen is added to the CRM, add it here and it appears in the matrix.
*/

const PERMISSION_REGISTRY = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    submodules: [{ key: 'dashboard', label: 'Dashboard', actions: ['list'] }],
  },
  {
    key: 'lead-management',
    label: 'Lead Management',
    submodules: [
      {
        key: 'manage-lead',
        label: 'Manage Lead',
        actions: ['list', 'add', 'edit', 'delete', 'convert', 'export'],
      },
      { key: 'manage-followup', label: 'Manage Followup', actions: ['list', 'add', 'edit', 'delete'] },
      {
        key: 'manage-coupon',
        label: 'Manage Coupon',
        actions: ['list', 'add', 'delete', 'toggle-status'],
      },
    ],
  },
  {
    key: 'service-management',
    label: 'Service Management',
    submodules: [
      { key: 'manage-services', label: 'Manage Services', actions: ['list', 'add', 'edit', 'delete'] },
      { key: 'add-ons', label: 'Add-ons', actions: ['list', 'add', 'edit', 'delete'] },
    ],
  },
  {
    key: 'customer-management',
    label: 'Customer Management',
    submodules: [
      {
        key: 'manage-customers',
        label: 'Manage Customers',
        actions: ['list', 'view', 'reissue-link', 'record-payment'],
      },
    ],
  },
  {
    key: 'payment-management',
    label: 'Payment Management',
    submodules: [
      {
        key: 'manage-payment',
        label: 'Manage Payment',
        actions: ['list', 'add', 'edit', 'delete', 'invoice'],
      },
      {
        key: 'manage-harvesting',
        label: 'Manage Harvesting',
        actions: ['list', 'add', 'edit', 'delete', 'generate'],
      },
    ],
  },
  {
    key: 'work-management',
    label: 'Work Management',
    submodules: [
      {
        key: 'projects',
        label: 'Projects & Delivery',
        actions: ['list', 'add', 'edit', 'delete', 'change-stage', 'deliver'],
      },
      { key: 'tasks', label: 'Tasks', actions: ['list', 'add', 'edit', 'delete', 'change-status'] },
    ],
  },
  {
    key: 'hr-management',
    label: 'HR Management',
    submodules: [
      { key: 'manage-staff', label: 'Manage Staff', actions: ['list', 'add', 'edit', 'delete', 'exit', 'renew'] },
      { key: 'attendance', label: 'Attendance', actions: ['list', 'add', 'edit'] },
    ],
  },
  {
    key: 'report-management',
    label: 'Report Management',
    submodules: [
      { key: 'attendance-report', label: 'Attendance Report', actions: ['list', 'export'] },
    ],
  },
  {
    key: 'user-management',
    label: 'User Management',
    submodules: [
      { key: 'manage-users', label: 'Manage Users', actions: ['list', 'add', 'edit', 'delete', 'reset-password'] },
      { key: 'roles-permissions', label: 'Roles & Permissions', actions: ['list', 'add', 'edit', 'delete'] },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    submodules: [
      { key: 'general-settings', label: 'General Settings', actions: ['list', 'edit'] },
      { key: 'lead-settings', label: 'Lead', actions: ['list', 'add', 'edit', 'delete'] },
      { key: 'service-category', label: 'Service Category', actions: ['list', 'add', 'edit', 'delete'] },
      { key: 'hr-settings', label: 'HR', actions: ['list', 'add', 'edit', 'delete'] },
    ],
  },
];

// Friendly names for the action toggles
const ACTION_LABELS = {
  list: 'List',
  add: 'Add',
  edit: 'Edit',
  delete: 'Delete',
  view: 'View',
  convert: 'Convert',
  export: 'Export',
  'reissue-link': 'Re-issue Link',
  'record-payment': 'Record Payment',
  invoice: 'Download Invoice',
  generate: 'Generate Schedule',
  'change-stage': 'Change Stage',
  deliver: 'Deliver',
  'change-status': 'Change Status',
  'toggle-status': 'Activate / Deactivate',
  exit: 'Exit',
  renew: 'Renew',
  'reset-password': 'Reset Password',
};

// Flat "module.submodule" -> allowed actions, for validating what comes in
const buildValidMap = () => {
  const map = {};
  PERMISSION_REGISTRY.forEach((mod) => {
    mod.submodules.forEach((sub) => {
      map[`${mod.key}.${sub.key}`] = sub.actions;
    });
  });
  return map;
};

const VALID_PERMISSIONS = buildValidMap();

// Drop anything not in the registry, and de-duplicate
const sanitisePermissions = (incoming) => {
  if (!Array.isArray(incoming)) return [];
  const cleaned = [];

  incoming.forEach((entry) => {
    if (!entry?.module || !entry?.submodule) return;
    const key = `${entry.module}.${entry.submodule}`;
    const allowed = VALID_PERMISSIONS[key];
    if (!allowed) return;

    const actions = Array.isArray(entry.actions)
      ? [...new Set(entry.actions.filter((a) => allowed.includes(a)))]
      : [];
    if (actions.length === 0) return;

    cleaned.push({ module: entry.module, submodule: entry.submodule, actions });
  });

  return cleaned;
};

// Every permission in the registry - used to seed the Super Admin role
const allPermissions = () =>
  PERMISSION_REGISTRY.flatMap((mod) =>
    mod.submodules.map((sub) => ({
      module: mod.key,
      submodule: sub.key,
      actions: [...sub.actions],
    }))
  );

const totalActionCount = () =>
  PERMISSION_REGISTRY.reduce(
    (sum, mod) => sum + mod.submodules.reduce((s, sub) => s + sub.actions.length, 0),
    0
  );

module.exports = {
  PERMISSION_REGISTRY,
  ACTION_LABELS,
  VALID_PERMISSIONS,
  sanitisePermissions,
  allPermissions,
  totalActionCount,
};
