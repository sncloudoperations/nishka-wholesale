const express = require('express');
const router = express.Router();
const processTypeController = require('../controllers/processTypeController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', processTypeController.getProcessTypes);
router.post('/', processTypeController.createProcessType);
router.put('/:id', processTypeController.updateProcessType);
router.delete('/:id', processTypeController.deleteProcessType);

module.exports = router;
