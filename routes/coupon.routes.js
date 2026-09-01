const express = require('express');
const router = express.Router();
const {
  getCoupons,
  createCoupon,
  deleteCoupon,
  toggleCouponStatus,
  generateCode,
  getUsageHistory,
  validateCoupon,
  redeemCoupon,
} = require('../controllers/coupon.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

// Fixed paths first, so they are not swallowed by /:id
router.get('/generate-code', generateCode);
router.get('/usage-history', getUsageHistory);
router.post('/validate', validateCoupon);

router.route('/')
  .get(getCoupons)
  .post(createCoupon);

router.post('/:id/redeem', redeemCoupon);
router.patch('/:id/status', toggleCouponStatus);

// No PUT: a coupon's terms are fixed once issued
router.delete('/:id', deleteCoupon);

module.exports = router;
