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
  if (typeof msg?.text !== 'string' || !msg.text.trim() || !Number.isSafeInteger(msg.chat?.id)) {
    return ok(res, null, 'Diabaikan');
  }
  const out = await processMessage(pool, { channel: 'telegram', customerRaw: msg.chat.id, message: msg.text.trim() });
  let delivered = null;
  if (env.telegram.token) {
    try {
      const reply = await fetch(`https://api.telegram.org/bot${env.telegram.token}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: msg.chat.id, text: out.response }),
        signal: AbortSignal.timeout(5000),
      });
      delivered = reply.ok && (await reply.json()).ok === true;
    } catch (error) {
      delivered = false;
      console.error('Pengiriman balasan Telegram gagal:', error.name);
    }
    if (delivered === false) console.warn('Telegram tidak mengonfirmasi balasan untuk percakapan', out.id);
  }
  ok(res, { id: out.id, delivered }, 'Diproses');
}));

module.exports = router;


