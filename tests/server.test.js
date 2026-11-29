'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Core = require('../lib/core.js');
const { loadConfig, DEFAULT_SECRET } = require('../server/config.js');
const L = require('../server/leaderboard.js');

const SECRET = 'test-secret-only';
const IP = '127.0.0.1';
const NOW = 1_800_000_000_000;

function token(now) {
  return L.createToken(SECRET, IP, now == null ? NOW : now, 300_000).token;
}

function validBody(overrides) {
  const events = [
    { t: 1000, type: 'kill' }, { t: 8000, type: 'stage' },
    { t: 16000, type: 'kill' }, { t: 30000, type: 'stage' }
  ];
  const run = { board: 'streak', mode: 'classic', seed: 12345, day: Core.utcDay(NOW),
    durationMs: 35000, events, version: COrVersion() };
  const body = {
    board: run.board,
    mode: run.mode,
    seed: run.seed,
    day: run.day,
    durationMs: run.durationMs,
    events: run.events,
    version: run.version,
    checksum: Core.fnv1a(Core.canonicalRun(run)),
    name: 'Test Player',
    score: Core.computeRun(run).score,
    token: token()
  };
  return Object.assign(body, overrides || {});
}

function COrVersion() { return Core.VERSION; }

function check(body, overrides) {
  return L.validateRun(Object.assign(body || validBody(), overrides || {}), {
    secret: SECRET, ip: IP, now: NOW, usedSids: new Set()
  });
}

test('a valid run is accepted and yields a sanitised entry', () => {
  const result = check();
  assert.equal(result.ok, true);
  assert.equal(result.entry.name, 'Test Player');
  assert.equal(result.entry.score, Core.computeRun(validBody()).score);
});

test('tampered score is rejected even with a matching checksum', () => {
  const body = validBody();
  body.score += 1000;
  const result = check(body);
  assert.equal(result.ok, false);
  assert.match(result.reason, /disagrees/);
});

test('tampered event log fails the checksum', () => {
  const body = validBody();
  body.events.push({ t: 34000, type: 'kill' });
  const result = check(body);
  assert.equal(result.ok, false);
  assert.match(result.reason, /checksum/);
});

test('forged, expired and wrong-IP tokens are rejected', () => {
  const forged = validBody({ token: token().slice(0, -3) + 'AAA' });
  assert.equal(check(forged).ok, false);
  const expired = validBody({ token: token(NOW - 400_000) });
  assert.equal(check(expired).ok, false);
  const otherIp = L.createToken(SECRET, '10.0.0.1', NOW, 300_000).token;
  assert.equal(check(validBody({ token: otherIp })).ok, false);
});

test('session tokens are single use', () => {
  const used = new Set();
  const options = { secret: SECRET, ip: IP, now: NOW, usedSids: used };
  const body = validBody();
  assert.equal(L.validateRun(body, options).ok, true);
  assert.equal(L.validateRun(body, options).ok, false);
});

test('speed board requires a completed run', () => {
  const body = validBody({ board: 'speed' });
  assert.equal(check(body).ok, false);
  const events = [
    { t: 1000, type: 'stage' }, { t: 2000, type: 'stage' }, { t: 3000, type: 'stage' },
    { t: 4000, type: 'stage' }, { t: 5000, type: 'stage' }, { t: 34000, type: 'offer' }
  ];
  const run = { board: 'speed', mode: 'classic', seed: 12345, day: Core.utcDay(NOW),
    durationMs: 35000, events, version: Core.VERSION };
  body.events = events;
  body.board = 'speed';
  body.checksum = Core.fnv1a(Core.canonicalRun(run));
  body.score = Core.computeRun(run).score;
  assert.equal(check(body).ok, true);
});

test('combo, rush and daily boards enforce their own run requirements', () => {
  const combo = validBody({ board: 'combo', events: [
    { t: 1000, type: 'kill' }, { t: 1800, type: 'kill' }, { t: 2600, type: 'kill' }
  ] });
  combo.checksum = Core.fnv1a(Core.canonicalRun({ board: combo.board, mode: combo.mode, seed: combo.seed,
    day: combo.day, durationMs: combo.durationMs, events: combo.events, version: combo.version }));
  combo.score = Core.computeRun(combo).score;
  assert.equal(check(combo).ok, true);

  const shortCombo = validBody({ board: 'combo' });
  shortCombo.checksum = Core.fnv1a(Core.canonicalRun({ board: shortCombo.board, mode: shortCombo.mode,
    seed: shortCombo.seed, day: shortCombo.day, durationMs: shortCombo.durationMs,
    events: shortCombo.events, version: shortCombo.version }));
  shortCombo.score = Core.computeRun(shortCombo).score;
  assert.match(check(shortCombo).reason, /chain of three/);

  const bosses = Array.from({ length: 7 }, (_, i) => ({ t: (i + 1) * 4000, type: 'boss' }));
  const rushBody = validBody({ board: 'rush', mode: 'rush', events: bosses });
  rushBody.checksum = Core.fnv1a(Core.canonicalRun({ board: rushBody.board, mode: rushBody.mode,
    seed: rushBody.seed, day: rushBody.day, durationMs: rushBody.durationMs,
    events: rushBody.events, version: rushBody.version }));
  rushBody.score = Core.computeRun(rushBody).score;
  assert.equal(check(rushBody).ok, true);
  assert.equal(check(validBody({ board: 'rush', mode: 'rush' })).ok, false);

  const day = Core.utcDay(NOW);
  const dailyBody = validBody({ board: 'daily', mode: 'daily', day, seed: Core.dailySeed(day) });
  dailyBody.checksum = Core.fnv1a(Core.canonicalRun({ board: dailyBody.board, mode: dailyBody.mode,
    seed: dailyBody.seed, day: dailyBody.day, durationMs: dailyBody.durationMs,
    events: dailyBody.events, version: dailyBody.version }));
  dailyBody.score = Core.computeRun(dailyBody).score;
  assert.equal(check(dailyBody).ok, true);
  assert.match(check(validBody({ board: 'daily', mode: 'daily', day, seed: 999 })).reason, /seed/);
  const staleDay = validBody({ board: 'daily', mode: 'daily', day: '2020-01-01',
    seed: Core.dailySeed('2020-01-01') });
  staleDay.checksum = Core.fnv1a(Core.canonicalRun({ board: staleDay.board, mode: staleDay.mode,
    seed: staleDay.seed, day: staleDay.day, durationMs: staleDay.durationMs,
    events: staleDay.events, version: staleDay.version }));
  staleDay.score = Core.computeRun(staleDay).score;
  assert.match(check(staleDay).reason, /today/);
});

