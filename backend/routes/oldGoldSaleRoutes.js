const express = require('express');
const router = express.Router();
const oldGoldSaleController = require('../controllers/oldGoldSaleController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', oldGoldSaleController.createOldGoldSale);
router.get('/', oldGoldSaleController.getOldGoldSales);
router.get('/:id', oldGoldSaleController.getOldGoldSale);

module.exports = router;
