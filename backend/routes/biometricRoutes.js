const express = require('express');
const router = express.Router();
const biometricController = require('../controllers/biometricController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/machines', authMiddleware, biometricController.getMachines);
router.get('/machines/:id/logs', authMiddleware, biometricController.getMachineLogs);
router.get('/machines/:id/users-on-device', authMiddleware, biometricController.getUsersFromDevice);
router.post('/machines', authMiddleware, biometricController.createMachine);
router.put('/machines/:id', authMiddleware, biometricController.updateMachine);
router.delete('/machines/:id', authMiddleware, biometricController.deleteMachine);

router.post('/test-connection', authMiddleware, biometricController.testConnection);
router.post('/sync/users/:id', authMiddleware, biometricController.syncUsersToMachine);
router.post('/sync/single-user/:userId', authMiddleware, biometricController.syncSingleUserToMachine);
router.post('/sync/users-from-machine/:id', authMiddleware, biometricController.syncUsersFromMachine);
router.post('/sync/logs/:id', authMiddleware, biometricController.syncLogsFromMachine);
router.post('/sync/full/:id', authMiddleware, biometricController.fullSyncMachine);
router.get('/punch-history', authMiddleware, biometricController.getPunchingHistory);

module.exports = router;
