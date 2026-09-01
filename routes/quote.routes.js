const express = require('express');
const router = express.Router();
const { calculateQuote, getCompatibleAddOns } = require('../controllers/quote.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

// Which add-ons may be attached to a given package
router.get('/compatible-addons/:packageId', getCompatibleAddOns);

// Price a package + add-ons selection
router.post('/calculate', calculateQuote);

module.exports = router;
