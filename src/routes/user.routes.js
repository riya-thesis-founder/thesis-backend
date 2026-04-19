const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');

// All user routes require authentication
router.use(authMiddleware);

// Get user profile
router.get('/profile', userController.getProfile);

// Update user profile
router.put('/profile', userController.updateProfile);

// Update social links
router.put('/social-links', userController.updateSocialLinks);

// Update payment details
router.put('/payment-details', userController.updatePaymentDetails);

// Get dashboard stats
router.get('/dashboard', userController.getDashboard);

module.exports = router;