// Cek apakah layanan AI / DS milik tim lain sudah sesuai kontrak (INTEGRASI-AI-DS.md). Tidak butuh database.
//
// Pakai:
//   Setel AI_SERVICE_KEY, lalu jalankan node scripts/cek-layanan.js ai <AI_SERVICE_URL>
//   node scripts/cek-layanan.js ds <DS_SERVICE_URL> [URL_DASHBOARD_STREAMLIT]
// Contoh (terhadap mock):
//   node scripts/cek-layanan.js ai http://localhost:8001 mock-key
//   node scripts/cek-layanan.js ds http://localhost:8002 http://localhost:8002
const [, , kind, rawUrl, arg3] = process.argv;
const TIMEOUT_MS = 10000; // sama dengan batas tunggu backend (AI_TIMEOUT_MS)
const INTENTS = ['informasi_produk', 'cara_pemesanan', 'keluhan', 'informasi_usaha'];
const SENTIMENTS = ['positif', 'negatif'];

let pass = 0; let fail = 0; let warn = 0;
const ok = (m) => { pass++; console.log(`  ✔ ${m}`); };
const bad = (m, why) => { fail++; console.log(`  ✖ ${m}${why ? `\n      -> ${why}` : ''}`); };
const note = (m) => { warn++; console.log(`  ! ${m}`); };

async function req(url, opts = {}) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS + 2000);
  const started = Date.now();
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal });
    const text = await r.text(); let json = null;
    try { json = JSON.parse(text); } catch { /* bukan JSON */ }
    return { status: r.status, headers: r.headers, text, json, ms: Date.now() - started };
  } catch (e) {
    return { error: e.name === 'AbortError' ? `tidak menjawab dalam ${TIMEOUT_MS + 2000} ms` : e.message, ms: Date.now() - started };
  } finally { clearTimeout(t); }
}

