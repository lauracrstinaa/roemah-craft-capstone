const ok = (res, data = null, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, data, message });

const created = (res, data, message = 'Berhasil dibuat') => ok(res, data, message, 201);

module.exports = { ok, created };
