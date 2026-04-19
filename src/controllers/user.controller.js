const User = require('../models/user.model');

class UserController {
  // Get user profile
  async getProfile(req, res) {
    try {
      const user = await User.findById(req.user.id)
        .select('-password -phoneOTP -phoneOTPExpires');

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        data: { user }
      });
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch profile',
        error: error.message
      });
    }
  }

  // Update user profile
  async updateProfile(req, res) {
    try {
      const { name, occupation, annualIncome, isStudent, organization, position } = req.body;
      const user = await User.findById(req.user.id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Update allowed fields based on role
      if (name) user.name = name;
      
      if (user.role === 'participant') {
        if (occupation) user.occupation = occupation;
        if (annualIncome) user.annualIncome = annualIncome;
        if (isStudent !== undefined) user.isStudent = isStudent;
      } else if (user.role === 'researcher') {
        if (organization) user.organization = organization;
        if (position) user.position = position;
      }

      await user.save();

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: { user }
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update profile',
        error: error.message
      });
    }
  }

  // Update social links
  async updateSocialLinks(req, res) {
    try {
      const { instagram, linkedin } = req.body;
      const user = await User.findById(req.user.id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      user.socialLinks = { instagram, linkedin };
      await user.save();

      res.json({
        success: true,
        message: 'Social links updated successfully'
      });
    } catch (error) {
      console.error('Update social links error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update social links',
        error: error.message
      });
    }
  }

  // Update payment details
  async updatePaymentDetails(req, res) {
    try {
      const { bankDetails, upiId } = req.body;
      const user = await User.findById(req.user.id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      user.paymentDetails = {
        bankDetails,
        upiId,
        updatedAt: new Date()
      };

      await user.save();

      res.json({
        success: true,
        message: 'Payment details updated successfully'
      });
    } catch (error) {
      console.error('Update payment details error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update payment details',
        error: error.message
      });
    }
  }

  // Get dashboard stats
  async getDashboard(req, res) {
    try {
      const user = await User.findById(req.user.id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      let dashboardData = {};

      if (user.role === 'participant') {
        // Get participant stats
        const Research = require('../models/research.model');
        const SurveyResponse = require('../models/surveyResponse.model');

        const assignedResearches = await Research.countDocuments({
          'assignedParticipants.participantId': user._id
        });

        const completedSurveys = await SurveyResponse.countDocuments({
          participantId: user._id,
          completed: true
        });

        const pendingSurveys = await SurveyResponse.countDocuments({
          participantId: user._id,
          completed: false
        });

        dashboardData = {
          totalEarnings: user.totalEarnings || 0,
          assignedResearches,
          completedSurveys,
          pendingSurveys,
          isSelected: user.isSelected,
          communityJoined: user.communityJoined
        };
      } else if (user.role === 'researcher') {
        // Get researcher stats
        const Research = require('../models/research.model');

        const totalResearches = await Research.countDocuments({
          researcherId: user._id
        });

        const activeResearches = await Research.countDocuments({
          researcherId: user._id,
          status: 'active'
        });

        const completedResearches = await Research.countDocuments({
          researcherId: user._id,
          status: 'completed'
        });

        dashboardData = {
          totalResearches,
          activeResearches,
          completedResearches,
          totalSpent: 0, // Would calculate from payments
          pendingApprovals: await Research.countDocuments({
            researcherId: user._id,
            status: 'submitted'
          })
        };
      }

      res.json({
        success: true,
        data: dashboardData
      });
    } catch (error) {
      console.error('Get dashboard error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch dashboard data',
        error: error.message
      });
    }
  }
}

module.exports = new UserController();