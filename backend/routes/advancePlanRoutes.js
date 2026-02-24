const express = require('express');
const router = express.Router();
const advancePlanController = require('../controllers/advancePlanController');
const authMiddleware = require('../middleware/authMiddleware');

// All routes are protected
router.use(authMiddleware);

router.get('/', advancePlanController.getAllAdvancePlans);
router.get('/:id', advancePlanController.getAdvancePlanById);

// Admin only operations
router.post('/', advancePlanController.createAdvancePlan);
router.put('/:id', advancePlanController.updateAdvancePlan);
router.delete('/:id', advancePlanController.deleteAdvancePlan);

module.exports = router;
