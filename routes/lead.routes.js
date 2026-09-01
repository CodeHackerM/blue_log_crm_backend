const express = require('express');
const router = express.Router();
const {
  getLeads,
  getLead,
  createLead,
  createSpamLead,
  updateLead,
  deleteLead,
} = require('../controllers/lead.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getLeads)
  .post(createLead);

router.post('/spam', createSpamLead);

router.route('/:id')
  .get(getLead)
  .put(updateLead)
  .delete(deleteLead);

module.exports = router;
