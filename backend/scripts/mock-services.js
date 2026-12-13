// Mock layanan AI (FastAPI, tim AI) dan DS (tim DS) untuk uji integrasi FS tanpa menunggu tim lain.
// Mengikuti kontrak di INTEGRASI-AI-DS.md (dan docs/api-contract.md). Tanpa dependensi tambahan (modul http bawaan Node).
//
// Pakai:   npm run mock
// Lalu di backend/.env:
//   AI_SERVICE_URL=http://localhost:8001
//   AI_SERVICE_KEY=mock-key
//   DS_SERVICE_URL=http://localhost:8002
// dan di frontend/.env:
//   VITE_DS_DASHBOARD_URL=http://localhost:8002
//
// Pesan khusus untuk menguji jalur gagal (ketik di bot / playground):
//   #timeout -> AI diam lebih lama dari AI_TIMEOUT_MS  -> backend harus balas pesan cadangan (status=fallback)
//   #kuota   -> AI balas 429                           -> status=fallback
//   #error   -> AI balas 500                           -> status=error
//
// Opsi env: MOCK_AI_PORT (8001), MOCK_DS_PORT (8002), MOCK_AI_KEY (mock-key), MOCK_AI_DELAY_MS (300),
//           MOCK_TIMEOUT_MS (15000, lama diam untuk #timeout)
const http = require('http');
const path = require('path');
const fs = require('fs');

const AI_PORT = Number(process.env.MOCK_AI_PORT || 8001);
const DS_PORT = Number(process.env.MOCK_DS_PORT || 8002);
const AI_KEY = process.env.MOCK_AI_KEY || 'mock-key';
const DELAY = Number(process.env.MOCK_AI_DELAY_MS || 300);
const HANG = Number(process.env.MOCK_TIMEOUT_MS || 15000);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Access-Control-Allow-Origin': '*' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};
const readJson = (req) => new Promise((resolve) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { resolve(null); } });
});
const log = (svc, msg) => console.log(`[${new Date().toLocaleTimeString('id-ID')}] ${svc} ${msg}`);

// ---------- AI: klasifikasi intent & sentimen berbasis kata kunci ----------
const RULES = [
  { intent: 'keluhan', words: ['rusak', 'layu', 'kecewa', 'telat', 'terlambat', 'lambat', 'komplain', 'jelek', 'salah kirim', 'tidak sesuai', 'refund', 'busuk', 'patah'],
    response: 'Mohon maaf atas ketidaknyamanannya. Keluhan Anda sudah kami catat dan akan segera ditindaklanjuti oleh pemilik toko.' },
  { intent: 'cara_pemesanan', words: ['pesan', 'order', 'beli', 'cara', 'dp', 'transfer', 'bayar', 'kirim', 'antar', 'ongkir'],
    response: 'Untuk memesan, kirim jenis buket, budget, dan tanggal ambil/kirim. Pembayaran DP 50% via transfer, sisanya saat pengambilan.' },
  { intent: 'informasi_usaha', words: ['alamat', 'lokasi', 'jam', 'buka', 'tutup', 'dimana', 'di mana', 'libur', 'kontak'],
    response: 'Roemah Craft berada di Bekasi dan buka setiap hari pukul 09.00 sampai 20.00 WIB.' },
  { intent: 'informasi_produk', words: ['harga', 'buket', 'bunga', 'mawar', 'lily', 'bloombox', 'katalog', 'ready', 'stok', 'warna', 'berapa'],
    response: 'Buket bunga segar mulai Rp75.000, bloombox mulai Rp150.000. Warna dan jenis bunga bisa disesuaikan dengan stok yang tersedia.' },
];
const NEGATIVE = ['rusak', 'layu', 'kecewa', 'telat', 'terlambat', 'lambat', 'jelek', 'buruk', 'parah', 'mahal', 'tidak sesuai', 'marah', 'busuk', 'patah'];

function classify(message) {
  const m = message.toLowerCase();
  if (m.includes('tiket kereta')) {
    return { intent: null, intent_confidence: null, sentiment: null, response: 'Saya hanya bisa membantu soal Roemah Craft. (jawaban mock)' };
  }
  const scored = RULES.map((r) => ({ ...r, hits: r.words.filter((w) => m.includes(w)).length })).sort((a, b) => b.hits - a.hits);
  const best = scored[0].hits ? scored[0] : RULES[3]; // tanpa kata kunci -> anggap tanya produk
  const confidence = scored[0].hits ? Math.min(0.97, 0.7 + 0.09 * scored[0].hits) : 0.41;
  const negative = NEGATIVE.some((w) => m.includes(w));
  return {
    intent: best.intent,
    intent_confidence: Number(confidence.toFixed(4)),
    sentiment: best.intent === 'keluhan' ? (negative ? 'negatif' : 'positif') : null,
    response: `${best.response} (jawaban mock)`,
  };
}

