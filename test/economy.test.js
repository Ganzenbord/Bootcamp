const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../economy.js');

function diffs(values) {
  return values.slice(1).map((v, i) => +(v - values[i]).toFixed(6));
}

test('golfparameters groeien lineair (constante stap per golf)', () => {
  const waves = [1, 2, 3, 4, 5, 6, 7, 8].map(E.waveConfig);
  for (const key of ['zombieCount', 'zombieHp', 'zombieSpeed', 'zombieDps', 'goldPerKill']) {
    const d = diffs(waves.map((w) => w[key]));
    assert.ok(d[0] > 0, key + ' moet stijgen');
    assert.ok(d.every((x) => x === d[0]), key + ' stap is niet constant: ' + d);
  }
});

test('spawn-interval daalt lineair maar nooit onder de ondergrens', () => {
  assert.equal(E.waveConfig(1).spawnIntervalMs, 1400);
  assert.equal(E.waveConfig(2).spawnIntervalMs, 1340);
  assert.equal(E.waveConfig(100).spawnIntervalMs, 350);
});

test('ongeldige golfnummers worden golf 1', () => {
  assert.deepEqual(E.waveConfig(0), E.waveConfig(1));
  assert.deepEqual(E.waveConfig(-3), E.waveConfig(1));
});

test('upgrade-effect en prijs stijgen lineair per niveau', () => {
  for (const type of Object.keys(E.UPGRADES)) {
    const levels = [0, 1, 2, 3, 4, 5];
    const dv = diffs(levels.map((l) => E.upgradeValue(type, l)));
    const dc = diffs(levels.map((l) => E.upgradeCost(type, l)));
    assert.ok(dv.every((x) => x === dv[0] && x > 0), type + ' effect');
    assert.ok(dc.every((x) => x === dc[0] && x > 0), type + ' prijs');
  }
});

test('kopen trekt goud af en verhoogt het niveau', () => {
  const ups = E.createUpgrades();
  const r = E.buyUpgrade(100, ups, 'damage');
  assert.equal(r.gold, 100 - E.upgradeCost('damage', 0));
  assert.equal(r.upgrades.damage, 1);
  assert.equal(ups.damage, 0, 'oude staat blijft ongewijzigd');
});

test('kopen met te weinig goud lukt niet', () => {
  assert.equal(E.buyUpgrade(5, E.createUpgrades(), 'walls'), null);
});

test('onbekende upgrade geeft een fout', () => {
  assert.throws(() => E.upgradeCost('laser', 0), /Onbekende upgrade/);
});
