// src/routes/analytics.js
const router = require('express').Router();
const ctrl   = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/weekly',  ctrl.getWeekly);
router.get('/stats',   ctrl.getStats);
router.get('/heatmap', ctrl.getHeatmap);

module.exports = router;
