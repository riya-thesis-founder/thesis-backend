const mongoose = require('mongoose');

const participantPaymentSchema = new mongoose.Schema({
  // References
  participantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  researchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Research'
  },
  surveyResponseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SurveyResponse'
  },
  paymentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment'
  },
  
  // Payment Details
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  description: String,
  
  // Status
  status: {
    type: String,
    enum: ['pending', 'processing', 'paid', 'failed', 'cancelled'],
    default: 'pending'
  },
  
  // Payment Method
  paymentMethod: {
    type: String,
    enum: ['bank_transfer', 'upi', 'paytm', 'other'],
    default: 'bank_transfer'
  },
  
  // Bank Details (if applicable)
  bankDetails: {
    accountNumber: String,
    accountHolderName: String,
    ifscCode: String,
    bankName: String
  },
  
  // UPI Details
  upiId: String,
  
  // Transaction Details
  transactionId: String,
  transactionDate: Date,
  
  // Payout Details
  payoutBatchId: String,
  payoutStatus: String,
  
  // Verification
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verifiedAt: Date,
  
  // Notes
  notes: String,
  failureReason: String,
  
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
  timestamps: true
});

// Indexes
participantPaymentSchema.index({ participantId: 1, status: 1 });
participantPaymentSchema.index({ researchId: 1 });
participantPaymentSchema.index({ paymentId: 1 });
participantPaymentSchema.index({ transactionDate: -1 });

module.exports = mongoose.model('ParticipantPayment', participantPaymentSchema);