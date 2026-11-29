'use strict';

const http = require('node:http');
const Core = require('../lib/core.js');
const { loadConfig } = require('./config.js');
const {
  createToken, RateLimiter, validateRun, RankedStore
} = require('./leaderboard.js');

function start(config, injectedStore) {
  const store = injectedStore || new RankedStore(config.dataFile, config.maxEntriesPerBoard);
  const usedSids = new Set();
  const sessionLimiter = new RateLimiter(config.sessionRate.windowMs, config.sessionRate.max);
  const submitLimiter = new RateLimiter(config.submitRate.windowMs, config.submitRate.max);
  const janitor = setInterval(() => {
    sessionLimiter.prune();
    submitLimiter.prune();
    if (usedSids.size > 10000) usedSids.clear();
  }, 60_000);
  janitor.unref();

  function clientIp(req) {
    let ip = req.socket.remoteAddress || 'unknown';
    if (config.trustProxy && req.headers['x-forwarded-for']) {
      ip = String(req.headers['x-forwarded-for']).split(',')[0].trim() || ip;
    }
    return ip.slice(0, 64);
  }

  function originAllowed(origin) {
    if (!origin) return true;
    if (origin === 'null') return config.nodeEnv !== 'production';
    return config.allowedOrigins.includes(origin);
  }

  function setHeaders(res, req, status, body) {
    const origin = req.headers.origin;
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
      'Vary': 'Origin',
      ...(originAllowed(origin) && origin ? { 'Access-Control-Allow-Origin': origin } : {}),
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
  }

  function send(res, req, status, payload) {
    const body = JSON.stringify(payload);
    setHeaders(res, req, status, body);
    res.end(body);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      let rejected = false;
      req.on('data', (chunk) => {
        if (rejected) return;
        size += chunk.length;
        if (size > config.maxBodyBytes) {
          rejected = true;
          req.resume();
          reject(new Error('payload too large'));
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => { if (!rejected) resolve(Buffer.concat(chunks).toString('utf8')); });
      req.on('error', reject);
    });
  }

  async function parseJson(req) {
    const raw = await readBody(req);
    if (!raw || raw.length > config.maxBodyBytes) throw new Error('empty or oversized payload');
    return JSON.parse(raw);
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'OPTIONS') { send(res, req, 204, {}); return; }

    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        send(res, req, 200, { ok: true, version: Core.VERSION, boards: Object.keys(Core.BOARDS) });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/scores') {
        const board = url.searchParams.get('board') || 'streak';
        if (!Object.prototype.hasOwnProperty.call(Core.BOARDS, board)) {
          send(res, req, 400, { ok: false, reason: 'unknown board' }); return;
        }
        send(res, req, 200, { board, scores: store.top(board, url.searchParams.get('limit') || 20) });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/session') {
        const ip = clientIp(req);
        if (!sessionLimiter.allow(ip)) { send(res, req, 429, { ok: false, reason: 'rate limited' }); return; }
        const { token } = createToken(config.secret, ip, Date.now(), config.sessionTtlMs);
        send(res, req, 200, { token, expiresInMs: config.sessionTtlMs });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/scores') {
        const ip = clientIp(req);
        if (!submitLimiter.allow(ip)) { send(res, req, 429, { ok: false, reason: 'rate limited' }); return; }
        let body;
        try { body = await parseJson(req); }
        catch (err) {
          const tooLarge = err && err.message === 'payload too large';
          send(res, req, tooLarge ? 413 : 400, { ok: false, reason: tooLarge ? 'payload too large' : 'invalid JSON' });
          return;
        }
        const result = validateRun(body, {
          secret: config.secret,
          ip,
          now: Date.now(),
          usedSids
        });
        if (!result.ok) { send(res, req, 400, { ok: false, reason: result.reason }); return; }
        const rank = store.add(result.entry);
        send(res, req, 201, { ok: true, rank, score: result.entry.score, board: result.entry.board });
        return;
      }

      send(res, req, 404, { ok: false, reason: 'not found' });
    } catch (err) {
      send(res, req, 500, { ok: false, reason: 'internal error' });
    }
  });

  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.maxRequestsPerSocket = 40;

  function stop() {
    clearInterval(janitor);
    return new Promise((resolve) => server.close(() => resolve()));
  }

  return { server, store, stop, usedSids };
}

if (require.main === module) {
  let config;
  try { config = loadConfig(process.env); }
  catch (err) { console.error(err.message); process.exit(1); }
  const app = start(config);
  app.server.listen(config.port, config.host, () => {
    console.log(`Jobvania leaderboard listening on http://${config.host}:${config.port} (${config.nodeEnv})`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      app.stop().then(() => process.exit(0));
    });
  }
}

module.exports = { start };
