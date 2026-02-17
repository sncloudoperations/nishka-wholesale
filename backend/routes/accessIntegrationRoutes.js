const express = require('express');
const router = express.Router();
const accessIntegrationController = require('../controllers/accessIntegrationController');

const authMiddleware = require('../middleware/authMiddleware');



router.get('/config', authMiddleware, accessIntegrationController.getConfigs);
router.post('/config', authMiddleware, accessIntegrationController.saveConfig);
router.delete('/config/:id', authMiddleware, accessIntegrationController.deleteConfig);
router.get('/history', authMiddleware, accessIntegrationController.getHistory);
router.post('/test-connection', authMiddleware, accessIntegrationController.testConnection);
router.get('/tables', authMiddleware, accessIntegrationController.getTables);
router.get('/preview', authMiddleware, accessIntegrationController.getPreview);
router.get('/preview', authMiddleware, accessIntegrationController.getPreview);
router.post('/sync', authMiddleware, accessIntegrationController.syncData);
router.post('/sync-sku-stock', authMiddleware, accessIntegrationController.syncBarcodeStock);
router.post('/sync-sales', authMiddleware, accessIntegrationController.syncSales);
router.post('/sync-customers', authMiddleware, accessIntegrationController.syncCustomers);
router.post('/sync-categories', authMiddleware, accessIntegrationController.syncCategories);
router.post('/sync-suppliers', authMiddleware, accessIntegrationController.syncSuppliers);
router.post('/sync-products', authMiddleware, accessIntegrationController.syncProducts);
router.post('/sync-models', authMiddleware, accessIntegrationController.syncProductModels);



module.exports = router;
