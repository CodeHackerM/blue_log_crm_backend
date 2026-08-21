const express = require('express');
const router = express.Router();
const {
  getPublicAgreement,
  signPublicAgreement,
} = require('../controllers/customer.controller');

/*
  PUBLIC routes - deliberately NOT behind `protect`. The customer signing the
  agreement has no CRM account; the random 64-char token in the URL is the
  only credential, and it is cleared once the agreement is signed.
*/

router.get('/:token', getPublicAgreement);
router.post('/:token/sign', signPublicAgreement);

module.exports = router;
