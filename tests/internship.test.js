const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const C = require('../lib/core.js');

test('internship requires all purchases before the first shift', () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  const stations = source.slice(source.indexOf('  var INTERN_STATIONS ='), source.indexOf('  function bossSpeaks('));
  const level = source.slice(source.indexOf('  function beginInternship('), source.indexOf('  function updateEnemies('));
  let attack = false;
  const endings = [];
  const sandbox = {
    C, W: 960, GROUND: 452,
    G: { time: 0, player: { w: 22, h: 38, anim: 0 } },
    held: () => false,
    consume: (key) => { if (key !== 'attack') return false; const value = attack; attack = false; return value; },
    showMessage() {}, announce() {}, beep() {}, finishRun: (ending) => endings.push(ending)
  };
  vm.runInNewContext(stations + level, sandbox);
  sandbox.beginInternship();
  const p = sandbox.G.player;
  p.x = 1770;
  sandbox.updateInternship(1 / 120);
  assert.deepEqual(endings, []);
  for (const x of [350, 870, 1380]) {
    p.x = x - p.w / 2;
    attack = true;
    sandbox.updateInternship(1 / 120);
    attack = true;
    sandbox.updateInternship(1 / 120);
  }
  assert.equal(sandbox.G.epilogue.debt, 373);
  p.x = 1760;
  sandbox.updateInternship(1 / 120);
  assert.deepEqual(endings, ['intern']);
});
