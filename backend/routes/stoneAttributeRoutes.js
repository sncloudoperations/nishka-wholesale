const express = require('express');
const router = express.Router();
const stoneAttributeController = require('../controllers/stoneAttributeController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Types
router.get('/types', stoneAttributeController.getTypes);
router.post('/types', stoneAttributeController.createType);
router.delete('/types/:id', stoneAttributeController.deleteType);

// Cuts
router.get('/cuts', stoneAttributeController.getCuts);
router.post('/cuts', stoneAttributeController.createCut);
router.delete('/cuts/:id', stoneAttributeController.deleteCut);

// Colors
router.get('/colors', stoneAttributeController.getColors);
router.post('/colors', stoneAttributeController.createColor);
router.delete('/colors/:id', stoneAttributeController.deleteColor);

// Clarities
router.get('/clarities', stoneAttributeController.getClarities);
router.post('/clarities', stoneAttributeController.createClarity);
router.delete('/clarities/:id', stoneAttributeController.deleteClarity);

module.exports = router;
