const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('held gameplay keys cannot dismiss the campaign letter', () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  const handler = source.slice(source.indexOf("  window.addEventListener('keydown'"),
    source.indexOf("  window.addEventListener('keyup'"));
  let keydown, continued = 0;
  const box = {
    window: { addEventListener(type, fn) { if (type === 'keydown') keydown = fn; } },
    keyName: e => e.key, inFormField: () => false,
    overlayKind: 'campaign', keys: { attack: true }, handleEnter() { continued++; },
    moveFocus() {}, G: { screen: 'campaign' }
  };
  vm.runInNewContext(handler, box);
  function press(key, repeat) {
    keydown({ key, repeat, target: { tagName: 'H2' }, preventDefault() {} });
  }
  press('attack', false);
  press('enter', true);
  press('right', false);
  assert.equal(continued, 0);
  press('enter', false);
  assert.equal(continued, 1);
});

test('campaign overlay initially focuses the heading', () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  const show = source.slice(source.indexOf('  function showOverlay('), source.indexOf('  function el('));
  let focused = false;
  const heading = { focus() { focused = true; } };
  const box = { overlay: { querySelector: () => heading }, renderCampaign() {},
    menuButtons: () => [{ focus() { throw Error('Continue must not receive initial focus'); } }] };
  vm.runInNewContext(show, box);
  box.showOverlay('campaign');
  assert.equal(heading.tabIndex, -1);
  assert.equal(focused, true);
});

test('the first boss letter pauses the campaign until acknowledged', () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  const letters = source.slice(source.indexOf('  var BOSS_LETTERS ='), source.indexOf('  var INTERN_STATIONS ='));
  const briefing = source.slice(source.indexOf('  function showBossBriefing('), source.indexOf('  function addKudos('));
  const shown = [];
  const box = { G: { mode: 'classic', stage: 0, screen: 'playing' },
    showOverlay: kind => shown.push(kind), hideOverlay: () => shown.push('hidden'), announce() {} };
  vm.runInNewContext(letters + briefing, box);
  box.showBossBriefing('shredder');
  assert.equal(box.G.screen, 'briefing');
  assert.match(box.G.briefing, /CV/);
  assert.deepEqual(shown, ['briefing']);
  box.continueBossBriefing();
  assert.equal(box.G.screen, 'playing');
  assert.equal(box.G.stage, 0);
  assert.deepEqual(shown, ['briefing', 'hidden']);
});
