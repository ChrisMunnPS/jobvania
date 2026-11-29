'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../lib/core.js');

function run(overrides) {
  const base = {
    board: 'streak',
    durationMs: 35000,
    events: [{ t: 1000, type: 'kill' }, { t: 6000, type: 'stage' }, { t: 30000, type: 'kill' }],
    version: C.VERSION
  };
  return Object.assign(base, overrides || {});
}

test('version and schema constants are stable', () => {
  assert.equal(C.VERSION, '1.0.1');
  assert.equal(C.SAVE_SCHEMA, 1);
  assert.deepEqual(Object.keys(C.BOARDS), ['streak', 'speed']);
});

test('computeRun derives the same score from an event log', () => {
  const result = C.computeRun(run());
  assert.equal(result.kills, 2);
  assert.equal(result.stages, 1);
  assert.equal(result.streakSeconds, 35);
  assert.equal(result.score, 35 * 10 + 2 * 5);
  assert.equal(result.kudos, 10 * 2 + 500);
});

test('a ghosting event resets the streak timer', () => {
  const result = C.computeRun(run({ events: [
    { t: 1000, type: 'kill' }, { t: 20000, type: 'ghostHit' }, { t: 30000, type: 'kill' }
  ] }));
  assert.equal(result.streakSeconds, 15);
  assert.equal(result.score, 15 * 10 + 2 * 5);
});

test('speed board scores elapsed time and needs no streak', () => {
  const result = C.computeRun(run({
    board: 'speed', durationMs: 123456,
    events: [{ t: 1000, type: 'stage' }, { t: 2000, type: 'stage' }, { t: 3000, type: 'stage' },
      { t: 4000, type: 'stage' }, { t: 5000, type: 'stage' }, { t: 123000, type: 'offer' }]
  }));
  assert.equal(result.score, 123456);
  assert.equal(result.offers, 1);
});

test('impossible logs are rejected', () => {
  assert.equal(C.computeRun(run({ durationMs: 1000 })), null);
  assert.equal(C.computeRun(run({ events: [{ t: 40000, type: 'kill' }] })), null);
  assert.equal(C.computeRun(run({ events: [{ t: 2000, type: 'teleport' }] })), null);
  assert.equal(C.computeRun(run({ events: [{ t: 3000, type: 'kill' }, { t: 2000, type: 'kill' }] })), null);
  const manyKills = Array.from({ length: 200 }, (_, i) => ({ t: i * 100, type: 'kill' }));
  assert.equal(C.computeRun(run({ durationMs: 30000, events: manyKills })), null);
});

test('event count and duration are bounded', () => {
  const huge = Array.from({ length: C.LIMITS.events + 1 }, () => ({ t: 0, type: 'kill' }));
  assert.match(String(C.validateEvents(huge, 40000)), /event log/);
  assert.match(String(C.validateEvents([], C.LIMITS.durationMs + 1)), /duration/);
});

test('canonical checksum is deterministic and order sensitive', () => {
  const a = run();
  const b = run({ events: a.events.slice().reverse() });
  assert.equal(C.fnv1a(C.canonicalRun(a)), C.fnv1a(C.canonicalRun(a)));
  assert.notEqual(C.fnv1a(C.canonicalRun(a)), C.fnv1a(C.canonicalRun(b)));
  assert.match(C.fnv1a(C.canonicalRun(a)), /^[0-9a-f]{16}$/);
});

test('seeded RNG is reproducible and bounded', () => {
  const a = C.makeRng(12345), b = C.makeRng(12345);
  for (let i = 0; i < 50; i++) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
});

test('display names strip markup, controls and bidi overrides', () => {
  assert.equal(C.sanitizeName('  Ada\u202eLovelace  '), 'AdaLovelace');
  assert.equal(C.sanitizeName('<script>alert(1)</script>'), 'scriptalert1script');
  assert.equal(C.sanitizeName('aaaaaaaaaaaaaaaaaaaaaaaaaaaa').length, 18);
  assert.equal(C.sanitizeName(null), 'ANON');
  assert.equal(C.sanitizeName(''), 'ANON');
});

test('corrupt saves are rejected and valid saves are clamped', () => {
  assert.equal(C.normalizeSave('{not json'), null);
  assert.equal(C.normalizeSave({ schema: 99 }), null);
  const save = C.normalizeSave({ schema: 1, stage: 99, will: -4, relics: ['salary', '__proto__'],
    weapon: 'evil', coffee: 900, name: '<b>x</b>' });
  assert.equal(save.stage, 4);
  assert.equal(save.will, 1);
  assert.deepEqual(save.relics, ['salary']);
  assert.equal(save.weapon, 'cover');
  assert.equal(save.coffee, 9);
});

test('settings normalisation sanitises the stored name', () => {
  const settings = C.normalizeSettings({ schema: 1, muted: 1, name: 'Sam\u0007O\'Neil' });
  assert.equal(settings.muted, true);
  assert.equal(settings.name, "SamO'Neil");
});

test('submission shape validation blocks bad payloads', () => {
  assert.match(String(C.validateSubmissionShape(null)), /payload/);
  assert.match(String(C.validateSubmissionShape({ board: 'cheat', score: 1 })), /board/);
  assert.match(String(C.validateSubmissionShape({ board: 'streak', name: 'A', score: 1.5 })), /score/);
  assert.match(String(C.validateSubmissionShape({ board: 'streak', name: 'A', score: 1, durationMs: 35000, version: '0.1' })), /version/);
});

test('formatTime is stable for negative and large values', () => {
  assert.equal(C.formatTime(-5), '00:00');
  assert.equal(C.formatTime(65000), '01:05');
});
