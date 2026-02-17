const express = require('express');
const router = express.Router();
const dataController = require('../controllers/dataController');
const authMiddleware = require('../middleware/authMiddleware');

const admin = (req, res, next) => {
    if (req.user && (req.user.role === 'admin' || req.user.role === 'developer')) {
        next();
    } else {
        res.status(403).json({ error: 'Access denied. Admins only.' });
    }
};

// Protect all routes - only admins should access raw data
router.get('/tables', authMiddleware, admin, dataController.getTables);
router.get('/table-data', authMiddleware, admin, dataController.getTableData);
router.post('/execute', authMiddleware, admin, dataController.executeSql);
router.get('/history', authMiddleware, admin, dataController.getQueryHistory);

module.exports = router;
