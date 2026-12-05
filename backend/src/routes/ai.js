const router = require('express').Router();
const Joi = require('joi');
const pool = require('../db/pool');
const env = require('../config/env');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { AppError } = require('../utils/errors');
const { ok } = require('../utils/response');
const asyncH = require('../utils/async');
const { processMessage } = require('../services/ai');

router.use(requireAuth, requireRole('owner'));

router.get('/conversations', validate(Joi.object({
  intent: Joi.string().max(40), sentiment: Joi.string().valid('positif', 'negatif'),
  status: Joi.string().valid('success', 'fallback', 'error'),
  from: Joi.date().iso().raw(), to: Joi.date().iso().raw(), limit: Joi.number().integer().min(1).max(500).default(100),
}), 'query'), asyncH(async (req, res) => {
  const { intent, sentiment, status, from, to, limit } = req.query;
  const where = ['1=1']; const params = [];
  if (intent) { where.push('intent = ?'); params.push(intent); }
  if (sentiment) { where.push('sentiment = ?'); params.push(sentiment); }
  if (status) { where.push('status = ?'); params.push(status); }
  if (from) { where.push('created_at >= ?'); params.push(from); }
  if (to) { where.push('created_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(to); }
  const [rows] = await pool.query(`SELECT * FROM ai_conversations WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`, [...params, limit]);
  ok(res, rows);
}));

router.get('/complaints', validate(Joi.object({ status: Joi.string().valid('baru', 'diproses', 'selesai') }), 'query'), asyncH(async (req, res) => {
  const params = []; let where = '';
  if (req.query.status) { where = 'WHERE c.status = ?'; params.push(req.query.status); }
  const [rows] = await pool.query(
    `SELECT c.*, v.message, v.response, v.sentiment, v.channel, u.name AS handled_by_name
     FROM complaints c JOIN ai_conversations v ON v.id = c.conversation_id
     LEFT JOIN users u ON u.id = c.handled_by ${where} ORDER BY c.id DESC`, params);
  ok(res, rows);
}));

router.patch('/complaints/:id', validate(Joi.object({ id: Joi.number().integer().positive().required() }), 'params'),
  validate(Joi.object({ status: Joi.string().valid('baru', 'diproses', 'selesai'), owner_note: Joi.string().allow('', null) }).min(1)),
  asyncH(async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM complaints WHERE id = ?', [req.params.id]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Keluhan tidak ditemukan');
    const status = req.body.status || rows[0].status;
    const note = req.body.owner_note !== undefined ? req.body.owner_note || null : rows[0].owner_note;
    await pool.query(
      'UPDATE complaints SET status=?, owner_note=?, handled_by=?, resolved_at=? WHERE id=?',
      [status, note, req.user.id, status === 'selesai' ? new Date() : null, rows[0].id]);
    const [[row]] = await pool.query('SELECT * FROM complaints WHERE id = ?', [rows[0].id]);
    ok(res, row, 'Keluhan diperbarui');
  }));

router.get('/sentiment/summary', validate(Joi.object({ from: Joi.date().iso().raw(), to: Joi.date().iso().raw() }), 'query'), asyncH(async (req, res) => {
  const where = ['sentiment IS NOT NULL', "channel <> 'web'"]; const params = []; // pesan uji playground tidak dihitung
  if (req.query.from) { where.push('created_at >= ?'); params.push(req.query.from); }
  if (req.query.to) { where.push('created_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(req.query.to); }
  const [[r]] = await pool.query(
    `SELECT COALESCE(SUM(sentiment='positif'),0) AS positif, COALESCE(SUM(sentiment='negatif'),0) AS negatif
     FROM ai_conversations WHERE ${where.join(' AND ')}`, params);
  const positif = Number(r.positif); const negatif = Number(r.negatif); const total = positif + negatif;
  ok(res, { positif, negatif, total, persen_positif: total ? Math.round((positif / total) * 1000) / 10 : 0, persen_negatif: total ? Math.round((negatif / total) * 1000) / 10 : 0 });
}));

// Playground (P2, F-22)
router.post('/playground', validate(Joi.object({ message: Joi.string().trim().min(1).max(1000).required() })), asyncH(async (req, res) => {
  ok(res, await processMessage(pool, { channel: 'web', customerRaw: `web-${req.user.id}`, message: req.body.message }));
}));

module.exports = router;
