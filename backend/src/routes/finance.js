const router = require('express').Router();
const Joi = require('joi');
const pool = require('../db/pool');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { AppError } = require('../utils/errors');
const { ok, created } = require('../utils/response');
const asyncH = require('../utils/async');
const { writeAudit } = require('../services/audit');
const { summary } = require('../services/finance');

router.use(requireAuth);
const isoDate = () => Joi.date().iso().raw();
const todayStr = () => new Date().toISOString().slice(0, 10);

router.get('/categories', validate(Joi.object({ type: Joi.string().valid('income', 'expense') }), 'query'), asyncH(async (req, res) => {
  const params = []; let sql = 'SELECT id, name, type FROM finance_categories WHERE is_active = 1';
  if (req.query.type) { sql += ' AND type = ?'; params.push(req.query.type); }
  const [rows] = await pool.query(`${sql} ORDER BY type, name`, params);
  ok(res, rows);
}));

// ---- Modal awal ----
router.get('/capital', asyncH(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM capital ORDER BY id LIMIT 1');
  ok(res, rows[0] || null);
}));

const capitalSchema = Joi.object({
  amount: Joi.number().integer().positive().required().messages({
    'number.base': 'Nominal harus berupa angka', 'number.positive': 'Nominal harus lebih dari 0',
    'number.integer': 'Nominal harus bilangan bulat', 'any.required': 'Nominal wajib diisi',
  }),
  capital_date: isoDate().required().messages({ 'any.required': 'Tanggal wajib diisi' }),
  notes: Joi.string().trim().max(255).allow('', null),
});

router.put('/capital', requireRole('owner'), validate(capitalSchema), asyncH(async (req, res) => {
  const b = req.body;
  const row = await pool.withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM capital ORDER BY id LIMIT 1 FOR UPDATE');
    let id; const old = rows[0] || null;
    if (old) {
      await conn.query('UPDATE capital SET amount=?, capital_date=?, notes=? WHERE id=?', [b.amount, b.capital_date, b.notes || null, old.id]);
      id = old.id;
    } else {
      const [r] = await conn.query('INSERT INTO capital (amount, capital_date, notes, created_by) VALUES (?,?,?,?)', [b.amount, b.capital_date, b.notes || null, req.user.id]);
      id = r.insertId;
    }
    const [[now]] = await conn.query('SELECT * FROM capital WHERE id = ?', [id]);
    await writeAudit(conn, { userId: req.user.id, entity: 'capital', entityId: id, action: old ? 'update' : 'create', oldValue: old, newValue: now });
    return now;
  });
  ok(res, row, 'Modal awal tersimpan');
}));

// ---- Transaksi ----
const listSchema = Joi.object({
  from: isoDate(), to: isoDate(),
  type: Joi.string().valid('income', 'expense'),
  category: Joi.number().integer().positive(),
  limit: Joi.number().integer().min(1).max(500).default(200),
});

router.get('/transactions', validate(listSchema, 'query'), asyncH(async (req, res) => {
  const { from, to, type, category, limit } = req.query;
  const where = ['t.deleted_at IS NULL']; const params = [];
  if (from) { where.push('t.transaction_date >= ?'); params.push(from); }
  if (to) { where.push('t.transaction_date <= ?'); params.push(to); }
  if (type) { where.push('t.type = ?'); params.push(type); }
  if (category) { where.push('t.category_id = ?'); params.push(category); }
  const [rows] = await pool.query(
    `SELECT t.*, c.name AS category_name, u.name AS created_by_name FROM finance_transactions t
     JOIN finance_categories c ON c.id = t.category_id JOIN users u ON u.id = t.created_by
     WHERE ${where.join(' AND ')} ORDER BY t.transaction_date DESC, t.id DESC LIMIT ?`,
    [...params, limit]
  );
  ok(res, rows);
}));

