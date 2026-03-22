// src/config/email.js — Nodemailer transporter
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST   || 'smtp.gmail.com',
  port:   parseInt(process.env.EMAIL_PORT) || 587,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ── Email Templates ─────────────────────────────────────────

async function sendVerificationEmail(to, name, token) {
  const link = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
  await transporter.sendMail({
    from:    process.env.EMAIL_FROM,
    to,
    subject: `Verify your ${process.env.APP_NAME} account`,
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#0a0a0f;color:#f0f0f8;border-radius:16px">
        <div style="font-family:serif;font-size:24px;font-weight:900;color:#7c6dff;margin-bottom:24px">Streak</div>
        <h1 style="font-size:24px;font-weight:700;margin-bottom:8px">Verify your email, ${name}</h1>
        <p style="color:#6e6e85;margin-bottom:28px;line-height:1.6">Click the button below to verify your email address and unlock all features.</p>
        <a href="${link}" style="display:inline-block;padding:14px 28px;background:#7c6dff;color:white;border-radius:12px;font-weight:600;text-decoration:none;margin-bottom:24px">Verify Email</a>
        <p style="color:#3a3a52;font-size:12px">Link expires in 24 hours. If you didn't sign up, ignore this email.</p>
      </div>`,
  });
}

async function sendPasswordResetEmail(to, name, token) {
  const link = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
  await transporter.sendMail({
    from:    process.env.EMAIL_FROM,
    to,
    subject: `Reset your ${process.env.APP_NAME} password`,
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#0a0a0f;color:#f0f0f8;border-radius:16px">
        <div style="font-family:serif;font-size:24px;font-weight:900;color:#7c6dff;margin-bottom:24px">Streak</div>
        <h1 style="font-size:24px;font-weight:700;margin-bottom:8px">Password reset, ${name}</h1>
        <p style="color:#6e6e85;margin-bottom:28px;line-height:1.6">We received a request to reset your password. Click below to set a new one.</p>
        <a href="${link}" style="display:inline-block;padding:14px 28px;background:#7c6dff;color:white;border-radius:12px;font-weight:600;text-decoration:none;margin-bottom:24px">Reset Password</a>
        <p style="color:#3a3a52;font-size:12px">Expires in 1 hour. Didn't request this? You can safely ignore it.</p>
      </div>`,
  });
}

module.exports = { transporter, sendVerificationEmail, sendPasswordResetEmail };
