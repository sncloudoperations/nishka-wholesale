const express = require('express');
const router = express.Router();
const salesController = require('../controllers/salesController');
const saleEditController = require('../controllers/saleEditController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', salesController.createSale);
router.get('/', salesController.getAllSales);

// Edit Workflow Routes (must come before /:id to avoid conflict)
router.get('/branch-admins', saleEditController.getBranchAdmins);
router.get('/approval-history', saleEditController.getApprovalHistory);
router.post('/edit-request/:reqId/respond', saleEditController.respondToRequest);
router.get('/edit-request/:reqId/status', saleEditController.getSpecificRequestStatus);

router.put('/:id/cancel', salesController.cancelSale);
router.post('/:id/edit-request', saleEditController.requestEdit);
router.get('/:id/edit-request/status', saleEditController.getRequestStatus);
router.put('/:id', saleEditController.updateSale);
router.get('/:id', saleEditController.getSaleById);

module.exports = router;
