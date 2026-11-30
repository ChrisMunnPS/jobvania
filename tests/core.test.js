'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../lib/core.js');

function run(overrides) {
  const base = {
    board: 'streak', mode: 'classic', seed: 12345, day: '',
    durationMs: 35000,
    events: [{ t: 1000, type: 'kill' }, { t: 6000, type: 'stage' }, { t: 30000, type: 'kill' }],
    version: C.VERSION
  };
  return Object.assign(base, overrides || {});
}

test('version and schema constants are stable', () => {
  assert.equal(C.VERSION, '1.5.1');
  assert.equal(C.SAVE_SCHEMA, 2);
  assert.equal(C.EVENT_SCHEMA, 2);
  assert.deepEqual(Object.keys(C.BOARDS), ['streak', 'speed', 'combo', 'rush', 'daily']);
  assert.deepEqual(C.MODES, ['classic', 'rush', 'daily']);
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

test('style combos reward fast chains and reset after a pause', () => {
  const chained = C.computeRun(run({ board: 'combo', events: [
    { t: 1000, type: 'kill' }, { t: 1800, type: 'kill' }, { t: 2600, type: 'kill' },
    { t: 9000, type: 'kill' }, { t: 9700, type: 'kill' }
  ] }));
  assert.equal(chained.maxCombo, 3);
  assert.equal(chained.styleBonus, 50);
  assert.equal(chained.score, 3 * 100 + 5 * 5);

  const broken = C.computeRun(run({ board: 'combo', events: [
    { t: 1000, type: 'kill' }, { t: 10000, type: 'kill' }
  ] }));
  assert.equal(broken.maxCombo, 1);
});

test('rush scores elapsed time and daily runs derive a stable UTC seed', () => {
  const rush = C.computeRun(run({ board: 'rush', mode: 'rush', durationMs: 91000,
    events: Array.from({ length: 7 }, (_, i) => ({ t: (i + 1) * 10000, type: 'boss' })) }));
  assert.equal(rush.score, 91000);
  assert.equal(rush.bosses, 7);

  const seed = C.dailySeed('2026-11-29');
  assert.ok(seed >= 1 && seed <= 0xffffffff);
  assert.equal(seed, C.dailySeed('2026-11-29'));
  assert.notEqual(seed, C.dailySeed('2026-11-30'));
  assert.equal(C.dailySeed('nope'), 0);
  assert.equal(C.utcDay(Date.UTC(2026, 10, 29, 23, 59)), '2026-11-29');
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
  assert.equal(save.schema, C.SAVE_SCHEMA);
  assert.equal(save.mode, 'classic');
  assert.equal(save.checkpointX, 0);
});

test('v2 saves keep new modes, weapons and relics while clamping ranges', () => {
  const save = C.normalizeSave({ schema: 2, mode: 'rush', day: '2026-11-29', checkpointX: 99999,
    weapon: 'bypass', relics: ['portfolio', 'timezone', 'evil'], bestCombo: 40, will: 99 });
  assert.equal(save.mode, 'rush');
  assert.equal(save.day, '2026-11-29');
  assert.equal(save.checkpointX, 20000);
  assert.equal(save.weapon, 'bypass');
  assert.deepEqual(save.relics, ['portfolio', 'timezone']);
  assert.equal(save.bestCombo, 40);
  assert.equal(save.will, 8);
});

test('settings normalisation sanitises the stored name and controller options', () => {
  const settings = C.normalizeSettings({ schema: 1, muted: 1, name: 'Sam\u0007O\'Neil', rumble: false });
  assert.equal(settings.muted, true);
  assert.equal(settings.name, "SamO'Neil");
  assert.equal(settings.rumble, false);
  assert.equal(settings.gamepadPrompts, false);
  assert.equal(settings.schema, C.SAVE_SCHEMA);
});

test('submission shape validation blocks bad payloads', () => {
  assert.match(String(C.validateSubmissionShape(null)), /payload/);
  assert.match(String(C.validateSubmissionShape({ board: 'cheat', score: 1 })), /board/);
  assert.match(String(C.validateSubmissionShape({ board: 'streak', name: 'A', score: 1.5 })), /score/);
  assert.match(String(C.validateSubmissionShape({ board: 'streak', name: 'A', score: 1, durationMs: 35000, version: '0.1' })), /version/);
  const complete = { board: 'streak', name: 'A', score: 1, durationMs: 35000,
    version: C.VERSION, checksum: 'a'.repeat(16), token: 't', mode: 'classic', seed: 12345, day: '' };
  assert.equal(C.validateSubmissionShape(complete), null);
  assert.match(String(C.validateSubmissionShape(Object.assign({}, complete, { mode: 'evil' }))), /mode/);
  assert.match(String(C.validateSubmissionShape(Object.assign({}, complete, { mode: 'daily', day: '2026-11-29', seed: 9 }))), /seed/);
  assert.equal(C.validateSubmissionShape(Object.assign({}, complete, {
    mode: 'daily', day: '2026-11-29', seed: C.dailySeed('2026-11-29')
  })), null);
});

test('formatTime is stable for negative and large values', () => {
  assert.equal(C.formatTime(-5), '00:00');
  assert.equal(C.formatTime(65000), '01:05');
});
