// engine.js — spelregels van één golf, zonder tekenen of input.
// Dezelfde code draait in de browser (game.js) en in de simulatie (sim.js).
(function (root) {
  'use strict';

  const Score = typeof require === 'function' ? require('./score.js') : root.Score;
  const Economy = typeof require === 'function' ? require('./economy.js') : root.Economy;

  const HERO_SPEED = 260; // px per seconde
  const BULLET_SPEED = 480;
  const VILLAGE_HEIGHT = 90;
  const HUD_HEIGHT = 56;

  function stat(world, type) {
    return Economy.upgradeValue(type, world.upgrades[type]);
  }

  function villageTop(world) { return world.H - VILLAGE_HEIGHT; }
  function wallY(world) { return villageTop(world) - 12; }

  // Nieuwe wereld voor golf `wave`. rng is een functie die [0,1) teruggeeft.
  function createWorld(opts) {
    const W = opts.W, H = opts.H;
    const upgrades = opts.upgrades || Economy.createUpgrades();
    const world = {
      W, H,
      rng: opts.rng || Math.random,
      upgrades,
      gold: opts.gold || 0,
      score: opts.score || Score.createScore(),
      villageHp: 0,
      hero: null,
      zombies: [],
      bullets: [],
      events: [],
    };
    world.villageHp = opts.villageHp !== undefined ? opts.villageHp : stat(world, 'walls');
    const hy = villageTop(world) - 60;
    world.hero = { x: W / 2, y: hy, tx: W / 2, ty: hy, cooldown: 0 };
    startWave(world, opts.wave || 1);
    return world;
  }

  function startWave(world, n) {
    world.wave = Economy.waveConfig(n);
    world.spawned = 0;
    world.spawnTimer = 0;
    world.zombies = [];
    world.bullets = [];
    world.status = 'play'; // 'play' | 'cleared' | 'lost'
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Het enige wat de speler doet: een punt aanwijzen waar de held heen loopt.
  function setTarget(world, x, y) {
    world.hero.tx = clamp(x, 16, world.W - 16);
    world.hero.ty = clamp(y, HUD_HEIGHT + 14, villageTop(world) - 20);
  }

  // Eén tijdstap van dt seconden. Gebeurtenissen (kills) komen in world.events.
  function step(world, dt) {
    if (world.status !== 'play') return;
    const ms = dt * 1000;
    world.score = Score.addTime(world.score, ms);
    const w = world.wave;

    world.spawnTimer -= ms;
    if (world.spawned < w.zombieCount && world.spawnTimer <= 0) {
      world.zombies.push({ x: 20 + world.rng() * (world.W - 40), y: -20, hp: w.zombieHp, maxHp: w.zombieHp });
      world.spawned++;
      world.spawnTimer = w.spawnIntervalMs;
    }

    const h = world.hero;
    const dx = h.tx - h.x, dy = h.ty - h.y, dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const s = Math.min(dist, HERO_SPEED * dt);
      h.x += (dx / dist) * s;
      h.y += (dy / dist) * s;
    }

    const wy = wallY(world);
    for (const z of world.zombies) {
      if (z.y < wy) z.y = Math.min(wy, z.y + w.zombieSpeed * dt);
      else world.villageHp -= w.zombieDps * dt;
    }

    h.cooldown -= dt;
    if (h.cooldown <= 0) {
      const range = stat(world, 'range');
      let target = null, best = Infinity;
      for (const z of world.zombies) {
        const d = Math.hypot(z.x - h.x, z.y - h.y);
        if (d <= range && d < best) { best = d; target = z; }
      }
      if (target) {
        world.bullets.push({ x: h.x, y: h.y, target, dmg: stat(world, 'damage') });
        h.cooldown = 1 / stat(world, 'fireRate');
      }
    }

    for (const b of world.bullets) {
      if (b.target.hp <= 0) { b.done = true; continue; }
      const bx = b.target.x - b.x, by = b.target.y - b.y, bd = Math.hypot(bx, by);
      const s = BULLET_SPEED * dt;
      if (bd <= s + 10) {
        b.target.hp -= b.dmg;
        b.done = true;
        if (b.target.hp <= 0) {
          world.gold += w.goldPerKill;
          world.score = Score.addKill(world.score);
          world.events.push({ type: 'kill', x: b.target.x, y: b.target.y, gold: w.goldPerKill, combo: world.score.combo });
        }
      } else {
        b.x += (bx / bd) * s;
        b.y += (by / bd) * s;
      }
    }
    world.bullets = world.bullets.filter((b) => !b.done);
    world.zombies = world.zombies.filter((z) => z.hp > 0);

    if (world.villageHp <= 0) {
      world.villageHp = 0;
      world.status = 'lost';
    } else if (world.spawned >= w.zombieCount && world.zombies.length === 0) {
      world.score = Score.addWaveCleared(world.score);
      world.status = 'cleared';
    }
  }

  const api = { HERO_SPEED, HUD_HEIGHT, createWorld, startWave, setTarget, step, stat, villageTop, wallY };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
