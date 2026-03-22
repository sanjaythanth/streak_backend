// prisma/seed.js — Seeds system categories and badges
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ── System Categories ──────────────────────────
  const categories = [
    { name: 'DSA',          icon: 'D', color: '#7c6dff', isSystem: true, sortOrder: 1 },
    { name: 'Data Science', icon: 'S', color: '#a78bfa', isSystem: true, sortOrder: 2 },
    { name: 'Gym',          icon: 'G', color: '#f59e0b', isSystem: true, sortOrder: 3 },
    { name: 'College',      icon: 'C', color: '#22c55e', isSystem: true, sortOrder: 4 },
    { name: 'Meditation',   icon: 'M', color: '#06b6d4', isSystem: true, sortOrder: 5 },
    { name: 'Reading',      icon: 'R', color: '#ef4444', isSystem: true, sortOrder: 6 },
    { name: 'Nutrition',    icon: 'N', color: '#84cc16', isSystem: true, sortOrder: 7 },
    { name: 'Sleep',        icon: 'Z', color: '#8b5cf6', isSystem: true, sortOrder: 8 },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { id: cat.name.toLowerCase().replace(/\s+/g, '-') },
      update: {},
      create: { id: cat.name.toLowerCase().replace(/\s+/g, '-'), ...cat },
    });
  }

  // ── Badges ──────────────────────────────────────
  const badges = [
    { id: 'badge-first-step',    name: 'First Step',       description: 'Complete your first habit',       icon: '1', color: '#22c55e', conditionType: 'total',   conditionValue: 1,   xpReward: 25   },
    { id: 'badge-week-warrior',  name: 'Week Warrior',     description: 'Achieve a 7-day streak',          icon: '7', color: '#f59e0b', conditionType: 'streak',  conditionValue: 7,   xpReward: 100  },
    { id: 'badge-consistency',   name: 'Consistency King', description: 'Achieve a 30-day streak',         icon: '30',color: '#7c6dff', conditionType: 'streak',  conditionValue: 30,  xpReward: 500  },
    { id: 'badge-century',       name: 'Century Club',     description: 'Complete 100 habits total',       icon: 'C', color: '#06b6d4', conditionType: 'total',   conditionValue: 100, xpReward: 300  },
    { id: 'badge-master',        name: 'Habit Master',     description: 'Complete 365 habits total',       icon: 'M', color: '#ec4899', conditionType: 'total',   conditionValue: 365, xpReward: 1000 },
    { id: 'badge-early-bird',    name: 'Early Bird',       description: 'Complete a habit before 8 AM',    icon: 'E', color: '#f59e0b', conditionType: 'special', conditionValue: 0,   xpReward: 50   },
    { id: 'badge-night-owl',     name: 'Night Owl',        description: 'Complete a habit after 10 PM',    icon: 'N', color: '#8b5cf6', conditionType: 'special', conditionValue: 0,   xpReward: 50   },
    { id: 'badge-perfect-week',  name: 'Perfect Week',     description: 'Complete all habits for 7 days',  icon: 'P', color: '#22c55e', conditionType: 'special', conditionValue: 7,   xpReward: 200  },
    { id: 'badge-comeback',      name: 'Comeback Kid',     description: 'Resume after a 3+ day gap',       icon: 'K', color: '#ef4444', conditionType: 'special', conditionValue: 0,   xpReward: 75   },
  ];

  for (const badge of badges) {
    await prisma.badge.upsert({
      where: { id: badge.id },
      update: {},
      create: badge,
    });
  }

  console.log('✅ Seed complete — categories and badges created');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
