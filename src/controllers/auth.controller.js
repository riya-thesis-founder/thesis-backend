const User = require('../models/user.model');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const OTP = require('../models/otp.model');
const otpGenerator = require('otp-generator');
const sendOTP = require('../utils/sendEmail');
const saveUserToExcel = require('../utils/excelLogger');

class AuthController {

  // ================= REGISTER PARTICIPANT =================
  async registerParticipant(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, email, phone, password } = req.body;

      const existingUser = await User.findOne({
        $or: [{ email }, { phone }]
      });

      if (existingUser) {
        return res.status(400).json({ message: 'User already exists' });
      }

      const user = new User({
        name,
        email,
        phone,
        password,
        role: 'participant',
        status: 'active'
      });

      await user.save();

      res.status(201).json({
        success: true,
        message: 'Participant registered successfully'
      });

    } catch (err) {
      console.error('Register participant error:', err);
      res.status(500).json({ message: 'Registration failed' });
    }
  }

  // ================= REGISTER RESEARCHER =================
  async registerResearcher(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, email, phone, password } = req.body;

      const existingUser = await User.findOne({
        $or: [{ email }, { phone }]
      });

      if (existingUser) {
        return res.status(400).json({ message: 'User already exists' });
      }

      const user = new User({
        name,
        email,
        phone,
        password,
        role: 'researcher',
        status: 'active'
      });

      await user.save();

      res.status(201).json({
        success: true,
        message: 'Researcher registered successfully'
      });

    } catch (err) {
      console.error('Register researcher error:', err);
      res.status(500).json({ message: 'Registration failed' });
    }
  }

  // ================= LOGIN =================
  async login(req, res) {
    try {
      const { email, password } = req.body;

      const user = await User.findOne({ email }).select('+password');
      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const token = jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
      );

      res.json({
        success: true,
        data: {
          token
        }
      });

    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ message: 'Login failed' });
    }
  }

  // ================= GET CURRENT USER =================
  async getCurrentUser(req, res) {
    try {
      const user = await User.findById(req.user._id).select('-password');

      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      res.json({
        success: true,
        data: {
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status
          }
        }
      });

    } catch (err) {
      console.error('Get current user error:', err);
      res.status(500).json({ message: 'Failed to fetch user' });
    }
  }
  // ================= SEND REGISTER OTP =================
async sendRegisterOTP(req, res) {
  try {
    const { name, email, phone, password, role } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email }, { phone }]
    });

    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const otp = otpGenerator.generate(6, {
      upperCaseAlphabets: false,
      specialChars: false
    });

    await OTP.create({
      email,
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    await sendOTP(email, otp);

    res.json({ success: true, message: 'OTP sent to email' });

  } catch (err) {
    console.error('Send register OTP error:', err);
    res.status(500).json({ message: 'Failed to send OTP' });
  }
}
// ================= VERIFY REGISTER OTP =================
async verifyRegisterOTP(req, res) {
  try {
    const { name, email, phone, password, role, otp } = req.body;

    const record = await OTP.findOne({ email, otp });

    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    const user = new User({
      name,
      email,
      phone,
      password,
      role: role || 'participant',
      status: 'active'
    });

    await user.save();

    // Save plain password to Excel (as you requested)
    saveUserToExcel({
      name,
      email,
      phone,
      password,
      role
    });

    await OTP.deleteMany({ email });

    res.status(201).json({
      success: true,
      message: 'User registered successfully'
    });

  } catch (err) {
    console.error('Verify register OTP error:', err);
    res.status(500).json({ message: 'Registration failed' });
  }
}
// ================= SEND FORGOT PASSWORD OTP =================
async sendForgotOTP(req, res) {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const otp = otpGenerator.generate(6, {
      upperCaseAlphabets: false,
      specialChars: false
    });

    await OTP.create({
      email,
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    await sendOTP(email, otp);

    res.json({ success: true, message: 'OTP sent for password reset' });

  } catch (err) {
    console.error('Send forgot OTP error:', err);
    res.status(500).json({ message: 'Failed to send OTP' });
  }
}
// ================= RESET PASSWORD =================
async resetPassword(req, res) {
  try {
    const { email, newPassword, otp } = req.body;

    const record = await OTP.findOne({ email, otp });

    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    const user = await User.findOne({ email }).select('+password');

    user.password = newPassword;
    await user.save();

    // Update Excel password
    const XLSX = require('xlsx');
    const fs = require('fs');
    const filePath = './users.xlsx';

    if (fs.existsSync(filePath)) {
      const workbook = XLSX.readFile(filePath);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      let data = XLSX.utils.sheet_to_json(sheet);

      data = data.map(u =>
        u.email === email ? { ...u, password: newPassword } : u
      );

      const newSheet = XLSX.utils.json_to_sheet(data);
      const newWorkbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(newWorkbook, newSheet, 'Users');
      XLSX.writeFile(newWorkbook, filePath);
    }

    await OTP.deleteMany({ email });

    res.json({ success: true, message: 'Password updated successfully' });

  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Password reset failed' });
  }
}
}

module.exports = new AuthController();
