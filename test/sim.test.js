const test = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../sim.js');
const Economy = require('../economy.js');

test('seeded RNG is deterministisch', () => {
  const a = Sim.mulberry32(42), b = Sim.mulberry32(42);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('dezelfde seed geeft dezelfde ronde', () => {
  assert.deepEqual(Sim.simulateWave(3, 123), Sim.simulateWave(3, 123));
});

test('golf 1 start zonder upgrades en zonder goud', () => {
  assert.deepEqual(Sim.onScheduleState(1), { gold: 0, upgrades: Economy.createUpgrades() });
});

test('greedy kopen geeft nooit meer uit dan je hebt', () => {
  const r = Sim.spendGreedy(100, Economy.createUpgrades());
  assert.ok(r.gold >= 0);
  const cheapest = Math.min(...Object.keys(Economy.UPGRADES).map((t) => Economy.upgradeCost(t, r.upgrades[t])));
  assert.ok(r.gold < cheapest, 'restgoud is te weinig voor nog een upgrade');
});

test('evaluate: grenzen voor haalbaarheid en curve', () => {
  const row = (wave, winPct) => ({ wave, winPct, timeouts: 0 });
  const out = Sim.evaluate([row(1, 80), row(2, 81), row(3, 5), row(4, 4.9)]);
  assert.deepEqual(out.map((r) => r.feasible), [true, false, true, false]);
  assert.deepEqual(out.map((r) => r.curveOk), [true, false, true, true]);
  assert.deepEqual(out.map((r) => r.pass), [true, false, true, false]);
});

test('time-outs maken een golf altijd FAIL', () => {
  const out = Sim.evaluate([{ wave: 1, winPct: 50, timeouts: 1 }]);
  assert.equal(out[0].pass, false);
});
