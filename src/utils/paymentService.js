const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_mock_key',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'mock_secret_key'
});

console.log('✅ Razorpay initialized:', 
  process.env.RAZORPAY_KEY_ID ? 
    (process.env.RAZORPAY_KEY_ID.includes('_test_') ? 'TEST mode' : 'LIVE mode') : 
    'MOCK mode'
);

// Create Razorpay order
exports.createOrder = async (amount, currency = 'INR', receipt = null) => {
  try {
    // Mock response for development if keys are not set
    if (!process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID.includes('mock')) {
      const mockOrderId = `mock_order_${Date.now()}`;
      console.log('📦 Creating mock order:', mockOrderId);
      
      return {
        success: true,
        orderId: mockOrderId,
        amount: amount * 100,
        currency: currency,
        receipt: receipt || `mock_receipt_${Date.now()}`,
        notes: { mode: 'mock' }
      };
    }

    const options = {
      amount: Math.round(amount * 100), // Convert to paise
      currency: currency,
      receipt: receipt || `receipt_${Date.now()}`,
      payment_capture: 1, // Auto capture payment
      notes: {
        source: 'research_payment_system',
        timestamp: new Date().toISOString()
      }
    };

    console.log('📦 Creating Razorpay order with options:', options);
    
    const order = await razorpay.orders.create(options);
    
    console.log('✅ Order created:', order.id);
    
    return {
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      order: order
    };

  } catch (error) {
    console.error('❌ Razorpay order creation error:', error);
    
    // Provide more specific error messages
    let errorMessage = error.message;
    if (error.error && error.error.description) {
      errorMessage = error.error.description;
    }
    
    return {
      success: false,
      error: errorMessage,
      code: error.error?.code || 'ORDER_CREATION_FAILED'
    };
  }
};

// Verify payment signature
exports.verifyPayment = async (orderId, paymentId, signature) => {
  try {
    // Mock verification for development
    if (!process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET.includes('mock')) {
      console.log('🔐 Mock verification for order:', orderId);
      return {
        success: true,
        isValid: true,
        mode: 'mock'
      };
    }

    if (!orderId || !paymentId || !signature) {
      return {
        success: false,
        error: 'Missing required parameters for verification'
      };
    }

    const body = orderId + "|" + paymentId;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    const isValid = expectedSignature === signature;
    
    console.log(`🔐 Payment verification: ${isValid ? 'VALID' : 'INVALID'}`);
    console.log('Expected:', expectedSignature);
    console.log('Received:', signature);

    return {
      success: true,
      isValid: isValid,
      mode: 'razorpay'
    };

  } catch (error) {
    console.error('❌ Payment verification error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Get payment details from Razorpay
exports.getPaymentDetails = async (paymentId) => {
  try {
    if (!process.env.RAZORPAY_KEY_ID || !paymentId) {
      return { 
        success: false, 
        error: 'Razorpay not configured or missing payment ID' 
      };
    }

    const payment = await razorpay.payments.fetch(paymentId);
    return {
      success: true,
      payment: payment
    };
  } catch (error) {
    console.error('❌ Get payment details error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Initiate refund
exports.initiateRefund = async (paymentId, amount, reason = '') => {
  try {
    if (!process.env.RAZORPAY_KEY_ID) {
      return { 
        success: false, 
        error: 'Razorpay not configured' 
      };
    }

    const refund = await razorpay.payments.refund(paymentId, {
      amount: Math.round(amount * 100), // Convert to paise
      notes: { 
        reason: reason,
        initiated_by: 'research_payment_system'
      }
    });

    return {
      success: true,
      refund: refund
    };
  } catch (error) {
    console.error('❌ Refund initiation error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Get order details
exports.getOrderDetails = async (orderId) => {
  try {
    if (!process.env.RAZORPAY_KEY_ID) {
      return { 
        success: false, 
        error: 'Razorpay not configured' 
      };
    }

    const order = await razorpay.orders.fetch(orderId);
    return {
      success: true,
      order: order
    };
  } catch (error) {
    console.error('❌ Get order details error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Test Razorpay connection
exports.testConnection = async () => {
  try {
    if (!process.env.RAZORPAY_KEY_ID) {
      return {
        success: false,
        message: 'Razorpay keys not configured',
        mode: 'mock'
      };
    }

    // Try to create a small test order
    const testOrder = await razorpay.orders.create({
      amount: 100, // 1 INR
      currency: 'INR',
      receipt: `test_${Date.now()}`,
      payment_capture: 0 // Don't capture
    });

    return {
      success: true,
      message: 'Razorpay connection successful',
      mode: process.env.RAZORPAY_KEY_ID.includes('_test_') ? 'test' : 'live',
      testOrderId: testOrder.id
    };
  } catch (error) {
    console.error('❌ Razorpay connection test failed:', error);
    return {
      success: false,
      message: 'Razorpay connection failed',
      error: error.message
    };
  }
};

module.exports = exports;