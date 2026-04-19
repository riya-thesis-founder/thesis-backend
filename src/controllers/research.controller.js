const Research = require('../models/research.model');
const User = require('../models/user.model');
const emailService = require('../utils/emailService');
const { validationResult } = require('express-validator');

class ResearchController {
  // Create research project
  async createResearch(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const {
        title,
        description,
        topic,
        sampleSize,
        duration,
        numberOfQuestions,
        budget,
        contactEmail,
        contactPhone,
        tags,
        confidentialityLevel
      } = req.body;

      // Get researcher info
      const researcher = await User.findById(req.user.id);
      if (!researcher) {
        return res.status(404).json({
          success: false,
          message: 'Researcher not found'
        });
      }

      // Create research project
      const research = new Research({
        researcherId: researcher._id,
        researcherName: researcher.name,
        researcherEmail: researcher.email,
        researcherPhone: researcher.phone,
        title,
        description,
        topic,
        sampleSize,
        duration,
        numberOfQuestions,
        budget,
        contactEmail: contactEmail || researcher.email,
        contactPhone: contactPhone || researcher.phone,
        tags: tags || [],
        confidentialityLevel: confidentialityLevel || 'medium',
        status: 'submitted',
        submittedAt: new Date()
      });

      await research.save();

      // Send email to researcher
      await emailService.sendResearchSubmissionEmail(researcher, research);

      // Send email to admin (in real implementation)
      // await emailService.sendAdminNotification(research);

      res.status(201).json({
        success: true,
        message: 'Research project submitted successfully! Our team will contact you within 24 hours.',
        data: { research }
      });
    } catch (error) {
      console.error('Create research error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create research project',
        error: error.message
      });
    }
  }

  // Get all research projects for a researcher
  async getResearches(req, res) {
    try {
      const { status, page = 1, limit = 10 } = req.query;
      const skip = (page - 1) * limit;

      const query = { researcherId: req.user.id };
      if (status) query.status = status;

      const researches = await Research.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await Research.countDocuments(query);

      res.json({
        success: true,
        data: {
          researches,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get researches error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch research projects',
        error: error.message
      });
    }
  }

  // Get single research project
  async getResearchById(req, res) {
    try {
      const research = await Research.findOne({
        _id: req.params.id,
        researcherId: req.user.id
      }).populate('assignedParticipants.participantId', 'name email phone');

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research project not found'
        });
      }

      res.json({
        success: true,
        data: { research }
      });
    } catch (error) {
      console.error('Get research by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch research project',
        error: error.message
      });
    }
  }

  // Update research project
  async updateResearch(req, res) {
    try {
      const research = await Research.findOne({
        _id: req.params.id,
        researcherId: req.user.id,
        status: { $in: ['draft', 'submitted'] }
      });

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research project not found or cannot be updated'
        });
      }

      // Update allowed fields
      const allowedUpdates = [
        'title', 'description', 'topic', 'sampleSize', 'duration',
        'numberOfQuestions', 'budget', 'contactEmail', 'contactPhone',
        'tags', 'confidentialityLevel'
      ];

      allowedUpdates.forEach(field => {
        if (req.body[field] !== undefined) {
          research[field] = req.body[field];
        }
      });

      await research.save();

      res.json({
        success: true,
        message: 'Research project updated successfully',
        data: { research }
      });
    } catch (error) {
      console.error('Update research error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update research project',
        error: error.message
      });
    }
  }

  // Delete research project
  async deleteResearch(req, res) {
    try {
      const research = await Research.findOneAndDelete({
        _id: req.params.id,
        researcherId: req.user.id,
        status: { $in: ['draft', 'submitted'] }
      });

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research project not found or cannot be deleted'
        });
      }

      res.json({
        success: true,
        message: 'Research project deleted successfully'
      });
    } catch (error) {
      console.error('Delete research error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete research project',
        error: error.message
      });
    }
  }

  // Get available researches for participants
  async getAvailableResearches(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      const skip = (page - 1) * limit;

      // Get participant's details for filtering
      const participant = await User.findById(req.user.id);
      
      // Query for available researches
      const query = {
        status: 'active',
        'assignedParticipants.participantId': { $ne: req.user.id },
        completionPercentage: { $lt: 100 }
      };

      const researches = await Research.find(query)
        .select('-assignedParticipants -researcherId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await Research.countDocuments(query);

      res.json({
        success: true,
        data: {
          researches,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get available researches error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch available researches',
        error: error.message
      });
    }
  }

  // Join research as participant
  async joinResearch(req, res) {
    try {
      const research = await Research.findById(req.params.id);

      if (!research || research.status !== 'active') {
        return res.status(404).json({
          success: false,
          message: 'Research project not available'
        });
      }

      // Check if already joined
      const alreadyJoined = research.assignedParticipants.some(
        p => p.participantId.toString() === req.user.id
      );

      if (alreadyJoined) {
        return res.status(400).json({
          success: false,
          message: 'Already joined this research project'
        });
      }

      // Check if slots available
      if (research.assignedParticipants.length >= research.sampleSize) {
        return res.status(400).json({
          success: false,
          message: 'No available slots for this research'
        });
      }

      // Add participant
      research.assignedParticipants.push({
        participantId: req.user.id,
        assignedAt: new Date()
      });

      await research.save();

      res.json({
        success: true,
        message: 'Successfully joined the research project'
      });
    } catch (error) {
      console.error('Join research error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to join research project',
        error: error.message
      });
    }
  }
}

module.exports = new ResearchController();