const express = require('express');
const router = express.Router();
const hallmarkController = require('../controllers/hallmarkController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/issues', hallmarkController.createIssue);
router.get('/issues', hallmarkController.getIssues);
router.get('/issues/:id', hallmarkController.getIssueById);

router.post('/receipts', hallmarkController.createReceipt);
router.get('/receipts', hallmarkController.getReceipts);

module.exports = router;
