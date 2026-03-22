// src/controllers/userController.js — User profile management
const prisma = require('../config/db');
const { success, error } = require('../utils/response');
const { calculateLevel, xpForNextLevel, XP_THRESHOLDS } = require('../utils/streak');

// ─────────────────────────────────────────────────────────────
// GET /api/user/me
// ─────────────────────────────────────────────────────────────
async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true, name: true, email: true, avatarUrl: true,
        emailVerified: true, authProvider: true, xp: true, level: true,
        theme: true, notificationsOn: true, createdAt: true, lastLoginAt: true,
        _count: { select: { habits: true, userBadges: true } },
      },
    });
    if (!user) return error(res, 'User not found', 404);

    const currentLevelXP = XP_THRESHOLDS[user.level - 1] || 0;
    const nextLevelXP    = xpForNextLevel(user.level);
    const progressXP     = user.xp - currentLevelXP;
    const neededXP       = nextLevelXP ? nextLevelXP - currentLevelXP : 0;

    return success(res, {
      user: {
        ...user,
        habitCount:   user._count.habits,
        badgeCount:   user._count.userBadges,
        levelProgress: {
          currentXP:  user.xp,
          currentLevelXP,
          nextLevelXP,
          progressXP,
          neededXP,
          percent: neededXP ? Math.min(100, Math.round(progressXP / neededXP * 100)) : 100,
        },
        _count: undefined,
      },
    });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// PUT /api/user/update
// ─────────────────────────────────────────────────────────────
async function updateProfile(req, res, next) {
  try {
    const { name, theme, notificationsOn, pushToken } = req.body;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(name            !== undefined && { name }),
        ...(theme           !== undefined && { theme }),
        ...(notificationsOn !== undefined && { notificationsOn }),
        ...(pushToken       !== undefined && { pushToken }),
      },
      select: {
        id: true, name: true, email: true, theme: true, notificationsOn: true,
      },
    });

    return success(res, { user });
  } catch (err) { next(err); }
}

module.exports = { getMe, updateProfile };
