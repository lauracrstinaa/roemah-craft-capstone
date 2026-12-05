const test = require('node:test');
const assert = require('node:assert');
const { signedQuantity, applyMovement, stockStatus } = require('../src/services/stock');

test('skenario PRD: stok 10, masuk 5, keluar 3 => 12', () => {
  let s = 10;
  s = applyMovement(s, signedQuantity('in', 5), 'tangkai');
  s = applyMovement(s, signedQuantity('out', 3), 'tangkai');
  assert.strictEqual(s, 12);
});

test('keluar 20 saat stok 12 ditolak INSUFFICIENT_STOCK', () => {
  assert.throws(() => applyMovement(12, signedQuantity('out', 20), 'tangkai'),
    (e) => e.code === 'INSUFFICIENT_STOCK' && e.message === 'Stok tidak cukup (tersedia 12 tangkai)');
});

test('jumlah 0 dan negatif pada in/out ditolak', () => {
  assert.throws(() => signedQuantity('in', 0));
  assert.throws(() => signedQuantity('out', -2));
  assert.strictEqual(signedQuantity('adjustment', -4), -4);
});

test('status stok', () => {
  assert.strictEqual(stockStatus({ track_inventory: 1, current_stock: 0, minimum_stock: 5 }), 'habis');
  assert.strictEqual(stockStatus({ track_inventory: 1, current_stock: 5, minimum_stock: 5 }), 'menipis');
  assert.strictEqual(stockStatus({ track_inventory: 1, current_stock: 6, minimum_stock: 5 }), 'aman');
  assert.strictEqual(stockStatus({ track_inventory: 0, current_stock: 0, minimum_stock: 0 }), 'tidak_dilacak');
});
