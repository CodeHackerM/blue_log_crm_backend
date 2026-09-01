const express = require('express');
const router = express.Router();
const {
  getPackages,
  getPackage,
  createPackage,
  updatePackage,
  deletePackage,
  togglePackageStatus,
} = require('../controllers/package.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getPackages)
  .post(createPackage);

router.patch('/:id/status', togglePackageStatus);

router.route('/:id')
  .get(getPackage)
  .put(updatePackage)
  .delete(deletePackage);

module.exports = router;
