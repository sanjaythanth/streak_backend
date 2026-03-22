// src/routes/gamification.js
const router = require('express').Router();
const ctrl   = require('../controllers/gamificationController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/',            ctrl.getProfile);
router.get('/leaderboard', ctrl.getLeaderboard);

module.exports = router;

// ─────────────────────────────────────────────────────────────

// src/routes/export.js
const exportRouter = require('express').Router();
const expCtrl = require('../controllers/exportController');
const { protect: protectExport } = require('../middleware/auth');

exportRouter.use(protectExport);
exportRouter.get('/csv', expCtrl.exportCSV);

module.exports = exportRouter;
