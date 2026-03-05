const express = require('express');
const router = express.Router();
const schemeRegistrationController = require('../controllers/schemeRegistrationController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', schemeRegistrationController.getAllRegistrations);
router.post('/enroll', schemeRegistrationController.enrollCustomer);
router.post('/emi', schemeRegistrationController.receiveEMI);
router.put('/:id/close', schemeRegistrationController.closeScheme);

module.exports = router;
