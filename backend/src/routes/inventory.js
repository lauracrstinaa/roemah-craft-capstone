const router = require('express').Router();
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { ok } = require('../utils/response');
const asyncH = require('../utils/async');
const { stockStatus } = require('../services/stock');

const LOW_SQL = `SELECT id, sku, product, variant, unit, current_stock, minimum_stock, track_inventory
  FROM items WHERE status='active' AND track_inventory=1 AND current_stock <= minimum_stock
  ORDER BY (current_stock = 0) DESC, (current_stock - minimum_stock) ASC, product`;

async function lowStock(conn) {
  const [rows] = await conn.query(LOW_SQL);
  return rows.map((r) => ({ ...r, stock_status: stockStatus(r) }));
}

router.get('/low-stock', requireAuth, asyncH(async (req, res) => ok(res, await lowStock(pool))));

module.exports = router;
module.exports.lowStock = lowStock;
