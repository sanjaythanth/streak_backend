// src/middleware/auth.js — JWT Authentication Middleware
const { verifyAccessToken } = require('../utils/jwt');
const { error }             = require('../utils/response');
const prisma                = require('../config/db');

/**
 * Protect route — requires valid Bearer JWT.
 * Attaches req.user to the request.
 */
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return error(res, 'Unauthorized — no token provided', 401);
    }

    const token   = header.split(' ')[1];
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where:  { id: payload.sub },
      select: {
        id: true, name: true, email: true,
        xp: true, level: true, avatarUrl: true,
        emailVerified: true, authProvider: true,
      },
    });

    if (!user) return error(res, 'Unauthorized — user not found', 401);

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')  return error(res, 'Token expired', 401);
    if (err.name === 'JsonWebTokenError') return error(res, 'Invalid token', 401);
    next(err);
  }
}

module.exports = { protect };
