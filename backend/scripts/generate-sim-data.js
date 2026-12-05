// Generator DATA SIMULASI (bukan data asli Ibu Herta). Deterministik (seeded) -> data/sim/*.json
// Pakai: node scripts/generate-sim-data.js
const fs = require('fs');
const path = require('path');

let s = 20260901;
const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

// ---- Items: 61 item (16 dilacak: 4 Bunga Satuan + 12 Bahan Pendukung ... = 16) ----
const items = [];
const add = (sku, product, variant, group, unit, track, min, pos, online) =>
  items.push({ sku, product, variant, item_group: group, unit, track_inventory: track, minimum_stock: min, sell_price_pos: pos, sell_price_online: online });

[['MWR', 'Bunga Mawar Segar', 'Grade A', 2500], ['MWP', 'Mawar (per tangkai)', null, 5000], ['GBR', 'Bunga Gerbera', null, 4000], ['LLY', 'Bunga Lily', null, 9000]]
  .forEach(([c, p, v, price]) => add(`BST-${c}`, p, v, 'Bunga Satuan', 'tangkai', 1, 30, price, price + 1000));
[['KRT', 'Kertas Pembungkus', 'lembar', 150], ['PTA', 'Pita Satin', 'meter', 40], ['FLM', 'Floral Foam', 'pcs', 20], ['BOX', 'Box Bloombox', 'pcs', 12],
 ['KWT', 'Kawat Bunga', 'ikat', 10], ['PLS', 'Plastik Cellophane', 'pak', 8], ['KRU', 'Kartu Ucapan', 'pcs', 50], ['LEM', 'Lem Tembak', 'pcs', 10],
 ['PIT', 'Pita Kecil', 'meter', 30], ['DAU', 'Daun Pengisi', 'ikat', 15], ['TIS', 'Tissue Wrap', 'lembar', 80], ['STK', 'Stiker Label', 'pak', 5]]
  .forEach(([c, p, u, m]) => add(`MAT-${c}`, p, null, 'Bahan Pendukung', u, 1, m, null, null));
['S', 'M', 'L', 'XL'].forEach((z, i) => add(`BKT-ART-${z}`, 'Buket Artifisial', `Size ${z}`, 'Buket', 'pcs', 0, 0, 75000 + i * 50000, 85000 + i * 50000));
['S', 'M', 'L'].forEach((z, i) => add(`BKT-SEG-${z}`, 'Buket Bunga Segar', `Size ${z}`, 'Buket', 'pcs', 0, 0, 120000 + i * 60000, 135000 + i * 60000));
['S', 'M', 'L'].forEach((z, i) => add(`BKT-UNG-${z}`, 'Buket Uang', `Size ${z}`, 'Buket', 'pcs', 0, 0, 50000 + i * 40000, 60000 + i * 40000));
for (let i = 1; i <= 8; i++) add(`BKT-SNK-${i}`, 'Buket Snack', `Varian ${i}`, 'Buket', 'pcs', 0, 0, 90000 + i * 10000, 100000 + i * 10000);
for (let i = 1; i <= 8; i++) add(`BLM-${i}`, 'Bloombox', `Tipe ${i}`, 'Bloombox', 'pcs', 0, 0, 150000 + i * 25000, 165000 + i * 25000);
for (let i = 1; i <= 8; i++) add(`DEK-${i}`, 'Jasa Dekorasi', `Paket ${i}`, 'Jasa Dekorasi', 'paket', 0, 0, 500000 * i, 550000 * i);
for (let i = 1; i <= 13; i++) add(`SWA-${i}`, 'Sewa Perlengkapan', `Item ${i}`, 'Sewa Perlengkapan Acara', 'pcs', 0, 0, 25000 + i * 10000, 30000 + i * 10000);
// total = 4 + 12 + 4+3+3+8+8+8+13 = 63 -> potong ke 61
items.length = 61;

