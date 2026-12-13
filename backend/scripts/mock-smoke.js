// Uji integrasi AI & DS memakai mock (scripts/mock-services.js). Membuktikan T-035 s.d. T-040 tanpa layanan asli.
// Pakai: npm run mock:test   (butuh MySQL + npm run migrate + npm run seed)
// Mock dan backend dijalankan otomatis di dalam proses ini; tidak perlu `npm run mock` atau `npm run dev` terpisah.
const assert = require('node:assert');

// Arahkan backend ke mock SEBELUM modul app dimuat (dotenv tidak menimpa variabel yang sudah ada).
Object.assign(process.env, {
  MOCK_AI_PORT: '18001', MOCK_DS_PORT: '18002', MOCK_AI_KEY: 'smoke-key', MOCK_AI_DELAY_MS: '50', MOCK_TIMEOUT_MS: '3000',
  AI_SERVICE_URL: 'http://127.0.0.1:18001', AI_SERVICE_KEY: 'smoke-key', AI_TIMEOUT_MS: '1500',
  DS_SERVICE_URL: 'http://127.0.0.1:18002', TELEGRAM_WEBHOOK_SECRET: 'smoke-secret', TELEGRAM_BOT_TOKEN: '',
});
require('./mock-services');
const app = require('../src/app');
const pool = require('../src/db/pool');

let base; let server; let pass = 0; let fail = 0;
const call = async (method, url, { token, body, headers } = {}) => {
  const r = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json() };
};
const t = async (name, fn) => {
  try { await fn(); pass++; console.log('  ok  ', name); } catch (e) { fail++; console.log('  FAIL', name, '\n      ', e.message); }
};

(async () => {
  await new Promise((r) => setTimeout(r, 200)); // beri waktu mock listen
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  let owner; let admin;
  const play = (message) => call('POST', '/ai/playground', { token: owner, body: { message } });

  console.log('\nUji integrasi dengan mock AI & DS\n');
  await t('login owner & admin', async () => {
    const o = await call('POST', '/auth/login', { body: { username: 'owner', password: process.env.SEED_OWNER_PASSWORD || 'owner12345' } });
    const a = await call('POST', '/auth/login', { body: { username: 'admin', password: process.env.SEED_ADMIN_PASSWORD || 'admin12345' } });
    assert.strictEqual(o.status, 200, 'login owner gagal (sudah npm run seed?)'); assert.strictEqual(a.status, 200);
    owner = o.body.data.token; admin = a.body.data.token;
  });
  if (!owner) { console.log('\nBerhenti: tidak bisa login.'); return finish(); }
  const beforeSentiment = await call('GET', '/ai/sentiment/summary', { token: owner });
  assert.strictEqual(beforeSentiment.status, 200);

  await t('/health melaporkan ai_service ok', async () => {
    const r = await call('GET', '/health');
    assert.strictEqual(r.body.data.ai_service, 'ok');
  });
  await t('pertanyaan produk -> intent informasi_produk, status success', async () => {
    const r = await play('Berapa harga buket mawar merah?');
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body.data.intent, 'informasi_produk'); assert.strictEqual(r.body.data.status, 'success');
  });
  await t('keluhan dari bot -> otomatis masuk inbox keluhan berstatus baru', async () => {
    const w = await call('POST', '/webhooks/telegram', {
      headers: { 'X-Telegram-Bot-Api-Secret-Token': 'smoke-secret' },
      body: { message: { chat: { id: 555 }, text: 'Bunganya sudah layu waktu sampai, saya kecewa' } },
    });
    const id = w.body.data.id;
    const c = await call('GET', '/ai/complaints', { token: owner });
    const row = c.body.data.find((x) => x.conversation_id === id);
    assert.ok(row, 'keluhan tidak muncul di /ai/complaints'); assert.strictEqual(row.status, 'baru'); assert.strictEqual(row.sentiment, 'negatif');
  });
  await t('playground: keluhan uji TIDAK masuk inbox & respons berisi intent/sentimen/latensi', async () => {
    const r = await play('Pesanan saya telat dan rusak');
    assert.strictEqual(r.body.data.intent, 'keluhan'); assert.strictEqual(r.body.data.sentiment, 'negatif');
    assert.ok(typeof r.body.data.intent_confidence === 'number'); assert.ok(typeof r.body.data.latency_ms === 'number');
    const c = await call('GET', '/ai/complaints', { token: owner });
    assert.ok(!c.body.data.some((x) => x.conversation_id === r.body.data.id), 'pesan uji masuk inbox keluhan');
  });
  await t('AI timeout -> pesan cadangan, status fallback', async () => {
    const r = await play('halo #timeout');
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body.data.status, 'fallback'); assert.match(r.body.data.response, /Maaf, asisten sedang bermasalah/);
  });
  await t('AI kuota habis (429) -> status fallback', async () => {
    const r = await play('halo #kuota'); assert.strictEqual(r.body.data.status, 'fallback');
  });
  await t('AI error (500) -> status error, backend tetap hidup', async () => {
    const r = await play('halo #error'); assert.strictEqual(r.body.data.status, 'error');
    const h = await call('GET', '/health'); assert.strictEqual(h.status, 200);
  });
  await t('riwayat percakapan & ringkasan sentimen terisi', async () => {
    const c = await call('GET', '/ai/conversations?limit=10', { token: owner });
    assert.ok(c.body.data.length >= 5);
    const s = await call('GET', '/ai/sentiment/summary', { token: owner });
    assert.strictEqual(s.body.data.total, beforeSentiment.body.data.total + 1);
    assert.strictEqual(s.body.data.negatif, beforeSentiment.body.data.negatif + 1);
  });
  await t('webhook Telegram tanpa secret ditolak (401)', async () => {
    const r = await call('POST', '/webhooks/telegram', { body: { message: { chat: { id: 1 }, text: 'halo' } } });
    assert.strictEqual(r.status, 401);
  });
  await t('webhook Telegram dengan secret diproses, customer_ref di-hash SHA-256', async () => {
    const r = await call('POST', '/webhooks/telegram', {
      headers: { 'X-Telegram-Bot-Api-Secret-Token': 'smoke-secret' },
      body: { message: { chat: { id: 987654321 }, text: 'Jam buka toko sampai jam berapa?' } },
    });
    assert.strictEqual(r.status, 200);
    const c = await call('GET', '/ai/conversations?limit=1', { token: owner });
    const row = c.body.data[0];
    assert.strictEqual(row.channel, 'telegram'); assert.strictEqual(row.intent, 'informasi_usaha');
    assert.match(row.customer_ref, /^[a-f0-9]{64}$/); assert.ok(!row.customer_ref.includes('987654321'));
  });
  await t('prediksi DS tampil untuk owner', async () => {
    const r = await call('GET', '/analytics/predictions', { token: owner });
    assert.strictEqual(r.status, 200); assert.ok(Array.isArray(r.body.data) && r.body.data.length);
    assert.ok('saran_restock' in r.body.data[0]);
  });
  await t('prediksi DS ditolak untuk admin (403)', async () => {
    const r = await call('GET', '/analytics/predictions', { token: admin }); assert.strictEqual(r.status, 403);
  });

  finish();
})().catch((e) => { console.error(e); fail++; finish(); });

function finish() {
  console.log(`\n${pass} lulus, ${fail} gagal`);
  console.log('Catatan: data uji tersimpan di ai_conversations/complaints (channel web & telegram).');
  process.exit(fail ? 1 : 0);
}
