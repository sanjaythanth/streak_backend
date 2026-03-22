// src/controllers/authController.js — Authentication Controller
const bcrypt        = require('bcryptjs');
const crypto        = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const prisma        = require('../config/db');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { calculateLevel } = require('../utils/streak');
const { success, error }  = require('../utils/response');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../config/email');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ── Helper: build user payload ─────────────────────────────
function userPayload(user) {
  return {
    id:            user.id,
    name:          user.name,
    email:         user.email,
    avatarUrl:     user.avatarUrl,
    emailVerified: user.emailVerified,
    xp:            user.xp,
    level:         user.level,
    authProvider:  user.authProvider,
  };
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    // Check for existing user
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return error(res, 'Email already registered', 409);

    const passwordHash        = await bcrypt.hash(password, 12);
    const verificationToken   = crypto.randomBytes(32).toString('hex');

    const user = await prisma.user.create({
      data: {
        name, email,
        password:          passwordHash,
        verificationToken,
        authProvider:      'email',
      },
    });

    // Send verification email asynchronously
    sendVerificationEmail(email, name, verificationToken).catch(console.error);

    const accessToken  = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    return success(res, {
      message: 'Account created! Please verify your email.',
      token:   accessToken, refreshToken,
      user:    userPayload(user),
    }, 201);
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return error(res, 'Invalid email or password', 401);

    if (user.authProvider === 'google' && !user.password) {
      return error(res, 'This account uses Google sign-in', 400);
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return error(res, 'Invalid email or password', 401);

    await prisma.user.update({
      where: { id: user.id },
      data:  { lastLoginAt: new Date() },
    });

    const accessToken  = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    return success(res, {
      token: accessToken, refreshToken,
      user:  userPayload(user),
    });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/refresh
// ─────────────────────────────────────────────────────────────
async function refreshToken(req, res, next) {
  try {
    const { refreshToken: rt } = req.body;
    if (!rt) return error(res, 'Refresh token required', 400);

    const payload = verifyRefreshToken(rt);
    const user    = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user)    return error(res, 'User not found', 401);

    const accessToken = signAccessToken(user.id);
    return success(res, { token: accessToken });
  } catch (err) {
    if (err.name === 'TokenExpiredError') return error(res, 'Refresh token expired — please log in again', 401);
    next(err);
  }
}

// ─────────────────────────────────────────────────────────────
// GET /api/auth/verify-email?token=...
// ─────────────────────────────────────────────────────────────
async function verifyEmail(req, res, next) {
  try {
    const { token } = req.query;
    const user = await prisma.user.findFirst({
      where: { verificationToken: token },
    });
    if (!user) return error(res, 'Invalid or expired verification token', 400);

    await prisma.user.update({
      where: { id: user.id },
      data:  { emailVerified: true, verificationToken: null },
    });

    return success(res, { message: 'Email verified! You can now use all features.' });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/forgot
// ─────────────────────────────────────────────────────────────
async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    // Always return success to prevent email enumeration
    if (!user) return success(res, { message: 'If that email exists, a reset link has been sent.' });

    const resetToken  = crypto.randomBytes(32).toString('hex');
    const expiry      = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.user.update({
      where: { id: user.id },
      data:  { resetToken, resetTokenExpiry: expiry },
    });

    await sendPasswordResetEmail(email, user.name, resetToken);

    return success(res, { message: 'If that email exists, a reset link has been sent.' });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/reset
// ─────────────────────────────────────────────────────────────
async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;

    const user = await prisma.user.findFirst({
      where: {
        resetToken:       token,
        resetTokenExpiry: { gt: new Date() },
      },
    });
    if (!user) return error(res, 'Invalid or expired reset token', 400);

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data:  {
        password:         passwordHash,
        resetToken:       null,
        resetTokenExpiry: null,
      },
    });

    return success(res, { message: 'Password reset successfully. Please log in.' });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/google — Google OAuth (ID token from client)
// ─────────────────────────────────────────────────────────────
async function googleLogin(req, res, next) {
  try {
    const { idToken } = req.body;

    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload  = ticket.getPayload();
    const googleId = payload.sub;
    const email    = payload.email;
    const name     = payload.name;
    const avatar   = payload.picture;

    // Check if user exists
    let user = await prisma.user.findFirst({
      where: { OR: [{ googleId }, { email }] },
    });

    if (user) {
      // Link Google if registered via email
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data:  { googleId, authProvider: 'google', emailVerified: true, avatarUrl: avatar },
        });
      }
      await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    } else {
      // Create new user from Google
      user = await prisma.user.create({
        data: {
          name, email, googleId,
          avatarUrl:     avatar,
          authProvider:  'google',
          emailVerified: true,
          lastLoginAt:   new Date(),
        },
      });
    }

    const accessToken  = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    return success(res, {
      token: accessToken, refreshToken,
      user:  userPayload(user),
    });
  } catch (err) { next(err); }
}

module.exports = {
  register, login, refreshToken, verifyEmail,
  forgotPassword, resetPassword, googleLogin,
};
