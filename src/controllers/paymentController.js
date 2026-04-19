const Payment = require('../models/payment.model');
const Research = require('../models/research.model');
const User = require('../models/user.model');
const { validationResult } = require('express-validator');
const { createOrder, verifyPayment } = require('../utils/paymentService');

// Create Razorpay order
exports.createPaymentOrder = async (req, res) => {
  try {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { researchId, amount } = req.body;
    const userId = req.user.id;

    // Check if research exists
    const research = await Research.findById(researchId);
    if (!research) {
      return res.status(404).json({
        success: false,
        message: 'Research not found'
      });
    }

    // Check if user is already a participant
    if (research.participants.includes(userId)) {
      return res.status(400).json({
        success: false,
        message: 'You are already a participant of this research'
      });
    }

    // Check if research is free
    if (research.isFree) {
      // Add user as participant without payment
      await research.addParticipant(userId);
      
      // Update user's participated research
      await User.findByIdAndUpdate(userId, {
        $addToSet: { participatedResearch: researchId }
      });

      return res.status(200).json({
        success: true,
        message: 'Successfully enrolled in free research',
        research: {
          id: research._id,
          title: research.title,
          isFree: true
        }
      });
    }

    // Create Razorpay order
    const orderResult = await createOrder(amount, 'INR', `research_${researchId}_user_${userId}`);

    if (!orderResult.success) {
      return res.status(400).json({
        success: false,
        message: orderResult.error || 'Failed to create payment order'
      });
    }

    // Create payment record
    const payment = new Payment({
      research: researchId,
      user: userId,
      orderId: orderResult.orderId,
      amount: amount,
      currency: 'INR',
      status: 'created',
      notes: {
        researchTitle: research.title,
        participantName: req.user.name
      }
    });

    await payment.save();

    // Return order details
    res.status(200).json({
      success: true,
      order: {
        id: orderResult.orderId,
        amount: orderResult.amount,
        currency: orderResult.currency,
        receipt: orderResult.receipt
      },
      payment: {
        id: payment._id,
        researchId: researchId,
        amount: amount
      },
      key: process.env.RAZORPAY_KEY_ID,
      message: 'Payment order created successfully'
    });

  } catch (error) {
    console.error('Create payment order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Verify payment
exports.verifyPayment = async (req, res) => {
  try {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { order_id, payment_id, signature, researchId } = req.body;
    const userId = req.user.id;

    // Verify payment signature
    const verification = await verifyPayment(order_id, payment_id, signature);

    if (!verification.success || !verification.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed'
      });
    }

    // Find and update payment record
    const payment = await Payment.findOne({
      orderId: order_id,
      user: userId,
      research: researchId
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment record not found'
      });
    }

    // Mark payment as paid
    await payment.markAsPaid(
      payment_id,
      order_id,
      payment_id,
      signature,
      req.body.transactionDetails || {}
    );

    // Update research
    const research = await Research.findById(researchId);
    if (research) {
      // Add user as participant
      await research.addParticipant(userId);
      
      // Mark participant as completed with payment
      await research.markParticipantCompleted(userId, payment.amount);
    }

    // Update user
    await User.findByIdAndUpdate(userId, {
      $addToSet: {
        participatedResearch: researchId,
        payments: payment._id
      },
      $inc: { totalEarnings: payment.amount }
    });

    // Send success response
    res.status(200).json({
      success: true,
      message: 'Payment verified and processed successfully',
      payment: {
        id: payment._id,
        researchId: researchId,
        amount: payment.amount,
        status: payment.status,
        paidAt: payment.paidAt
      },
      research: {
        id: research._id,
        title: research.title,
        participantsCount: research.participants.length
      }
    });

  } catch (error) {
    console.error('Verify payment error:', error);
    
    // If payment verification fails, mark payment as failed
    if (req.body.order_id && req.body.payment_id) {
      try {
        const payment = await Payment.findOne({ orderId: req.body.order_id });
        if (payment) {
          await payment.markAsFailed(error.message);
        }
      } catch (markError) {
        console.error('Failed to mark payment as failed:', markError);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Payment verification failed',
      error: error.message
    });
  }
};

