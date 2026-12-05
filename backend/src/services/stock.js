const { AppError } = require('../utils/errors');

// Hitung quantity bertanda dari input. 'in'/'out' input positif; 'adjustment' bebas (+/-), tidak boleh 0.
function signedQuantity(type, qty) {
  if (!Number.isInteger(qty) || qty === 0) throw new AppError('VALIDATION_ERROR', 'Jumlah harus bilangan bulat dan tidak boleh 0');
  if (type === 'adjustment') return qty;
  if (qty < 0) throw new AppError('VALIDATION_ERROR', 'Jumlah harus lebih dari 0 untuk stok masuk/keluar');
  return type === 'in' ? qty : -qty;
}

function stockStatus(item) {
  if (!item.track_inventory) return 'tidak_dilacak';
  if (item.current_stock <= 0) return 'habis';
  if (item.current_stock <= item.minimum_stock) return 'menipis';
  return 'aman';
}

// Pastikan stok setelah pergerakan tidak negatif; lempar INSUFFICIENT_STOCK bila gagal.
function applyMovement(currentStock, signedQty, unit) {
  const after = currentStock + signedQty;
  if (after < 0) {
    throw new AppError('INSUFFICIENT_STOCK', `Stok tidak cukup (tersedia ${currentStock} ${unit})`);
  }
  return after;
}

module.exports = { signedQuantity, stockStatus, applyMovement };
