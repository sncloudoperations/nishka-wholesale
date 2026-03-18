const express = require('express');
const router = express.Router();
const customerAdvanceController = require('../controllers/customerAdvanceController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', customerAdvanceController.getAllAdvances);
router.get('/:id', customerAdvanceController.getAdvanceById);
router.post('/', customerAdvanceController.createAdvance);
router.put('/:id', customerAdvanceController.updateAdvance);
router.post('/:id/finalize', customerAdvanceController.finalizeAdvance);
router.post('/:id/cancel', customerAdvanceController.cancelAdvance);
router.put('/:id/status', customerAdvanceController.updateAdvanceStatus);

module.exports = router;
