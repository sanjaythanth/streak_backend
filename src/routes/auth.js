// src/routes/auth.js
const router = require('express').Router();
const ctrl   = require('../controllers/authController');
const { validate, schemas } = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.post('/register',      validate(schemas.register),       ctrl.register);
router.post('/login',         validate(schemas.login),          ctrl.login);
router.post('/refresh',       ctrl.refreshToken);
router.get ('/verify-email',  ctrl.verifyEmail);
router.post('/forgot',        validate(schemas.forgotPassword), ctrl.forgotPassword);
router.post('/reset',         validate(schemas.resetPassword),  ctrl.resetPassword);
router.post('/google',        validate(schemas.googleLogin),    ctrl.googleLogin);

module.exports = router;
