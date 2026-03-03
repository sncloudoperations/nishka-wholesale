const express = require('express');
const router = express.Router();
const posController = require('../controllers/newPosController');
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

module.exports = router;
