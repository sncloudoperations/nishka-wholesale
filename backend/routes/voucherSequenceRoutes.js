const express = require('express');
const router = express.Router();
const voucherSequenceController = require('../controllers/voucherSequenceController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/:branchId', authMiddleware, voucherSequenceController.getSettings);
router.put('/:branchId', authMiddleware, voucherSequenceController.updateSetting);

module.exports = router;
