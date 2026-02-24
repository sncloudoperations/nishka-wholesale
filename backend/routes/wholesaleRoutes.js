const express = require('express');
const router = express.Router();
const wholesaleController = require('../controllers/wholesaleController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/preview', wholesaleController.previewCalculation);
router.post('/invoices', wholesaleController.createInvoice);
router.get('/invoices', wholesaleController.getInvoices);
router.get('/invoices/:id', wholesaleController.getInvoice);

module.exports = router;
