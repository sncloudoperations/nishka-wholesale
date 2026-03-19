const express = require('express');
const router = express.Router();
const purchaseReturnController = require('../controllers/wholesalePurchaseReturnController');
const protect = require('../middleware/authMiddleware');

router.use(protect);

router.post('/', purchaseReturnController.createPurchaseReturn);
router.get('/', purchaseReturnController.getPurchaseReturns);
router.get('/:id', purchaseReturnController.getPurchaseReturnById);

module.exports = router;
