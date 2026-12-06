// sim.js — play-tester-simulatie. Speelt golven met engine.js (dezelfde regels als de echte game)
// en een gesimuleerde one-thumb speler. Volledig deterministisch bij een vaste seed.
'use strict';

const Engine = require('./engine.js');
const Economy = require('./economy.js');
const Score = require('./score.js');

const SCREEN = { W: 390, H: 844 }; // iPhone 12-14 in CSS-pixels
const DT = 1 / 60;
const MAX_ROUND_SECONDS = 600;

// Kleine, bekende seeded RNG (mulberry32).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  const u = Math.max(rng(), 1e-12), v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Aannames over de gesimuleerde speler. Bewust zichtbaar, zodat je ze kunt aanpassen.
const DEFAULT_BOT = {
  name: 'jager', // loopt naar de voorste zombie, waar die ook is
  stayNearWall: false,
  reactionMinMs: 200, // tijd tussen twee tikken: willekeurig tussen min en max
  reactionMaxMs: 450,
  aimNoisePx: 25, // standaardafwijking van waar de duim terechtkomt
  standBelowPx: 40, // speler gaat iets onder de voorste zombie staan
};

// Variant: blijft vlak boven de muur en volgt alleen links-rechts. Voor de gevoeligheidscheck.
const WALL_BOT = { ...DEFAULT_BOT, name: 'muurwacht', stayNearWall: true };

// Koopgedrag: steeds de goedkoopste upgrade die je kunt betalen.
const BUY_ORDER = ['damage', 'fireRate', 'range', 'walls'];
function spendGreedy(gold, upgrades) {
  for (;;) {
    let pick = null, pickCost = Infinity;
    for (const type of BUY_ORDER) {
      const c = Economy.upgradeCost(type, upgrades[type]);
      if (c <= gold && c < pickCost) { pick = type; pickCost = c; }
    }
    if (!pick) return { gold, upgrades };
    ({ gold, upgrades } = Economy.buyUpgrade(gold, upgrades, pick));
  }
}

// Spelerstaat aan het begin van golf n voor een speler "op schema":
// alle eerdere golven gehaald, al het goud uitgegeven na elke golf.
function onScheduleState(n) {
  let gold = 0, upgrades = Economy.createUpgrades();
  for (let k = 1; k < n; k++) {
    const w = Economy.waveConfig(k);
    gold += w.zombieCount * w.goldPerKill;
    ({ gold, upgrades } = spendGreedy(gold, upgrades));
  }
  return { gold, upgrades };
}

function botTarget(world, rng, bot) {
  let front = null;
  for (const z of world.zombies) if (!front || z.y > front.y) front = z;
  if (!front) return null; // geen zombies: blijf staan
  const wy = Engine.wallY(world);
  if (bot.stayNearWall) {
    return { x: front.x + gaussian(rng) * bot.aimNoisePx, y: wy - 40 + gaussian(rng) * bot.aimNoisePx };
  }
  return {
    x: front.x + gaussian(rng) * bot.aimNoisePx,
    y: Math.min(front.y + bot.standBelowPx, wy - 30) + gaussian(rng) * bot.aimNoisePx,
  };
}

// Speel één golf. Geeft { cleared, score, seconds, kills, maxCombo } terug.
function simulateWave(n, seed, bot = DEFAULT_BOT) {
  const start = onScheduleState(n);
  const worldRng = mulberry32(seed);
  const botRng = mulberry32(seed ^ 0x9e3779b9);
  const world = Engine.createWorld({ ...SCREEN, rng: worldRng, wave: n, gold: start.gold, upgrades: start.upgrades });
  let nextTapMs = 0, t = 0;
  while (world.status === 'play' && t < MAX_ROUND_SECONDS) {
    if (t * 1000 >= nextTapMs) {
      const target = botTarget(world, botRng, bot);
      if (target) Engine.setTarget(world, target.x, target.y);
      nextTapMs += bot.reactionMinMs + botRng() * (bot.reactionMaxMs - bot.reactionMinMs);
    }
    Engine.step(world, DT);
    world.events.length = 0;
    t += DT;
  }
  return {
    cleared: world.status === 'cleared',
    timedOut: world.status === 'play',
    score: Score.computeScore(world.score),
    seconds: t,
    kills: world.score.kills,
    maxCombo: world.score.maxCombo,
  };
}

// 'rounds' rondes per golf, golven 1..maxWave. Seed per ronde = baseSeed + golf*100000 + ronde.
function runBalance({ rounds = 200, maxWave = 10, seed = 20261206, bot = DEFAULT_BOT } = {}) {
  const rows = [];
  for (let n = 1; n <= maxWave; n++) {
    let wins = 0, scoreSum = 0, timeouts = 0, maxCombo = 0;
    for (let r = 0; r < rounds; r++) {
      const res = simulateWave(n, seed + n * 100000 + r, bot);
      if (res.cleared) wins++;
      if (res.timedOut) timeouts++;
      scoreSum += res.score;
      maxCombo = Math.max(maxCombo, res.maxCombo);
    }
    rows.push({ wave: n, rounds, wins, winPct: (100 * wins) / rounds, avgScore: scoreSum / rounds, timeouts, maxCombo, upgrades: onScheduleState(n).upgrades });
  }
  return rows;
}

const LIMITS = { minWinPct: 5, maxWinPct: 80 };

// Pass/fail per golf: haalbaarheid (5-80%) en curve (win% mag niet stijgen t.o.v. vorige golf).
function evaluate(rows, limits = LIMITS) {
  return rows.map((row, i) => {
    const feasible = row.winPct >= limits.minWinPct && row.winPct <= limits.maxWinPct;
    const curveOk = i === 0 || row.winPct <= rows[i - 1].winPct;
    return { ...row, feasible, curveOk, pass: feasible && curveOk && row.timeouts === 0 };
  });
}

module.exports = { mulberry32, spendGreedy, onScheduleState, simulateWave, runBalance, evaluate, DEFAULT_BOT, WALL_BOT, LIMITS, SCREEN };
