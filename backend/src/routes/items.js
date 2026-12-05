const router = require('express').Router();
const Joi = require('joi');
const pool = require('../db/pool');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../utils/errors');
const { ok, created } = require('../utils/response');
const asyncH = require('../utils/async');
const { writeAudit } = require('../services/audit');
const { signedQuantity, stockStatus, applyMovement } = require('../services/stock');

const GROUPS = ['Buket', 'Bloombox', 'Bunga Satuan', 'Jasa Dekorasi', 'Sewa Perlengkapan Acara', 'Bahan Pendukung'];
const UNITS = ['pcs', 'tangkai', 'lembar', 'pak', 'ikat', 'meter', 'paket'];
const SOURCES = ['Pembelian Supplier', 'Pemakaian Produksi', 'Penjualan', 'Susut/Rusak', 'Stok Opname'];

router.use(requireAuth);

const withStatus = (i) => ({ ...i, track_inventory: !!i.track_inventory, stock_status: stockStatus(i) });

const listQuery = Joi.object({
  search: Joi.string().allow('').max(100),
  group: Joi.string().valid(...GROUPS),
  status: Joi.string().valid('active', 'inactive'),
  stock_status: Joi.string().valid('aman', 'menipis', 'habis', 'tidak_dilacak'),
});

router.get('/', validate(listQuery, 'query'), asyncH(async (req, res) => {
  const { search, group, status, stock_status: ss } = req.query;
  const where = []; const params = [];
  if (search) { where.push('(product LIKE ? OR sku LIKE ? OR variant LIKE ?)'); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (group) { where.push('item_group = ?'); params.push(group); }
  where.push('status = ?'); params.push(status || 'active');
  if (ss === 'tidak_dilacak') where.push('track_inventory = 0');
  if (ss === 'habis') where.push('track_inventory = 1 AND current_stock = 0');
  if (ss === 'menipis') where.push('track_inventory = 1 AND current_stock > 0 AND current_stock <= minimum_stock');
  if (ss === 'aman') where.push('track_inventory = 1 AND current_stock > minimum_stock');
  const [rows] = await pool.query(`SELECT * FROM items WHERE ${where.join(' AND ')} ORDER BY product, variant`, params);
  ok(res, rows.map(withStatus));
}));

const itemBody = {
  sku: Joi.string().trim().max(30).messages({ 'string.empty': 'SKU wajib diisi' }),
  product: Joi.string().trim().max(100).messages({ 'string.empty': 'Nama wajib diisi', 'any.required': 'Nama wajib diisi' }),
  variant: Joi.string().trim().max(100).allow(null, ''),
  item_group: Joi.string().valid(...GROUPS),
  unit: Joi.string().valid(...UNITS),
  track_inventory: Joi.boolean(),
  opening_stock: Joi.number().integer().min(0),
  minimum_stock: Joi.number().integer().min(0),
  sell_price_pos: Joi.number().integer().min(0).allow(null),
  sell_price_online: Joi.number().integer().min(0).allow(null),
};

const createSchema = Joi.object({
  ...itemBody,
  sku: itemBody.sku.required().messages({ 'any.required': 'SKU wajib diisi', 'string.empty': 'SKU wajib diisi' }),
  product: itemBody.product.required(),
  item_group: itemBody.item_group.required(),
  unit: itemBody.unit.required(),
  track_inventory: Joi.boolean().default(true),
});

router.post('/', validate(createSchema), asyncH(async (req, res) => {
  const b = req.body;
  const track = b.track_inventory;
  const opening = track ? b.opening_stock || 0 : 0;
  const minimum = track ? b.minimum_stock || 0 : 0;
  const item = await pool.withTransaction(async (conn) => {
    const [dup] = await conn.query('SELECT id FROM items WHERE sku = ?', [b.sku]);
    if (dup.length) throw new AppError('CONFLICT', 'SKU sudah dipakai item lain');
    const [r] = await conn.query(
      `INSERT INTO items (sku, product, variant, item_group, unit, track_inventory, opening_stock, current_stock,
        minimum_stock, sell_price_pos, sell_price_online) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [b.sku, b.product, b.variant || null, b.item_group, b.unit, track ? 1 : 0, opening, opening, minimum,
       b.sell_price_pos ?? null, b.sell_price_online ?? null]
    );
    if (track && opening > 0) {
      await conn.query(
        `INSERT INTO inventory_movements (item_id, movement_date, movement_type, source, quantity, stock_before, stock_after, notes, created_by)
         VALUES (?, CURDATE(), 'in', 'Stok Awal', ?, 0, ?, 'Stok awal', ?)`,
        [r.insertId, opening, opening, req.user.id]
      );
    }
    const [[row]] = await conn.query('SELECT * FROM items WHERE id = ?', [r.insertId]);
    await writeAudit(conn, { userId: req.user.id, entity: 'items', entityId: r.insertId, action: 'create', newValue: row });
    return row;
  });
  created(res, withStatus(item), 'Item berhasil ditambahkan');
}));

const idParam = Joi.object({ id: Joi.number().integer().positive().required() });

router.get('/:id', validate(idParam, 'params'), asyncH(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM items WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new AppError('NOT_FOUND', 'Item tidak ditemukan');
  ok(res, withStatus(rows[0]));
}));

// current_stock & opening_stock sengaja tidak bisa diubah di sini.
const patchSchema = Joi.object({
  ...itemBody,
  opening_stock: Joi.forbidden(),
  status: Joi.string().valid('active', 'inactive'),
}).min(1);

router.patch('/:id', validate(idParam, 'params'), validate(patchSchema), asyncH(async (req, res) => {
  const item = await pool.withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM items WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Item tidak ditemukan');
    const old = rows[0];
    const fields = Object.keys(req.body);
    if (req.body.sku && req.body.sku !== old.sku) {
      const [dup] = await conn.query('SELECT id FROM items WHERE sku = ? AND id <> ?', [req.body.sku, old.id]);
      if (dup.length) throw new AppError('CONFLICT', 'SKU sudah dipakai item lain');
    }
    const sets = fields.map((f) => `${f} = ?`).join(', ');
    const vals = fields.map((f) => (typeof req.body[f] === 'boolean' ? (req.body[f] ? 1 : 0) : req.body[f] === '' ? null : req.body[f]));
    await conn.query(`UPDATE items SET ${sets} WHERE id = ?`, [...vals, old.id]);
    const [[row]] = await conn.query('SELECT * FROM items WHERE id = ?', [old.id]);
    await writeAudit(conn, { userId: req.user.id, entity: 'items', entityId: old.id, action: 'update', oldValue: old, newValue: row });
    return row;
  });
  ok(res, withStatus(item), 'Item berhasil diperbarui');
}));

router.get('/:id/movements', validate(idParam, 'params'), asyncH(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT m.*, u.name AS created_by_name FROM inventory_movements m
     JOIN users u ON u.id = m.created_by WHERE m.item_id = ? ORDER BY m.movement_date DESC, m.id DESC`,
    [req.params.id]
  );
  ok(res, rows);
}));

const today = () => new Date().toISOString().slice(0, 10);
const moveSchema = Joi.object({
  movement_type: Joi.string().valid('in', 'out', 'adjustment').required(),
  source: Joi.string().valid(...SOURCES).required(),
  quantity: Joi.number().integer().required().messages({ 'number.base': 'Jumlah harus berupa angka', 'any.required': 'Jumlah wajib diisi' }),
  movement_date: Joi.date().iso().max('now').default(() => today()),
  notes: Joi.string().trim().max(255).allow('', null),
  reference_id: Joi.string().trim().max(50).allow('', null),
}).custom((v, helpers) => {
  if (v.movement_type === 'adjustment' && !v.notes) return helpers.message('Catatan wajib diisi untuk penyesuaian');
  return v;
});

router.post('/:id/movements', validate(idParam, 'params'), validate(moveSchema), asyncH(async (req, res) => {
  const b = req.body;
  const signed = signedQuantity(b.movement_type, b.quantity);
  const date = typeof b.movement_date === 'string' ? b.movement_date.slice(0, 10) : new Date(b.movement_date).toISOString().slice(0, 10);
  const result = await pool.withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM items WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Item tidak ditemukan');
    const item = rows[0];
    if (item.status !== 'active') throw new AppError('VALIDATION_ERROR', 'Item nonaktif tidak bisa dicatat stoknya');
    if (!item.track_inventory) throw new AppError('VALIDATION_ERROR', 'Item ini dibuat sesuai pesanan, stok tidak dilacak');
    const after = applyMovement(item.current_stock, signed, item.unit);
    const [ins] = await conn.query(
      `INSERT INTO inventory_movements (item_id, movement_date, movement_type, source, quantity, stock_before, stock_after, notes, reference_id, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [item.id, date, b.movement_type, b.source, signed, item.current_stock, after, b.notes || null, b.reference_id || null, req.user.id]
    );
    await conn.query('UPDATE items SET current_stock = ? WHERE id = ?', [after, item.id]);
    return { movement_id: ins.insertId, stock_before: item.current_stock, stock_after: after, quantity: signed };
  });
  created(res, result, 'Stok berhasil dicatat');
}));

module.exports = router;
