const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/wholesalePurchaseController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', purchaseController.createPurchase);
router.get('/', purchaseController.getPurchases);
router.get('/:id', purchaseController.getPurchaseById);
router.delete('/:id', purchaseController.deletePurchase);

module.exports = router;
