// src/controllers/exportController.js — CSV Export
const dayjs  = require('dayjs');
const prisma = require('../config/db');
const { Parser } = require('json2csv');
const { error }  = require('../utils/response');

// GET /api/export/csv
async function exportCSV(req, res, next) {
  try {
    const userId = req.user.id;
    const from   = req.query.from || dayjs().subtract(30, 'day').format('YYYY-MM-DD');
    const to     = req.query.to   || dayjs().format('YYYY-MM-DD');

    const logs = await prisma.habitLog.findMany({
      where:   { userId, date: { gte: from, lte: to } },
      include: { habit: { select: { name: true, color: true, priority: true } } },
      orderBy: [{ date: 'desc' }, { completedAt: 'desc' }],
    });

    const habits = await prisma.habit.findMany({
      where:  { userId, isArchived: false },
      select: {
        name: true, currentStreak: true, longestStreak: true,
        totalCompletions: true, priority: true,
      },
    });

    const fields = [
      'habit_name', 'date', 'status', 'note', 'mood',
      'xp_earned', 'priority', 'completed_at',
    ];

    const data = logs.map(l => ({
      habit_name:   l.habit.name,
      date:         l.date,
      status:       l.status,
      note:         l.note || '',
      mood:         l.mood || '',
      xp_earned:    l.xpEarned,
      priority:     l.habit.priority,
      completed_at: dayjs(l.completedAt).format('YYYY-MM-DD HH:mm:ss'),
    }));

    const parser = new Parser({ fields });
    const csv    = parser.parse(data);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition',
      `attachment; filename="streak-habits-${from}-to-${to}.csv"`);
    res.send(csv);
  } catch (err) { next(err); }
}

module.exports = { exportCSV };
