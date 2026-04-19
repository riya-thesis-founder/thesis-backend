const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  // Payment Information
  research: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Research',
    required: true,
    index: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Razorpay Details
  orderId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  paymentId: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  razorpayOrderId: String,
  razorpayPaymentId: String,
  razorpaySignature: String,
  
  // Payment Details
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'INR',
    enum: ['INR', 'USD', 'EUR']
  },
  paymentMethod: {
    type: String,
    enum: ['razorpay', 'cash', 'bank_transfer', 'upi'],
    default: 'razorpay'
  },
  
  // Status
  status: {
    type: String,
    enum: [
      'created',           // Order created
      'attempted',         // Payment attempted
      'paid',              // Payment successful
      'failed',            // Payment failed
      'refunded',          // Refund processed
      'partially_refunded', // Partial refund
      'disputed',          // Payment disputed
      'cancelled'          // Payment cancelled
    ],
    default: 'created',
    index: true
  },
  
  // Dates
  orderCreatedAt: {
    type: Date,
    default: Date.now
  },
  paymentAttemptedAt: Date,
  paidAt: Date,
  failedAt: Date,
  refundedAt: Date,
  
  // Failure/Refund Details
  failureReason: String,
  refundReason: String,
  refundAmount: Number,
  refundId: String,
  
  // Transaction Details
  transactionDetails: {
    bank: String,
    last4: String,
    wallet: String,
    vpa: String, // UPI Virtual Payment Address
    method: String,
    cardId: String,
    cardNetwork: String,
    cardType: String
  },
  
  // Metadata
  notes: mongoose.Schema.Types.Mixed,
  metadata: mongoose.Schema.Types.Mixed,
  
  // Webhook Data
  webhookData: mongoose.Schema.Types.Mixed,
  webhookReceivedAt: Date,
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for isSuccessful
paymentSchema.virtual('isSuccessful').get(function() {
  return this.status === 'paid';
});

// Virtual for isRefunded
paymentSchema.virtual('isRefunded').get(function() {
  return this.status === 'refunded' || this.status === 'partially_refunded';
});

// Virtual for formattedAmount
paymentSchema.virtual('formattedAmount').get(function() {
  return `${this.currency} ${this.amount.toFixed(2)}`;
});

// Indexes for better query performance
paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ user: 1, status: 1 });
paymentSchema.index({ research: 1, status: 1 });
paymentSchema.index({ paidAt: -1 });
paymentSchema.index({ 'transactionDetails.method': 1 });

// Pre-save middleware
paymentSchema.pre('save', function(next) {
  // Update status dates
  if (this.isModified('status')) {
    const now = new Date();
    
    if (this.status === 'paid' && !this.paidAt) {
      this.paidAt = now;
    } else if (this.status === 'failed' && !this.failedAt) {
      this.failedAt = now;
    } else if ((this.status === 'refunded' || this.status === 'partially_refunded') && !this.refundedAt) {
      this.refundedAt = now;
    } else if (this.status === 'attempted' && !this.paymentAttemptedAt) {
      this.paymentAttemptedAt = now;
    }
  }
  
  this.updatedAt = now;
  next();
});

// Static method to get total payments for research
paymentSchema.statics.getResearchTotal = async function(researchId) {
  const result = await this.aggregate([
    {
      $match: {
        research: mongoose.Types.ObjectId(researchId),
        status: 'paid'
      }
    },
    {
      $group: {
        _id: '$research',
        totalAmount: { $sum: '$amount' },
        totalPayments: { $sum: 1 }
      }
    }
  ]);
  
  return result[0] || { totalAmount: 0, totalPayments: 0 };
};

// Static method to get user's total payments
paymentSchema.statics.getUserTotal = async function(userId) {
  const result = await this.aggregate([
    {
      $match: {
        user: mongoose.Types.ObjectId(userId),
        status: 'paid'
      }
    },
    {
      $group: {
        _id: '$user',
        totalSpent: { $sum: '$amount' },
        totalPayments: { $sum: 1 }
      }
    }
  ]);
  
  return result[0] || { totalSpent: 0, totalPayments: 0 };
};

// Instance method to mark as paid
paymentSchema.methods.markAsPaid = function(paymentId, razorpayOrderId, razorpayPaymentId, signature, transactionDetails = {}) {
  this.status = 'paid';
  this.paymentId = paymentId;
  this.razorpayOrderId = razorpayOrderId;
  this.razorpayPaymentId = razorpayPaymentId;
  this.razorpaySignature = signature;
  this.transactionDetails = transactionDetails;
  this.paidAt = new Date();
  return this.save();
};

// Instance method to mark as failed
paymentSchema.methods.markAsFailed = function(reason) {
  this.status = 'failed';
  this.failureReason = reason;
  this.failedAt = new Date();
  return this.save();
};

// Instance method to process refund
paymentSchema.methods.processRefund = function(refundId, refundAmount, reason) {
  this.status = refundAmount < this.amount ? 'partially_refunded' : 'refunded';
  this.refundId = refundId;
  this.refundAmount = refundAmount;
  this.refundReason = reason;
  this.refundedAt = new Date();
  return this.save();
};

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = Payment;