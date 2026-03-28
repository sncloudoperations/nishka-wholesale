const express = require('express');
const router = express.Router();
const crmController = require('../controllers/crmController');
const crmStageController = require('../controllers/crmStageController');
const customerFeedbackController = require('../controllers/customerFeedbackController');
const crmVisitController = require('../controllers/crmVisitController');
const crmInteractionController = require('../controllers/crmInteractionController');
const crmSegmentController = require('../controllers/crmSegmentController');
const crmCampaignController = require('../controllers/crmCampaignController');
const crmReminderController = require('../controllers/crmReminderController');
const crmAnalyticsController = require('../controllers/crmAnalyticsController');

const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Segments
router.get('/segments', crmSegmentController.getSegments);
router.post('/segments', crmSegmentController.createSegment);
router.put('/segments/:id', crmSegmentController.updateSegment);
router.delete('/segments/:id', crmSegmentController.deleteSegment);
router.get('/segments/:id/customers', crmSegmentController.getSegmentCustomers);

// Campaigns
router.get('/campaigns', crmCampaignController.getCampaigns);
router.post('/campaigns', crmCampaignController.createCampaign);
router.put('/campaigns/:id', crmCampaignController.updateCampaign);
router.delete('/campaigns/:id', crmCampaignController.deleteCampaign);

// Reminders
router.get('/reminders', crmReminderController.getReminders);
router.post('/reminders', crmReminderController.createReminder);
router.put('/reminders/:id', crmReminderController.updateReminder);
router.delete('/reminders/:id', crmReminderController.deleteReminder);

// Analytics & Performance
router.get('/analytics', crmAnalyticsController.getCRMAnalytics);
router.get('/performance', crmAnalyticsController.getPerformanceStats);

// Feedback
router.get('/feedback/feed', customerFeedbackController.getDailyFeedbackFeed);
router.post('/feedback', customerFeedbackController.createFeedback);
router.put('/feedback/:id', customerFeedbackController.updateFeedback);
router.get('/feedback/latest-visit/:customerId', customerFeedbackController.getLatestVisitStaff);
router.get('/feedback/history', customerFeedbackController.getFeedbackHistory);

// Stages (Master)
router.get('/stages', crmStageController.getStages);
router.post('/stages', crmStageController.createStage);
router.put('/stages/:id', crmStageController.updateStage);
router.delete('/stages/:id', crmStageController.deleteStage);

// Leads
router.get('/leads/validate-phone', crmController.validateLeadPhone);
router.post('/leads', crmController.createLead);
router.get('/leads', crmController.getLeads);
router.put('/leads/:id', crmController.updateLead);
router.delete('/leads/:id', crmController.deleteLead);
router.post('/leads/:id/stage', crmController.updateLeadStage);
router.post('/leads/:id/notes', crmController.addLeadNote);
router.patch('/leads/:id/status', crmController.updateLeadStatus);
router.get('/leads/:id/history', crmController.getLeadHistory);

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
router.get('/customers/search', crmController.searchCustomers);

// Visits
router.post('/visits', crmVisitController.createVisit);
router.get('/visits', crmVisitController.getVisits);
router.put('/visits/:id', crmVisitController.updateVisit);
router.delete('/visits/:id', crmVisitController.deleteVisit);
router.get('/visits/grouped-staff', crmVisitController.getGroupedStaff);
router.get('/visits/:id/logs', crmVisitController.getVisitLogs);

// Interactions
router.post('/interactions', crmInteractionController.createInteraction);
router.get('/interactions', crmInteractionController.getInteractions);
router.delete('/interactions/:id', crmInteractionController.deleteInteraction);

module.exports = router;
