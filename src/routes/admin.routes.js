const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');


// All admin routes require admin authentication
router.use(authMiddleware);
router.use(roleMiddleware('admin'));

// User management
router.get('/users', adminController.getAllUsers);
router.get('/users/:id', adminController.getUserById);
router.put('/users/:id/status', adminController.updateUserStatus);
router.post('/users/:id/select', adminController.selectParticipant);
router.post('/users/:id/reject', adminController.rejectParticipant);

// Research management
router.get('/researches/all', adminController.getAllResearches);
router.get('/researches/:id', adminController.getResearchById);
router.put('/researches/:id/status', adminController.updateResearchStatus);
router.put('/researches/:id/assign', adminController.assignParticipants);
router.post('/researches/:id/approve', adminController.approveResearch);
router.post('/researches/:id/reject', adminController.rejectResearch);

// Payment management
router.get('/payments/all', adminController.getAllPayments);
router.get('/payments/pending', adminController.getPendingPayments);
router.post('/payments/process-batch', adminController.processBatchPayment);

// Dashboard stats
router.get('/dashboard', adminController.getDashboardStats);

// System settings
router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);

module.exports = router;