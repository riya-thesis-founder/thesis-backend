const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const authController = require('../controllers/auth.controller');

// ================= LOGIN =================
router.post(
  '/login',
  [
    body('email').isEmail(),
    body('password').notEmpty()
  ],
  authController.login
);

// ================= OTP REGISTER =================
router.post(
  '/register/send-otp',
  [
    body('name').notEmpty(),
    body('email').isEmail(),
    body('phone').isLength({ min: 10, max: 10 }),
    body('password').isLength({ min: 6 })
  ],
  authController.sendRegisterOTP
);

router.post(
  '/register/verify-otp',
  [
    body('email').isEmail(),
    body('otp').isLength({ min: 6, max: 6 })
  ],
  authController.verifyRegisterOTP
);

// ================= FORGOT PASSWORD =================
router.post(
  '/forgot/send-otp',
  [ body('email').isEmail() ],
  authController.sendForgotOTP
);

router.post(
  '/forgot/reset-password',
  [
    body('email').isEmail(),
    body('newPassword').isLength({ min: 6 }),
    body('otp').isLength({ min: 6, max: 6 })
  ],
  authController.resetPassword
);

module.exports = router;