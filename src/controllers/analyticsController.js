// src/controllers/analyticsController.js — Analytics & Stats
const dayjs  = require('dayjs');
const prisma = require('../config/db');
const { success } = require('../utils/response');

// ─────────────────────────────────────────────────────────────
// GET /api/analytics/weekly — Last 7 days completion data
// ─────────────────────────────────────────────────────────────
async function getWeekly(req, res, next) {
  try {
    const userId  = req.user.id;
    const today   = dayjs().format('YYYY-MM-DD');
    const weekAgo = dayjs().subtract(6, 'day').format('YYYY-MM-DD');

    const logs = await prisma.habitLog.findMany({
      where:   { userId, date: { gte: weekAgo, lte: today } },
      select:  { date: true, status: true },
      orderBy: { date: 'asc' },
    });

    // Group by date
    const byDate = {};
    for (let i = 6; i >= 0; i--) {
      const d = dayjs().subtract(i, 'day').format('YYYY-MM-DD');
      byDate[d] = { date: d, done: 0, skipped: 0, total: 0, rate: 0 };
    }
    logs.forEach(l => {
      if (!byDate[l.date]) return;
      byDate[l.date].total++;
      if (l.status === 'done')    byDate[l.date].done++;
      if (l.status === 'skipped') byDate[l.date].skipped++;
    });

    // Get active habit count per day to compute rate
    const habitCount = await prisma.habit.count({ where: { userId, isArchived: false } });
    const daily = Object.values(byDate).map(d => ({
      ...d,
      rate: habitCount > 0 ? Math.round(d.done / habitCount * 100) : 0,
    }));

    return success(res, { daily, habitCount });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// GET /api/analytics/stats — Overall stats
// ─────────────────────────────────────────────────────────────
async function getStats(req, res, next) {
  try {
    const userId = req.user.id;
    const today  = dayjs().format('YYYY-MM-DD');

    // Today summary
    const [todayLogs, habits, user] = await Promise.all([
      prisma.habitLog.findMany({
        where:  { userId, date: today },
        select: { status: true },
      }),
      prisma.habit.findMany({
        where:  { userId, isArchived: false },
        select: { id: true, currentStreak: true, longestStreak: true, totalCompletions: true },
      }),
      prisma.user.findUnique({
        where:  { id: userId },
        select: { xp: true, level: true },
      }),
    ]);

    const totalHabits  = habits.length;
    const doneToday    = todayLogs.filter(l => l.status === 'done').length;
    const skippedToday = todayLogs.filter(l => l.status === 'skipped').length;
    const todayRate    = totalHabits > 0 ? Math.round(doneToday / totalHabits * 100) : 0;
    const topStreak    = habits.reduce((max, h) => Math.max(max, h.currentStreak), 0);
    const bestStreak   = habits.reduce((max, h) => Math.max(max, h.longestStreak), 0);
    const totalDone    = habits.reduce((sum, h) => sum + h.totalCompletions, 0);

    // 30-day rate
    const d30       = dayjs().subtract(29, 'day').format('YYYY-MM-DD');
    const logsMonth = await prisma.habitLog.count({ where: { userId, date: { gte: d30 }, status: 'done' } });
    const possibleMonth = totalHabits * 30;
    const monthlyRate   = possibleMonth > 0 ? Math.round(logsMonth / possibleMonth * 100) : 0;

    return success(res, {
      today: { total: totalHabits, done: doneToday, skipped: skippedToday, rate: todayRate },
      streaks: { current: topStreak, best: bestStreak },
      totals: { completions: totalDone, monthlyRate },
      user: { xp: user.xp, level: user.level },
    });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// GET /api/analytics/heatmap?year=2025
// ─────────────────────────────────────────────────────────────
async function getHeatmap(req, res, next) {
  try {
    const userId = req.user.id;
    const year   = req.query.year || dayjs().year();
    const from   = `${year}-01-01`;
    const to     = `${year}-12-31`;

    const logs = await prisma.habitLog.groupBy({
      by:     ['date'],
      where:  { userId, status: 'done', date: { gte: from, lte: to } },
      _count: { _all: true },
      orderBy:{ date: 'asc' },
    });

    const heatmap = logs.map(l => ({ date: l.date, count: l._count._all }));
    return success(res, { heatmap });
  } catch (err) { next(err); }
}

module.exports = { getWeekly, getStats, getHeatmap };
