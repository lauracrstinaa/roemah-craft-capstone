const router = require('express').Router();
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { ok } = require('../utils/response');
const asyncH = require('../utils/async');
const { summary } = require('../services/finance');
const { lowStock } = require('./inventory');

router.get('/overview', requireAuth, asyncH(async (req, res) => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const monthStart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  const [sum, low, [recent]] = await Promise.all([
    summary(pool, monthStart, today),
    lowStock(pool),
    pool.query(
      `SELECT t.id, t.transaction_date, t.type, t.amount, t.description, c.name AS category_name
       FROM finance_transactions t JOIN finance_categories c ON c.id = t.category_id
       WHERE t.deleted_at IS NULL ORDER BY t.transaction_date DESC, t.id DESC LIMIT 5`
    ),
  ]);
  ok(res, {
    saldo_dana: sum.saldo_dana,
    laba_bulan_ini: sum.estimasi_laba_rugi,
    low_stock_count: low.length,
    low_stock_items: low.slice(0, 5),
    recent_transactions: recent,
  });
}));

module.exports = router;
