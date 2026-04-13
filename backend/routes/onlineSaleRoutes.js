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

// Cancellation Approval Workflow
router.get('/cancel-approval-history', onlineSaleController.getCancelApprovalHistory);
router.get('/cancel-requests/pending', onlineSaleController.getPendingCancelRequests);
router.post('/:id/cancel-request', onlineSaleController.requestOnlineSaleCancellation);
router.get('/:id/cancel-status', onlineSaleController.getOnlineSaleCancelStatus);
router.post('/cancel-requests/:id/action', onlineSaleController.handleOnlineSaleCancelAction);

module.exports = router;
