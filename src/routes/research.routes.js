const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const researchController = require('../controllers/research.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

// Validation rules
const researchValidation = [
  body('title').notEmpty(),
  body('description').notEmpty(),
  body('topic').notEmpty(),
  body('sampleSize').isInt({ min: 1 }),
  body('duration').notEmpty(),
  body('numberOfQuestions').isInt({ min: 1 }),
  body('budget').isFloat({ min: 0 })
];

// 🔐 All routes require login
router.use(authMiddleware);

// 👨‍🔬 Researcher/Admin
router.post('/', roleMiddleware('researcher', 'admin'), researchValidation, researchController.createResearch);
router.get('/', roleMiddleware('researcher', 'admin'), researchController.getResearches);
router.get('/:id', roleMiddleware('researcher', 'admin'), researchController.getResearchById);
router.put('/:id', roleMiddleware('researcher', 'admin'), researchController.updateResearch);
router.delete('/:id', roleMiddleware('researcher', 'admin'), researchController.deleteResearch);

// 👤 Participant
router.get('/available/all', roleMiddleware('participant'), researchController.getAvailableResearches);
router.post('/:id/join', roleMiddleware('participant'), researchController.joinResearch);

module.exports = router;
