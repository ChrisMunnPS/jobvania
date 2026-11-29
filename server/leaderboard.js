'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const Core = require('../lib/core.js');

const STORE_SCHEMA = 1;

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function fromB64url(input) {
  return Buffer.from(input, 'base64url');
}

function hmac(secret, data) {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

function signPayload(payload, secret) {
  const body = b64url(JSON.stringify(payload));
  return body + '.' + hmac(secret, body);
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function createToken(secret, ip, now, ttlMs) {
  const sid = crypto.randomBytes(16).toString('hex');
  const payload = { sid, ip, iat: now, exp: now + ttlMs };
  return { token: signPayload(payload, secret), sid };
}

function verifyToken(token, secret, ip, now) {
  if (typeof token !== 'string' || token.length > 512) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  if (!safeEqual(parts[1], hmac(secret, parts[0]))) return null;
  let payload;
  try { payload = JSON.parse(fromB64url(parts[0]).toString('utf8')); }
  catch (err) { return null; }
  if (!payload || typeof payload !== 'object') return null;
  if (typeof payload.sid !== 'string' || !/^[0-9a-f]{32}$/.test(payload.sid)) return null;
  if (!Number.isInteger(payload.exp) || !Number.isInteger(payload.iat)) return null;
  if (now > payload.exp || payload.exp - payload.iat > 10 * 60 * 1000) return null;
  if (payload.ip !== ip) return null;
  return payload;
}

class RateLimiter {
  constructor(windowMs, max, now) {
    this.windowMs = windowMs;
    this.max = max;
    this.hits = new Map();
    this.now = typeof now === 'function' ? now : () => Date.now();
  }

  allow(key) {
    const now = this.now();
    const previous = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
    if (previous.length >= this.max) { this.hits.set(key, previous); return false; }
    previous.push(now);
    this.hits.set(key, previous);
    return true;
  }

  prune() {
    const now = this.now();
    for (const [key, hits] of this.hits) {
      const fresh = hits.filter((t) => now - t < this.windowMs);
      if (fresh.length) this.hits.set(key, fresh);
      else this.hits.delete(key);
    }
  }
}

/* The server never accepts a client-supplied score. It recomputes the score
 * from the event log with the same Core.computeRun() the game uses, then
 * checks the result against the claimed value and board-specific rules. */
function validateRun(body, options) {
  const { secret, ip, now, usedSids } = options;
  const shapeProblem = Core.validateSubmissionShape(body);
  if (shapeProblem) return { ok: false, reason: shapeProblem };

  const payload = verifyToken(body.token, secret, ip, now);
  if (!payload) return { ok: false, reason: 'invalid or expired session' };
  if (usedSids.has(payload.sid)) return { ok: false, reason: 'session already used' };

  const run = {
    board: body.board,
    mode: body.mode,
    seed: body.seed,
    day: body.day || '',
    durationMs: body.durationMs,
    events: body.events,
    version: body.version
  };
  const computed = Core.computeRun(run);
  if (!computed) return { ok: false, reason: 'run failed physics validation' };
  if (body.checksum !== Core.fnv1a(Core.canonicalRun(run))) {
    return { ok: false, reason: 'run log checksum mismatch' };
  }
  if (computed.score !== body.score) {
    return { ok: false, reason: 'score disagrees with run log' };
  }

  const hasOffer = run.events.some((e) => e.type === 'offer');
  if (body.board === 'speed' && (body.mode !== 'classic' || !hasOffer || computed.stages < 4)) {
    return { ok: false, reason: 'speed board requires a completed classic run' };
  }
  if (body.board === 'streak' && body.mode !== 'classic') {
    return { ok: false, reason: 'streak board requires a classic run' };
  }
  if (body.board === 'combo' && computed.maxCombo < 3) {
    return { ok: false, reason: 'combo board requires a chain of three' };
  }
  if (body.board === 'rush' && (body.mode !== 'rush' || computed.bosses < 7)) {
    return { ok: false, reason: 'rush board requires all seven bosses' };
  }
  if (body.board === 'daily') {
    const today = Core.utcDay(now);
    const tomorrow = Core.utcDay(now + 86400000);
    const yesterday = Core.utcDay(now - 86400000);
    if (body.mode !== 'daily' || [today, tomorrow, yesterday].indexOf(body.day) === -1) {
      return { ok: false, reason: 'daily run is not from today' };
    }
  }
  if (body.durationMs < 30000) {
    return { ok: false, reason: 'run too short' };
  }
  if (run.events.some((e) => e.type === 'death')) {
    return { ok: false, reason: 'rejected runs cannot be posted' };
  }

  usedSids.add(payload.sid);
  return {
    ok: true,
    sid: payload.sid,
    entry: {
      id: crypto.randomBytes(8).toString('hex'),
      board: body.board,
      name: Core.sanitizeName(body.name),
      score: computed.score,
      durationMs: body.durationMs,
      kills: computed.kills,
      stages: computed.stages,
      at: now
    }
  };
}

function sanitizeStoredEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!Object.prototype.hasOwnProperty.call(Core.BOARDS, raw.board)) return null;
  if (!Number.isInteger(raw.score) || !Number.isInteger(raw.durationMs)) return null;
  if (typeof raw.id !== 'string' || !/^[0-9a-f]{16}$/.test(raw.id)) return null;
  return {
    id: raw.id,
    board: raw.board,
    name: Core.sanitizeName(raw.name),
    score: Core.clamp(raw.score, Core.BOARDS[raw.board].min, Core.BOARDS[raw.board].max),
    durationMs: Core.clamp(raw.durationMs, 30000, Core.LIMITS.durationMs),
    kills: Core.safeInt(raw.kills, 0, 0, 10000),
    stages: Core.safeInt(raw.stages, 0, 0, 5),
    at: Core.safeInt(raw.at, 0, 0, 4102444800000)
  };
}

