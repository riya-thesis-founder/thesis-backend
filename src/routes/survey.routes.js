const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const surveyController = require('../controllers/survey.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');


// Validation rules
const surveyValidation = [
  body('researchId').notEmpty().withMessage('Research ID is required'),
  body('title').notEmpty().withMessage('Survey title is required'),
  body('questions').isArray({ min: 1 }).withMessage('At least one question is required')
];

// All survey routes require authentication
router.use(authMiddleware);

// Researcher routes
router.post('/', roleMiddleware('researcher', 'admin'), surveyValidation, surveyController.createSurvey);
router.get('/research/:researchId', roleMiddleware('researcher', 'admin'), surveyController.getSurveys);
router.get('/:id', surveyController.getSurveyById);
router.put('/:id', roleMiddleware('researcher', 'admin'), surveyController.updateSurvey);
router.get('/:surveyId/responses', roleMiddleware('researcher', 'admin'), surveyController.getResponses);

// Participant routes
router.get('/available/all', roleMiddleware('participant'), surveyController.getAvailableSurveys);
router.post('/:surveyId/response', roleMiddleware('participant'), [
  body('answers').isArray().withMessage('Answers must be an array')
], surveyController.submitResponse);
router.get('/:surveyId/response/my', roleMiddleware('participant'), surveyController.getMyResponse);

module.exports = router;