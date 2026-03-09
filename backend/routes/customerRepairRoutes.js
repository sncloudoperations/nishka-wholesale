const express = require('express');
const router = express.Router();
const customerRepairController = require('../controllers/customerRepairController');

router.post('/', customerRepairController.createRepair);
router.get('/', customerRepairController.getRepairs);
router.get('/:id', customerRepairController.getRepairById);
router.put('/:id/status', customerRepairController.updateStatus);
router.post('/:id/deliver', customerRepairController.deliverRepair);

module.exports = router;
