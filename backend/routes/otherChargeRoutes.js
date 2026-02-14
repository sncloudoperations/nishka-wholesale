const express = require('express');
const router = express.Router();
const otherChargeController = require('../controllers/otherChargeController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', otherChargeController.getOtherCharges);
router.post('/', otherChargeController.createOtherCharge);
router.put('/:id', otherChargeController.updateOtherCharge);
router.delete('/:id', otherChargeController.deleteOtherCharge);

module.exports = router;
