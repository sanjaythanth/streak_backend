// src/middleware/errorHandler.js — Global error handler
function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ERROR:`, err.message);

  // Prisma specific errors
  if (err.code === 'P2002') {
    return res.status(409).json({ success: false, error: 'Resource already exists' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ success: false, error: 'Resource not found' });
  }
  if (err.code === 'P2003') {
    return res.status(400).json({ success: false, error: 'Invalid reference' });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, error: 'Invalid token' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, error: 'Token expired' });
  }

  const status  = err.statusCode || err.status || 500;
  const message = status >= 500 && process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : err.message;

  res.status(status).json({ success: false, error: message });
}

module.exports = { errorHandler };
