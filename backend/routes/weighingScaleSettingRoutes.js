const express = require('express');
const router = express.Router();
const controller = require('../controllers/weighingScaleSettingController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/:branchId', authMiddleware, controller.getSettings);
router.put('/:branchId', authMiddleware, controller.updateSettings);

module.exports = router;
