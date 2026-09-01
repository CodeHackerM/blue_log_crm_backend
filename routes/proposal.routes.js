const express = require('express');
const router = express.Router();
const {
  getProposals, generateProposal, previewProposal, reissueLink, deleteProposal,
} = require('../controllers/proposal.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/', getProposals);
// Static segments must precede /:id so they are not read as ids
router.get('/preview/:serviceId', previewProposal);
router.post('/generate/:leadId', generateProposal);
router.patch('/:id/reissue-link', reissueLink);
router.delete('/:id', deleteProposal);

module.exports = router;
