const express = require('express');
const router = express.Router();
const planetController = require('../controllers/planetController');
const authenticateToken = require('../middleware/authMiddleware');

// All routes require authentication
router.use(authenticateToken);

// Tourist Data
router.post('/tourists', planetController.upsertTourist);

// Tax Free Transactions
router.post('/create-taxfree', planetController.createTransaction);
router.post('/submit/:transactionId', planetController.submitToPlanet);

// Dashboard & Reporting
router.get('/dashboard', planetController.getDashboardSummary);
router.get('/report', planetController.getReport);

module.exports = router;
