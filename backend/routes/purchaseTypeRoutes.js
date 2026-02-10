const express = require('express');
const router = express.Router();
const purchaseTypeController = require('../controllers/purchaseTypeController');

router.get('/', purchaseTypeController.getPurchaseTypes);
router.post('/', purchaseTypeController.createPurchaseType);
router.put('/:id', purchaseTypeController.updatePurchaseType);
router.delete('/:id', purchaseTypeController.deletePurchaseType);

module.exports = router;
