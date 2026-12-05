const jwt = require('jsonwebtoken');
const env = require('../config/env');
const pool = require('../db/pool');
const { AppError } = require('../utils/errors');
const asyncH = require('../utils/async');

const requireAuth = asyncH(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('UNAUTHORIZED', 'Silakan login terlebih dahulu');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (e) {
    throw new AppError('UNAUTHORIZED', 'Sesi berakhir, silakan login kembali');
  }
  const [rows] = await pool.query(
    'SELECT id, name, username, role, is_active FROM users WHERE id = ?',
    [payload.sub]
  );
  if (!rows.length || !rows[0].is_active) throw new AppError('UNAUTHORIZED', 'Akun tidak aktif');
  req.user = rows[0];
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('FORBIDDEN', 'Hanya pemilik yang bisa mengakses'));
  }
  next();
};

module.exports = { requireAuth, requireRole };
