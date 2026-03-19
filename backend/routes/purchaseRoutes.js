const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/purchaseController');

// This route can be public if it's for QR code viewing, 
// but it's safer to have it partially protected or at least read-only.
// In this case, view-purchase/[id].js doesn't seem to pass a token currently?
// Let's check view-purchase/[id].js again.
router.get('/:id', purchaseController.getPurchaseById);

module.exports = router;
