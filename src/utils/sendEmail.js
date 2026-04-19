const nodemailer = require("nodemailer");

// ✅ Gmail transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// ✅ Send OTP function
const sendOTP = async (email, otp) => {
  try {
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: email,
      subject: "Your OTP Code",
      html: `
        <div style="font-family: Arial; padding: 20px;">
          <h2>🔐 OTP Verification</h2>
          <p>Your OTP is:</p>
          <h1 style="letter-spacing: 4px;">${otp}</h1>
          <p>This OTP will expire in <b>5 minutes</b>.</p>
          <hr/>
          <p style="font-size: 12px; color: gray;">
            If you didn’t request this, please ignore this email.
          </p>
        </div>
      `,
    });

    console.log("✅ OTP email sent to:", email);

  } catch (error) {
    console.error("❌ Email send error:", error);
    throw error;
  }
};

module.exports = sendOTP;