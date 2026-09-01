const express = require('express');
const router = express.Router();
const { getPublicProposal } = require('../controllers/proposal.controller');

/*
  PUBLIC - deliberately not behind `protect`. The client reading the proposal
  has no CRM account; the random token in the URL is the only credential.
*/
router.get('/:token', getPublicProposal);

module.exports = router;
