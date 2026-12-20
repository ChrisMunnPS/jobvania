const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('scorecard text stays inside its frame for long values', () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  const functions = source.slice(source.indexOf('  function cardTextLines('),
    source.indexOf('  function downloadScorecard('));
  const drawn = [];
  const context = {
    font: '',
    textAlign: 'center',
    measureText(text) {
      const size = Number((this.font.match(/([0-9]+)px/) || [0, 13])[1]);
      return { width: Array.from(text).length * size * 0.65 };
    },
    fillText(text, x, y) {
      const width = this.measureText(text).width;
      const left = this.textAlign === 'center' ? x - width / 2 : this.textAlign === 'right' ? x - width : x;
      drawn.push({ text, left, right: left + width, y });
    },
    scale() {}, fillRect() {}, strokeRect() {},
    createLinearGradient() { return { addColorStop() {} }; }
  };
  const canvas = { getContext() { return context; } };
  const sandbox = {
    document: { createElement() { return canvas; } },
    C: { BOARDS: { daily: { label: 'A very long board label '.repeat(5) } },
      sanitizeName: String, formatTime: String, VERSION: 'test' },
    G: { serverRank: 123456789 }, settings: { name: 'W'.repeat(80) },
    SCORECARD_LINES: ['A long rejection message '.repeat(12)]
  };
  const outcome = source.slice(source.indexOf('  var VICTORY_LINES ='), source.indexOf('  function cardTextLines('));
  vm.runInNewContext(outcome + functions + String.fromCharCode(10) + 'this.renderCard = makeScorecard;', sandbox);
  sandbox.renderCard({ won: true, timeMs: 123456, run: {
    board: 'daily', mode: 'daily', day: '2026-12-20', seed: 123,
    name: 'W'.repeat(80)
  }, computed: { score: 999999999999999, kills: 123, bosses: 8, maxCombo: 99 } });
  assert.ok(drawn.length > 10);
  for (const item of drawn) {
    assert.ok(item.left >= 18 && item.right <= 542, item.text);
    assert.ok(item.y >= 18 && item.y < canvas.height / 2 - 18, item.text);
  }
});
