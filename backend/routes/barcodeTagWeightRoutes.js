const express = require('express');
const router = express.Router();
const barcodeTagWeightController = require('../controllers/barcodeTagWeightController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Get barcodes pending tag weight (mandatory only)
router.get('/tag-weight/pending', barcodeTagWeightController.getPendingTagWeightBarcodes);

// Get barcodes with tag weight
router.get('/tag-weight/verified', barcodeTagWeightController.getVerifiedTagWeightBarcodes);

// Get all barcodes without tag weight (optional filter for mandatory)
router.get('/tag-weight/all-pending', barcodeTagWeightController.getBarcodesWithoutTagWeight);

// Update barcode tag weight
router.put('/:id/tag-weight', barcodeTagWeightController.updateBarcodeTagWeight);

// Reverse barcode tag weight
router.put('/:id/reverse', barcodeTagWeightController.reverseBarcodeTagWeight);

module.exports = router;
