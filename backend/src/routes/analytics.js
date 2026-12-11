const router = require('express').Router();
const Joi = require('joi');
const env = require('../config/env');
const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncH = require('../utils/async');
const { AppError } = require('../utils/errors');
const { ok } = require('../utils/response');

const day = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/);
const nonnegative = Joi.number().min(0).required();
const forecastRow = Joi.object({
  sku: Joi.string().min(1).required(),
  product: Joi.string().min(1).required(),
  unit: Joi.string().allow(''),
  stock_on_hand: Joi.number().min(0),
  prediksi_pakai_minggu_depan: nonnegative,
  saran_restock: nonnegative,
});
const forecastResponse = Joi.object({
  rows: Joi.array().items(forecastRow).unique('sku').required(),
  data_kind: Joi.string().valid('demo', 'verified'),
  data_through: day,
  forecast_from: day,
  forecast_through: day,
  reason: Joi.string().valid('insufficient_history'),
});
const ranking = Joi.array().items(Joi.object({
  label: Joi.string().min(1).required(), amount: nonnegative,
})).required();
const overviewResponse = Joi.object({
  from: day.required(), to: day.required(), data_from: day.required(), data_through: day.required(),
  data_kind: Joi.string().valid('demo', 'verified').required(),
  sales_net: nonnegative, orders: nonnegative, units: nonnegative,
  cash_income: nonnegative, cash_expense: nonnegative, channels: ranking, top_products: ranking,
});
const safeData = { stripUnknown: true, convert: false };

router.use(requireAuth, requireRole('owner'));

async function fromDS(path) {
  if (!env.dsUrl) {
    throw new AppError('DS_UNAVAILABLE', 'Layanan analitik belum dikonfigurasi.');
  }
  try {
    const response = await fetch(`${env.dsUrl.replace(/\/$/, '')}/${path}`, {
      headers: env.dsKey ? { 'X-API-Key': env.dsKey } : {},
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 422) throw new AppError('VALIDATION_ERROR', 'Periksa kembali rentang tanggal analitik.');
    if (!response.ok) throw new Error('DS service error');
    return await response.json();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('DS_UNAVAILABLE', 'Layanan analitik sedang tidak tersedia. Coba lagi nanti.');
  }
}

router.get('/predictions', asyncH(async (req, res) => {
  const data = await fromDS('predictions');
  const { error, value } = forecastResponse.validate(Array.isArray(data) ? { rows: data } : data, safeData);
  if (error) throw new AppError('DS_UNAVAILABLE', 'Format data prediksi stok belum sesuai.');
  const { rows, ...meta } = value;
  res.json({ success: true, data: rows, message: 'OK', meta });
}));

router.get('/overview', validate(Joi.object({ start: day, end: day }), 'query'), asyncH(async (req, res) => {
  const query = new URLSearchParams(req.query);
  const data = await fromDS(`overview?${query}`);
  const { error, value } = overviewResponse.validate(data, safeData);
  if (error) throw new AppError('DS_UNAVAILABLE', 'Format ringkasan analitik belum sesuai.');
  ok(res, value);
}));

module.exports = router;
