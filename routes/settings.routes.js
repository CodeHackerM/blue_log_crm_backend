const express = require('express');
const router = express.Router();
const { getGeneralSettings, updateGeneralSettings } = require('../controllers/settings.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/general', getGeneralSettings);
router.put('/general', updateGeneralSettings);

module.exports = router;
