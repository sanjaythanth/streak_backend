// src/routes/categories.js
const router = require('express').Router();
const ctrl   = require('../controllers/categoryController');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');

router.use(protect);
router.get ('/',    ctrl.getCategories);
router.post('/',    validate(schemas.createCategory), ctrl.createCategory);
router.delete('/:id', ctrl.deleteCategory);

module.exports = router;
