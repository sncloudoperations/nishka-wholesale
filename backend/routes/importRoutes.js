const express = require('express');
const router = express.Router();
const importController = require('../controllers/importController');
const authMiddleware = require('../middleware/authMiddleware');
const importUpload = require('../middleware/importUploadMiddleware');

// Download template
router.get('/template/:module', authMiddleware, importController.getTemplate);

// Validate Excel file (Drag-and-drop / Upload)
router.post('/validate/:module', authMiddleware, importUpload.single('file'), importController.validateImport);

// Final Execution (After user preview)
router.post('/execute/:module', authMiddleware, importController.executeImport);

module.exports = router;
