const crypto = require('crypto');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

const hashRef = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');

const fallbackMessage = () =>
  `Maaf, asisten sedang bermasalah. Silakan ${env.ai.ownerContact}.`;

// Panggil FastAPI /chat dengan timeout. Kontrak (T-003): POST {message} -> {intent, intent_confidence, sentiment, response}
async function askAI(message) {
  if (!env.ai.url) throw new AppError('AI_TIMEOUT', 'Layanan AI belum dikonfigurasi');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), env.ai.timeoutMs);
  const started = Date.now();
  try {
    const res = await fetch(`${env.ai.url.replace(/\/$/, '')}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': env.ai.key },
      body: JSON.stringify({ message }),
      signal: ctrl.signal,
    });
    if (res.status === 429) throw new AppError('AI_QUOTA_EXCEEDED', 'Kuota layanan AI habis');
    if (!res.ok) throw new AppError('INTERNAL_ERROR', `Layanan AI error (${res.status})`);
    const data = await res.json();
    return { ...data, latency_ms: Date.now() - started };
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (e.name === 'AbortError') throw new AppError('AI_TIMEOUT', 'Layanan AI tidak merespons');
    throw new AppError('AI_TIMEOUT', 'Layanan AI tidak dapat dihubungi');
  } finally {
    clearTimeout(timer);
  }
}

// Proses pesan -> simpan ke ai_conversations (+ complaints bila keluhan). Tidak pernah melempar ke pemanggil.
async function processMessage(conn, { channel, customerRaw, message }) {
  let result; let status = 'success';
  try {
    result = await askAI(message);
  } catch (e) {
    status = e.code === 'AI_TIMEOUT' || e.code === 'AI_QUOTA_EXCEEDED' ? 'fallback' : 'error';
    result = { response: fallbackMessage(), latency_ms: null };
  }
  const [ins] = await conn.query(
    `INSERT INTO ai_conversations
     (channel, customer_ref, message, intent, intent_confidence, sentiment, response, latency_ms, status)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [channel, customerRaw ? hashRef(customerRaw) : null, message, result.intent || null,
     result.intent_confidence ?? null, result.sentiment || null, result.response, result.latency_ms, status]
  );
  // Pesan uji dari playground (channel 'web') tidak dibuatkan keluhan, supaya inbox hanya berisi pelanggan asli.
  if (result.intent === 'keluhan' && channel !== 'web') {
    await conn.query('INSERT INTO complaints (conversation_id) VALUES (?)', [ins.insertId]);
  }
  return {
    id: ins.insertId, response: result.response, intent: result.intent || null,
    intent_confidence: result.intent_confidence ?? null, sentiment: result.sentiment || null,
    latency_ms: result.latency_ms ?? null, status,
  };
}

module.exports = { askAI, processMessage, hashRef, fallbackMessage };
