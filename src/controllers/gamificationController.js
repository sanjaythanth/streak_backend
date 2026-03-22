// src/controllers/gamificationController.js
const prisma = require('../config/db');
const { success } = require('../utils/response');
const { xpForNextLevel, XP_THRESHOLDS } = require('../utils/streak');

// GET /api/gamification
async function getProfile(req, res, next) {
  try {
    const userId = req.user.id;

    const [user, earnedBadges, allBadges] = await Promise.all([
      prisma.user.findUnique({
        where:  { id: userId },
        select: { xp: true, level: true },
      }),
      prisma.userBadge.findMany({
        where:   { userId },
        include: { badge: true },
        orderBy: { earnedAt: 'desc' },
      }),
      prisma.badge.findMany({ where: { isActive: true } }),
    ]);

    const currentLevelXP = XP_THRESHOLDS[user.level - 1] || 0;
    const nextLevelXP    = xpForNextLevel(user.level);
    const progressXP     = user.xp - currentLevelXP;
    const neededXP       = nextLevelXP ? nextLevelXP - currentLevelXP : 0;
    const percent        = neededXP ? Math.min(100, Math.round(progressXP / neededXP * 100)) : 100;

    const earnedIds = earnedBadges.map(ub => ub.badgeId);

    return success(res, {
      level:     user.level,
      totalXp:   user.xp,
      progress:  { currentLevelXP, nextLevelXP, progressXP, neededXP, percent },
      badges: {
        earned: earnedBadges.map(ub => ({ ...ub.badge, earnedAt: ub.earnedAt })),
        locked: allBadges.filter(b => !earnedIds.includes(b.id)),
        count:  earnedBadges.length,
      },
    });
  } catch (err) { next(err); }
}

// GET /api/gamification/leaderboard
async function getLeaderboard(req, res, next) {
  try {
    const users = await prisma.user.findMany({
      orderBy: { xp: 'desc' },
      take: 20,
      select: { id: true, name: true, xp: true, level: true, avatarUrl: true },
    });

    const ranked = users.map((u, i) => ({
      rank:        i + 1,
      displayName: u.id === req.user.id ? u.name : u.name[0] + '***',
      xp:          u.xp,
      level:       u.level,
      isMe:        u.id === req.user.id,
    }));

    return success(res, { leaderboard: ranked });
  } catch (err) { next(err); }
}

module.exports = { getProfile, getLeaderboard };
