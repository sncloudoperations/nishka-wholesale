const express = require('express');
const router = express.Router();
const onlineSaleController = require('../controllers/onlineSaleController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// SKU Lookup
router.get('/sku/:code', onlineSaleController.getSkuDetails);
router.get('/bulk-stock', onlineSaleController.getBulkStock);

// CRUD
router.post('/', onlineSaleController.createOnlineSale);
router.get('/', onlineSaleController.getOnlineSales);

// Workflow
router.put('/:id/approve', onlineSaleController.approveOnlineSale);
router.put('/:id/dispatch', onlineSaleController.dispatchOnlineSale);
router.put('/:id/receive', onlineSaleController.receiveOnlineSale);
router.put('/:id/cancel', onlineSaleController.cancelOnlineSale);

module.exports = router;
