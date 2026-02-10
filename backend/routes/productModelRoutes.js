const express = require('express');
const router = express.Router();
const productModelController = require('../controllers/productModelController');
const multer = require('multer');
const path = require('path');
const authMiddleware = require('../middleware/authMiddleware');

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../frontend/public/uploads/models'));
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

router.use(authMiddleware);

router.get('/', productModelController.getAllProductModels);
router.post('/', upload.single('image'), productModelController.createProductModel);
router.put('/:id', upload.single('image'), productModelController.updateProductModel);
router.delete('/:id', productModelController.deleteProductModel);

module.exports = router;
