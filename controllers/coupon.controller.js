const crypto = require('crypto');
const Coupon = require('../models/Coupon.model');

/*
  Manage Coupon - create, delete, switch on and off, and see where each code
  has been used. There is deliberately no update: a coupon's terms are what
  someone was already promised, so changing them after the fact is not an
  edit, it is a different coupon.
*/

// No 0/O/1/I - these get read back over the phone and written down
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 10;

const randomCode = () => {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
};

// Keep drawing until the code is unused; collisions are vanishingly rare
const uniqueCode = async () => {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = randomCode();
    const clash = await Coupon.findOne({ code });
    if (!clash) return code;
  }
  throw new Error('Could not generate an unused coupon code');
};

// @desc    Suggest a fresh code for the create form
// @route   GET /api/coupons/generate-code
// @access  Private
const generateCode = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: { code: await uniqueCode() } });
  } catch (error) {
    console.error('Error generating coupon code:', error);
    res.status(500).json({ success: false, message: 'Failed to generate a code' });
  }
};

// @desc    List coupons
// @route   GET /api/coupons
// @access  Private
const getCoupons = async (req, res) => {
  try {
    const { search, state, visibility } = req.query;
    const query = {};

    if (search && search.trim() !== '') {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: regex }, { code: regex }, { couponId: regex }];
    }

    if (visibility === 'public') query.isPublic = true;
    if (visibility === 'private') query.isPublic = false;

    let coupons = await Coupon.find(query).sort({ createdAt: -1 });

    /*
      Expired and Exhausted are derived from the clock and the usage count,
      so they cannot be expressed in the query - narrow them here.
    */
    if (state && state !== 'All') {
      coupons = coupons.filter((c) => c.state === state);
    }

    res.status(200).json({ success: true, count: coupons.length, data: coupons });
  } catch (error) {
    console.error('Error getting coupons:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch coupons' });
  }
};

// @desc    Create a coupon
// @route   POST /api/coupons
// @access  Private
const createCoupon = async (req, res) => {
  try {
    const {
      name,
      discountType,
      discountValue,
      code,
      isUnlimited,
      maxUsageCount,
      noExpiry,
      durationValue,
      durationUnit,
      isPublic,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Coupon name is required' });
    }

    const value = discountValue !== undefined && discountValue !== '' ? Number(discountValue) : 0;
    if (!(value > 0)) {
      return res
        .status(400)
        .json({ success: false, message: 'Coupon value must be greater than zero' });
    }

    const type = discountType === 'Percentage' ? 'Percentage' : 'Rupee';
    if (type === 'Percentage' && value > 100) {
      return res
        .status(400)
        .json({ success: false, message: 'A percentage discount cannot exceed 100%' });
    }

    // A typed code is honoured; otherwise one is minted
    const finalCode = code && code.trim() ? code.trim().toUpperCase() : await uniqueCode();
    if (!/^[A-Z0-9-]{4,24}$/.test(finalCode)) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code must be 4-24 characters, letters and numbers only',
      });
    }

    const clash = await Coupon.findOne({ code: finalCode });
    if (clash) {
      return res
        .status(400)
        .json({ success: false, message: `Coupon code ${finalCode} is already in use` });
    }

    const unlimited = Boolean(isUnlimited);
    const cap = maxUsageCount !== undefined && maxUsageCount !== '' ? Number(maxUsageCount) : 0;
    if (!unlimited && !(cap > 0)) {
      return res.status(400).json({
        success: false,
        message: 'Set a maximum usage count, or tick Unlimited',
      });
    }

    const forever = Boolean(noExpiry);
    const duration =
      durationValue !== undefined && durationValue !== '' ? Number(durationValue) : 0;
    if (!forever && !(duration > 0)) {
      return res.status(400).json({
        success: false,
        message: 'Set a duration, or tick No Expiry',
      });
    }

    const startDate = new Date();
    const coupon = new Coupon({
      name: name.trim(),
      discountType: type,
      discountValue: value,
      code: finalCode,
      isUnlimited: unlimited,
      maxUsageCount: unlimited ? 0 : cap,
      noExpiry: forever,
      durationValue: forever ? 0 : duration,
      durationUnit: durationUnit || 'Days',
      startDate,
      endDate: Coupon.resolveEndDate({
        noExpiry: forever,
        durationValue: duration,
        durationUnit: durationUnit || 'Days',
        startDate,
      }),
      isPublic: Boolean(isPublic),
      createdByName: req.user?.name || '',
    });

    await coupon.save();

    res.status(201).json({
      success: true,
      message: `Coupon ${coupon.code} created`,
      data: coupon,
    });
  } catch (error) {
    console.error('Error creating coupon:', error);
    res
      .status(500)
      .json({ success: false, message: error.message || 'Failed to create coupon' });
  }
};

