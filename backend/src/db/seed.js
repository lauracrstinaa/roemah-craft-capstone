const bcrypt = require('bcryptjs');
const pool = require('./pool');

const CATEGORIES = [
  ['Penjualan Buket', 'income'], ['Penjualan Bunga Satuan', 'income'], ['Penjualan Bloombox', 'income'],
  ['Jasa Dekorasi', 'income'], ['Sewa Perlengkapan Acara', 'income'],
  ['Pembelian Bahan Baku', 'expense'], ['Pembelian Barang Dagang', 'expense'],
  ['Ongkos Kirim Pembelian', 'expense'], ['Dana Isi Buket Uang', 'expense'],
  ['Biaya Langsung Jasa Dekorasi', 'expense'], ['Biaya Operasional Sewa', 'expense'],
  ['Refund Pelanggan', 'expense'], ['Gaji Karyawan', 'expense'], ['Sewa Tempat', 'expense'],
  ['Listrik & Air', 'expense'], ['Internet & Telepon', 'expense'], ['Iklan & Promosi', 'expense'],
  ['Transportasi Operasional', 'expense'], ['Biaya Lain-lain', 'expense'],
];

(async () => {
  const ownerPw = process.env.SEED_OWNER_PASSWORD || 'owner12345';
  const adminPw = process.env.SEED_ADMIN_PASSWORD || 'admin12345';
  const users = [
    ['Ibu Herta', 'owner', 'owner', ownerPw],
    ['Admin Toko', 'admin', 'admin', adminPw],
  ];
  for (const [name, username, role, pw] of users) {
    const hash = await bcrypt.hash(pw, 10);
    await pool.query(
      'INSERT INTO users (name, username, password_hash, role) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name = VALUES(name)',
      [name, username, hash, role]
    );
  }
  for (const [name, type] of CATEGORIES) {
    await pool.query(
      'INSERT INTO finance_categories (name, type) VALUES (?,?) ON DUPLICATE KEY UPDATE is_active = is_active',
      [name, type]
    );
  }
  console.log('Seed selesai: 2 akun, 19 kategori');
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
