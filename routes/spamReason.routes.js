const express = require('express');
const router = express.Router();
const spamReasonController = require('../controllers/spamReason.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/', spamReasonController.getSpamReasons);
router.post('/', spamReasonController.createSpamReason);
router.put('/:id', spamReasonController.updateSpamReason);
router.delete('/:id', spamReasonController.deleteSpamReason);

module.exports = router;
