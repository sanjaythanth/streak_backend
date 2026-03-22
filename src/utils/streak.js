// src/utils/streak.js — Streak + XP + Level calculations
const dayjs = require('dayjs');

const XP_THRESHOLDS = [0, 100, 250, 500, 900, 1400, 2100, 3000, 4200, 5800, 10000];

/**
 * Calculate current streak from sorted done dates (newest first).
 */
function calculateStreak(doneDates) {
  if (!doneDates.length) return 0;
  const today     = dayjs().format('YYYY-MM-DD');
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
  if (doneDates[0] !== today && doneDates[0] !== yesterday) return 0;

  let streak  = 1;
  let current = dayjs(doneDates[0]);
  for (let i = 1; i < doneDates.length; i++) {
    const prev = dayjs(doneDates[i]);
    if (current.diff(prev, 'day') === 1) { streak++; current = prev; }
    else break;
  }
  return streak;
}

/**
 * Calculate level from total XP.
 */
function calculateLevel(totalXp) {
  let level = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) {
    if (totalXp >= XP_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return level;
}

function xpForNextLevel(level) {
  return XP_THRESHOLDS[level] ?? null;
}

module.exports = { calculateStreak, calculateLevel, xpForNextLevel, XP_THRESHOLDS };
