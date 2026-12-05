const router = require('express').Router();
const env = require('../config/env');
const pool = require('../db/pool');
const { requireAuth, requireRole } = require('../middleware/auth');
const { AppError } = require('../utils/errors');
const { ok } = require('../utils/response');
const asyncH = require('../utils/async');
const { processMessage } = require('../services/ai');

// Webhook Telegram (default OQ-02). Dilindungi secret token dari header resmi Telegram.
router.post('/telegram', asyncH(async (req, res) => {
  const secret = req.headers['x-telegram-bot-api-secret-token'];
  if (!env.telegram.secret || secret !== env.telegram.secret) throw new AppError('UNAUTHORIZED', 'Token webhook tidak valid');
  const msg = req.body && req.body.message;
  if (!msg || !msg.text) return ok(res, null, 'Diabaikan');
  const out = await processMessage(pool, { channel: 'telegram', customerRaw: msg.chat && msg.chat.id, message: msg.text });
  if (env.telegram.token) {
    fetch(`https://api.telegram.org/bot${env.telegram.token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: msg.chat.id, text: out.response }),
    }).catch((e) => console.error('telegram send failed', e.message));
  }
  ok(res, { id: out.id }, 'Diproses');
}));

module.exports = router;

// Prediksi DS (F-17) — owner saja, dengan timeout.
const analytics = require('express').Router();
analytics.get('/predictions', requireAuth, requireRole('owner'), asyncH(async (req, res) => {
  if (!env.dsUrl) throw new AppError('AI_TIMEOUT', 'Analitik sedang tidak tersedia');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(`${env.dsUrl.replace(/\/$/, '')}/predictions`, { signal: ctrl.signal });
    if (!r.ok) throw new Error('bad status');
    ok(res, await r.json());
  } catch (e) {
    throw new AppError('AI_TIMEOUT', 'Analitik sedang tidak tersedia');
  } finally { clearTimeout(t); }
}));
module.exports.analytics = analytics;
