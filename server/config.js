'use strict';

const path = require('node:path');
const Core = require('../lib/core.js');

const DEFAULT_SECRET = 'jobvania-development-secret-change-me';

function loadConfig(env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const secret = env.JOBVANIA_SECRET || DEFAULT_SECRET;
  if (nodeEnv === 'production' && secret === DEFAULT_SECRET) {
    throw new Error('JOBVANIA_SECRET must be set to a unique random value in production');
  }
  const port = Core.safeInt(env.PORT, 8787, 1, 65535);
  const dataDir = path.resolve(env.JOBVANIA_DATA_DIR || path.join(__dirname, '..', '.data'));

  const origins = String(env.JOBVANIA_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return Object.freeze({
    nodeEnv,
    port,
    host: env.JOBVANIA_HOST || '127.0.0.1',
    secret,
    dataDir,
    dataFile: path.join(dataDir, 'leaderboard.json'),
    allowedOrigins: Object.freeze(origins),
    trustProxy: env.JOBVANIA_TRUST_PROXY === '1',
    sessionTtlMs: 5 * 60 * 1000,
    sessionRate: { windowMs: 60_000, max: 12 },
    submitRate: { windowMs: 60_000, max: 6 },
    maxBodyBytes: 64 * 1024,
    maxEntriesPerBoard: 100
  });
}

module.exports = { loadConfig, DEFAULT_SECRET };
