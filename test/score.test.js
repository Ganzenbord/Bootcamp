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

test('losse kills (buiten combo-venster) en golven tellen mee', () => {
  let s = Score.createScore();
  s = Score.addKill(s);
  s = Score.addTime(s, Score.COMBO_WINDOW_MS + 1);
  s = Score.addKill(s);
  s = Score.addWaveCleared(s);
  const tijd = Math.floor(s.survivedMs / 1000) * Score.POINTS_PER_SECOND;
  assert.equal(s.combo, 1);
  assert.equal(Score.computeScore(s), tijd + 2 * Score.POINTS_PER_KILL + Score.POINTS_PER_WAVE);
});

test('kills binnen het combo-venster verhogen de multiplier', () => {
  let s = Score.createScore();
  s = Score.addKill(s); // combo 1: 25
  s = Score.addTime(s, 500);
  s = Score.addKill(s); // combo 2: x1.25 = 31
  s = Score.addTime(s, Score.COMBO_WINDOW_MS); // precies op de grens telt nog
  s = Score.addKill(s); // combo 3: x1.5 = 38
  assert.equal(s.combo, 3);
  assert.equal(s.killPoints, 25 + 31 + 38);
});

test('combo vervalt na het venster en begint opnieuw bij 1', () => {
  let s = Score.addKill(Score.addKill(Score.createScore()));
  assert.equal(s.combo, 2);
  s = Score.addTime(s, Score.COMBO_WINDOW_MS + 1);
  assert.equal(Score.activeCombo(s), 0);
  s = Score.addKill(s);
  assert.equal(s.combo, 1);
  assert.equal(s.maxCombo, 2);
});

test('combo-multiplier stijgt lineair en stopt bij het maximum', () => {
  assert.equal(Score.comboMultiplier(0), 1);
  assert.equal(Score.comboMultiplier(1), 1);
  assert.equal(Score.comboMultiplier(2), 1.25);
  assert.equal(Score.comboMultiplier(5), 2);
  assert.equal(Score.comboMultiplier(9), Score.COMBO_MAX_MULTIPLIER);
  assert.equal(Score.comboMultiplier(50), Score.COMBO_MAX_MULTIPLIER);
});

test('functies wijzigen de oude staat niet', () => {
  const s = Score.createScore();
  Score.addKill(s);
  Score.addTime(s, 5000);
  assert.deepEqual(s, Score.createScore());
});

test('bestScore houdt het hoogste en vangt een ontbrekend record op', () => {
  assert.equal(Score.bestScore(300, 200), 300);
  assert.equal(Score.bestScore(300, 500), 500);
  assert.equal(Score.bestScore(undefined, 120), 120);
  assert.equal(Score.bestScore(NaN, 120), 120);
});
