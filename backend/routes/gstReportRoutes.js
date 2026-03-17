const express = require('express');
const router = express.Router();
const { 
    getGSTR1, 
    getGSTR3B, 
    getHSNSummary, 
    getGSTR2, 
    getDetailedSalesGSTReport,
    getDetailedSalesReturnGSTReport,
    getDetailedPurchaseGSTReport,
    getDetailedPurchaseReturnGSTReport
} = require('../controllers/gstReportController');
const protect = require('../middleware/authMiddleware');

router.get('/gstr-1', protect, getGSTR1);
router.get('/gstr-2', protect, getGSTR2);
router.get('/gstr-3b', protect, getGSTR3B);
router.get('/hsn-summary', protect, getHSNSummary);
router.get('/detailed-sales', protect, getDetailedSalesGSTReport);
router.get('/detailed-sales-return', protect, getDetailedSalesReturnGSTReport);
router.get('/detailed-purchase', protect, getDetailedPurchaseGSTReport);
router.get('/detailed-purchase-return', protect, getDetailedPurchaseReturnGSTReport);

module.exports = router;
