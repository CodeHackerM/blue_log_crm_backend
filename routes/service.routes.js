const express = require('express');
const router = express.Router();
const {
  getServices,
  getService,
  createService,
  updateService,
  deleteService,
  toggleServiceStatus,
  addPackage,
  deletePackage,
} = require('../controllers/service.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getServices)
  .post(createService);

router.route('/:id')
  .get(getService)
  .put(updateService)
  .delete(deleteService);

router.patch('/:id/status', toggleServiceStatus);

// Nested package management
router.post('/:id/packages', addPackage);
router.delete('/:id/packages/:packageId', deletePackage);

module.exports = router;