// Get payments for a specific research
exports.getResearchPayments = async (req, res) => {
  try {
    const { researchId } = req.params;
    const userId = req.user.id;

    // Check if research exists
    const research = await Research.findById(researchId);
    if (!research) {
      return res.status(404).json({
        success: false,
        message: 'Research not found'
      });
    }

    // Check authorization (researcher or admin)
    const isResearcher = research.researcher.toString() === userId;
    const isAdmin = req.user.roles.includes('admin');

    if (!isResearcher && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    // Get payments
    const payments = await Payment.find({ research: researchId })
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 });

    // Get payment statistics
    const stats = await Payment.aggregate([
      {
        $match: {
          research: research._id,
          status: 'paid'
        }
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          totalPayments: { $sum: 1 },
          averageAmount: { $avg: '$amount' }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      payments: payments,
      statistics: stats[0] || {
        totalAmount: 0,
        totalPayments: 0,
        averageAmount: 0
      },
      research: {
        title: research.title,
        sampleSize: research.sampleSize,
        participantsCount: research.participants.length,
        budget: research.budget
      }
    });

  } catch (error) {
    console.error('Get research payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Get payment details
exports.getPaymentDetails = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const userId = req.user.id;

    const payment = await Payment.findById(paymentId)
      .populate('user', 'name email phone')
      .populate('research', 'title description');

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    // Check authorization
    const isOwner = payment.user._id.toString() === userId;
    const isAdmin = req.user.roles.includes('admin');
    const isResearcher = payment.research.researcher.toString() === userId;

    if (!isOwner && !isAdmin && !isResearcher) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    res.status(200).json({
      success: true,
      payment: payment
    });

  } catch (error) {
    console.error('Get payment details error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Get participant's payments
exports.getParticipantPayments = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;

    // Build query
    const query = { user: userId };
    if (status) {
      query.status = status;
    }

    // Get payments with pagination
    const payments = await Payment.find(query)
      .populate('research', 'title topic status')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Get total count
    const total = await Payment.countDocuments(query);

    // Get statistics
    const stats = await Payment.aggregate([
      {
        $match: { user: userId }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      payments: payments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / limit)
      },
      statistics: stats.reduce((acc, stat) => {
        acc[stat._id] = {
          count: stat.count,
          totalAmount: stat.totalAmount
        };
        return acc;
      }, {})
    });

  } catch (error) {
    console.error('Get participant payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Update participant payment details
exports.updatePaymentDetails = async (req, res) => {
  try {
    const { paymentId, details } = req.body;
    const userId = req.user.id;

    const payment = await Payment.findById(paymentId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    // Check if user owns this payment
    if (payment.user.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    // Update allowed fields
    const allowedUpdates = ['notes', 'metadata'];
    allowedUpdates.forEach(field => {
      if (details[field] !== undefined) {
        payment[field] = details[field];
      }
    });

    await payment.save();

    res.status(200).json({
      success: true,
      message: 'Payment details updated successfully',
      payment: payment
    });

  } catch (error) {
    console.error('Update payment details error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Webhook handler
exports.handleWebhook = async (req, res) => {
  try {
    const crypto = require('crypto');
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    
    if (!secret) {
      console.error('Webhook secret not configured');
      return res.status(500).json({ success: false, message: 'Webhook not configured' });
    }

    // Verify webhook signature
    const razorpaySignature = req.headers['x-razorpay-signature'];
    const body = JSON.stringify(req.body);
    
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpaySignature) {
      console.error('Invalid webhook signature');
      return res.status(400).json({ success: false, message: 'Invalid signature' });
    }

    const event = req.body.event;
    const payload = req.body.payload;

    console.log(`Received webhook event: ${event}`);

    // Handle different events
    switch (event) {
      case 'payment.captured':
        await handlePaymentCaptured(payload.payment.entity);
        break;
      
      case 'payment.failed':
        await handlePaymentFailed(payload.payment.entity);
        break;
      
      case 'refund.created':
        await handleRefundCreated(payload.refund.entity);
        break;
      
      default:
        console.log(`Unhandled webhook event: ${event}`);
    }

    res.json({ success: true, message: 'Webhook received' });

  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ success: false, message: 'Webhook processing failed' });
  }
};

// Helper function for payment captured
async function handlePaymentCaptured(payment) {
  try {
    const existingPayment = await Payment.findOne({ 
      paymentId: payment.id,
      status: { $ne: 'paid' }
    });

    if (existingPayment) {
      await existingPayment.markAsPaid(
        payment.id,
        payment.order_id,
        payment.id,
        '', // Signature not available in webhook
        {
          method: payment.method,
          bank: payment.bank,
          wallet: payment.wallet,
          vpa: payment.vpa,
          cardId: payment.card_id,
          cardNetwork: payment.card.network,
          cardType: payment.card.type,
          last4: payment.card.last4
        }
      );

      // Update research
      const research = await Research.findById(existingPayment.research);
      if (research) {
        await research.addParticipant(existingPayment.user);
        await research.markParticipantCompleted(existingPayment.user, existingPayment.amount);
      }

      // Update user
      await User.findByIdAndUpdate(existingPayment.user, {
        $addToSet: {
          participatedResearch: existingPayment.research,
          payments: existingPayment._id
        },
        $inc: { totalEarnings: existingPayment.amount }
      });

      console.log(`Payment ${payment.id} processed via webhook`);
    }
  } catch (error) {
    console.error('Error handling payment captured:', error);
  }
}

// Helper function for payment failed
async function handlePaymentFailed(payment) {
  try {
    const existingPayment = await Payment.findOne({ 
      $or: [
        { paymentId: payment.id },
        { orderId: payment.order_id }
      ]
    });

    if (existingPayment) {
      await existingPayment.markAsFailed(payment.error_description || 'Payment failed');
      console.log(`Payment ${payment.id} marked as failed`);
    }
  } catch (error) {
    console.error('Error handling payment failed:', error);
  }
}

// Helper function for refund created
async function handleRefundCreated(refund) {
  try {
    const existingPayment = await Payment.findOne({ paymentId: refund.payment_id });

    if (existingPayment) {
      await existingPayment.processRefund(
        refund.id,
        refund.amount / 100, // Convert from paise
        refund.notes?.reason || 'Refund requested'
      );
      console.log(`Refund ${refund.id} processed for payment ${refund.payment_id}`);
    }
  } catch (error) {
    console.error('Error handling refund created:', error);
  }
}

// Get all payments (admin only)
exports.getAllPayments = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, startDate, endDate } = req.query;
    
    // Build query
    const query = {};
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    // Get payments with pagination
    const payments = await Payment.find(query)
      .populate('user', 'name email')
      .populate('research', 'title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Get total count
    const total = await Payment.countDocuments(query);

    // Get summary statistics
    const summary = await Payment.aggregate([
      {
        $match: query
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          totalPayments: { $sum: 1 },
          successfulAmount: {
            $sum: {
              $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0]
            }
          },
          successfulCount: {
            $sum: {
              $cond: [{ $eq: ['$status', 'paid'] }, 1, 0]
            }
          }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      payments: payments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / limit)
      },
      summary: summary[0] || {
        totalAmount: 0,
        totalPayments: 0,
        successfulAmount: 0,
        successfulCount: 0
      }
    });

  } catch (error) {
    console.error('Get all payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};