async function cekAI(base, key) {
  if (!key) return bad('AI_SERVICE_KEY diperlukan untuk verifikasi /chat');
  console.log(`\nCek layanan AI: ${base}\n`);
  const h = await req(`${base}/health`);
  if (h.error) return bad('GET /health bisa dihubungi', h.error);
  h.status === 200 ? ok('GET /health -> 200') : bad('GET /health -> 200', `dapat ${h.status}`);

  const chat = (message, k) => req(`${base}/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(k !== undefined ? { 'X-API-Key': k } : {}) }, body: JSON.stringify({ message }),
  });

  const noKey = await chat('halo', undefined);
  [401, 403].includes(noKey.status) ? ok(`POST /chat tanpa X-API-Key ditolak (${noKey.status})`) : bad('POST /chat tanpa X-API-Key ditolak (401/403)', `dapat ${noKey.status ?? noKey.error}`);
  const wrongKey = await chat('halo', 'kunci-salah-xyz');
  [401, 403].includes(wrongKey.status) ? ok(`POST /chat dengan key salah ditolak (${wrongKey.status})`) : bad('POST /chat dengan key salah ditolak (401/403)', `dapat ${wrongKey.status ?? wrongKey.error}`);

  const samples = [
    ['Berapa harga buket mawar merah?', 'informasi_produk'],
    ['Bagaimana cara pesan dan bayarnya?', 'cara_pemesanan'],
    ['Toko buka jam berapa dan alamatnya di mana?', 'informasi_usaha'],
    ['Bunganya sudah layu waktu sampai, saya kecewa', 'keluhan'],
    ['Bagaimana cara beli tiket kereta?', null],
  ];
  for (const [msg, expected] of samples) {
    const r = await chat(msg, key);
    const label = `"${msg}"`;
    if (r.error) { bad(label, r.error); continue; }
    if (r.status !== 200) { bad(label, `status ${r.status}: ${r.text.slice(0, 120)}`); continue; }
    const d = r.json; const problems = [];
    if (!d || typeof d !== 'object') problems.push('respons bukan JSON objek');
    else {
      if (d.intent !== null && !INTENTS.includes(d.intent)) problems.push('intent harus label yang dikenal atau null');
      if (d.intent_confidence !== null && (!Number.isFinite(d.intent_confidence) || d.intent_confidence < 0 || d.intent_confidence > 1)) problems.push('intent_confidence harus angka 0..1 atau null');
      if (d.sentiment !== null && !SENTIMENTS.includes(d.sentiment)) problems.push('sentiment harus positif, negatif, atau null');
      if (d.intent === 'keluhan' && expected === 'keluhan' && d.sentiment !== 'negatif') problems.push('keluhan ini harus terdeteksi sebagai negatif');
      if (d.intent !== expected) problems.push(`intent diharapkan ${JSON.stringify(expected)} (dapat ${JSON.stringify(d.intent)})`);
      if (typeof d.response !== 'string' || !d.response.trim()) problems.push('response harus teks tidak kosong');
    }
    if (r.ms > TIMEOUT_MS) problems.push(`terlalu lama (${r.ms} ms > ${TIMEOUT_MS} ms, backend akan memakai pesan cadangan)`);
    if (problems.length) { bad(label, problems.join('; ')); continue; }
    ok(`${label} -> ${d.intent} (${d.intent_confidence}), ${d.sentiment}, ${r.ms} ms`);
    if (r.ms > TIMEOUT_MS / 2) note(`  respons ${r.ms} ms mendekati batas ${TIMEOUT_MS} ms`);
  }
  const empty = await chat('', key);
  empty.status >= 400 && empty.status < 500 ? ok(`pesan kosong ditolak (${empty.status})`) : bad('pesan kosong harus ditolak', empty.status ?? empty.error);
}

async function cekDS(base, dashboard) {
  console.log(`\nCek layanan DS: ${base}\n`);
  const headers = process.env.DS_SERVICE_KEY ? { 'X-API-Key': process.env.DS_SERVICE_KEY } : {};
  const r = await req(`${base}/predictions`, { headers });
  if (r.error) bad('GET /predictions bisa dihubungi', r.error);
  else if (r.status !== 200) bad('GET /predictions -> 200', `dapat ${r.status}`);
  else if (r.json === null) bad('GET /predictions mengembalikan JSON', `isi: ${r.text.slice(0, 120)}`);
  else {
    ok(`GET /predictions -> 200 JSON (${r.ms} ms)`);
    const d = Array.isArray(r.json) ? r.json : r.json.rows;
    if (!Array.isArray(d)) bad('respons memiliki array rows');
    else if (!d.length) note('array kosong: halaman Analitik akan menulis "Belum ada prediksi"');
    else if (typeof d[0] !== 'object' || d[0] === null) note('isi array bukan objek: tidak bisa ditampilkan sebagai tabel');
    else {
      ok(`${d.length} baris, kolom: ${Object.keys(d[0]).join(', ')}`);
      const usul = ['sku', 'product', 'prediksi_pakai_minggu_depan', 'saran_restock'];
      const kurang = usul.filter((k) => !(k in d[0]));
      kurang.length ? note(`kolom usulan belum ada: ${kurang.join(', ')} (tidak wajib, tapi saran_restock > 0 ditandai merah)`) : ok('kolom usulan lengkap');
    }
    if (r.ms > TIMEOUT_MS) bad('GET /predictions di bawah 10 detik', `${r.ms} ms`);
  }
  if (!Array.isArray(r.json) && r.json?.rows) {
    const overview = await req(`${base}/overview`, { headers });
    if (overview.status === 200 && Number.isFinite(overview.json?.sales_net)) ok('GET /overview -> 200 dengan ringkasan penjualan');
    else bad('GET /overview harus menghasilkan ringkasan penjualan', overview.status ?? overview.error);
  }

  if (!dashboard) return note('URL dashboard Streamlit tidak diberikan, cek iframe dilewati');
  console.log(`\nCek dashboard untuk iframe: ${dashboard}\n`);
  const p = await req(dashboard);
  if (p.error) return bad('dashboard bisa dibuka', p.error);
  p.status === 200 ? ok('dashboard -> 200') : bad('dashboard -> 200', `dapat ${p.status}`);
  const xfo = (p.headers.get('x-frame-options') || '').toLowerCase();
  const csp = (p.headers.get('content-security-policy') || '').toLowerCase();
  if (xfo === 'deny' || xfo === 'sameorigin') bad('dashboard boleh di-embed (iframe)', `X-Frame-Options: ${xfo}`);
  else if (/frame-ancestors\s+('none'|'self')/.test(csp)) bad('dashboard boleh di-embed (iframe)', `CSP: ${csp.match(/frame-ancestors[^;]*/)[0]}`);
  else ok('tidak ada header yang memblokir iframe');
  if (/streamlit\.app/.test(dashboard) && !/embed=true/.test(dashboard)) note('untuk Streamlit Community Cloud, tambahkan ?embed=true di URL agar tampil rapi di iframe');
}

(async () => {
  if (!['ai', 'ds'].includes(kind) || !rawUrl) {
    console.log('Pakai:\n  node scripts/cek-layanan.js ai <AI_SERVICE_URL> (setel AI_SERVICE_KEY)\n  node scripts/cek-layanan.js ds <DS_SERVICE_URL> [URL_DASHBOARD]');
    process.exitCode = 2; return;
  }
  const base = rawUrl.replace(/\/$/, '');
  if (kind === 'ai') await cekAI(base, process.env.AI_SERVICE_KEY || arg3); else await cekDS(base, arg3);
  console.log(`\n${pass} lulus, ${fail} gagal, ${warn} catatan`);
  console.log(fail ? 'Belum sesuai kontrak: perbaiki poin bertanda ✖.' : 'Sesuai kontrak. Kirim URL (dan key) ke tim FS untuk diisi di backend/.env.');
  process.exitCode = fail ? 1 : 0; // jangan process.exit(): di Windows bisa crash saat koneksi fetch masih menutup
})();
