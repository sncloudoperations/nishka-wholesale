const express = require('express');
const router = express.Router();
const stockApprovalController = require('../controllers/stockApprovalController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/issue', stockApprovalController.issueStockApproval);
router.post('/return/:id', stockApprovalController.returnStockApproval);

module.exports = router;
