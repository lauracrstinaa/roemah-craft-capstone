// Jalankan hanya di Preview dengan database uji. Playground menyimpan satu pesan sintetis.
const { equal, ok } = require('node:assert/strict');

function previewOrigin(rawUrl) {
  const url = new URL(rawUrl);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash
      || (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))) {
    throw new Error('Gunakan origin HTTPS Preview atau origin HTTP loopback tanpa kredensial.');
  }
  return url.origin;
}

async function verifyPreview(origin, credentials, report = console.log) {
  const base = `${previewOrigin(origin)}/api/v1`;
  const { owner, admin } = credentials;
  if (![owner?.username, owner?.password, admin?.username, admin?.password].every(Boolean)) {
    throw new Error('Setel username dan password akun uji owner serta admin.');
  }

  async function request(path, { token, body, status = 200 } = {}) {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${base}${path}`, {
      method: body ? 'POST' : 'GET', headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (response.status !== status) throw new Error(`${path}: HTTP ${response.status}, diharapkan ${status}.`);
    if (status !== 200) return;
    const json = await response.json();
    if (json.success !== true || json.data == null) throw new Error(`${path}: respons aplikasi tidak valid.`);
    return json.data;
  }

  const health = await request('/health');
  equal(health.database, 'ok', 'MySQL Preview belum siap.');
  equal(health.ai_service, 'ok', 'FastAPI AI Preview belum siap.');
  report('LULUS health Express, MySQL, dan FastAPI AI.');

  const ownerLogin = await request('/auth/login', { body: owner });
  const adminLogin = await request('/auth/login', { body: admin });
  equal(ownerLogin.user?.role, 'owner', 'Akun uji owner tidak memiliki peran owner.');
  equal(adminLogin.user?.role, 'admin', 'Akun uji admin tidak memiliki peran admin.');
  ok(ownerLogin.token && adminLogin.token, 'Token login uji tidak tersedia.');
  const token = ownerLogin.token;
  await request('/analytics/overview', { token: adminLogin.token, status: 403 });
  await request('/analytics/predictions', { token: adminLogin.token, status: 403 });
  await request('/analytics/overview', { status: 401 });
  report('LULUS login owner/admin dan pembatasan akses analitik.');

  const overview = await request('/analytics/overview', { token });
  const predictions = await request('/analytics/predictions', { token });
  ok(Number.isFinite(overview.sales_net) && ['demo', 'verified'].includes(overview.data_kind),
    'Ringkasan analitik tidak memiliki total penjualan atau label sumber yang valid.');
  ok(Array.isArray(predictions) && predictions.length > 0, 'Prediksi stok tidak berisi data untuk demo.');
  await request('/analytics/overview?start=2026-12-02&end=2026-12-01', { token, status: 400 });
  report(`LULUS ringkasan ${overview.data_kind}, ${predictions.length} prediksi, dan validasi tanggal.`);

  const answer = await request('/ai/playground', { token, body: { message: 'Berapa harga buket snack varian 2?' } });
  equal(answer.response_mode, 'generated', 'Playground belum menerima jawaban generatif dari FastAPI.');
  ok(answer.response?.includes('Buket Snack Varian 2: Rp120.000'), 'Jawaban tidak memuat fakta katalog demo yang diharapkan.');
  report('LULUS jawaban generatif dengan fakta katalog melalui Express Preview.');
}

if (require.main === module) {
  verifyPreview(process.argv[2], {
    owner: { username: process.env.PREVIEW_OWNER_USER, password: process.env.PREVIEW_OWNER_PASSWORD },
    admin: { username: process.env.PREVIEW_ADMIN_USER, password: process.env.PREVIEW_ADMIN_PASSWORD },
  }).catch((error) => {
    console.error(`GAGAL: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { verifyPreview };
