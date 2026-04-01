const express = require('express');
const router = express.Router();
const salesReturnController = require('../controllers/salesReturnController');
const protect = require('../middleware/authMiddleware');

router.use(protect);

router.post('/', salesReturnController.createReturn);
router.get('/', salesReturnController.getAllReturns);
router.post('/:id/approve', salesReturnController.approveReturn);
router.post('/:id/reject', salesReturnController.rejectReturn);

module.exports = router;
