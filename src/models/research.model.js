const mongoose = require('mongoose');

const researchSchema = new mongoose.Schema({
  // Researcher Information
  researcher: {  // Changed from researcherId to researcher
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  researcherName: String,
  researcherEmail: String,
  researcherPhone: String,
  
  // Research Details
  title: {
    type: String,
    required: [true, 'Research title is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Research description is required']
  },
  topic: {
    type: String,
    required: [true, 'Research topic is required']
  },
  detailedDescription: String,
  objectives: [String],
  eligibilityCriteria: String,
  
  // Requirements
  sampleSize: {
    type: Number,
    required: [true, 'Sample size is required'],
    min: [1, 'Sample size must be at least 1']
  },
  duration: {
    type: String,
    required: [true, 'Duration is required'],
    enum: ['1-3 days', '1 week', '2 weeks', '1 month', '2-3 months', '3+ months']
  },
  numberOfQuestions: {
    type: Number,
    required: [true, 'Number of questions is required'],
    min: [1, 'Must have at least 1 question']
  },
  estimatedTime: Number, // in minutes
  
  // Status and Timeline
  status: {
    type: String,
    enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'active', 'completed', 'cancelled'],
    default: 'draft'
  },
  submittedAt: Date,
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  reviewComments: String,
  approvedAt: Date,
  startedAt: Date,
  completedAt: Date,
  
  // Payment Information (UPDATED)
  budget: {
    type: Number,
    required: [true, 'Budget is required'],
    min: [0, 'Budget cannot be negative']
  },
  amountPerParticipant: {
    type: Number,
    required: true
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'partially_paid', 'fully_paid', 'refunded'],
    default: 'pending'
  },
  totalPaid: {
    type: Number,
    default: 0
  },
  participationFee: {
    type: Number,
    default: 0
  },
  isFree: {
    type: Boolean,
    default: false
  },
  
  // Participants (UPDATED)
  participants: [{  // Changed from assignedParticipants
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  participantDetails: [{
    participantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    assignedAt: Date,
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: Date,
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid'],
      default: 'pending'
    },
    amountPaid: Number,
    surveyResponses: [{
      questionId: String,
      answer: mongoose.Schema.Types.Mixed,
      answeredAt: Date
    }]
  }],
  
  // Contract Details
  contractUrl: String,
  contractSigned: {
    type: Boolean,
    default: false
  },
  contractSignedAt: Date,
  
  // Receipt
  receiptUrl: String,
  
  // Progress Tracking
  responsesReceived: {
    type: Number,
    default: 0
  },
  completionPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  
  // Contact Information
  contactEmail: String,
  contactPhone: String,
  
  // Survey/Questionnaire
  questionnaire: [{
    questionId: String,
    questionText: String,
    questionType: {
      type: String,
      enum: ['multiple_choice', 'text', 'rating', 'checkbox']
    },
    options: [String],
    required: {
      type: Boolean,
      default: true
    }
  }],
  
  // Files
  files: [{
    name: String,
    url: String,
    type: String
  }],
  
  // Metadata
  tags: [String],
  confidentialityLevel: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  category: String,
  subCategory: String,
  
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

// Calculate amount per participant before saving
researchSchema.pre('save', function(next) {
  if (this.budget && this.sampleSize && this.budget > 0 && this.sampleSize > 0) {
    this.amountPerParticipant = this.budget / this.sampleSize;
    this.isFree = this.budget === 0;
    this.participationFee = this.amountPerParticipant;
  }
  next();
});

// Virtual for available slots
researchSchema.virtual('availableSlots').get(function() {
  return this.sampleSize - this.participants.length;
});

// Virtual for isFull
researchSchema.virtual('isFull').get(function() {
  return this.participants.length >= this.sampleSize;
});

// Method to add participant
researchSchema.methods.addParticipant = async function(userId) {
  if (this.participants.includes(userId)) {
    throw new Error('User already a participant');
  }
  
  if (this.isFull) {
    throw new Error('Research is full');
  }
  
  this.participants.push(userId);
  this.responsesReceived = this.participants.length;
  this.completionPercentage = (this.participants.length / this.sampleSize) * 100;
  
  // Add participant details
  this.participantDetails.push({
    participantId: userId,
    assignedAt: new Date(),
    paymentStatus: this.isFree ? 'paid' : 'pending'
  });
  
  return this.save();
};

// Method to mark participant as completed
researchSchema.methods.markParticipantCompleted = async function(userId, paymentAmount = null) {
  const participantDetail = this.participantDetails.find(
    detail => detail.participantId.toString() === userId.toString()
  );
  
  if (!participantDetail) {
    throw new Error('Participant not found in this research');
  }
  
  participantDetail.completed = true;
  participantDetail.completedAt = new Date();
  
  if (paymentAmount !== null) {
    participantDetail.amountPaid = paymentAmount;
    participantDetail.paymentStatus = 'paid';
  }
  
  return this.save();
};

module.exports = mongoose.model('Research', researchSchema);