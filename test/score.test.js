const test = require('node:test');
const assert = require('node:assert/strict');
const Score = require('../score.js');

test('nieuwe score begint op 0', () => {
  assert.equal(Score.computeScore(Score.createScore()), 0);
});

test('score loopt op met overleefde tijd (alleen hele seconden)', () => {
  let s = Score.createScore();
  s = Score.addTime(s, 999);
  assert.equal(Score.computeScore(s), 0);
  s = Score.addTime(s, 1);
  assert.equal(Score.computeScore(s), Score.POINTS_PER_SECOND);
  s = Score.addTime(s, 4000);
  assert.equal(Score.computeScore(s), 5 * Score.POINTS_PER_SECOND);
});

test('negatieve, nul of ongeldige tijd telt niet', () => {
  const s = Score.createScore();
  assert.equal(Score.addTime(s, -500), s);
  assert.equal(Score.addTime(s, 0), s);
  assert.equal(Score.addTime(s, NaN), s);
  assert.equal(Score.addTime(s, Infinity), s);
});

test('kills en golven tellen mee', () => {
  let s = Score.createScore();
  s = Score.addKill(Score.addKill(s));
  s = Score.addWaveCleared(s);
  assert.equal(Score.computeScore(s), 2 * Score.POINTS_PER_KILL + Score.POINTS_PER_WAVE);
});

test('functies wijzigen de oude staat niet', () => {
  const s = Score.createScore();
  Score.addKill(s);
  Score.addTime(s, 5000);
  assert.deepEqual(s, { survivedMs: 0, kills: 0, wavesCleared: 0 });
});

test('bestScore houdt het hoogste en vangt een ontbrekend record op', () => {
  assert.equal(Score.bestScore(300, 200), 300);
  assert.equal(Score.bestScore(300, 500), 500);
  assert.equal(Score.bestScore(undefined, 120), 120);
  assert.equal(Score.bestScore(NaN, 120), 120);
});
