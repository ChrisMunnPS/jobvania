'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Core = require('../lib/core.js');
const { loadConfig } = require('../server/config.js');
const { start } = require('../server/server.js');
const L = require('../server/leaderboard.js');

async function withServer(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobvania-http-'));
  const config = loadConfig({ NODE_ENV: 'test', JOBVANIA_SECRET: 'http-test-secret',
    JOBVANIA_DATA_DIR: dir, JOBVANIA_ORIGINS: 'http://localhost:4173', PORT: '0' });
  const app = start(config);
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  try { await fn(base, app, config); }
  finally {
    await app.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('health and score endpoints send hardened headers', async () => {
  await withServer(async (base) => {
    const res = await fetch(base + '/health');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.version, Core.VERSION);
    assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });
});

test('unknown board and oversized payloads are rejected', async () => {
  await withServer(async (base) => {
    let res = await fetch(base + '/api/scores?board=cheat');
    assert.equal(res.status, 400);
    res = await fetch(base + '/api/scores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ junk: 'x'.repeat(70000) })
    });
    assert.equal(res.status, 413);
    res = await fetch(base + '/nope');
    assert.equal(res.status, 404);
  });
});

test('CORS only reflects allowed origins', async () => {
  await withServer(async (base) => {
    const allowed = await fetch(base + '/health', { headers: { Origin: 'http://localhost:4173' } });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:4173');
    const denied = await fetch(base + '/health', { headers: { Origin: 'http://evil.example' } });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
  });
});

test('session + score flow verifies and publishes a run', async () => {
  await withServer(async (base) => {
    const sessionRes = await fetch(base + '/api/session', { method: 'POST', body: '{}' });
    assert.equal(sessionRes.status, 200);
    const { token } = await sessionRes.json();

    const events = [{ t: 1000, type: 'kill' }, { t: 9000, type: 'stage' }, { t: 31000, type: 'kill' }];
    const run = { board: 'streak', mode: 'classic', seed: 12345, day: Core.utcDay(Date.now()),
      durationMs: 35000, events, version: Core.VERSION };
    const body = {
      board: 'streak', mode: 'classic', seed: 12345, day: run.day,
      durationMs: 35000, events, version: Core.VERSION,
      checksum: Core.fnv1a(Core.canonicalRun(run)),
      name: 'QA <script>alert(1)</script>',
      score: Core.computeRun(run).score,
      token
    };

    let res = await fetch(base + '/api/scores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    assert.equal(res.status, 201);
    const accepted = await res.json();
    assert.equal(accepted.rank, 1);
    assert.equal(accepted.ok, true);

    const listed = await (await fetch(base + '/api/scores?board=streak')).json();
    assert.equal(listed.scores.length, 1);
    assert.equal(listed.scores[0].name, 'QA scriptalert1scr');

    res = await fetch(base + '/api/scores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    assert.equal(res.status, 400);
    assert.match((await res.json()).reason, /already used/);
  });
});

test('rate limits are enforced per client', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 12; i++) {
      const res = await fetch(base + '/api/session', { method: 'POST', body: '{}' });
      assert.equal(res.status, 200);
    }
    const res = await fetch(base + '/api/session', { method: 'POST', body: '{}' });
    assert.equal(res.status, 429);
  });
});

test('tokens bound to a client cannot be replayed from another IP header', async () => {
  await withServer(async (base, app, config) => {
    const { token } = L.createToken(config.secret, '198.51.100.4', Date.now(), 300000);
    const run = { board: 'streak', mode: 'classic', seed: 12345, day: Core.utcDay(Date.now()),
      durationMs: 35000, events: [{ t: 1000, type: 'kill' }], version: Core.VERSION };
    const body = {
      board: 'streak', mode: 'classic', seed: 12345, day: run.day,
      durationMs: 35000, events: run.events, version: Core.VERSION,
      checksum: Core.fnv1a(Core.canonicalRun(run)), name: 'Mallory',
      score: Core.computeRun(run).score, token
    };
    const res = await fetch(base + '/api/scores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    assert.equal(res.status, 400);
    assert.match((await res.json()).reason, /session/);
  });
});
