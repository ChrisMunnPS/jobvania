const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const C = require('../lib/core.js');

test('campaign wins advance difficulty and persist through hard', () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  const progression = source.slice(source.indexOf('  var DIFFICULTIES ='), source.indexOf('  function outcomeLine('));
  const finish = source.slice(source.indexOf('  function finishRun('), source.indexOf('  function buildResult('));
  const storage = new Map();
  const sandbox = {
    C,
    localStorage: {
      getItem(key) { return storage.get(key) || null; },
      setItem(key, value) { storage.set(key, value); }
    },
    G: null, buildResult: () => ({}), clearSave() {}, beep() {}, rumble() {},
    announce() {}, showOverlay() {}
  };
  vm.runInNewContext(progression + finish, sandbox);
  assert.equal(sandbox.campaignDifficulty, 0);
  sandbox.G = { mode: 'classic', screen: 'playing', difficulty: 0 };
  sandbox.finishRun('final_rejection');
  assert.equal(sandbox.campaignDifficulty, 1);
  sandbox.finishRun('final_rejection');
  assert.equal(sandbox.campaignDifficulty, 1);
  sandbox.G = { mode: 'daily', screen: 'playing', difficulty: 0 };
  sandbox.finishRun('final_rejection');
  assert.equal(sandbox.campaignDifficulty, 1);
  sandbox.G = { mode: 'classic', screen: 'playing', difficulty: 1 };
  sandbox.finishRun('final_rejection');
  assert.equal(sandbox.campaignDifficulty, 2);
  sandbox.G = { mode: 'classic', screen: 'playing', difficulty: 2 };
  sandbox.finishRun('intern');
  assert.equal(sandbox.campaignDifficulty, 2);
  assert.equal(storage.get('jobvania.campaign-difficulty'), '2');
});

test('campaign saves preserve difficulty and older saves default to easy', () => {
  assert.equal(C.normalizeSave({ schema: C.SAVE_SCHEMA, difficulty: 2 }).difficulty, 2);
  assert.equal(C.normalizeSave({ schema: C.SAVE_SCHEMA }).difficulty, 0);
});
