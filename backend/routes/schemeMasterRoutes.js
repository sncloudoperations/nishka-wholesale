const express = require('express');
const router = express.Router();
const schemeMasterController = require('../controllers/schemeMasterController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', schemeMasterController.getAllSchemes);
router.get('/:id', schemeMasterController.getSchemeById);
router.post('/', schemeMasterController.createScheme);
router.put('/:id', schemeMasterController.updateScheme);
router.delete('/:id', schemeMasterController.deleteScheme);

module.exports = router;
