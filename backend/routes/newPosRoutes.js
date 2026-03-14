const express = require('express');
const router = express.Router();
const posController = require('../controllers/newPosController');
const posEditController = require('../controllers/posEditController');
const protect = require('../middleware/authMiddleware');

router.post('/sales', protect, posController.createSale);
router.post('/sales/finalize', protect, posController.finalizeSale);
router.delete('/sales/:id', protect, posController.deleteDraft);
router.get('/sales/drafts', protect, posController.getDrafts);
router.get('/sales/estimates', protect, posController.getEstimates);
router.post('/sales/push/:id', protect, posController.pushToCashCounter);
router.post('/sales/reverse/:id', protect, posController.reverseToEstimate);
router.get('/transaction-types', protect, posController.getTransactionTypes);
router.get('/sku/:code', protect, posController.getSkuDetails);
router.get('/non-barcode-stock', protect, posController.getNonBarcodeStock);
router.get('/sales/:id', protect, posController.getSaleById);
router.get('/sales/invoice/:invoiceNumber', protect, posController.getInvoiceByNumber);

// POS Edit Requests
router.post('/edit-request/create', protect, posEditController.createRequest);
router.post('/edit-request/:id/respond', protect, posEditController.respondToRequest);
router.get('/edit-request/status/:barcodeNo', protect, posEditController.getRequestStatus);

module.exports = router;
