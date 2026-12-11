const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const pool = require('./db/pool');
const { notFound, errorHandler } = require('./middleware/error');
const { ok } = require('./utils/response');
const asyncH = require('./utils/async');

const app = express();
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: '100kb' }));

const api = express.Router();
api.get('/health', asyncH(async (req, res) => {
  let db = 'ok';
  try { await pool.query('SELECT 1'); } catch (e) { db = 'down'; }
  let ai = 'not_configured';
  if (env.ai.url && env.ai.key) {
    const c = new AbortController();
    const timeout = setTimeout(() => c.abort(), 3000);
    try {
      const r = await fetch(`${env.ai.url.replace(/\/$/, '')}/health`, { signal: c.signal });
      ai = r.ok ? 'ok' : 'bermasalah';
    } catch (e) { ai = 'bermasalah'; }
    finally { clearTimeout(timeout); }
  }
  ok(res, { backend: 'ok', database: db, ai_service: ai });
}));
api.use('/auth', require('./routes/auth'));
api.use('/items', require('./routes/items'));
api.use('/inventory', require('./routes/inventory'));
api.use('/finance', require('./routes/finance'));
api.use('/dashboard', require('./routes/dashboard'));
api.use('/ai', require('./routes/ai'));
api.use('/analytics', require('./routes/analytics'));
const webhooks = require('./routes/webhooks');
api.use('/webhooks', webhooks);
app.use('/api/v1', api);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
