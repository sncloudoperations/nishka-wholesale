const express = require('express');
const router = express.Router();
const controller = require('../controllers/externalIntegrationController');
const upload = require('../middleware/uploadMiddleware');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', controller.getAll);
router.get('/seed', controller.seedIntegrations);
router.get('/:provider', controller.getByProvider);
router.post('/upsert', controller.upsert);
router.post('/upload-icon/:provider', upload.single('icon'), controller.uploadIcon);
router.delete('/:id', controller.remove);

module.exports = router;
