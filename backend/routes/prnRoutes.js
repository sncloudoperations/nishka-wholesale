const express = require('express');
const router = express.Router();
const prnController = require('../controllers/prnController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', prnController.createPRN);
router.get('/', prnController.getPRNs);
router.get('/:id', prnController.getPRNById);
router.put('/:id/status', prnController.updatePRNStatus);

module.exports = router;
