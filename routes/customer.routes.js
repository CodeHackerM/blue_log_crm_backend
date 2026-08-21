const express = require('express');
const router = express.Router();
const {
  getCustomers,
  getCustomer,
  convertLead,
  reissueAgreementLink,
  addPayment,
} = require('../controllers/customer.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/', getCustomers);
router.get('/:id', getCustomer);

router.post('/convert/:leadId', convertLead);
router.patch('/:id/reissue-link', reissueAgreementLink);
router.post('/:id/payments', addPayment);

module.exports = router;