const ai = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && url === '/health') return send(res, 200, { status: 'ok', service: 'mock-ai' });
  if (req.method === 'POST' && url === '/chat') {
    if (req.headers['x-api-key'] !== AI_KEY) { log('AI ', '401 X-API-Key salah'); return send(res, 401, { detail: 'Invalid API key' }); }
    const body = await readJson(req);
    if (!body || typeof body.message !== 'string' || !body.message.trim()) return send(res, 422, { detail: 'message wajib diisi' });
    const msg = body.message.trim();
    if (msg.includes('#timeout')) { log('AI ', `diam ${HANG} ms (uji timeout)`); await sleep(HANG); return send(res, 200, classify(msg)); }
    if (msg.includes('#kuota')) { log('AI ', '429 (uji kuota habis)'); return send(res, 429, { detail: 'Quota exceeded' }); }
    if (msg.includes('#error')) { log('AI ', '500 (uji error)'); return send(res, 500, { detail: 'Internal error' }); }
    await sleep(DELAY);
    const out = classify(msg);
    log('AI ', `"${msg.slice(0, 50)}" -> ${out.intent} (${out.intent_confidence}), ${out.sentiment}`);
    return send(res, 200, out);
  }
  send(res, 404, { detail: 'Not found' });
});

// ---------- DS: prediksi pemakaian bahan mingguan + halaman dashboard untuk iframe ----------
function predictions() {
  let items = [];
  try { items = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'sim', 'items.json'), 'utf8')); } catch { /* tanpa data sim */ }
  const tracked = items.filter((i) => i.track_inventory === 1 || i.track_inventory === true);
  const src = tracked.length ? tracked : [{ sku: 'BST-MWR', product: 'Mawar merah', unit: 'tangkai', current_stock: 40, minimum_stock: 20 }];
  return src.map((i, idx) => {
    const pakai = 15 + ((idx * 37) % 60); // angka tetap (deterministik) supaya mudah dicek
    const stok = Number(i.current_stock ?? 0);
    const kurang = Math.max(0, pakai + Number(i.minimum_stock || 0) - stok);
    return {
      sku: i.sku,
      product: [i.product, i.variant].filter(Boolean).join(' '),
      satuan: i.unit,
      stok_saat_ini: stok,
      prediksi_pakai_minggu_depan: pakai,
      saran_restock: kurang,
    };
  });
}

const dashboardHtml = () => {
  const rows = predictions().map((p) => `<tr><td>${p.sku}</td><td>${p.product}</td><td class="n">${p.stok_saat_ini}</td><td class="n">${p.prediksi_pakai_minggu_depan}</td><td class="n ${p.saran_restock ? 'warn' : ''}">${p.saran_restock || '-'}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Mock Dashboard DS</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;color:#2A0A18;background:#fff}h1{font-size:20px;color:#8A0E37;margin:0 0 4px}
p{color:#765D6D;margin:0 0 16px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:8px 12px;border-bottom:1px solid #FAE7EE;text-align:left}
th{font-size:12px;text-transform:uppercase;color:#765D6D}.n{text-align:right;font-variant-numeric:tabular-nums}.warn{color:#A3200F;font-weight:600}</style></head>
<body><h1>Dashboard DS (mock)</h1><p>Pengganti sementara dashboard Streamlit. Prediksi pemakaian bahan minggu depan dan saran restock.</p>
<table><thead><tr><th>SKU</th><th>Produk</th><th class="n">Stok</th><th class="n">Prediksi pakai</th><th class="n">Saran restock</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
};

const ds = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method !== 'GET') return send(res, 405, { detail: 'Method not allowed' });
  if (url === '/health') return send(res, 200, { status: 'ok', service: 'mock-ds' });
  if (url === '/predictions') { log('DS ', 'GET /predictions'); return send(res, 200, predictions()); }
  if (url === '/') return send(res, 200, dashboardHtml(), 'text/html');
  send(res, 404, { detail: 'Not found' });
});

ai.listen(AI_PORT, () => log('AI ', `mock jalan di http://localhost:${AI_PORT}  (POST /chat, GET /health, X-API-Key: ${AI_KEY})`));
ds.listen(DS_PORT, () => log('DS ', `mock jalan di http://localhost:${DS_PORT}  (GET /predictions, GET / dashboard)`));
