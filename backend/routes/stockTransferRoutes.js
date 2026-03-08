const express = require('express');
const router = express.Router();
const stockTransferController = require('../controllers/stockTransferController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// SKU Lookup
router.get('/sku/:code', stockTransferController.getSkuDetails);
router.get('/bulk-stock', stockTransferController.getBulkStock);

// CRUD
router.post('/', stockTransferController.createTransfer);
router.get('/', stockTransferController.getTransfers);

// Workflow
router.put('/:id/approve', stockTransferController.approveTransfer);
router.put('/:id/dispatch', stockTransferController.dispatchTransfer);
router.put('/:id/receive', stockTransferController.receiveTransfer);
router.put('/:id/cancel', stockTransferController.cancelTransfer);

module.exports = router;
