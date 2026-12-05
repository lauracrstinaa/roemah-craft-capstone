// Impor data simulasi (data/sim/*.json) ke DB. Idempotent: lewati bila items sudah terisi, kecuali --force.
// Pakai: node scripts/import-sim.js [--force]
const fs = require('fs');
const path = require('path');
const pool = require('../src/db/pool');

const dir = path.join(__dirname, '..', 'data', 'sim');
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

(async () => {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM items');
  if (n > 0 && !process.argv.includes('--force')) { console.log('items sudah terisi, lewati (pakai --force untuk impor ulang)'); return pool.end(); }
  const [[owner]] = await pool.query("SELECT id FROM users WHERE role='owner' ORDER BY id LIMIT 1");
  if (!owner) throw new Error('Jalankan npm run seed dulu');
  const items = load('items.json'); const moves = load('movements.json'); const fin = load('finance.json');

  await pool.withTransaction(async (c) => {
    if (process.argv.includes('--force')) {
      await c.query('SET FOREIGN_KEY_CHECKS=0');
      for (const t of ['inventory_movements', 'items', 'finance_transactions', 'capital', 'audit_logs']) await c.query(`TRUNCATE TABLE ${t}`);
      await c.query('SET FOREIGN_KEY_CHECKS=1');
    }
    const idBySku = {};
    for (const i of items) {
      const [r] = await c.query(
        `INSERT INTO items (sku, product, variant, item_group, unit, track_inventory, opening_stock, current_stock, minimum_stock, sell_price_pos, sell_price_online)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        [i.sku, i.product, i.variant, i.item_group, i.unit, i.track_inventory, i.opening_stock, i.current_stock, i.minimum_stock, i.sell_price_pos, i.sell_price_online]);
      idBySku[i.sku] = r.insertId;
    }
    for (let k = 0; k < moves.length; k += 200) {
      const chunk = moves.slice(k, k + 200);
      await c.query(
        `INSERT INTO inventory_movements (item_id, movement_date, movement_type, source, quantity, stock_before, stock_after, notes, reference_id, created_by) VALUES ?`,
        [chunk.map((m) => [idBySku[m.sku], m.movement_date, m.movement_type, m.source, m.quantity, m.stock_before, m.stock_after, m.notes, m.reference_id, owner.id])]);
    }
    await c.query('INSERT INTO capital (amount, capital_date, notes, created_by) VALUES (?,?,?,?)', [fin.capital.amount, fin.capital.capital_date, fin.capital.notes, owner.id]);
    const [cats] = await c.query('SELECT id, name, type FROM finance_categories');
    const catId = (name, type) => cats.find((x) => x.name === name && x.type === type).id;
    for (let k = 0; k < fin.transactions.length; k += 200) {
      const chunk = fin.transactions.slice(k, k + 200);
      await c.query(
        `INSERT INTO finance_transactions (transaction_date, type, category_id, amount, description, payment_method, reference_id, created_by) VALUES ?`,
        [chunk.map((t) => [t.transaction_date, t.type, catId(t.category, t.type), t.amount, t.description, t.payment_method, t.reference_id, owner.id])]);
    }
  });
  console.log(`Impor selesai (DATA SIMULASI): ${items.length} item, ${moves.length} pergerakan, ${fin.transactions.length} transaksi + modal`);
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
