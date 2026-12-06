// economy.js — moeilijkheidscurve, gouden munten en upgrades. Pure logica, geen rendering.
// Elke parameter groeit lineair per golf of per upgrade-niveau (vaste stap).
(function (root) {
  'use strict';

  // Golf n (1, 2, 3, ...): elke waarde = basis + stap * (n - 1).
  function waveConfig(n) {
    const k = Math.max(1, Math.floor(n)) - 1;
    return {
      wave: k + 1,
      zombieCount: 5 + 2 * k,
      zombieHp: 20 + 6 * k,
      zombieSpeed: 40 + 3 * k, // pixels per seconde
      zombieDps: 5 + 1 * k, // schade per seconde aan het dorp
      spawnIntervalMs: Math.max(350, 1400 - 60 * k), // lineair, met ondergrens
      goldPerKill: 5 + 1 * k,
    };
  }

  // Upgrades: effect = basis + stap * niveau, prijs = basis + stap * niveau.
  const UPGRADES = {
    damage: { label: 'Schade', baseValue: 10, stepValue: 5, baseCost: 20, stepCost: 15 },
    fireRate: { label: 'Vuursnelheid', baseValue: 1.5, stepValue: 0.3, baseCost: 20, stepCost: 15 },
    range: { label: 'Bereik', baseValue: 110, stepValue: 15, baseCost: 15, stepCost: 10 },
    walls: { label: 'Dorpsmuren', baseValue: 100, stepValue: 25, baseCost: 25, stepCost: 20 },
  };

  function createUpgrades() {
    return { damage: 0, fireRate: 0, range: 0, walls: 0 };
  }

  function upgradeValue(type, level) {
    const u = UPGRADES[type];
    if (!u) throw new Error('Onbekende upgrade: ' + type);
    return u.baseValue + u.stepValue * level;
  }

  function upgradeCost(type, level) {
    const u = UPGRADES[type];
    if (!u) throw new Error('Onbekende upgrade: ' + type);
    return u.baseCost + u.stepCost * level;
  }

  // Probeer te kopen. Geeft nieuwe staat terug, of null als je te weinig goud hebt.
  function buyUpgrade(gold, upgrades, type) {
    const cost = upgradeCost(type, upgrades[type]);
    if (gold < cost) return null;
    return { gold: gold - cost, upgrades: { ...upgrades, [type]: upgrades[type] + 1 } };
  }

  const api = { waveConfig, UPGRADES, createUpgrades, upgradeValue, upgradeCost, buyUpgrade };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Economy = api;
})(typeof window !== 'undefined' ? window : globalThis);
