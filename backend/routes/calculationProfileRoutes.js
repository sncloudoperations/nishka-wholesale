const express = require('express');
const router = express.Router();
const calculationProfileController = require('../controllers/calculationProfileController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', calculationProfileController.getCalculationProfiles);
router.get('/:id', calculationProfileController.getCalculationProfileById);
router.post('/', calculationProfileController.createCalculationProfile);
router.put('/:id', calculationProfileController.updateCalculationProfile);
router.delete('/:id', calculationProfileController.deleteCalculationProfile);

module.exports = router;
