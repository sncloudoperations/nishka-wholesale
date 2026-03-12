const express = require('express');
const router = express.Router();
const branchController = require('../controllers/branchController');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(authMiddleware);

router.get('/', branchController.getBranches);
router.get('/:id', branchController.getBranchById);
router.post('/', upload.single('insuranceLogo'), branchController.createBranch);
router.put('/:id', upload.single('insuranceLogo'), branchController.updateBranch);
router.put('/:id/invoice-settings', branchController.updateInvoiceSettings);
router.post('/:id/day-closing', branchController.performBranchDayClosing);
router.delete('/:id', branchController.deleteBranch);

module.exports = router;