test('death and impossible logs cannot be posted', () => {
  const dead = validBody();
  dead.events.push({ t: 34000, type: 'death' });
  dead.checksum = Core.fnv1a(Core.canonicalRun({ board: dead.board, mode: dead.mode, seed: dead.seed,
    day: dead.day, durationMs: dead.durationMs, events: dead.events, version: dead.version }));
  assert.equal(check(dead).ok, false);

  const fast = validBody({ durationMs: 10000 });
  assert.equal(check(fast).ok, false);
});

test('rate limiter uses a sliding window and prunes', () => {
  let now = 1000;
  const limiter = new L.RateLimiter(1000, 2, () => now);
  assert.equal(limiter.allow('a'), true);
  assert.equal(limiter.allow('a'), true);
  assert.equal(limiter.allow('a'), false);
  now += 1001;
  assert.equal(limiter.allow('a'), true);
  assert.equal(limiter.allow('b'), true);
  limiter.prune();
  assert.ok(limiter.hits.has('a'));
});

test('store ranks, persists and reloads with sanitised rows', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobvania-store-'));
  const file = path.join(dir, 'board.json');
  const store = new L.RankedStore(file, 100);
  store.add({ id: 'aaaaaaaaaaaaaaaa', board: 'streak', name: 'A', score: 100, durationMs: 35000, at: NOW });
  store.add({ id: 'bbbbbbbbbbbbbbbb', board: 'streak', name: 'B', score: 300, durationMs: 35000, at: NOW });
  store.add({ id: 'cccccccccccccccc', board: 'speed', name: 'C', score: 90000, durationMs: 90000, at: NOW });
  store.add({ id: 'dddddddddddddddd', board: 'combo', name: 'D', score: 400, durationMs: 35000, at: NOW });
  store.add({ id: 'eeeeeeeeeeeeeeee', board: 'rush', name: 'E', score: 60000, durationMs: 60000, at: NOW });
  store.add({ id: 'ffffffffffffffff', board: 'daily', name: 'F', score: 250, durationMs: 35000, at: NOW });
  assert.equal(store.top('streak')[0].score, 300);
  assert.equal(store.top('speed')[0].score, 90000);
  assert.equal(store.top('combo')[0].name, 'D');
  assert.equal(store.top('rush')[0].name, 'E');
  assert.equal(store.top('daily')[0].name, 'F');
  assert.equal(store.top('unknown').length, 0);
  assert.equal(store.rank('unknown', 'x'), null);
  const reloaded = new L.RankedStore(file, 100);
  assert.equal(reloaded.top('streak')[0].name, 'B');
  assert.equal(reloaded.rank('streak', 'aaaaaaaaaaaaaaaa'), 2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('corrupt store files are ignored and hostile rows are cleaned', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobvania-corrupt-'));
  const file = path.join(dir, 'board.json');
  fs.writeFileSync(file, 'not json');
  assert.equal(new L.RankedStore(file, 10).top('streak').length, 0);
  fs.writeFileSync(file, JSON.stringify({ schema: 1, boards: { streak: [
    { id: 'x', board: 'streak', name: '<b>Bob</b>', score: -5, durationMs: -1 }
  ] } }));
  assert.equal(new L.RankedStore(file, 10).top('streak').length, 0);
  assert.equal(L.sanitizeStoredEntry({ id: 'aaaaaaaaaaaaaaaa', board: 'streak', name: '\u202eBob',
    score: 50, durationMs: 35000, at: NOW }).name, 'Bob');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('config refuses a default secret in production', () => {
  assert.throws(() => loadConfig({ NODE_ENV: 'production' }), /JOBVANIA_SECRET/);
  const config = loadConfig({ NODE_ENV: 'production', JOBVANIA_SECRET: 'unique-random-value', PORT: '9000' });
  assert.equal(config.port, 9000);
  assert.equal(config.secret, 'unique-random-value');
  assert.notEqual(DEFAULT_SECRET, 'unique-random-value');
});
