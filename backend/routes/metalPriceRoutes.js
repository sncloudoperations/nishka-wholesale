const express = require('express');
const router = express.Router();
const metalPriceController = require('../controllers/metalPriceController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', metalPriceController.getAllMetalPrices);
router.get('/history', metalPriceController.getMetalPriceHistory);
router.post('/update', metalPriceController.updateMetalPrice);

module.exports = router;
