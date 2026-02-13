const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

const upload = require('../middleware/uploadMiddleware');

router.get('/', productController.getAllProducts);
// Tag Weight Routes
router.get('/tag-weight/pending', productController.getPendingTagWeightProducts);
router.put('/:id/tag-weight', productController.updateProductTagWeight);

router.post('/', upload.single('image'), productController.createProduct);
router.put('/:id', upload.single('image'), productController.updateProduct);
router.delete('/:id', productController.deleteProduct);

module.exports = router;
