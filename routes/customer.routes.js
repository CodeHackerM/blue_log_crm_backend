const express = require('express');
const router = express.Router();
const {
  getCustomers,
  getCustomer,
  convertLead,
  reissueAgreementLink,
  downloadAgreement,
  addPayment,
} = require('../controllers/customer.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/', getCustomers);

// Fixed path before /:id, so it is not swallowed by the id route
router.get('/:id/agreement', downloadAgreement);

router.get('/:id', getCustomer);

router.post('/convert/:leadId', convertLead);
router.patch('/:id/reissue-link', reissueAgreementLink);
router.post('/:id/payments', addPayment);

module.exports = router;
