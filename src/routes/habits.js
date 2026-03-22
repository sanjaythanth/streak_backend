// src/routes/habits.js
const router = require('express').Router();
const ctrl   = require('../controllers/habitController');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');

router.use(protect);

router.get ('/',          ctrl.getHabits);
router.post('/',          validate(schemas.createHabit), ctrl.createHabit);
router.get ('/logs',      ctrl.getLogs);
router.get ('/:id',       ctrl.getHabitById);
router.put ('/:id',       validate(schemas.updateHabit), ctrl.updateHabit);
router.delete('/:id',     ctrl.deleteHabit);
router.post('/:id/check', validate(schemas.checkHabit),  ctrl.checkHabit);
router.delete('/:id/check', ctrl.uncheckHabit);

module.exports = router;
