const twilio = require('twilio');
const crypto = require('crypto');

class OTPService {
  constructor() {
    // Initialize Twilio client if credentials exist
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.twilioClient = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
    }
  }

  // Generate random OTP
  generateOTP(length = 6) {
    const digits = '0123456789';
    let otp = '';
    for (let i = 0; i < length; i++) {
      otp += digits[Math.floor(Math.random() * digits.length)];
    }
    return otp;
  }

  // Send OTP via SMS using Twilio
  async sendOTPviaSMS(phoneNumber, otp) {
    try {
      // If Twilio is not configured, log for development
      if (!this.twilioClient) {
        console.log(`[DEV] OTP for ${phoneNumber}: ${otp}`);
        return { success: true, method: 'console_log' };
      }

      const message = await this.twilioClient.messages.create({
        body: `Your Ethical Research Platform verification code is: ${otp}. Valid for 10 minutes.`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: phoneNumber
      });

      console.log(`OTP sent via SMS to ${phoneNumber}: ${message.sid}`);
      return { success: true, messageId: message.sid, method: 'sms' };
    } catch (error) {
      console.error('Error sending SMS OTP:', error);
      throw new Error('Failed to send SMS OTP');
    }
  }

  // Send OTP via Email
  async sendOTPviaEmail(email, otp) {
    try {
      const emailService = require('./emailService');
      await emailService.sendOTPEmail(email, otp);
      return { success: true, method: 'email' };
    } catch (error) {
      console.error('Error sending email OTP:', error);
      throw new Error('Failed to send email OTP');
    }
  }

  // Send OTP via both SMS and Email
  async sendOTP(phoneNumber, email, otp) {
    const results = {
      sms: null,
      email: null,
      otp: otp
    };

    try {
      // Send SMS OTP
      if (phoneNumber) {
        results.sms = await this.sendOTPviaSMS(phoneNumber, otp);
      }

      // Send Email OTP
      if (email) {
        results.email = await this.sendOTPviaEmail(email, otp);
      }

      return results;
    } catch (error) {
      console.error('Error in sendOTP:', error);
      // Return partial success if at least one method worked
      if (results.sms?.success || results.email?.success) {
        return results;
      }
      throw error;
    }
  }

  // Verify OTP
  verifyOTP(storedOTP, storedExpiry, enteredOTP) {
    if (!storedOTP || !storedExpiry) {
      return { success: false, message: 'OTP not found or expired' };
    }

    // Check if OTP has expired
    if (new Date() > storedExpiry) {
      return { success: false, message: 'OTP has expired' };
    }

    // Verify OTP
    if (storedOTP !== enteredOTP) {
      return { success: false, message: 'Invalid OTP' };
    }

    return { success: true, message: 'OTP verified successfully' };
  }

  // Generate OTP expiry time (10 minutes from now)
  generateOTPExpiry() {
    const expiry = new Date();
    expiry.setMinutes(expiry.getMinutes() + 10);
    return expiry;
  }
}

module.exports = new OTPService();