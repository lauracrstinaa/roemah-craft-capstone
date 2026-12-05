// Uji integrasi end-to-end terhadap DB lokal. Pakai: node scripts/e2e.js  (butuh MySQL + migrate + seed + seed:sim)
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const pool = require('../src/db/pool');

let base; let server; let pass = 0;
const call = async (method, url, { token, body } = {}) => {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ok  ', name); } catch (e) { console.log('  FAIL', name, '\n      ', e.message); process.exitCode = 1; } };

(async () => {
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const sku = `E2E-${Date.now()}`;
  let owner; let admin; let itemId;

  await t('login owner & admin', async () => {
    const o = await call('POST', '/auth/login', { body: { username: 'owner', password: 'owner12345' } });
    const a = await call('POST', '/auth/login', { body: { username: 'admin', password: 'admin12345' } });
    assert.strictEqual(o.status, 200); assert.strictEqual(a.status, 200);
    owner = o.body.data.token; admin = a.body.data.token;
  });
  await t('password salah => pesan generik', async () => {
    const r = await call('POST', '/auth/login', { body: { username: 'owner', password: 'x' } });
    assert.strictEqual(r.status, 401); assert.strictEqual(r.body.error.message, 'Username atau password salah');
    const r2 = await call('POST', '/auth/login', { body: { username: 'tidakada', password: 'x' } });
    assert.strictEqual(r2.body.error.message, 'Username atau password salah');
  });
  await t('token palsu => 401', async () => assert.strictEqual((await call('GET', '/auth/me', { token: 'abc' })).status, 401));
  await t('admin ke modal awal PUT => 403', async () => {
    const r = await call('PUT', '/finance/capital', { token: admin, body: { amount: 1000, capital_date: '2025-09-01' } });
    assert.strictEqual(r.status, 403); assert.strictEqual(r.body.error.message, 'Hanya pemilik yang bisa mengakses');
  });

  // ---- Stok ----
  await t('item nama kosong ditolak', async () => {
    const r = await call('POST', '/items', { token: admin, body: { sku, product: '', item_group: 'Bunga Satuan', unit: 'tangkai' } });
    assert.strictEqual(r.status, 400); assert.strictEqual(r.body.error.message, 'Nama wajib diisi');
  });
  await t('tambah item stok awal 10 => riwayat Stok Awal', async () => {
    const r = await call('POST', '/items', { token: admin, body: { sku, product: 'Uji Mawar', item_group: 'Bunga Satuan', unit: 'tangkai', opening_stock: 10, minimum_stock: 5 } });
    assert.strictEqual(r.status, 201); assert.strictEqual(r.body.data.current_stock, 10); itemId = r.body.data.id;
    const m = await call('GET', `/items/${itemId}/movements`, { token: admin });
    assert.strictEqual(m.body.data.length, 1); assert.strictEqual(m.body.data[0].source, 'Stok Awal');
  });
  await t('SKU duplikat => 409', async () => {
    const r = await call('POST', '/items', { token: admin, body: { sku, product: 'Dup', item_group: 'Bunga Satuan', unit: 'tangkai' } });
    assert.strictEqual(r.status, 409);
  });
  await t('masuk 5, keluar 3 => 12', async () => {
    const a = await call('POST', `/items/${itemId}/movements`, { token: admin, body: { movement_type: 'in', source: 'Pembelian Supplier', quantity: 5 } });
    const b = await call('POST', `/items/${itemId}/movements`, { token: admin, body: { movement_type: 'out', source: 'Penjualan', quantity: 3 } });
    assert.strictEqual(a.status, 201); assert.strictEqual(b.body.data.stock_after, 12);
  });
  await t('keluar 20 => 409 INSUFFICIENT_STOCK, stok tetap 12', async () => {
    const r = await call('POST', `/items/${itemId}/movements`, { token: admin, body: { movement_type: 'out', source: 'Penjualan', quantity: 20 } });
    assert.strictEqual(r.status, 409); assert.strictEqual(r.body.error.code, 'INSUFFICIENT_STOCK');
    assert.strictEqual(r.body.error.message, 'Stok tidak cukup (tersedia 12 tangkai)');
    assert.strictEqual((await call('GET', `/items/${itemId}`, { token: admin })).body.data.current_stock, 12);
  });
  await t('jumlah 0 / negatif / bukan angka / penyesuaian tanpa catatan => 400', async () => {
    for (const body of [
      { movement_type: 'in', source: 'Pembelian Supplier', quantity: 0 },
      { movement_type: 'out', source: 'Penjualan', quantity: -2 },
      { movement_type: 'in', source: 'Pembelian Supplier', quantity: 'abc' },
      { movement_type: 'adjustment', source: 'Stok Opname', quantity: -1 },
    ]) assert.strictEqual((await call('POST', `/items/${itemId}/movements`, { token: admin, body })).status, 400, JSON.stringify(body));
  });
  await t('penyesuaian minus dengan catatan => 11', async () => {
    const r = await call('POST', `/items/${itemId}/movements`, { token: admin, body: { movement_type: 'adjustment', source: 'Susut/Rusak', quantity: -1, notes: 'bunga layu' } });
    assert.strictEqual(r.body.data.stock_after, 11);
  });
  await t('konkurensi: 5 keluar 4 serentak dari stok 11 => maksimal 2 berhasil, stok >= 0', async () => {
    const rs = await Promise.all(Array.from({ length: 5 }, () => call('POST', `/items/${itemId}/movements`, { token: admin, body: { movement_type: 'out', source: 'Penjualan', quantity: 4 } })));
    const ok = rs.filter((r) => r.status === 201).length;
    assert.strictEqual(ok, 2);
    assert.strictEqual((await call('GET', `/items/${itemId}`, { token: admin })).body.data.current_stock, 3);
  });
  await t('pencarian "mawar" & tidak ada', async () => {
    const r = await call('GET', '/items?search=mawar', { token: admin });
    assert.ok(r.body.data.length >= 2);
    assert.strictEqual((await call('GET', '/items?search=zzzzzz', { token: admin })).body.data.length, 0);
  });
  await t('stok menipis muncul di low-stock', async () => {
    const r = await call('GET', '/inventory/low-stock', { token: admin });
    assert.ok(r.body.data.find((i) => i.id === itemId && i.stock_status === 'menipis'));
  });
  await t('item tak dilacak: pergerakan ditolak', async () => {
    const r = await call('GET', '/items?stock_status=tidak_dilacak', { token: admin });
    const id = r.body.data[0].id;
    assert.strictEqual((await call('POST', `/items/${id}/movements`, { token: admin, body: { movement_type: 'in', source: 'Pembelian Supplier', quantity: 1 } })).status, 400);
  });
  await t('stok konsisten: current_stock = SUM(quantity) untuk semua item dilacak', async () => {
    const [rows] = await pool.query(`SELECT i.id FROM items i JOIN inventory_movements m ON m.item_id = i.id GROUP BY i.id, i.current_stock HAVING i.current_stock <> SUM(m.quantity)`);
    assert.strictEqual(rows.length, 0);
  });

  // ---- Keuangan ----
  await t('ringkasan = hitungan manual dari data simulasi', async () => {
    const fin = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'sim', 'finance.json'), 'utf8'));
    const from = '2025-09-01'; const to = '2026-08-31';
    const inc = fin.transactions.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
    const exp = fin.transactions.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    const r = await call('GET', `/finance/summary?from=${from}&to=${to}`, { token: owner });
    const d = r.body.data;
    assert.strictEqual(d.total_pemasukan, inc); assert.strictEqual(d.total_pengeluaran, exp);
    assert.strictEqual(d.estimasi_laba_rugi, inc - exp); assert.strictEqual(d.saldo_dana, fin.capital.amount + inc - exp);
  });
  await t('periode kosong: laba 0, saldo = modal', async () => {
    const d = (await call('GET', '/finance/summary?from=2024-01-01&to=2024-01-31', { token: owner })).body.data;
    assert.strictEqual(d.estimasi_laba_rugi, 0); assert.strictEqual(d.saldo_dana, 0 + d.modal_awal + 0);
  });
  await t('kategori tidak sesuai tipe / tanggal masa depan / nominal 0 ditolak', async () => {
    const cats = (await call('GET', '/finance/categories', { token: admin })).body.data;
    const exp = cats.find((c) => c.type === 'expense'); const inc = cats.find((c) => c.type === 'income');
    const ok = { transaction_date: '2026-01-01', type: 'income', category_id: inc.id, amount: 150000 };
    assert.strictEqual((await call('POST', '/finance/transactions', { token: admin, body: { ...ok, category_id: exp.id } })).status, 400);
    assert.strictEqual((await call('POST', '/finance/transactions', { token: admin, body: { ...ok, transaction_date: '2999-01-01' } })).status, 400);
    assert.strictEqual((await call('POST', '/finance/transactions', { token: admin, body: { ...ok, amount: 0 } })).status, 400);
    assert.strictEqual((await call('POST', '/finance/transactions', { token: admin, body: { type: 'income', category_id: inc.id } })).status, 400);
  });
  await t('admin catat transaksi; admin tidak bisa hapus; owner hapus + audit', async () => {
    const cats = (await call('GET', '/finance/categories?type=income', { token: admin })).body.data;
    const c = await call('POST', '/finance/transactions', { token: admin, body: { transaction_date: '2026-01-01', type: 'income', category_id: cats[0].id, amount: 150000 } });
    assert.strictEqual(c.status, 201);
    assert.strictEqual((await call('DELETE', `/finance/transactions/${c.body.data.id}`, { token: admin })).status, 403);
    assert.strictEqual((await call('DELETE', `/finance/transactions/${c.body.data.id}`, { token: owner })).status, 200);
    const [a] = await pool.query("SELECT action FROM audit_logs WHERE entity='finance_transactions' AND entity_id=? ORDER BY id", [c.body.data.id]);
    assert.deepStrictEqual(a.map((x) => x.action), ['create', 'delete']);
    const list = (await call('GET', '/finance/transactions?from=2026-01-01&to=2026-01-01&limit=500', { token: owner })).body.data;
    assert.ok(!list.find((x) => x.id === c.body.data.id));
  });
  await t('modal: negatif/huruf ditolak; owner simpan; tidak masuk pemasukan', async () => {
    for (const amount of [-5, 'abc', 0]) assert.strictEqual((await call('PUT', '/finance/capital', { token: owner, body: { amount, capital_date: '2025-09-01' } })).status, 400);
    const before = (await call('GET', '/finance/summary?from=2025-09-01&to=2026-08-31', { token: owner })).body.data;
    const r = await call('PUT', '/finance/capital', { token: owner, body: { amount: 20000000, capital_date: '2025-09-01', notes: 'Modal awal (simulasi)' } });
    assert.strictEqual(r.status, 200);
    const after = (await call('GET', '/finance/summary?from=2025-09-01&to=2026-08-31', { token: owner })).body.data;
    assert.strictEqual(after.total_pemasukan, before.total_pemasukan);
  });
  await t('performa: pencarian < 1 dtk, ringkasan 1 tahun < 2 dtk', async () => {
    let s = Date.now(); await call('GET', '/items?search=bunga', { token: admin }); assert.ok(Date.now() - s < 1000);
    s = Date.now(); await call('GET', '/finance/summary?from=2025-09-01&to=2026-08-31', { token: owner }); assert.ok(Date.now() - s < 2000);
  });

  // ---- Dashboard / AI ----
  await t('dashboard overview', async () => {
    const d = (await call('GET', '/dashboard/overview', { token: owner })).body.data;
    assert.ok(typeof d.saldo_dana === 'number'); assert.strictEqual(d.recent_transactions.length, 5);
  });
  await t('endpoint /ai/* admin => 403; owner => 200', async () => {
    assert.strictEqual((await call('GET', '/ai/complaints', { token: admin })).status, 403);
    assert.strictEqual((await call('GET', '/ai/complaints', { token: owner })).status, 200);
  });
  await t('AI mati: playground tetap balas fallback & tersimpan (status=fallback)', async () => {
    const r = await call('POST', '/ai/playground', { token: owner, body: { message: 'halo' } });
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body.data.status, 'fallback'); assert.ok(r.body.data.response.length > 0);
    const [[row]] = await pool.query('SELECT customer_ref, status FROM ai_conversations WHERE id = ?', [r.body.data.id]);
    assert.strictEqual(row.status, 'fallback'); assert.strictEqual(row.customer_ref.length, 64);
  });
  await t('analytics tanpa DS => error terkontrol', async () => {
    const r = await call('GET', '/analytics/predictions', { token: owner });
    assert.strictEqual(r.status, 504); assert.strictEqual(r.body.error.message, 'Analitik sedang tidak tersedia');
  });
  await t('health', async () => {
    const r = await call('GET', '/health'); assert.strictEqual(r.body.data.database, 'ok');
  });

  // bersihkan item uji
  await pool.query('DELETE FROM inventory_movements WHERE item_id = ?', [itemId]);
  await pool.query("DELETE FROM audit_logs WHERE entity='items' AND entity_id = ?", [itemId]);
  await pool.query('DELETE FROM items WHERE id = ?', [itemId]);
  console.log(`\n${pass} lulus`, process.exitCode ? '— ADA YANG GAGAL' : '');
  server.close(); await pool.end();
})();
