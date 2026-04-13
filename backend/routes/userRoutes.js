const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

const upload = require('../middleware/uploadMiddleware');

router.get('/me', userController.getMe);
router.get('/', userController.getUsers);
router.post('/', userController.createUser);
router.put('/:id', userController.updateUser);
router.put('/:id/password', userController.updatePassword);
router.post('/:id/profile-image', upload.single('image'), userController.uploadProfileImage);
router.post('/upload-document', upload.single('document'), userController.uploadDocument);
router.patch('/:id/toggle-status', userController.toggleUserStatus);
router.get('/:id/permissions', userController.getEmployeePermissions);

module.exports = router;
