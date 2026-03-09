const express = require('express');
const router = express.Router();
const onlineSaleReceiveController = require('../controllers/onlineSaleReceiveController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/create', onlineSaleReceiveController.createOnlineReceive);
router.get('/history', onlineSaleReceiveController.getOnlineReceiveHistory);
router.get('/:id', onlineSaleReceiveController.getOnlineReceiveDetails);
router.put('/:id/verify', onlineSaleReceiveController.verifyOnlineReceive);
router.post('/:id/approve', onlineSaleReceiveController.approveOnlineReceive);

module.exports = router;
