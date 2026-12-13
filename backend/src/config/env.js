require('dotenv').config();

const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin:
    process.env.CORS_ORIGIN === '*'
      ? '*'
      : (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'roemah_craft',
    ssl: process.env.DB_SSL === 'true',
  },
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  ai: {
    url: process.env.AI_SERVICE_URL || '',
    key: process.env.AI_SERVICE_KEY || '',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS || 10000),
    ownerContact: process.env.OWNER_CONTACT || 'hubungi pemilik toko secara langsung',
  },
  dsUrl: process.env.DS_SERVICE_URL || '',
  dsKey: process.env.DS_SERVICE_KEY || '',
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN || '',
    secret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
  },
};

module.exports = env;
