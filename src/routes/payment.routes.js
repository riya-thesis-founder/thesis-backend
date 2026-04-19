const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authMiddleware } = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');
;

// Validation rules
const paymentValidation = [
  body('researchId').notEmpty().withMessage('Research ID is required').isMongoId(),
  body('amount').isFloat({ min: 1 }).withMessage('Amount must be at least ₹1')
];

const verifyPaymentValidation = [
  body('order_id').notEmpty().withMessage('Order ID is required'),
  body('payment_id').notEmpty().withMessage('Payment ID is required'),
  body('signature').notEmpty().withMessage('Signature is required'),
  body('researchId').notEmpty().withMessage('Research ID is required').isMongoId()
];

// All payment routes require authentication
router.use(authMiddleware);

// Create payment order
router.post('/create-order', 
  roleMiddleware('participant', 'researcher', 'admin'), 
  paymentValidation, 
  paymentController.createPaymentOrder
);

// Verify payment
router.post('/verify', 
  roleMiddleware('participant', 'researcher', 'admin'), 
  verifyPaymentValidation, 
  paymentController.verifyPayment
);

// Get payments for specific research
router.get('/research/:researchId', 
  roleMiddleware('researcher', 'admin'), 
  paymentController.getResearchPayments
);

// Get payment details
router.get('/:paymentId', 
  roleMiddleware('participant', 'researcher', 'admin'), 
  paymentController.getPaymentDetails
);

// Get participant's payments
router.get('/participant/all', 
  roleMiddleware('participant'), 
  paymentController.getParticipantPayments
);

// Update payment details
router.put('/participant/details', 
  roleMiddleware('participant'), 
  paymentController.updatePaymentDetails
);

// Admin routes
router.get('/admin/all', 
  roleMiddleware('admin'), 
  paymentController.getAllPayments
);

// Webhook route (no auth required)
router.post('/webhook', paymentController.handleWebhook);

module.exports = router;