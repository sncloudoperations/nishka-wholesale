const express = require('express');
const router = express.Router();
const stoneMarginMasterController = require('../controllers/stoneMarginMasterController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', stoneMarginMasterController.getAllStoneMargins);
router.post('/', stoneMarginMasterController.createStoneMargin);
router.put('/:id', stoneMarginMasterController.updateStoneMargin);
router.delete('/:id', stoneMarginMasterController.deleteStoneMargin);

module.exports = router;
