const Survey = require('../models/survey.model');
const SurveyResponse = require('../models/surveyResponse.model');
const Research = require('../models/research.model');
const User = require('../models/user.model');
const { validationResult } = require('express-validator');

class SurveyController {
  // Create survey for research
  async createSurvey(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { researchId, title, description, questions, settings } = req.body;

      // Verify research exists and belongs to user
      const research = await Research.findOne({
        _id: researchId,
        researcherId: req.user.id,
        status: 'active'
      });

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research project not found or not active'
        });
      }

      // Create survey
      const survey = new Survey({
        researchId,
        researchTitle: research.title,
        title,
        description,
        questions,
        settings: settings || {},
        status: 'draft'
      });

      await survey.save();

      res.status(201).json({
        success: true,
        message: 'Survey created successfully',
        data: { survey }
      });
    } catch (error) {
      console.error('Create survey error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create survey',
        error: error.message
      });
    }
  }

  // Get surveys for research
  async getSurveys(req, res) {
    try {
      const { researchId } = req.params;
      const { status } = req.query;

      // Verify research belongs to user
      const research = await Research.findOne({
        _id: researchId,
        researcherId: req.user.id
      });

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research project not found'
        });
      }

      const query = { researchId };
      if (status) query.status = status;

      const surveys = await Survey.find(query).sort({ createdAt: -1 });

      res.json({
        success: true,
        data: { surveys }
      });
    } catch (error) {
      console.error('Get surveys error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch surveys',
        error: error.message
      });
    }
  }

  // Get survey by ID
  async getSurveyById(req, res) {
    try {
      const survey = await Survey.findById(req.params.id);

      if (!survey) {
        return res.status(404).json({
          success: false,
          message: 'Survey not found'
        });
      }

      // Check permissions
      if (req.user.role === 'researcher') {
        const research = await Research.findOne({
          _id: survey.researchId,
          researcherId: req.user.id
        });

        if (!research) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      } else if (req.user.role === 'participant') {
        // Check if participant is assigned to this research
        const research = await Research.findOne({
          _id: survey.researchId,
          'assignedParticipants.participantId': req.user.id
        });

        if (!research) {
          return res.status(403).json({
            success: false,
            message: 'You are not assigned to this research'
          });
        }
      }

      res.json({
        success: true,
        data: { survey }
      });
    } catch (error) {
      console.error('Get survey by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch survey',
        error: error.message
      });
    }
  }

  // Update survey
  async updateSurvey(req, res) {
    try {
      const survey = await Survey.findById(req.params.id);

      if (!survey) {
        return res.status(404).json({
          success: false,
          message: 'Survey not found'
        });
      }

      // Verify research belongs to user
      const research = await Research.findOne({
        _id: survey.researchId,
        researcherId: req.user.id
      });

      if (!research) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Update allowed fields
      const allowedUpdates = ['title', 'description', 'questions', 'settings'];
      allowedUpdates.forEach(field => {
        if (req.body[field] !== undefined) {
          survey[field] = req.body[field];
        }
      });

      await survey.save();

      res.json({
        success: true,
        message: 'Survey updated successfully',
        data: { survey }
      });
    } catch (error) {
      console.error('Update survey error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update survey',
        error: error.message
      });
    }
  }

  // Submit survey response
  async submitResponse(req, res) {
    try {
      const { surveyId } = req.params;
      const { answers } = req.body;

      // Get survey
      const survey = await Survey.findById(surveyId);
      if (!survey || survey.status !== 'active') {
        return res.status(404).json({
          success: false,
          message: 'Survey not found or not active'
        });
      }

      // Check if participant is assigned to research
      const research = await Research.findOne({
        _id: survey.researchId,
        'assignedParticipants.participantId': req.user.id
      });

      if (!research) {
        return res.status(403).json({
          success: false,
          message: 'You are not assigned to this research'
        });
      }

      // Check if already submitted
      const existingResponse = await SurveyResponse.findOne({
        surveyId,
        participantId: req.user.id
      });

      if (existingResponse && existingResponse.completed) {
        return res.status(400).json({
          success: false,
          message: 'Survey already completed'
        });
      }

      // Validate answers
      const validationErrors = [];
      const processedAnswers = [];

      survey.questions.forEach((question, index) => {
        const answer = answers.find(a => a.questionIndex === index);
        
        if (question.required && (!answer || !answer.answer)) {
          validationErrors.push(`Question ${index + 1} is required`);
          return;
        }

        if (answer) {
          // Validate based on question type
          switch (question.questionType) {
            case 'text':
              if (question.minLength && answer.answer.length < question.minLength) {
                validationErrors.push(`Question ${index + 1} must be at least ${question.minLength} characters`);
              }
              if (question.maxLength && answer.answer.length > question.maxLength) {
                validationErrors.push(`Question ${index + 1} must be at most ${question.maxLength} characters`);
              }
              break;
            case 'rating':
              const rating = parseInt(answer.answer);
              if (isNaN(rating) || rating < question.minValue || rating > question.maxValue) {
                validationErrors.push(`Question ${index + 1} must be between ${question.minValue} and ${question.maxValue}`);
              }
              break;
          }

          processedAnswers.push({
            questionId: question._id,
            questionIndex: index,
            questionText: question.questionText,
            questionType: question.questionType,
            answer: answer.answer,
            optionsSelected: answer.optionsSelected || [],
            textAnswer: question.questionType === 'text' ? answer.answer : undefined,
            ratingValue: question.questionType === 'rating' ? parseInt(answer.answer) : undefined
          });
        }
      });

      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: validationErrors
        });
      }

      // Create or update response
      let response;
      if (existingResponse) {
        response = existingResponse;
        response.answers = processedAnswers;
        response.lastActivityAt = new Date();
      } else {
        response = new SurveyResponse({
          surveyId,
          researchId: survey.researchId,
          participantId: req.user.id,
          answers: processedAnswers,
          startedAt: new Date()
        });
      }

      // Check if all required questions answered
      const requiredQuestions = survey.questions.filter(q => q.required);
      const answeredRequired = processedAnswers.filter(a => 
        requiredQuestions.some(q => q._id.equals(a.questionId))
      );

      response.completed = answeredRequired.length === requiredQuestions.length;
      if (response.completed) {
        response.submittedAt = new Date();
        response.completionTime = Math.floor((new Date() - response.startedAt) / 1000);
        response.paymentEligible = true;
        response.paymentAmount = research.amountPerParticipant;

        // Update research progress
        research.responsesReceived += 1;
        research.completionPercentage = (research.responsesReceived / research.sampleSize) * 100;
        
        // Mark participant as completed
        const participantIndex = research.assignedParticipants.findIndex(
          p => p.participantId.toString() === req.user.id
        );
        if (participantIndex !== -1) {
          research.assignedParticipants[participantIndex].completed = true;
          research.assignedParticipants[participantIndex].completedAt = new Date();
        }

        await research.save();
      }

      await response.save();

      res.json({
        success: true,
        message: response.completed ? 'Survey submitted successfully!' : 'Survey saved as draft',
        data: {
          response,
          completed: response.completed,
          paymentEligible: response.paymentEligible,
          paymentAmount: response.paymentAmount
        }
      });
    } catch (error) {
      console.error('Submit response error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to submit survey response',
        error: error.message
      });
    }
  }

  // Get survey responses
  async getResponses(req, res) {
    try {
      const { surveyId } = req.params;
      const { page = 1, limit = 20 } = req.query;
      const skip = (page - 1) * limit;

      // Get survey and verify ownership
      const survey = await Survey.findById(surveyId);
      if (!survey) {
        return res.status(404).json({
          success: false,
          message: 'Survey not found'
        });
      }

      const research = await Research.findOne({
        _id: survey.researchId,
        researcherId: req.user.id
      });

      if (!research) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const query = { surveyId };
      const responses = await SurveyResponse.find(query)
        .populate('participantId', 'name email phone')
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await SurveyResponse.countDocuments(query);

      res.json({
        success: true,
        data: {
          responses,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get responses error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch responses',
        error: error.message
      });
    }
  }

  // Get participant's survey response
  async getMyResponse(req, res) {
    try {
      const { surveyId } = req.params;

      const response = await SurveyResponse.findOne({
        surveyId,
        participantId: req.user.id
      });

      res.json({
        success: true,
        data: { response }
      });
    } catch (error) {
      console.error('Get my response error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch response',
        error: error.message
      });
    }
  }

  // Get available surveys for participant
  async getAvailableSurveys(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      const skip = (page - 1) * limit;

      // Get researches where participant is assigned
      const assignedResearches = await Research.find({
        'assignedParticipants.participantId': req.user.id,
        status: 'active'
      }).select('_id');

      const researchIds = assignedResearches.map(r => r._id);

      // Get active surveys for these researches
      const query = {
        researchId: { $in: researchIds },
        status: 'active'
      };

      const surveys = await Survey.find(query)
        .populate('researchId', 'title description amountPerParticipant')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      // Filter out surveys already completed
      const surveyIds = surveys.map(s => s._id);
      const completedResponses = await SurveyResponse.find({
        surveyId: { $in: surveyIds },
        participantId: req.user.id,
        completed: true
      }).select('surveyId');

      const completedSurveyIds = completedResponses.map(r => r.surveyId.toString());
      const availableSurveys = surveys.filter(s => !completedSurveyIds.includes(s._id.toString()));

      const total = await Survey.countDocuments(query);

      res.json({
        success: true,
        data: {
          surveys: availableSurveys,
          pagination: {
            total: availableSurveys.length,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get available surveys error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch available surveys',
        error: error.message
      });
    }
  }
}

module.exports = new SurveyController();