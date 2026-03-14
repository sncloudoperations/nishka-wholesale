const express = require('express');
const router = express.Router();
const schemeRegistrationController = require('../controllers/schemeRegistrationController');
const schemeCancellationController = require('../controllers/schemeCancellationController');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(authMiddleware);

router.get('/', schemeRegistrationController.getAllRegistrations);
router.post('/enroll', schemeRegistrationController.enrollCustomer);
router.post('/emi', schemeRegistrationController.receiveEMI);
router.post('/:id/close-otp', schemeRegistrationController.generateCloseOtp);
router.put('/:id/close', schemeRegistrationController.closeScheme);
router.put('/:id', schemeRegistrationController.updateRegistration);
router.get('/due', schemeRegistrationController.getPaymentsDue);
router.get('/emi/:id', schemeRegistrationController.getEmiReceiptDetails);
router.get('/emi-history', schemeRegistrationController.getSchemeCollectionHistory);

// Cancellation Requests
router.post('/emi/:id/cancel-request', schemeCancellationController.requestCancellation);
router.put('/emi/cancel-request/:reqId', schemeCancellationController.respondToCancellation);
router.get('/emi/:id/cancel-status', schemeCancellationController.getCancellationStatus);


// New: Upload ID Proof
router.post('/upload-id-proof', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const url = `/uploads/${req.file.filename}`;
    res.json({ url });
});

module.exports = router;
