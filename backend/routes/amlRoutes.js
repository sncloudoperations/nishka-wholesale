const express = require('express');
const router = express.Router();
const controller = require('../controllers/amlController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// KYC
router.get('/kyc/:customerId', controller.getKYCByCustomerId);
router.post('/kyc', controller.upsertKYC);

// Risk Checks
router.post('/check', controller.checkTransactionRisk);
router.post('/decision', controller.approveFlaggedTransaction);

// STR
router.post('/str', controller.createSTR);
router.post('/report/goaml', controller.generateGoAMLReport);

// Dashboard
router.get('/dashboard', controller.getAMLDashboard);

// Audit Logs
router.get('/audit', controller.getAuditLogs);

module.exports = router;
