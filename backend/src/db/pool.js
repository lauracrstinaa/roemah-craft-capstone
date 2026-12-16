const mysql = require('mysql2/promise');
const env = require('../config/env');

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  // TiDB Cloud/MySQL memutus koneksi yang lama menganggur; tanpa ini pool
  // memakai koneksi mati dan request gagal dengan ECONNRESET.
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  maxIdle: 2,
  idleTimeout: 60000,
  charset: 'utf8mb4',
  dateStrings: true, // DATE/DATETIME kembali sebagai string
  supportBigNumbers: true,
  bigNumberStrings: false,
  ssl: env.db.ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
});

// Jalankan fn(conn) dalam satu transaksi.
pool.withTransaction = async (fn) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

module.exports = pool;
