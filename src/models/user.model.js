const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    // Basic Information
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      required: true,
      unique: true
    },

    // Authentication
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false
    },

    // ✅ SINGLE ROLE (IMPORTANT FIX)
    role: {
      type: String,
      enum: ['participant', 'researcher', 'admin'],
      required: true
    },

    status: {
      type: String,
      enum: ['pending', 'active', 'suspended', 'rejected'],
      default: 'pending'
    },

    // Participant fields
    occupation: String,
    annualIncome: Number,
    isStudent: {
      type: Boolean,
      default: false
    },

    // Verification
    isEmailVerified: {
      type: Boolean,
      default: false
    },

    isPhoneVerified: {
      type: Boolean,
      default: false
    },

    phoneOTP: String,
    phoneOTPExpires: Date
  },
  { timestamps: true }
);



// 🔐 HASH PASSWORD BEFORE SAVE
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});



// 🔍 COMPARE PASSWORD
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
