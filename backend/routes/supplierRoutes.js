const express = require('express');
const router = express.Router();
const supplierController = require('../controllers/supplierController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

const upload = require('../middleware/uploadMiddleware');

router.get('/', supplierController.getSuppliers);
router.post('/', upload.fields([
  { name: 'gstCertificate', maxCount: 1 },
  { name: 'panCard', maxCount: 1 },
  { name: 'idProof', maxCount: 1 }
]), supplierController.createSupplier);
router.put('/:id', upload.fields([
  { name: 'gstCertificate', maxCount: 1 },
  { name: 'panCard', maxCount: 1 },
  { name: 'idProof', maxCount: 1 }
]), supplierController.updateSupplier);
router.patch('/:id/approve', supplierController.approveSupplier);
router.delete('/:id', supplierController.deleteSupplier);

module.exports = router;
