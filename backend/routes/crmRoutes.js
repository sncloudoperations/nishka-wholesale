const express = require('express');
const router = express.Router();
const crmController = require('../controllers/crmController');
const crmStageController = require('../controllers/crmStageController');
const customerFeedbackController = require('../controllers/customerFeedbackController');
const crmVisitController = require('../controllers/crmVisitController');
const crmInteractionController = require('../controllers/crmInteractionController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Feedback
router.get('/feedback/feed', customerFeedbackController.getDailyFeedbackFeed);
router.post('/feedback', customerFeedbackController.createFeedback);
router.put('/feedback/:id', customerFeedbackController.updateFeedback);
router.get('/feedback/history', customerFeedbackController.getFeedbackHistory);

// Stages (Master)
router.get('/stages', crmStageController.getStages);
router.post('/stages', crmStageController.createStage);
router.put('/stages/:id', crmStageController.updateStage);
router.delete('/stages/:id', crmStageController.deleteStage);

// Leads
router.post('/leads', crmController.createLead);
router.get('/leads', crmController.getLeads);
router.put('/leads/:id', crmController.updateLead);
router.delete('/leads/:id', crmController.deleteLead);

// Deals
router.post('/deals', crmController.createDeal);
router.get('/deals', crmController.getDeals);
router.put('/deals/:id', crmController.updateDeal);
router.delete('/deals/:id', crmController.deleteDeal);

// Tasks
router.post('/tasks', crmController.createTask);
router.get('/tasks', crmController.getTasks);
router.put('/tasks/:id', crmController.updateTask);

// Dashboard & 360
router.get('/dashboard', crmController.getDashboardStats);
router.get('/customer-360/:id', crmController.getCustomer360Data);

// Visits
router.post('/visits', crmVisitController.createVisit);
router.get('/visits', crmVisitController.getVisits);
router.put('/visits/:id', crmVisitController.updateVisit);
router.delete('/visits/:id', crmVisitController.deleteVisit);

// Interactions
router.post('/interactions', crmInteractionController.createInteraction);
router.get('/interactions', crmInteractionController.getInteractions);
router.delete('/interactions/:id', crmInteractionController.deleteInteraction);

module.exports = router;