// @desc    Delete a coupon
// @route   DELETE /api/coupons/:id
// @access  Private
const deleteCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }

    await coupon.deleteOne();

    res.status(200).json({
      success: true,
      message:
        coupon.usedCount > 0
          ? `Coupon ${coupon.code} deleted along with its ${coupon.usedCount} usage record(s)`
          : `Coupon ${coupon.code} deleted`,
    });
  } catch (error) {
    console.error('Error deleting coupon:', error);
    res.status(500).json({ success: false, message: 'Failed to delete coupon' });
  }
};

// @desc    Switch a coupon on or off
// @route   PATCH /api/coupons/:id/status
// @access  Private
const toggleCouponStatus = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    res.status(200).json({
      success: true,
      message: `Coupon ${coupon.code} switched ${coupon.isActive ? 'on' : 'off'}`,
      data: coupon,
    });
  } catch (error) {
    console.error('Error toggling coupon:', error);
    res.status(500).json({ success: false, message: 'Failed to update coupon' });
  }
};

// @desc    Every redemption across every coupon, newest first
// @route   GET /api/coupons/usage-history
// @access  Private
const getUsageHistory = async (req, res) => {
  try {
    const { search, couponId } = req.query;
    const query = {};
    if (couponId) query._id = couponId;

    const coupons = await Coupon.find(query);

    const rows = coupons.flatMap((coupon) =>
      (coupon.usages || []).map((use) => ({
        _id: use._id,
        couponRef: coupon._id,
        couponId: coupon.couponId,
        couponName: coupon.name,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        appliedToType: use.appliedToType,
        appliedToLabel: use.appliedToLabel,
        orderAmount: use.orderAmount,
        discountAmount: use.discountAmount,
        finalAmount: use.finalAmount,
        usedByName: use.usedByName,
        usedOn: use.usedOn,
        notes: use.notes,
      }))
    );

    const term = (search || '').trim().toLowerCase();
    const filtered = term
      ? rows.filter((r) =>
          [r.couponName, r.code, r.appliedToLabel, r.usedByName]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(term))
        )
      : rows;

    filtered.sort((a, b) => new Date(b.usedOn) - new Date(a.usedOn));

    res.status(200).json({
      success: true,
      count: filtered.length,
      totals: {
        totalRedemptions: filtered.length,
        totalDiscount: filtered.reduce((sum, r) => sum + (r.discountAmount || 0), 0),
      },
      data: filtered,
    });
  } catch (error) {
    console.error('Error getting coupon usage:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch usage history' });
  }
};

/*
  ── Redemption ──

  Nothing calls these yet: the module is being built before it is decided
  where a coupon gets applied. They are the seam that will be used when it is,
  and they are what makes Usage History fill up.
*/

// @desc    Check whether a code can be used, and what it is worth
// @route   POST /api/coupons/validate
// @access  Private
const validateCoupon = async (req, res) => {
  try {
    const { code, orderAmount } = req.body;
    if (!code || !code.trim()) {
      return res.status(400).json({ success: false, message: 'Enter a coupon code' });
    }

    const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() });
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'No coupon with that code' });
    }

    if (!coupon.isRedeemable) {
      const reason =
        coupon.state === 'Inactive'
          ? 'This coupon is switched off'
          : coupon.state === 'Expired'
          ? 'This coupon has expired'
          : 'This coupon has reached its usage limit';
      return res.status(400).json({ success: false, message: reason });
    }

    res.status(200).json({
      success: true,
      data: {
        coupon: {
          _id: coupon._id,
          name: coupon.name,
          code: coupon.code,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
        },
        ...coupon.discountFor(orderAmount),
      },
    });
  } catch (error) {
    console.error('Error validating coupon:', error);
    res.status(500).json({ success: false, message: 'Failed to validate coupon' });
  }
};

// @desc    Record that a coupon was used
// @route   POST /api/coupons/:id/redeem
// @access  Private
const redeemCoupon = async (req, res) => {
  try {
    const { orderAmount, appliedToType, appliedToId, appliedToLabel, notes } = req.body;

    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }
    if (!coupon.isRedeemable) {
      return res
        .status(400)
        .json({ success: false, message: `This coupon is ${coupon.state.toLowerCase()}` });
    }

    const money = coupon.discountFor(orderAmount);

    coupon.usages.push({
      ...money,
      appliedToType: (appliedToType || '').trim(),
      appliedToId: appliedToId || null,
      appliedToLabel: (appliedToLabel || '').trim(),
      usedByName: req.user?.name || '',
      notes: (notes || '').trim(),
      usedOn: new Date(),
    });
    coupon.usedCount = coupon.usages.length;

    await coupon.save();

    res.status(200).json({
      success: true,
      message: `Coupon ${coupon.code} applied`,
      data: { coupon, ...money },
    });
  } catch (error) {
    console.error('Error redeeming coupon:', error);
    res.status(500).json({ success: false, message: 'Failed to apply coupon' });
  }
};

module.exports = {
  getCoupons,
  createCoupon,
  deleteCoupon,
  toggleCouponStatus,
  generateCode,
  getUsageHistory,
  validateCoupon,
  redeemCoupon,
};
