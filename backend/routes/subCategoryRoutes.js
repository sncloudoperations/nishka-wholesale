const express = require('express');
const router = express.Router();
const subCategoryController = require('../controllers/subCategoryController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.route('/')
    .get(subCategoryController.getAllSubCategories)
    .post(subCategoryController.createSubCategory);

router.route('/:id')
    .put(subCategoryController.updateSubCategory)
    .delete(subCategoryController.deleteSubCategory);

module.exports = router;
