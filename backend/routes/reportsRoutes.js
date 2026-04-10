const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');
const stockReportController = require('../controllers/stockReportController');
const onlineReportController = require('../controllers/onlineSaleReportController');
const analyticsController = require('../controllers/saleAnalyticsController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', reportsController.getSalesReports);
router.get('/payments', reportsController.getDailyPaymentReport);
router.get('/stock-movement', reportsController.getStockMovementRegister);
router.get('/stock-summary', reportsController.getStockSummary);
router.get('/current-stock', reportsController.getCurrentStockBalance);
router.get('/stock-register', reportsController.getCategoryStockRegister);
router.get('/stock-balance', stockReportController.getStockBalance);
router.get('/stock-value', reportsController.getStockValueReport);
router.get('/salesman-category-performance', reportsController.getSalesmanCategoryPerformance);

// Online Sale Reports
router.get('/online-sale/metadata', onlineReportController.getMetadata);
router.get('/online-sale/data', onlineReportController.getReportData);

// Analytics Reports
router.get('/analytics/diamond-carat', analyticsController.getDiamondCaratReport);
router.get('/analytics/performance', analyticsController.getPerformanceReport);
router.get('/analytics/gp', analyticsController.getGPReport);

module.exports = router;