const METHODS = ['Cash', 'Transfer Bank', 'QRIS', 'E-Wallet'];
const trxBase = {
  transaction_date: isoDate().messages({ 'any.required': 'Tanggal wajib diisi' }),
  type: Joi.string().valid('income', 'expense'),
  category_id: Joi.number().integer().positive(),
  amount: Joi.number().integer().positive().messages({
    'number.base': 'Nominal harus berupa angka', 'number.positive': 'Nominal harus lebih dari 0', 'any.required': 'Nominal wajib diisi',
  }),
  description: Joi.string().trim().max(255).allow('', null),
  payment_method: Joi.string().valid(...METHODS).allow(null, ''),
  reference_id: Joi.string().trim().max(50).allow('', null),
};
const createTrx = Joi.object({
  ...trxBase,
  transaction_date: trxBase.transaction_date.required(),
  type: trxBase.type.required(), category_id: trxBase.category_id.required(), amount: trxBase.amount.required(),
});

async function checkRules(conn, type, categoryId, date) {
  if (date > todayStr()) throw new AppError('VALIDATION_ERROR', 'Tanggal tidak boleh di masa depan');
  const [cat] = await conn.query('SELECT type, is_active FROM finance_categories WHERE id = ?', [categoryId]);
  if (!cat.length || !cat[0].is_active) throw new AppError('VALIDATION_ERROR', 'Kategori tidak valid');
  if (cat[0].type !== type) throw new AppError('VALIDATION_ERROR', 'Kategori tidak sesuai dengan tipe transaksi');
}

router.post('/transactions', validate(createTrx), asyncH(async (req, res) => {
  const b = req.body;
  const row = await pool.withTransaction(async (conn) => {
    await checkRules(conn, b.type, b.category_id, b.transaction_date);
    const [r] = await conn.query(
      `INSERT INTO finance_transactions (transaction_date, type, category_id, amount, description, payment_method, reference_id, created_by)
       VALUES (?,?,?,?,?,?,?,?)`,
      [b.transaction_date, b.type, b.category_id, b.amount, b.description || null, b.payment_method || null, b.reference_id || null, req.user.id]
    );
    const [[now]] = await conn.query('SELECT * FROM finance_transactions WHERE id = ?', [r.insertId]);
    await writeAudit(conn, { userId: req.user.id, entity: 'finance_transactions', entityId: r.insertId, action: 'create', newValue: now });
    return now;
  });
  created(res, row, 'Transaksi berhasil dicatat');
}));

const idParam = Joi.object({ id: Joi.number().integer().positive().required() });

router.patch('/transactions/:id', requireRole('owner'), validate(idParam, 'params'), validate(Joi.object(trxBase).min(1)), asyncH(async (req, res) => {
  const row = await pool.withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM finance_transactions WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [req.params.id]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Transaksi tidak ditemukan');
    const old = rows[0];
    const merged = { ...old, ...req.body };
    const date = typeof merged.transaction_date === 'string' ? merged.transaction_date.slice(0, 10) : merged.transaction_date;
    await checkRules(conn, merged.type, merged.category_id, date);
    const fields = Object.keys(req.body);
    await conn.query(`UPDATE finance_transactions SET ${fields.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`,
      [...fields.map((f) => (req.body[f] === '' ? null : req.body[f])), old.id]);
    const [[now]] = await conn.query('SELECT * FROM finance_transactions WHERE id = ?', [old.id]);
    await writeAudit(conn, { userId: req.user.id, entity: 'finance_transactions', entityId: old.id, action: 'update', oldValue: old, newValue: now });
    return now;
  });
  ok(res, row, 'Transaksi berhasil diubah');
}));

router.delete('/transactions/:id', requireRole('owner'), validate(idParam, 'params'), asyncH(async (req, res) => {
  await pool.withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM finance_transactions WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [req.params.id]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Transaksi tidak ditemukan');
    await conn.query('UPDATE finance_transactions SET deleted_at = NOW() WHERE id = ?', [rows[0].id]);
    await writeAudit(conn, { userId: req.user.id, entity: 'finance_transactions', entityId: rows[0].id, action: 'delete', oldValue: rows[0] });
  });
  ok(res, null, 'Transaksi dihapus');
}));

// ---- Ringkasan ----
const sumSchema = Joi.object({ from: isoDate().required(), to: isoDate().required() });
router.get('/summary', validate(sumSchema, 'query'), asyncH(async (req, res) => {
  if (req.query.from > req.query.to) throw new AppError('VALIDATION_ERROR', 'Tanggal awal tidak boleh setelah tanggal akhir');
  ok(res, await summary(pool, req.query.from, req.query.to));
}));

module.exports = router;
