// src/routes/user.js
const router = require('express').Router();
const ctrl   = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');

router.use(protect);
router.get ('/me',     ctrl.getMe);
router.put ('/update', validate(schemas.updateProfile), ctrl.updateProfile);

module.exports = router;