// ---- Movements ----
const start = new Date('2025-09-01'); const end = new Date('2026-08-31');
const dayMs = 86400000;
const iso = (d) => d.toISOString().slice(0, 10);
const stock = {}; const movements = [];
const tracked = items.filter((i) => i.track_inventory);
tracked.forEach((i) => {
  const open = int(i.minimum_stock + 20, i.minimum_stock * 3 + 60);
  i.opening_stock = open; stock[i.sku] = open;
  movements.push({ sku: i.sku, movement_date: '2025-09-01', movement_type: 'in', source: 'Stok Awal', quantity: open, stock_before: 0, stock_after: open, notes: 'Stok awal', reference_id: null });
});
let po = 1;
for (let d = new Date(start.getTime() + dayMs); d <= end; d = new Date(d.getTime() + dayMs)) {
  const n = int(0, 4);
  for (let k = 0; k < n; k++) {
    const it = pick(tracked); const cur = stock[it.sku];
    const r = rnd(); let type; let source; let qty;
    if (r < 0.18) { type = 'in'; source = 'Pembelian Supplier'; qty = int(10, 80); }
    else if (r < 0.55) { type = 'out'; source = 'Pemakaian Produksi'; qty = Math.min(cur, int(1, 15)); }
    else if (r < 0.8) { type = 'out'; source = 'Penjualan'; qty = Math.min(cur, int(1, 8)); }
    else if (r < 0.9) { type = 'out'; source = 'Susut/Rusak'; qty = Math.min(cur, int(1, 4)); }
    else { type = 'adjustment'; source = 'Stok Opname'; qty = int(-3, 3); if (cur + qty < 0) qty = 1; }
    if (qty === 0) continue;
    // pastikan stok awal tidak diubah oleh restock otomatis: restock bila stok menipis
    let signed = type === 'out' ? -qty : qty;
    if (type === 'out' && cur === 0) { type = 'in'; source = 'Pembelian Supplier'; signed = int(20, 60); }
    const after = cur + signed; stock[it.sku] = after;
    movements.push({ sku: it.sku, movement_date: iso(d), movement_type: type, source, quantity: signed, stock_before: cur, stock_after: after,
      notes: type === 'adjustment' ? 'Penyesuaian stok opname' : null, reference_id: type === 'in' && source === 'Pembelian Supplier' ? `PO-${String(po++).padStart(4, '0')}` : null });
  }
}
items.forEach((i) => { i.current_stock = i.track_inventory ? stock[i.sku] : 0; if (!i.track_inventory) i.opening_stock = 0; });

// ---- Finance ----
const INC = [['Penjualan Buket', 883], ['Penjualan Bunga Satuan', 120], ['Penjualan Bloombox', 150], ['Jasa Dekorasi', 40], ['Sewa Perlengkapan Acara', 60]];
const EXP = [['Pembelian Bahan Baku', 160], ['Pembelian Barang Dagang', 60], ['Ongkos Kirim Pembelian', 40], ['Dana Isi Buket Uang', 242], ['Biaya Langsung Jasa Dekorasi', 30],
  ['Biaya Operasional Sewa', 30], ['Refund Pelanggan', 24], ['Gaji Karyawan', 12], ['Sewa Tempat', 12], ['Listrik & Air', 12], ['Internet & Telepon', 12],
  ['Iklan & Promosi', 24], ['Transportasi Operasional', 40], ['Biaya Lain-lain', 30]];
const METHODS = ['Transfer Bank', 'Cash', 'QRIS', 'E-Wallet'];
const amt = { 'Penjualan Buket': [75000, 400000], 'Penjualan Bunga Satuan': [20000, 150000], 'Penjualan Bloombox': [150000, 500000], 'Jasa Dekorasi': [500000, 4000000],
  'Sewa Perlengkapan Acara': [100000, 800000], 'Gaji Karyawan': [1500000, 1500000], 'Sewa Tempat': [2000000, 2000000], default: [20000, 600000] };
const tx = [];
const span = Math.round((end - start) / dayMs);
const addTx = (type, [cat, n]) => {
  for (let i = 0; i < n; i++) {
    const [lo, hi] = amt[cat] || amt.default;
    const a = Math.round((lo + rnd() * (hi - lo)) / 1000) * 1000;
    tx.push({ transaction_date: iso(new Date(start.getTime() + int(0, span) * dayMs)), type, category: cat, amount: Math.max(a, 1000),
      description: cat, payment_method: pick(METHODS), reference_id: null });
  }
};
INC.forEach((c) => addTx('income', c)); EXP.forEach((c) => addTx('expense', c));
tx.sort((a, b) => a.transaction_date.localeCompare(b.transaction_date));
// jaga saldo kas tidak negatif: naikkan pemasukan awal bila perlu
const capital = { amount: 20000000, capital_date: '2025-09-01', notes: 'Modal awal (simulasi)' };
let bal = capital.amount; let minBal = bal;
for (const t of tx) { bal += t.type === 'income' ? t.amount : -t.amount; minBal = Math.min(minBal, bal); }

const out = path.join(__dirname, '..', 'data', 'sim');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'items.json'), JSON.stringify(items, null, 1));
fs.writeFileSync(path.join(out, 'movements.json'), JSON.stringify(movements, null, 1));
fs.writeFileSync(path.join(out, 'finance.json'), JSON.stringify({ capital, transactions: tx }, null, 1));
console.log({ items: items.length, tracked: tracked.length, movements: movements.length, transactions: tx.length, finalBalance: bal, minBalance: minBal });
