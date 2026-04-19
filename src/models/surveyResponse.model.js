const mongoose = require('mongoose');

const surveyResponseSchema = new mongoose.Schema({
  // References
  surveyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Survey',
    required: true
  },
  researchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Research',
    required: true
  },
  participantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Response Data
  answers: [{
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    questionIndex: Number,
    questionText: String,
    questionType: String,
    answer: mongoose.Schema.Types.Mixed,
    optionsSelected: [String],
    textAnswer: String,
    ratingValue: Number,
    checkboxValues: [Boolean],
    fileUrl: String
  }],
  
  // Completion Status
  completed: {
    type: Boolean,
    default: false
  },
  completionTime: Number, // in seconds
  lastAnsweredQuestion: Number,
  
  // Validation
  isValid: {
    type: Boolean,
    default: true
  },
  validationErrors: [String],
  
  // Quality Check
  qualityScore: {
    type: Number,
    min: 0,
    max: 100
  },
  flaggedForReview: {
    type: Boolean,
    default: false
  },
  reviewNotes: String,
  
  // Payment
  paymentEligible: {
    type: Boolean,
    default: false
  },
  paymentAmount: Number,
  paymentStatus: {
    type: String,
    enum: ['pending', 'processing', 'paid', 'failed'],
    default: 'pending'
  },
  paymentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment'
  },
  
  // Timestamps
  startedAt: {
    type: Date,
    default: Date.now
  },
  submittedAt: Date,
  lastActivityAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for faster queries
surveyResponseSchema.index({ surveyId: 1, participantId: 1 }, { unique: true });
surveyResponseSchema.index({ researchId: 1 });
surveyResponseSchema.index({ submittedAt: -1 });

module.exports = mongoose.model('SurveyResponse', surveyResponseSchema);