const express = require('express');
const router = express.Router();
const controller = require('../controllers/schemeAgreementController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', controller.getAllAgreements);
router.get('/:id', controller.getAgreementById);
router.post('/', controller.createAgreement);
router.put('/:id', controller.updateAgreement);
router.delete('/:id', controller.deleteAgreement);

module.exports = router;
