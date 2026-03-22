// src/controllers/categoryController.js
const prisma = require('../config/db');
const { success, error } = require('../utils/response');

// GET /api/categories
async function getCategories(req, res, next) {
  try {
    const cats = await prisma.category.findMany({
      where: {
        OR: [{ isSystem: true }, { userId: req.user.id }],
      },
      orderBy: [{ isSystem: 'desc' }, { sortOrder: 'asc' }],
    });
    return success(res, { categories: cats });
  } catch (err) { next(err); }
}

// POST /api/categories
async function createCategory(req, res, next) {
  try {
    const { name, icon, color } = req.body;
    const cat = await prisma.category.create({
      data: { name, icon, color, userId: req.user.id },
    });
    return success(res, { category: cat }, 201);
  } catch (err) { next(err); }
}

// DELETE /api/categories/:id
async function deleteCategory(req, res, next) {
  try {
    const cat = await prisma.category.findFirst({
      where: { id: req.params.id, userId: req.user.id, isSystem: false },
    });
    if (!cat) return error(res, 'Category not found or cannot delete system category', 404);

    await prisma.category.delete({ where: { id: req.params.id } });
    return success(res, { message: 'Category deleted' });
  } catch (err) { next(err); }
}

module.exports = { getCategories, createCategory, deleteCategory };
