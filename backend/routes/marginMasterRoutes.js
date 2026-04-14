const express = require('express');
const router = express.Router();
const marginMasterController = require('../controllers/marginMasterController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', marginMasterController.getAllMargins);
router.post('/', marginMasterController.createMargin);
router.put('/:id', marginMasterController.updateMargin);
router.delete('/:id', marginMasterController.deleteMargin);

module.exports = router;
