const User = require('../models/user.model');
const Research = require('../models/research.model');
const Payment = require('../models/payment.model');
const ParticipantPayment = require('../models/participantPayment.model');
const emailService = require('../utils/emailService');

class AdminController {
  // Get all users with filtering
  async getAllUsers(req, res) {
    try {
      const { role, status, page = 1, limit = 20 } = req.query;
      const skip = (page - 1) * limit;

      const query = {};
      if (role) query.role = role;
      if (status) query.status = status;

      const users = await User.find(query)
        .select('-password -phoneOTP -phoneOTPExpires')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await User.countDocuments(query);

      res.json({
        success: true,
        data: {
          users,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get all users error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch users',
        error: error.message
      });
    }
  }

  // Get user by ID
  async getUserById(req, res) {
    try {
      const user = await User.findById(req.params.id)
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
      console.error('Get user by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch user',
        error: error.message
      });
    }
  }

  // Update user status
  async updateUserStatus(req, res) {
    try {
      const { status } = req.body;
      const user = await User.findById(req.params.id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      user.status = status;
      await user.save();

      res.json({
        success: true,
        message: 'User status updated successfully'
      });
    } catch (error) {
      console.error('Update user status error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update user status',
        error: error.message
      });
    }
  }

  // Select participant
  async selectParticipant(req, res) {
    try {
      const { communityLink } = req.body;
      const user = await User.findById(req.params.id);

      if (!user || user.role !== 'participant') {
        return res.status(404).json({
          success: false,
          message: 'Participant not found'
        });
      }

      user.isSelected = true;
      user.selectionDate = new Date();
      user.communityLink = communityLink;
      user.status = 'active';

      await user.save();

      // Send selection email
      await emailService.sendSelectionEmail(user, true);

      res.json({
        success: true,
        message: 'Participant selected successfully'
      });
    } catch (error) {
      console.error('Select participant error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to select participant',
        error: error.message
      });
    }
  }

  // Reject participant
  async rejectParticipant(req, res) {
    try {
      const user = await User.findById(req.params.id);

      if (!user || user.role !== 'participant') {
        return res.status(404).json({
          success: false,
          message: 'Participant not found'
        });
      }

      user.isSelected = false;
      user.selectionDate = new Date();
      user.status = 'rejected';

      await user.save();

      // Send rejection email
      await emailService.sendSelectionEmail(user, false);

      res.json({
        success: true,
        message: 'Participant rejected successfully'
      });
    } catch (error) {
      console.error('Reject participant error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to reject participant',
        error: error.message
      });
    }
  }

  // Get all researches
  async getAllResearches(req, res) {
    try {
      const { status, page = 1, limit = 20 } = req.query;
      const skip = (page - 1) * limit;

      const query = {};
      if (status) query.status = status;

      const researches = await Research.find(query)
        .populate('researcherId', 'name email phone')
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
      console.error('Get all researches error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch researches',
        error: error.message
      });
    }
  }

  // Get research by ID
  async getResearchById(req, res) {
    try {
      const research = await Research.findById(req.params.id)
        .populate('researcherId', 'name email phone')
        .populate('assignedParticipants.participantId', 'name email phone occupation');

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research not found'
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
        message: 'Failed to fetch research',
        error: error.message
      });
    }
  }

  // Update research status
  async updateResearchStatus(req, res) {
    try {
      const { status } = req.body;
      const research = await Research.findById(req.params.id);

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research not found'
        });
      }

      research.status = status;
      if (status === 'approved') {
        research.approvedAt = new Date();
      } else if (status === 'active') {
        research.startedAt = new Date();
      } else if (status === 'completed') {
        research.completedAt = new Date();
      }

      await research.save();

      res.json({
        success: true,
        message: 'Research status updated successfully'
      });
    } catch (error) {
      console.error('Update research status error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update research status',
        error: error.message
      });
    }
  }

  // Assign participants to research
  async assignParticipants(req, res) {
    try {
      const { participantIds } = req.body;
      const research = await Research.findById(req.params.id);

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research not found'
        });
      }

      // Get participants
      const participants = await User.find({
        _id: { $in: participantIds },
        role: 'participant',
        status: 'active',
        isSelected: true
      });

      // Add participants to research
      participants.forEach(participant => {
        const alreadyAssigned = research.assignedParticipants.some(
          p => p.participantId.toString() === participant._id.toString()
        );

        if (!alreadyAssigned) {
          research.assignedParticipants.push({
            participantId: participant._id,
            assignedAt: new Date()
          });
        }
      });

      await research.save();

      res.json({
        success: true,
        message: 'Participants assigned successfully',
        data: {
          assignedCount: participants.length
        }
      });
    } catch (error) {
      console.error('Assign participants error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to assign participants',
        error: error.message
      });
    }
  }

  // Approve research
  async approveResearch(req, res) {
    try {
      const research = await Research.findById(req.params.id)
        .populate('researcherId');

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research not found'
        });
      }

      research.status = 'approved';
      research.approvedAt = new Date();
      await research.save();

      // Call researcher (in real implementation, this would trigger a call)
      // For now, send email notification
      if (research.researcherId) {
        await emailService.sendResearchApprovalEmail(research.researcherId, research);
      }

      res.json({
        success: true,
        message: 'Research approved successfully'
      });
    } catch (error) {
      console.error('Approve research error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to approve research',
        error: error.message
      });
    }
  }

  // Reject research
  async rejectResearch(req, res) {
    try {
      const { reason } = req.body;
      const research = await Research.findById(req.params.id)
        .populate('researcherId');

      if (!research) {
        return res.status(404).json({
          success: false,
          message: 'Research not found'
        });
      }

      research.status = 'rejected';
      research.rejectionReason = reason;
      await research.save();

      // Notify researcher
      if (research.researcherId) {
        await emailService.sendResearchRejectionEmail(research.researcherId, research, reason);
      }

      res.json({
        success: true,
        message: 'Research rejected successfully'
      });
    } catch (error) {
      console.error('Reject research error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to reject research',
        error: error.message
      });
    }
  }

  // Get all payments
  async getAllPayments(req, res) {
    try {
      const { status, page = 1, limit = 20 } = req.query;
      const skip = (page - 1) * limit;

      const query = {};
      if (status) query.status = status;

      const payments = await Payment.find(query)
        .populate('researcherId', 'name email')
        .populate('researchId', 'title')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await Payment.countDocuments(query);

      res.json({
        success: true,
        data: {
          payments,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get all payments error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch payments',
        error: error.message
      });
    }
  }

  // Get pending payments to participants
  async getPendingPayments(req, res) {
    try {
      const participantPayments = await ParticipantPayment.find({
        status: 'pending'
      })
        .populate('participantId', 'name email phone paymentDetails')
        .populate('researchId', 'title')
        .sort({ createdAt: 1 });

      const totalAmount = participantPayments.reduce((sum, payment) => sum + payment.amount, 0);

      res.json({
        success: true,
        data: {
          payments: participantPayments,
          totalCount: participantPayments.length,
          totalAmount
        }
      });
    } catch (error) {
      console.error('Get pending payments error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch pending payments',
        error: error.message
      });
    }
  }

  // Process batch payment to participants
  async processBatchPayment(req, res) {
    try {
      const { paymentIds } = req.body;

      const payments = await ParticipantPayment.find({
        _id: { $in: paymentIds },
        status: 'pending'
      }).populate('participantId');

      let processedCount = 0;
      let totalAmount = 0;

      for (const payment of payments) {
        // Process payment (in real implementation, integrate with payment gateway)
        payment.status = 'processing';
        payment.payoutBatchId = `BATCH${Date.now()}`;
        await payment.save();

        // Simulate payment processing
        setTimeout(async () => {
          payment.status = 'paid';
          payment.transactionDate = new Date();
          payment.transactionId = `TXN${Date.now()}${Math.random().toString(36).substr(2, 9)}`;
          await payment.save();

          // Update participant's total earnings
          await User.findByIdAndUpdate(payment.participantId._id, {
            $inc: { totalEarnings: payment.amount }
          });
        }, Math.random() * 5000); // Random delay for simulation

        processedCount++;
        totalAmount += payment.amount;
      }

      res.json({
        success: true,
        message: 'Batch payment processing initiated',
        data: {
          processedCount,
          totalAmount,
          batchId: `BATCH${Date.now()}`
        }
      });
    } catch (error) {
      console.error('Process batch payment error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to process batch payment',
        error: error.message
      });
    }
  }

  // Get dashboard stats for admin
  async getDashboardStats(req, res) {
    try {
      const [
        totalUsers,
        totalParticipants,
        totalResearchers,
        totalResearches,
        activeResearches,
        completedResearches,
        totalPayments,
        pendingPayments,
        totalRevenue
      ] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: 'participant' }),
        User.countDocuments({ role: 'researcher' }),
        Research.countDocuments(),
        Research.countDocuments({ status: 'active' }),
        Research.countDocuments({ status: 'completed' }),
        Payment.countDocuments({ status: 'captured' }),
        ParticipantPayment.countDocuments({ status: 'pending' }),
        Payment.aggregate([
          { $match: { status: 'captured' } },
          { $group: { _id: null, total: { $sum: '$amount' } } }
        ])
      ]);

      res.json({
        success: true,
        data: {
          users: {
            total: totalUsers,
            participants: totalParticipants,
            researchers: totalResearchers
          },
          researches: {
            total: totalResearches,
            active: activeResearches,
            completed: completedResearches
          },
          payments: {
            total: totalPayments,
            pending: pendingPayments,
            revenue: totalRevenue[0]?.total || 0
          }
        }
      });
    } catch (error) {
      console.error('Get dashboard stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch dashboard stats',
        error: error.message
      });
    }
  }

  // Get system settings
  async getSettings(req, res) {
    try {
      // In real implementation, fetch from database
      const settings = {
        platformFee: 15, // percentage
        minResearchBudget: 1000,
        maxResearchDuration: '6 months',
        participantPaymentCycle: 'bi-weekly',
        autoApproveResearches: false,
        emailNotifications: true,
        smsNotifications: true
      };

      res.json({
        success: true,
        data: { settings }
      });
    } catch (error) {
      console.error('Get settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch settings',
        error: error.message
      });
    }
  }

  // Update system settings
  async updateSettings(req, res) {
    try {
      const settings = req.body;
      // In real implementation, save to database
      
      res.json({
        success: true,
        message: 'Settings updated successfully'
      });
    } catch (error) {
      console.error('Update settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update settings',
        error: error.message
      });
    }
  }
}

module.exports = new AdminController();