const express = require('express');
const router = express.Router();
const poController = require('../controllers/purchaseOrderController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', poController.createPO);
router.get('/', poController.getPOs);
router.get('/:id', poController.getPOById);
router.put('/:id/status', poController.updatePOStatus);
router.delete('/:id', poController.deletePO);

module.exports = router;
