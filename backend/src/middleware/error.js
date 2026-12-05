const { AppError } = require('../utils/errors');
const env = require('../config/env');

const notFound = (req, res, next) => next(new AppError('NOT_FOUND', 'Endpoint tidak ditemukan'));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details || [] },
    });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Format JSON tidak valid', details: [] },
    });
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: 'Data sudah ada (duplikat)', details: [] },
    });
  }
  console.error(err);
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: env.nodeEnv === 'production' ? 'Terjadi kesalahan pada server' : String(err && err.message),
      details: [],
    },
  });
};

module.exports = { notFound, errorHandler };
