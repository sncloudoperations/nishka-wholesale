const express = require('express');
const router = express.Router();
const stockReceiptController = require('../controllers/stockReceiptController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/create', stockReceiptController.createReceipt);
router.get('/history', stockReceiptController.getHistory);
router.get('/:id', stockReceiptController.getReceiptDetails);
router.put('/:id/verify', stockReceiptController.verifyReceipt);
router.post('/:id/approve', stockReceiptController.approveReceipt);

module.exports = router;
