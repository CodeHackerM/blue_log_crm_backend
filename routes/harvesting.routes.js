const express = require('express');
const router = express.Router();
const {
  getHarvestings,
  getHarvesting,
  createHarvesting,
  updateHarvesting,
  deleteHarvesting,
  generateSchedule,
} = require('../controllers/harvesting.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.route('/')
  .get(getHarvestings)
  .post(createHarvesting);

// Seed a customer's schedule from their agreement (advance + balance)
router.post('/generate/:customerId', generateSchedule);

router.route('/:id')
  .get(getHarvesting)
  .put(updateHarvesting)
  .delete(deleteHarvesting);

module.exports = router;
