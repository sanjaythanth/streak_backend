// src/middleware/validate.js — Joi validation middleware
const Joi  = require('joi');
const { error } = require('../utils/response');

/**
 * Factory: returns middleware that validates req.body against schema.
 */
function validate(schema) {
  return (req, res, next) => {
    const { error: err, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (err) {
      const details = err.details.map(d => d.message);
      return error(res, 'Validation failed', 400, details);
    }
    req.body = value;
    next();
  };
}

// ── Schemas ────────────────────────────────────────────────

const schemas = {
  register: Joi.object({
    name:     Joi.string().min(2).max(80).required(),
    email:    Joi.string().email().required(),
    password: Joi.string().min(8).max(128).required(),
  }),

  login: Joi.object({
    email:    Joi.string().email().required(),
    password: Joi.string().required(),
  }),

  forgotPassword: Joi.object({
    email: Joi.string().email().required(),
  }),

  resetPassword: Joi.object({
    token:    Joi.string().required(),
    password: Joi.string().min(8).max(128).required(),
  }),

  googleLogin: Joi.object({
    idToken: Joi.string().required(),
  }),

  updateProfile: Joi.object({
    name:            Joi.string().min(2).max(80),
    theme:           Joi.string().valid('dark', 'light', 'system'),
    notificationsOn: Joi.boolean(),
    pushToken:       Joi.string().allow(null, ''),
  }),

  createHabit: Joi.object({
    name:            Joi.string().min(1).max(120).required(),
    description:     Joi.string().max(500).allow('', null),
    categoryId:      Joi.string().uuid().allow(null),
    icon:            Joi.string().max(10).default('A'),
    color:           Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).default('#7c6dff'),
    priority:        Joi.string().valid('low', 'medium', 'high').default('medium'),
    frequency:       Joi.string().valid('daily', 'weekly', 'custom').default('daily'),
    frequencyDays:   Joi.array().items(Joi.number().min(1).max(7)).default([1,2,3,4,5,6,7]),
    reminderTime:    Joi.string().pattern(/^\d{2}:\d{2}$/).allow(null),
    reminderEnabled: Joi.boolean().default(false),
    targetDays:      Joi.number().integer().min(0).default(0),
    xpPerCompletion: Joi.number().integer().min(1).max(100).default(10),
  }),

  updateHabit: Joi.object({
    name:            Joi.string().min(1).max(120),
    description:     Joi.string().max(500).allow('', null),
    categoryId:      Joi.string().uuid().allow(null),
    icon:            Joi.string().max(10),
    color:           Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/),
    priority:        Joi.string().valid('low', 'medium', 'high'),
    frequency:       Joi.string().valid('daily', 'weekly', 'custom'),
    frequencyDays:   Joi.array().items(Joi.number().min(1).max(7)),
    reminderTime:    Joi.string().pattern(/^\d{2}:\d{2}$/).allow(null),
    reminderEnabled: Joi.boolean(),
    targetDays:      Joi.number().integer().min(0),
    xpPerCompletion: Joi.number().integer().min(1).max(100),
    isActive:        Joi.boolean(),
    sortOrder:       Joi.number().integer(),
  }),

  checkHabit: Joi.object({
    status: Joi.string().valid('done', 'skipped').required(),
    date:   Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    note:   Joi.string().max(500).allow('', null),
    mood:   Joi.number().integer().min(1).max(5).allow(null),
  }),

  createCategory: Joi.object({
    name:  Joi.string().min(1).max(60).required(),
    icon:  Joi.string().max(10).default('A'),
    color: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).default('#7c6dff'),
  }),
};

module.exports = { validate, schemas };
