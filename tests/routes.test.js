const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const C = require('../lib/core.js');
const source = fs.readFileSync('src/game.js', 'utf8');
function part(start, end) {
  return source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
}

test('encounter plans are repeatable and limited to campaign circles', () => {
  const box = { C };
  vm.runInNewContext(part('  var ROUTES =', '  var BOSS_DIALOGUE ='), box);
  const plans = Array.from({ length: 100 }, (_, seed) => box.encounterPlan(seed, 1));
  assert.ok(plans.some(Boolean));
  assert.ok(plans.some(p => !p));
  for (let seed = 0; seed < 100; seed++) {
    assert.equal(JSON.stringify(box.encounterPlan(seed, 1)), JSON.stringify(plans[seed]));
    assert.equal(box.encounterPlan(seed, 4), null);
  }
});

test('route and encounter choices survive saves', () => {
  for (const route of ['archive', 'network', 'ghost']) {
    const save = C.normalizeSave({ schema: C.SAVE_SCHEMA, route, encounterSeen: true });
    assert.equal(save.route, route);
    assert.equal(save.encounterSeen, true);
  }
  assert.equal(C.normalizeSave({ schema: C.SAVE_SCHEMA, route: 'unknown' }).route, 'main');
});

test('encounter rewards apply once and can be declined', () => {
  const player = { will: 3, maxWill: 8, coffee: 1, clout: 2, maxClout: 9 };
  let saves = 0;
  const box = { C, G: { screen: 'encounter', encounter: { index: 0 }, player },
    writeSave() { saves++; }, hideOverlay() {}, showMessage() {}, addKudos() {} };
  vm.runInNewContext(part('  var ROUTES =', '  var BOSS_DIALOGUE =') +
    part('  function resolveEncounter(', '  function die()'), box);
  box.resolveEncounter(0);
  box.resolveEncounter(0);
  assert.equal(player.will, 5);
  assert.equal(player.coffee, 2);
  assert.equal(saves, 1);
  box.G.screen = 'encounter';
  box.resolveEncounter(-1);
  assert.equal(player.coffee, 2);
  assert.equal(box.G.encounterSeen, true);
});

test('music defaults on and can be disabled in saved settings', () => {
  assert.equal(C.normalizeSettings({ schema: C.SAVE_SCHEMA }).music, true);
  assert.equal(C.normalizeSettings({ schema: C.SAVE_SCHEMA, music: false }).music, false);
});

test('music changes for bosses and silences during menus or mute', () => {
  let notes = 0, volume = -1;
  const gain = () => ({ gain: {
    value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {},
    setTargetAtTime(value) { volume = value; }
  }, connect() {}, disconnect() {} });
  const audio = { currentTime: 1, state: 'running', destination: {},
    createGain: gain,
    createOscillator() {
      return { frequency: {}, connect() {}, disconnect() {},
        start() { notes++; }, stop() {} };
    }
  };
  const box = { audio, music: { context: null, bus: null, next: 0, step: 0, theme: '' },
    G: { screen: 'playing', stage: 0, route: 'archive' },
    settings: { music: true, muted: false }, overlay: { hidden: true } };
  vm.runInNewContext(part('  var MUSIC_THEMES =', '  function rumble('), box);
  box.updateMusic();
  assert.ok(notes > 0);
  assert.equal(volume, 0.28);
  box.G.boss = { dead: false };
  box.updateMusic();
  assert.equal(box.music.theme, 'boss');
  box.overlay.hidden = false;
  box.updateMusic();
  assert.equal(volume, 0);
  box.overlay.hidden = true;
  box.settings.muted = true;
  box.updateMusic();
  assert.equal(volume, 0);
});
