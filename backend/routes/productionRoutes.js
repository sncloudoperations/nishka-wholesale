const express = require('express');
const router = express.Router();
const productionController = require('../controllers/productionController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/ping', (req, res) => res.json({ message: 'production ok', trace: 'v2-reordered' }));

router.use(authMiddleware);

router.get('/dashboard-stats', productionController.getProductionDashboardStats);

// Job Cards
router.get('/next-job-card-number', productionController.getNextJobCardNumber);
router.get('/job-cards', productionController.getJobCards);

router.post('/job-cards', productionController.createJobCard);




// Production Issues
router.get('/issues', productionController.getProductionIssues);
router.get('/pending-issues', productionController.getPendingIssues);
router.post('/issues', productionController.createProductionIssue);
router.put('/issues/:id', productionController.updateProductionIssue);
router.delete('/issues/:id', productionController.deleteProductionIssue);
router.get('/bulk-stock', productionController.getBulkStock);

// Production Receipts
router.get('/receipts', productionController.getProductionReceipts);
router.post('/receipts', productionController.createProductionReceipt);
router.put('/receipts/:id', productionController.updateProductionReceipt);
router.delete('/receipts/:id', productionController.deleteProductionReceipt);

// Specialized Vouchers
router.get('/vouchers/melting', productionController.getMeltingVouchers);
router.post('/vouchers/melting', productionController.createMeltingVoucher);
router.put('/vouchers/melting/:id', productionController.updateMeltingVoucher);
router.delete('/vouchers/melting/:id', productionController.deleteMeltingVoucher);

// Worker Stock & Ledger
router.get('/workers/stock', productionController.getWorkerStockSummary);
router.get('/workers/:id/ledger', productionController.getWorkerLedger);
router.get('/reports/worker-ledger', productionController.getWorkersLedgerReport);

module.exports = router;
