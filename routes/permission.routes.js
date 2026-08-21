const express = require('express');
const router = express.Router();
const { getRegistry } = require('../controllers/role.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/registry', getRegistry);

module.exports = router;
