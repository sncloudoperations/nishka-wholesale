const express = require('express');
const router = express.Router();
const tdsController = require('../controllers/tdsController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/report', authMiddleware, tdsController.getTDSReport);
router.get('/', authMiddleware, tdsController.getTDS);
router.get('/:id', authMiddleware, tdsController.getTDSById);
router.post('/', authMiddleware, tdsController.createTDS);
router.put('/:id', authMiddleware, tdsController.updateTDS);
router.delete('/:id', authMiddleware, tdsController.deleteTDS);

module.exports = router;
