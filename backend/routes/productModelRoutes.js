const express = require('express');
const router = express.Router();
const productModelController = require('../controllers/productModelController');
const multer = require('multer');
const path = require('path');
const authMiddleware = require('../middleware/authMiddleware');

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/models'));
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

const uploadFields = upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'image2', maxCount: 1 },
    { name: 'image3', maxCount: 1 }
]);

router.use(authMiddleware);

router.get('/', productModelController.getAllProductModels);
router.post('/', uploadFields, productModelController.createProductModel);
router.put('/:id', uploadFields, productModelController.updateProductModel);
router.delete('/:id', productModelController.deleteProductModel);

module.exports = router;
