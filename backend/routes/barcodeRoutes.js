const express = require('express');
const router = express.Router();
const barcodeController = require('../controllers/barcodeController');
const authMiddleware = require('../middleware/authMiddleware');

console.log("--> LOADING BARCODE ROUTES (Refreshed)"); // Debug Log


router.use(authMiddleware);

// Search route (must come before /:id routes to avoid conflict)
router.get('/ping', (req, res) => res.json({ message: 'Barcode API working' }));
router.get('/search', barcodeController.searchBarcodes);
router.get('/purchase-lines/:purchaseId', barcodeController.getBarcodablePurchaseLines);
router.get('/next-number', barcodeController.getNextBarcodeNumber);
router.post('/drafts', barcodeController.createBarcodeDrafts);
router.post('/add-to-stock', barcodeController.addToStock);
router.delete('/:id', barcodeController.deleteBarcode);
router.post('/lock-line/:id', barcodeController.lockPurchaseLine);
router.post('/unlock-line/:id', barcodeController.unlockPurchaseLine);

router.post('/lock', barcodeController.lockBarcode);
router.post('/unlock', barcodeController.unlockBarcode);
router.post('/unlock-batch', barcodeController.unlockBatch);
// Reversal Routes
router.post('/reverse', barcodeController.reverseBarcode);
router.get('/reversal/history', barcodeController.getReversalHistory);

router.get('/scan/:code', barcodeController.getBarcodeByCode);
router.get('/branch-admins', barcodeController.getBranchAdmins);
router.get('/:id/history', barcodeController.getBarcodeHistory);
router.get('/:id/edit-request/status', barcodeController.getBarcodeEditRequestStatus);
router.get('/:id', barcodeController.getBarcode);
router.put('/:id', barcodeController.updateBarcodeDetails);
router.post('/:id/edit-request', barcodeController.createBarcodeEditRequest);
router.post('/:id/edit-request/:reqId/approve', barcodeController.approveBarcodeEditRequest);
router.post('/:id/edit-request/:reqId/reject', barcodeController.rejectBarcodeEditRequest);

module.exports = router;
