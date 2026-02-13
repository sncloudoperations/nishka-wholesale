const express = require('express');
const router = express.Router();
const controller = require('../controllers/labelTemplateController');
const protect = require('../middleware/authMiddleware');

router.get('/', protect, controller.getAllTemplates);
router.get('/:id', protect, controller.getTemplateById);
router.post('/', protect, controller.createTemplate);
router.put('/:id', protect, controller.updateTemplate);
router.delete('/:id', protect, controller.deleteTemplate);
router.post('/:id/preview-zpl', protect, controller.previewZPL);
router.post('/preview-batch', protect, controller.previewBatchZPL);
router.post('/preview-custom', protect, controller.previewCustomZPL);

module.exports = router;
