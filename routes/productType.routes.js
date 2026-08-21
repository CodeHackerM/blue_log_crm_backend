const express = require('express');
const router = express.Router();
const {
  getProductTypes,
  createProductType,
  updateProductType,
  deleteProductType,
  toggleProductTypeStatus,
} = require('../controllers/productType.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getProductTypes)
  .post(createProductType);

router.route('/:id')
  .put(updateProductType)
  .delete(deleteProductType);

router.patch('/:id/status', toggleProductTypeStatus);

module.exports = router;
