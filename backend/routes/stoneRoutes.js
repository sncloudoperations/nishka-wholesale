const express = require('express');
const router = express.Router();
const stoneController = require('../controllers/stoneController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', stoneController.getStones);
router.post('/', stoneController.createStone);
router.put('/:id', stoneController.updateStone);
router.delete('/:id', stoneController.deleteStone);

module.exports = router;
