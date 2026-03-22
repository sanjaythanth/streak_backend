// src/utils/response.js — Standardised API responses
function success(res, data, statusCode = 200) {
  return res.status(statusCode).json({ success: true, ...data });
}

function error(res, message, statusCode = 400, details = null) {
  const body = { success: false, error: message };
  if (details) body.details = details;
  return res.status(statusCode).json(body);
}

module.exports = { success, error };

// ─────────────────────────────────────────────────────────────
// src/utils/streak.js — Streak calculation logic
// ─────────────────────────────────────────────────────────────
const dayjs = require('dayjs');

/**
 * Calculate current streak from sorted log dates (newest first).
 * @param {string[]} doneDates — array of "YYYY-MM-DD" strings, newest first
 * @returns {number} current streak
 */
function calculateStreak(doneDates) {
  if (!doneDates.length) return 0;

  const today     = dayjs().format('YYYY-MM-DD');
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');

  // Streak must be anchored to today or yesterday
  if (doneDates[0] !== today && doneDates[0] !== yesterday) return 0;

  let streak  = 1;
  let current = dayjs(doneDates[0]);

  for (let i = 1; i < doneDates.length; i++) {
    const prev = dayjs(doneDates[i]);
    if (current.diff(prev, 'day') === 1) {
      streak++;
      current = prev;
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Calculate level from total XP using progressive thresholds.
 */
const XP_THRESHOLDS = [0, 100, 250, 500, 900, 1400, 2100, 3000, 4200, 5800, 10000];

function calculateLevel(totalXp) {
  let level = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) {
    if (totalXp >= XP_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return level;
}

function xpForNextLevel(currentLevel) {
  return XP_THRESHOLDS[currentLevel] ?? null;
}

module.exports = { calculateStreak, calculateLevel, xpForNextLevel, XP_THRESHOLDS };
