const express = require('express');
const router = express.Router();
const {
  getRoles, createRole, updateRole, updatePermissions,
  deleteRole, toggleRoleStatus, grantAll,
} = require('../controllers/role.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/').get(getRoles).post(createRole);
router.route('/:id').put(updateRole).delete(deleteRole);
router.put('/:id/permissions', updatePermissions);
router.patch('/:id/status', toggleRoleStatus);
router.patch('/:id/grant-all', grantAll);

module.exports = router;
