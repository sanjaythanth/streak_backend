// src/services/gamificationService.js — XP, Levels, Badges
const dayjs  = require('dayjs');
const prisma = require('../config/db');
const { calculateLevel } = require('../utils/streak');

/**
 * Check and award any newly unlocked badges.
 * Called after every habit completion — runs async, never blocks response.
 */
async function checkAndAwardBadges(userId, { streak, totalCompletions, completedAt, habitId }) {
  try {
    // Get all badges user doesn't yet have
    const earned = await prisma.userBadge.findMany({
      where:  { userId },
      select: { badgeId: true },
    });
    const earnedIds = earned.map(b => b.badgeId);

    const allBadges = await prisma.badge.findMany({
      where: { isActive: true, id: { notIn: earnedIds } },
    });

    for (const badge of allBadges) {
      let unlock = false;

      switch (badge.conditionType) {
        case 'streak':
          unlock = streak >= badge.conditionValue;
          break;
        case 'total':
          unlock = totalCompletions >= badge.conditionValue;
          break;
        case 'special':
          unlock = await checkSpecialBadge(badge, userId, completedAt, habitId);
          break;
      }

      if (unlock) await grantBadge(userId, badge);
    }
  } catch (err) {
    console.error('Badge check error:', err.message);
  }
}

async function checkSpecialBadge(badge, userId, completedAt, habitId) {
  const hour = dayjs(completedAt).hour();

  switch (badge.name) {
    case 'Early Bird':
      return hour < 8;
    case 'Night Owl':
      return hour >= 22;
    case 'Perfect Week': {
      const weekAgo     = dayjs().subtract(6, 'day').format('YYYY-MM-DD');
      const today       = dayjs().format('YYYY-MM-DD');
      const habitCount  = await prisma.habit.count({ where: { userId, isArchived: false } });
      if (!habitCount) return false;
      // Check each of last 7 days had 100% completion
      const logs = await prisma.habitLog.groupBy({
        by:     ['date'],
        where:  { userId, status: 'done', date: { gte: weekAgo, lte: today } },
        _count: { _all: true },
      });
      return logs.filter(l => l._count._all >= habitCount).length >= 7;
    }
    case 'Comeback Kid': {
      // Completed after 3+ day gap
      const prev = await prisma.habitLog.findFirst({
        where:   { habitId, status: 'done', date: { lt: dayjs(completedAt).format('YYYY-MM-DD') } },
        orderBy: { date: 'desc' },
      });
      if (!prev) return false;
      const gap = dayjs(completedAt).diff(dayjs(prev.date), 'day');
      return gap >= 3;
    }
    default:
      return false;
  }
}

async function grantBadge(userId, badge) {
  try {
    await prisma.userBadge.create({ data: { userId, badgeId: badge.id } });
    // Award badge XP
    await prisma.user.update({
      where: { id: userId },
      data:  { xp: { increment: badge.xpReward } },
    });
    console.log(`🏆 Badge "${badge.name}" awarded to user ${userId}`);
  } catch (err) {
    if (err.code !== 'P2002') console.error('Grant badge error:', err.message);
  }
}

module.exports = { checkAndAwardBadges };
