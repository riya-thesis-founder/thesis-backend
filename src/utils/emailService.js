const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  async sendEmail(to, subject, html, text = '') {
    try {
      const mailOptions = {
        from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
        to,
        subject,
        text,
        html
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('Email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('Email sending error:', error);
      throw new Error('Failed to send email');
    }
  }

  // Participant registration email
  async sendRegistrationEmail(user) {
    const subject = 'Welcome to Ethical Research Platform - Registration Underway';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #4F46E5;">Welcome to Ethical Research Platform!</h2>
        <p>Dear ${user.name},</p>
        <p>Thank you for registering as a participant on our platform. Your registration is currently under review.</p>
        <p><strong>Next Steps:</strong></p>
        <ul>
          <li>Our team will review your application</li>
          <li>You will receive a selection decision within 24 hours</li>
          <li>If selected, you'll receive a community link to join</li>
          <li>You can start participating in surveys once approved</li>
        </ul>
        <p>Please keep an eye on your email for updates.</p>
        <p>Best regards,<br>The Ethical Research Team</p>
        <hr>
        <p style="font-size: 12px; color: #666;">
          If you didn't register for our platform, please ignore this email.
        </p>
      </div>
    `;

    return this.sendEmail(user.email, subject, html);
  }

  // Selection notification email
  async sendSelectionEmail(user, isSelected) {
    const subject = isSelected 
      ? 'Congratulations! You have been selected'
      : 'Update on your application';
    
    const html = isSelected ? `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10B981;">Congratulations, ${user.name}!</h2>
        <p>We are pleased to inform you that you have been selected to join our research community.</p>
        <p><strong>Your Community Link:</strong> ${user.communityLink || 'Will be shared soon'}</p>
        <p><strong>Next Steps:</strong></p>
        <ul>
          <li>Join the community using the link above</li>
          <li>Complete your profile in the community</li>
          <li>Start participating in available surveys</li>
          <li>Earn for each completed survey</li>
        </ul>
        <p>We're excited to have you on board!</p>
        <p>Best regards,<br>The Ethical Research Team</p>
      </div>
    ` : `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #EF4444;">Update on your application</h2>
        <p>Dear ${user.name},</p>
        <p>Thank you for your interest in joining the Ethical Research Platform.</p>
        <p>After careful review, we regret to inform you that we are unable to select you for participation at this time.</p>
        <p>This could be due to various factors including current project requirements, demographic needs, or application volume.</p>
        <p>We encourage you to apply again in the future as new opportunities arise regularly.</p>
        <p>Thank you for your understanding.</p>
        <p>Best regards,<br>The Ethical Research Team</p>
      </div>
    `;

    return this.sendEmail(user.email, subject, html);
  }

  // Research submission email
  async sendResearchSubmissionEmail(researcher, research) {
    const subject = 'Research Project Submitted Successfully';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #4F46E5;">Research Project Submitted</h2>
        <p>Dear ${researcher.name},</p>
        <p>Your research project "<strong>${research.title}</strong>" has been submitted successfully.</p>
        <p><strong>Project Details:</strong></p>
        <ul>
          <li>Topic: ${research.topic}</li>
          <li>Sample Size: ${research.sampleSize}</li>
          <li>Duration: ${research.duration}</li>
          <li>Questions: ${research.numberOfQuestions}</li>
        </ul>
        <p><strong>Next Steps:</strong></p>
        <ul>
          <li>Our team will review your project within 24 hours</li>
          <li>You will receive a call from our team to discuss details</li>
          <li>Once approved, you can proceed with payment</li>
          <li>Participants will be assigned after payment confirmation</li>
        </ul>
        <p>Thank you for choosing Ethical Research Platform!</p>
        <p>Best regards,<br>The Ethical Research Team</p>
      </div>
    `;

    return this.sendEmail(researcher.email, subject, html);
  }

  // Payment confirmation email
  async sendPaymentConfirmation(researcher, payment, research) {
    const subject = 'Payment Received - Research Project';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10B981;">Payment Confirmed!</h2>
        <p>Dear ${researcher.name},</p>
        <p>We have successfully received your payment for the research project "<strong>${research.title}</strong>".</p>
        <p><strong>Payment Details:</strong></p>
        <ul>
          <li>Amount: ₹${payment.amount}</li>
          <li>Payment ID: ${payment.razorpayPaymentId}</li>
          <li>Date: ${new Date(payment.createdAt).toLocaleDateString()}</li>
        </ul>
        <p><strong>Next Steps:</strong></p>
        <ul>
          <li>Your project is now active</li>
          <li>Participants are being assigned</li>
          <li>You can track progress from your dashboard</li>
          <li>You will receive regular updates</li>
        </ul>
        <p>Thank you for your payment!</p>
        <p>Best regards,<br>The Ethical Research Team</p>
      </div>
    `;

    return this.sendEmail(researcher.email, subject, html);
  }

  // OTP email
  async sendOTPEmail(email, otp) {
    const subject = 'Your OTP for Ethical Research Platform';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #4F46E5;">Verification Code</h2>
        <p>Your OTP for verification is:</p>
        <div style="background: #F3F4F6; padding: 20px; text-align: center; margin: 20px 0;">
          <h1 style="color: #4F46E5; margin: 0; letter-spacing: 10px;">${otp}</h1>
        </div>
        <p>This OTP is valid for 10 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
        <p>Best regards,<br>The Ethical Research Team</p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  }
}

module.exports = new EmailService();