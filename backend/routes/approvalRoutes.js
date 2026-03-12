const express = require('express');
const router = express.Router();
const approvalController = require('../controllers/approvalController');
const protect = require('../middleware/authMiddleware');

router.use(protect);

router.post('/', approvalController.createApproval);
router.get('/', approvalController.getApprovals);
router.get('/:id', approvalController.getApprovalById);
router.delete('/:id', approvalController.deleteApproval);

module.exports = router;
