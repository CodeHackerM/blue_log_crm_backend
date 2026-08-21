const express = require('express');
const router = express.Router();
const {
  getUsers, createUser, updateUser, resetPassword, deleteUser,
} = require('../controllers/user.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/').get(getUsers).post(createUser);
router.route('/:id').put(updateUser).delete(deleteUser);
router.patch('/:id/password', resetPassword);

module.exports = router;
