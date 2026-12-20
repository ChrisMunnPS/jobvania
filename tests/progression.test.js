const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const C = require('../lib/core.js');

test('campaign completions unlock and persist the next difficulty', () => {
  const s = fs.readFileSync('src/game.js', 'utf8');
  const part = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
  const storage = new Map();
  const box = {
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
    G: null, buildResult: () => ({}), clearSave() {}, beep() {}, rumble() {},
    announce() {}, showOverlay() {}, pickCampaignMessage: () => 'test'
  };
  vm.runInNewContext(
    part('  var DIFFICULTY =', '  var CAMPAIGN_MESSAGES =') +
    part('  function readCampaignLevel()', '  var pendingDifficulty =') +
    part('  function campaignDifficulty()', '  function pickCampaignMessage()') +
    part('  function finishRun(', '  function buildResult('), box);
  assert.equal(box.readCampaignLevel(), 'normal');
  for (const [current, next] of [['normal', 'medium'], ['medium', 'hard'], ['hard', 'hard']]) {
    box.G = { mode: 'classic', screen: 'playing', difficulty: current };
    box.finishRun(current === 'hard' ? 'intern' : 'final_rejection');
    assert.equal(box.G.campaign.next, next);
    assert.equal(box.readCampaignLevel(), next);
  }
  box.G = { mode: 'daily', screen: 'playing', difficulty: 'normal' };
  box.finishRun('final_rejection');
  assert.equal(box.readCampaignLevel(), 'hard');
});

test('saves retain difficulty and older saves default to normal', () => {
  assert.equal(C.normalizeSave({ schema: C.SAVE_SCHEMA, difficulty: 'hard' }).difficulty, 'hard');
  assert.equal(C.normalizeSave({ schema: C.SAVE_SCHEMA }).difficulty, 'normal');
});
