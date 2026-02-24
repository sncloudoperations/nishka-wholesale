const express = require('express');
const router = express.Router();
const stockVerificationController = require('../controllers/stockVerificationController');

router.post('/sessions', stockVerificationController.createSession);
router.get('/sessions/:id', stockVerificationController.getSession);
router.post('/scan', stockVerificationController.scanItem);
router.put('/items/:itemId', stockVerificationController.updateItem);
router.put('/sessions/:id/close', stockVerificationController.closeSession);

module.exports = router;
