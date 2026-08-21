const express = require('express');
const router = express.Router();
const { createFollowup, getFollowups } = require('../controllers/followup.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getFollowups)
  .post(createFollowup);

module.exports = router;
