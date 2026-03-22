// src/controllers/habitController.js — Habits CRUD + Daily tracking
const dayjs  = require('dayjs');
const prisma = require('../config/db');
const { success, error }  = require('../utils/response');
const { calculateStreak, calculateLevel } = require('../utils/streak');
const gamificationService = require('../services/gamificationService');

// ─────────────────────────────────────────────────────────────
// GET /api/habits?date=YYYY-MM-DD&categoryId=...
// ─────────────────────────────────────────────────────────────
async function getHabits(req, res, next) {
  try {
    const { date, categoryId, includeArchived } = req.query;
    const targetDate = date || dayjs().format('YYYY-MM-DD');
    const userId     = req.user.id;

    const habits = await prisma.habit.findMany({
      where: {
        userId,
        isArchived:  includeArchived === 'true' ? undefined : false,
        ...(categoryId && { categoryId }),
      },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        logs: {
          where: { date: targetDate },
          select: { id: true, status: true, note: true, mood: true, xpEarned: true },
          take: 1,
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    // Shape response: attach today's log status
    const result = habits.map(h => ({
      ...h,
      todayLog:    h.logs[0] || null,
      todayStatus: h.logs[0]?.status || null,
      logs: undefined,
    }));

    return success(res, { habits: result });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// GET /api/habits/:id
// ─────────────────────────────────────────────────────────────
async function getHabitById(req, res, next) {
  try {
    const habit = await prisma.habit.findFirst({
      where:   { id: req.params.id, userId: req.user.id },
      include: { category: true },
    });
    if (!habit) return error(res, 'Habit not found', 404);
    return success(res, { habit });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/habits
// ─────────────────────────────────────────────────────────────
async function createHabit(req, res, next) {
  try {
    const { categoryId, ...rest } = req.body;

    // Verify category belongs to user or is system
    if (categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: categoryId, OR: [{ userId: req.user.id }, { isSystem: true }] },
      });
      if (!cat) return error(res, 'Category not found', 404);
    }

    const count = await prisma.habit.count({ where: { userId: req.user.id } });
    const habit = await prisma.habit.create({
      data: {
        ...rest,
        userId:     req.user.id,
        categoryId: categoryId || null,
        sortOrder:  count,
      },
      include: { category: true },
    });

    return success(res, { habit }, 201);
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// PUT /api/habits/:id
// ─────────────────────────────────────────────────────────────
async function updateHabit(req, res, next) {
  try {
    const existing = await prisma.habit.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!existing) return error(res, 'Habit not found', 404);

    const habit = await prisma.habit.update({
      where: { id: req.params.id },
      data:  req.body,
      include: { category: true },
    });

    return success(res, { habit });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// DELETE /api/habits/:id
// ─────────────────────────────────────────────────────────────
async function deleteHabit(req, res, next) {
  try {
    const { permanent } = req.query;
    const habit = await prisma.habit.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!habit) return error(res, 'Habit not found', 404);

    if (permanent === 'true') {
      await prisma.habit.delete({ where: { id: req.params.id } });
      return success(res, { message: 'Habit permanently deleted' });
    }

    await prisma.habit.update({
      where: { id: req.params.id },
      data:  { isArchived: true, isActive: false },
    });
    return success(res, { message: 'Habit archived' });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// POST /api/habits/:id/check — Mark done or skipped
// ─────────────────────────────────────────────────────────────
async function checkHabit(req, res, next) {
  try {
    const { status, date, note, mood } = req.body;
    const userId  = req.user.id;
    const habitId = req.params.id;

    const habit = await prisma.habit.findFirst({
      where: { id: habitId, userId },
    });
    if (!habit) return error(res, 'Habit not found', 404);

    const xpEarned = status === 'done' ? habit.xpPerCompletion : 0;

    // Upsert — one log per habit per day
    const log = await prisma.habitLog.upsert({
      where:  { habitId_date: { habitId, date } },
      update: { status, note: note || null, mood: mood || null, xpEarned, completedAt: new Date() },
      create: { habitId, userId, status, date, note: note || null, mood: mood || null, xpEarned },
    });

    // Recalculate streak from all done logs
    const doneLogs = await prisma.habitLog.findMany({
      where:   { habitId, status: 'done' },
      select:  { date: true },
      orderBy: { date: 'desc' },
    });
    const doneDates    = doneLogs.map(l => l.date);
    const newStreak    = calculateStreak(doneDates);
    const longestStreak= Math.max(habit.longestStreak, newStreak);
    const totalComps   = await prisma.habitLog.count({ where: { habitId, status: 'done' } });

    await prisma.habit.update({
      where: { id: habitId },
      data:  { currentStreak: newStreak, longestStreak, totalCompletions: totalComps },
    });

    // Award XP to user if done
    let newXP = req.user.xp;
    let newLevel = req.user.level;
    if (xpEarned > 0) {
      const updated = await prisma.user.update({
        where: { id: userId },
        data:  { xp: { increment: xpEarned } },
      });
      newXP    = updated.xp;
      newLevel = calculateLevel(newXP);
      if (newLevel !== updated.level) {
        await prisma.user.update({ where: { id: userId }, data: { level: newLevel } });
      }
    }

    // Check & award badges (async, non-blocking)
    gamificationService.checkAndAwardBadges(userId, {
      streak: newStreak, totalCompletions: totalComps,
      completedAt: new Date(), habitId,
    }).catch(console.error);

    return success(res, {
      log, streak: newStreak, longestStreak,
      xpEarned, newXP, newLevel,
    });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// DELETE /api/habits/:id/check?date=YYYY-MM-DD — Undo check
// ─────────────────────────────────────────────────────────────
async function uncheckHabit(req, res, next) {
  try {
    const { date } = req.query;
    const habitId  = req.params.id;

    const log = await prisma.habitLog.findUnique({
      where: { habitId_date: { habitId, date } },
    });
    if (!log) return error(res, 'No log found for this date', 404);

    if (log.userId !== req.user.id) return error(res, 'Forbidden', 403);

    await prisma.habitLog.delete({ where: { id: log.id } });

    // Recalculate streak after undo
    const doneLogs = await prisma.habitLog.findMany({
      where:   { habitId, status: 'done' },
      select:  { date: true },
      orderBy: { date: 'desc' },
    });
    const newStreak = calculateStreak(doneLogs.map(l => l.date));
    const totalComps = doneLogs.length;

    await prisma.habit.update({
      where: { id: habitId },
      data:  { currentStreak: newStreak, totalCompletions: totalComps },
    });

    // Deduct XP
    if (log.xpEarned > 0) {
      await prisma.user.update({
        where: { id: req.user.id },
        data:  { xp: { decrement: log.xpEarned } },
      });
    }

    return success(res, { message: 'Log removed', streak: newStreak });
  } catch (err) { next(err); }
}

// ─────────────────────────────────────────────────────────────
// GET /api/habits/logs?habitId=...&from=...&to=...
// ─────────────────────────────────────────────────────────────
async function getLogs(req, res, next) {
  try {
    const { habitId, from, to } = req.query;
    const userId    = req.user.id;
    const fromDate  = from || dayjs().subtract(90, 'day').format('YYYY-MM-DD');
    const toDate    = to   || dayjs().format('YYYY-MM-DD');

    const logs = await prisma.habitLog.findMany({
      where: {
        userId,
        ...(habitId && { habitId }),
        date: { gte: fromDate, lte: toDate },
      },
      orderBy: { date: 'desc' },
    });

    return success(res, { logs });
  } catch (err) { next(err); }
}

module.exports = {
  getHabits, getHabitById, createHabit, updateHabit,
  deleteHabit, checkHabit, uncheckHabit, getLogs,
};
