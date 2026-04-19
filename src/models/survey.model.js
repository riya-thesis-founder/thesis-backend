const mongoose = require('mongoose');

const surveySchema = new mongoose.Schema({
  // Reference to Research
  researchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Research',
    required: true
  },
  researchTitle: String,
  
  // Survey Details
  title: {
    type: String,
    required: [true, 'Survey title is required']
  },
  description: String,
  
  // Questions Array
  questions: [{
    questionText: {
      type: String,
      required: true
    },
    questionType: {
      type: String,
      enum: ['multiple_choice', 'text', 'rating', 'checkbox', 'dropdown', 'date', 'time'],
      default: 'multiple_choice'
    },
    options: [{
      text: String,
      value: String
    }],
    required: {
      type: Boolean,
      default: false
    },
    minLength: Number,
    maxLength: Number,
    minValue: Number,
    maxValue: Number,
    step: Number,
    placeholder: String,
    helpText: String
  }],
  
  // Settings
  settings: {
    allowMultipleSubmissions: {
      type: Boolean,
      default: false
    },
    requireAuthentication: {
      type: Boolean,
      default: true
    },
    showProgressBar: {
      type: Boolean,
      default: true
    },
    randomizeQuestions: {
      type: Boolean,
      default: false
    },
    timeLimit: Number, // in minutes
    startDate: Date,
    endDate: Date
  },
  
  // Status
  status: {
    type: String,
    enum: ['draft', 'active', 'paused', 'completed', 'archived'],
    default: 'draft'
  },
  
  // Response Tracking
  totalResponses: {
    type: Number,
    default: 0
  },
  completedResponses: {
    type: Number,
    default: 0
  },
  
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

module.exports = mongoose.model('Survey', surveySchema);