class RankedStore {
  constructor(file, maxEntries) {
    this.file = file;
    this.maxEntries = maxEntries || 100;
    this.boards = Object.fromEntries(Object.keys(Core.BOARDS).map((board) => [board, []]));
    this.load();
  }

  load() {
    let data;
    try { data = JSON.parse(fs.readFileSync(this.file, 'utf8')); }
    catch (err) { return; }
    if (!data || data.schema !== STORE_SCHEMA || typeof data.boards !== 'object') return;
    for (const board of Object.keys(this.boards)) {
      const list = Array.isArray(data.boards[board]) ? data.boards[board] : [];
      this.boards[board] = list.map(sanitizeStoredEntry).filter(Boolean).slice(0, this.maxEntries);
    }
    this.sort();
  }

  sort() {
    for (const board of Object.keys(this.boards)) {
      const better = Core.BOARDS[board].better;
      this.boards[board].sort((a, b) => better === 'low' ? a.score - b.score : b.score - a.score);
    }
  }

  add(entry) {
    const clean = sanitizeStoredEntry(entry);
    if (!clean) return null;
    this.boards[clean.board].push(clean);
    this.sort();
    this.boards[clean.board] = this.boards[clean.board].slice(0, this.maxEntries);
    this.save();
    return this.rank(clean.board, clean.id);
  }

  rank(board, id) {
    const list = this.boards[board];
    if (!list) return null;
    const index = list.findIndex((entry) => entry.id === id);
    return index === -1 ? null : index + 1;
  }

  top(board, limit) {
    const list = this.boards[board];
    if (!list) return [];
    const n = Core.clamp(Core.safeInt(limit, 20, 1, 100), 1, 100);
    return list.slice(0, n).map((e) => ({ ...e }));
  }

  save() {
    fs.mkdirSync(require('node:path').dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    const fd = fs.openSync(tmp, 'w', 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify({ schema: STORE_SCHEMA, boards: this.boards }), 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, this.file);
  }
}

module.exports = {
  STORE_SCHEMA,
  b64url,
  fromB64url,
  hmac,
  signPayload,
  safeEqual,
  createToken,
  verifyToken,
  RateLimiter,
  validateRun,
  sanitizeStoredEntry,
  RankedStore
};
