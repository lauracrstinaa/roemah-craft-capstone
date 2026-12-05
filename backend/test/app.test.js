const test = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');

let server; let base;
test.before(async () => { await new Promise((r) => { server = app.listen(0, r); }); base = `http://127.0.0.1:${server.address().port}/api/v1`; });
test.after(() => server.close());

test('protected endpoint tanpa token => 401 format standar', async () => {
  const r = await fetch(`${base}/items`);
  const j = await r.json();
  assert.strictEqual(r.status, 401);
  assert.strictEqual(j.success, false);
  assert.strictEqual(j.error.code, 'UNAUTHORIZED');
});

test('login tanpa body => 400 VALIDATION_ERROR', async () => {
  const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(r.status, 400);
  assert.strictEqual((await r.json()).error.code, 'VALIDATION_ERROR');
});

test('route tak dikenal => 404', async () => {
  const r = await fetch(`${base}/nope`);
  assert.strictEqual(r.status, 404);
});

test('webhook tanpa secret => 401', async () => {
  const r = await fetch(`${base}/webhooks/telegram`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(r.status, 401);
});
