const express = require('express');
const router = express.Router();
const onlineSaleReceiveController = require('../controllers/onlineSaleReceiveController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/create', onlineSaleReceiveController.createOnlineReceive);
router.get('/history', onlineSaleReceiveController.getOnlineReceiveHistory);
router.get('/incoming-transfers', onlineSaleReceiveController.getIncomingTransfers);
router.post('/start-verification/:transferId', onlineSaleReceiveController.startVerification);
router.post('/:id/verify-barcode', onlineSaleReceiveController.verifyBarcode);
router.get('/:id', onlineSaleReceiveController.getOnlineReceiveDetails);
router.put('/:id/verify', onlineSaleReceiveController.verifyOnlineReceive);
router.post('/:id/approve', onlineSaleReceiveController.approveOnlineReceive);

module.exports = router;
