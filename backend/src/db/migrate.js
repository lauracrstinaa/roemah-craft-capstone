const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

(async () => {
  // Buat database bila belum ada, lalu jalankan semua migrasi berurutan.
  const base = {
    host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password,
    multipleStatements: true,
    ssl: env.db.ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  };
  const admin = await mysql.createConnection(base);
  await admin.query(
    `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await admin.changeUser({ database: env.db.database });
  await admin.query(
    'CREATE TABLE IF NOT EXISTS _migrations (name VARCHAR(100) PRIMARY KEY, run_at DATETIME DEFAULT CURRENT_TIMESTAMP)'
  );
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    const [done] = await admin.query('SELECT 1 FROM _migrations WHERE name = ?', [f]);
    if (done.length) { console.log('skip', f); continue; }
    await admin.query(fs.readFileSync(path.join(dir, f), 'utf8'));
    await admin.query('INSERT INTO _migrations (name) VALUES (?)', [f]);
    console.log('applied', f);
  }
  await admin.end();
})().catch((e) => { console.error(e); process.exit(1); });
