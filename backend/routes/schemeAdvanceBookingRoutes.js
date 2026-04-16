const express = require('express');
const router = express.Router();
const controller = require('../controllers/schemeAdvanceBookingController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', controller.getAllRules);
router.post('/calculate', controller.calculateBooking);
router.post('/', controller.createRule);
router.put('/:id', controller.updateRule);
router.delete('/:id', controller.deleteRule);

module.exports = router;
