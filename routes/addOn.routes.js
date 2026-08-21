const express = require('express');
const router = express.Router();
const {
  getAddOns,
  createAddOn,
  updateAddOn,
  deleteAddOn,
  toggleAddOnStatus,
} = require('../controllers/addOn.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getAddOns)
  .post(createAddOn);

router.route('/:id')
  .put(updateAddOn)
  .delete(deleteAddOn);

router.patch('/:id/status', toggleAddOnStatus);

module.exports = router;
