const express = require('express');
const router = express.Router();
const oldGoldController = require('../controllers/oldGoldController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', oldGoldController.createOldGoldPurchase);
router.get('/', oldGoldController.getOldGoldPurchases);

module.exports = router;
