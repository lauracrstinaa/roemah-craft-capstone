const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const pool = require('../db/pool');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../utils/errors');
const { ok } = require('../utils/response');
const asyncH = require('../utils/async');

const loginSchema = Joi.object({
  username: Joi.string().trim().required().messages({ 'any.required': 'Username wajib diisi', 'string.empty': 'Username wajib diisi' }),
  password: Joi.string().required().messages({ 'any.required': 'Password wajib diisi', 'string.empty': 'Password wajib diisi' }),
});

router.post('/login', validate(loginSchema), asyncH(async (req, res) => {
  const { username, password } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
  const user = rows[0];
  const valid = user && user.is_active && (await bcrypt.compare(password, user.password_hash));
  if (!valid) throw new AppError('UNAUTHORIZED', 'Username atau password salah');
  const token = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  ok(res, { token, user: { id: user.id, name: user.name, username: user.username, role: user.role } }, 'Login berhasil');
}));

router.get('/me', requireAuth, (req, res) => {
  const { id, name, username, role } = req.user;
  ok(res, { id, name, username, role });
});

module.exports = router;
