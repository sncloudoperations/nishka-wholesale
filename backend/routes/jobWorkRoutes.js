const express = require('express');
const router = express.Router();
const jobWorkController = require('../controllers/jobWorkController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/issue', jobWorkController.createJobWorkIssue);
router.get('/issues', jobWorkController.getJobWorkIssues);
router.get('/issue/:id', jobWorkController.getJobWorkIssueById);

module.exports = router;
