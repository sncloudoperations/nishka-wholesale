const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/purchaseController');
const authMiddleware = require('../middleware/authMiddleware');

// Unified purchase routes
router.get('/', authMiddleware, purchaseController.getPurchases);
router.get('/:id', purchaseController.getPurchaseById);

module.exports = router;
