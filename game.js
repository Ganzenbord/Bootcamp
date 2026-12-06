// game.js — rendering, input en spelloop. Score- en economielogica komen uit score.js en economy.js.
(function () {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const BEST_KEY = 'dorpswacht-best';
  const HERO_SPEED = 260; // px per seconde
  const BULLET_SPEED = 480;
  const MENU_INPUT_LOCK_MS = 500; // voorkomt per ongeluk tikken op een knop vlak na einde golf
  const REPAIR_BETWEEN_WAVES = 0.3; // 30% van max dorps-HP

  let W = 0, H = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const villageTop = () => H - 90;

  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* privémodus */ }
  }

  let g; // spelstaat
  function newGame() {
    const upgrades = Economy.createUpgrades();
    const maxHp = Economy.upgradeValue('walls', 0);
    g = {
      mode: 'play',
      score: Score.createScore(),
      best: loadBest(),
      gold: 0,
      upgrades,
      villageHp: maxHp,
      hero: { x: W / 2, y: villageTop() - 60, tx: W / 2, ty: villageTop() - 60, cooldown: 0 },
      zombies: [],
      bullets: [],
      floaters: [],
      buttons: [],
    };
    startWave(1);
  }

  function startWave(n) {
    g.wave = Economy.waveConfig(n);
    g.spawned = 0;
    g.spawnTimer = 0;
    g.mode = 'play';
  }

  function stat(type) { return Economy.upgradeValue(type, g.upgrades[type]); }

  // ---------- Input: één duim (touch) of muis via Pointer Events ----------
  let pointerDown = false;
  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pointerDown = true;
    const p = pointerPos(e);
    if (g.mode === 'play') setHeroTarget(p);
    else if (performance.now() >= g.inputLockedUntil) tapButtons(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointerDown && g.mode === 'play') setHeroTarget(pointerPos(e));
  });
  window.addEventListener('pointerup', () => { pointerDown = false; });
  window.addEventListener('pointercancel', () => { pointerDown = false; });

  function setHeroTarget(p) {
    g.hero.tx = clamp(p.x, 16, W - 16);
    g.hero.ty = clamp(p.y, 70, villageTop() - 20);
  }

  function tapButtons(p) {
    for (const b of g.buttons) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (b.enabled) b.onTap();
        return;
      }
    }
  }

  // ---------- Update ----------
  function update(dt) {
    if (g.mode !== 'play') return;
    const ms = dt * 1000;
    g.score = Score.addTime(g.score, ms);

    // Zombies laten verschijnen
    const w = g.wave;
    g.spawnTimer -= ms;
    if (g.spawned < w.zombieCount && g.spawnTimer <= 0) {
      g.zombies.push({ x: 20 + Math.random() * (W - 40), y: -20, hp: w.zombieHp, maxHp: w.zombieHp });
      g.spawned++;
      g.spawnTimer = w.spawnIntervalMs;
    }

    // Held beweegt naar het getikte punt
    const h = g.hero;
    const dx = h.tx - h.x, dy = h.ty - h.y, dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const step = Math.min(dist, HERO_SPEED * dt);
      h.x += (dx / dist) * step;
      h.y += (dy / dist) * step;
    }

    // Zombies lopen naar het dorp en vallen de muur aan
    const wallY = villageTop() - 12;
    for (const z of g.zombies) {
      if (z.y < wallY) z.y = Math.min(wallY, z.y + w.zombieSpeed * dt);
      else g.villageHp -= w.zombieDps * dt;
    }

    // Held schiet automatisch op de dichtstbijzijnde zombie binnen bereik
    h.cooldown -= dt;
    if (h.cooldown <= 0) {
      const range = stat('range');
      let target = null, best = Infinity;
      for (const z of g.zombies) {
        const d = Math.hypot(z.x - h.x, z.y - h.y);
        if (d <= range && d < best) { best = d; target = z; }
      }
      if (target) {
        g.bullets.push({ x: h.x, y: h.y, target, dmg: stat('damage') });
        h.cooldown = 1 / stat('fireRate');
      }
    }

    // Kogels volgen hun doel
    for (const b of g.bullets) {
      if (b.target.hp <= 0) { b.done = true; continue; }
      const bx = b.target.x - b.x, by = b.target.y - b.y, bd = Math.hypot(bx, by);
      const step = BULLET_SPEED * dt;
      if (bd <= step + 10) {
        b.target.hp -= b.dmg;
        b.done = true;
        if (b.target.hp <= 0) onKill(b.target);
      } else {
        b.x += (bx / bd) * step;
        b.y += (by / bd) * step;
      }
    }
    g.bullets = g.bullets.filter((b) => !b.done);
    g.zombies = g.zombies.filter((z) => z.hp > 0);

    for (const f of g.floaters) { f.t -= dt; f.y -= 30 * dt; }
    g.floaters = g.floaters.filter((f) => f.t > 0);

    if (g.villageHp <= 0) {
      g.villageHp = 0;
      gameOver();
    } else if (g.spawned >= w.zombieCount && g.zombies.length === 0) {
      waveCleared();
    }
  }

  function onKill(z) {
    g.gold += g.wave.goldPerKill;
    g.score = Score.addKill(g.score);
    g.floaters.push({ x: z.x, y: z.y, t: 0.8, text: '+' + g.wave.goldPerKill });
  }

  function waveCleared() {
    g.score = Score.addWaveCleared(g.score);
    const maxHp = stat('walls');
    g.villageHp = Math.min(maxHp, g.villageHp + maxHp * REPAIR_BETWEEN_WAVES);
    g.bullets = [];
    g.floaters = [];
    g.mode = 'shop';
    g.inputLockedUntil = performance.now() + MENU_INPUT_LOCK_MS;
  }

  function gameOver() {
    g.mode = 'over';
    g.inputLockedUntil = performance.now() + MENU_INPUT_LOCK_MS;
    const final = Score.computeScore(g.score);
    g.isRecord = final > g.best;
    g.best = Score.bestScore(g.best, final);
    saveBest(g.best);
  }

  function buy(type) {
    const r = Economy.buyUpgrade(g.gold, g.upgrades, type);
    if (!r) return;
    const oldMax = stat('walls');
    g.gold = r.gold;
    g.upgrades = r.upgrades;
    if (type === 'walls') g.villageHp += stat('walls') - oldMax; // extra muur = extra HP
  }

  // ---------- Tekenen ----------
  function draw() {
    // Veld
    ctx.fillStyle = '#2f4a2a';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#365431';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53) % H, 3, 3);

    drawVillage();

    // Bereik van de held
    const h = g.hero;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(h.x, h.y, stat('range'), 0, Math.PI * 2); ctx.stroke();

    // Zombies
    for (const z of g.zombies) {
      ctx.fillStyle = '#7fb069';
      ctx.beginPath(); ctx.arc(z.x, z.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(z.x - 5, z.y - 3, 3, 3); ctx.fillRect(z.x + 2, z.y - 3, 3, 3);
      bar(z.x - 12, z.y - 20, 24, 4, z.hp / z.maxHp, '#e74c3c');
    }

    // Kogels
    ctx.fillStyle = '#f9e79f';
    for (const b of g.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill(); }

    // Held + doelmarkering
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(h.tx, h.ty, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#3498db';
    ctx.beginPath(); ctx.arc(h.x, h.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ecf0f1';
    ctx.beginPath(); ctx.arc(h.x, h.y, 5, 0, Math.PI * 2); ctx.fill();

    // Zwevende goud-tekst
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of g.floaters) {
      ctx.fillStyle = 'rgba(241,196,15,' + Math.min(1, f.t * 2) + ')';
      ctx.fillText(f.text, f.x, f.y);
    }

    drawHud();
    g.buttons = [];
    if (g.mode === 'shop') drawShop();
    if (g.mode === 'over') drawGameOver();
  }

  function drawVillage() {
    const top = villageTop();
    ctx.fillStyle = '#6e4b2a';
    ctx.fillRect(0, top - 6, W, 8); // muur
    ctx.fillStyle = '#4a3b2a';
    ctx.fillRect(0, top + 2, W, H - top);
    const houses = Math.max(3, Math.floor(W / 80));
    for (let i = 0; i < houses; i++) {
      const x = (i + 0.5) * (W / houses) - 18;
      const y = top + 28;
      ctx.fillStyle = '#d9c3a5'; ctx.fillRect(x, y, 36, 28);
      ctx.fillStyle = '#a93226';
      ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 18, y - 18); ctx.lineTo(x + 40, y); ctx.fill();
    }
  }

  function drawHud() {
    const maxHp = stat('walls');
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, 56);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.fillText('Score ' + Score.computeScore(g.score), 12, 22);
    ctx.fillStyle = '#f1c40f';
    ctx.fillText('● ' + g.gold, 12, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText('Golf ' + g.wave.wave, W - 12, 22);
    bar(W - 132, 34, 120, 10, g.villageHp / maxHp, '#2ecc71');
  }

  function drawShop() {
    overlay();
    const bw = Math.min(320, W - 40), bh = 54, x = (W - bw) / 2;
    let y = Math.max(80, H / 2 - 190);
    title('Golf ' + g.wave.wave + ' overleefd!', y);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#f1c40f';
    ctx.fillText('Goud: ' + g.gold + '   Dorp: ' + Math.ceil(g.villageHp) + '/' + stat('walls'), W / 2, y + 30);
    y += 52;
    for (const type of Object.keys(Economy.UPGRADES)) {
      const lvl = g.upgrades[type];
      const cost = Economy.upgradeCost(type, lvl);
      const now = Economy.upgradeValue(type, lvl), next = Economy.upgradeValue(type, lvl + 1);
      const label = Economy.UPGRADES[type].label + ' ' + fmt(now) + ' → ' + fmt(next) + '  (' + cost + ' goud)';
      button(x, y, bw, bh, label, g.gold >= cost, () => buy(type));
      y += bh + 10;
    }
    button(x, y + 8, bw, bh + 6, 'Volgende golf ▶', true, () => startWave(g.wave.wave + 1), '#27ae60');
  }

  function drawGameOver() {
    overlay();
    const y = H / 2 - 90;
    title('Het dorp is gevallen', y);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Score: ' + Score.computeScore(g.score) + (g.isRecord ? '  — nieuw record!' : ''), W / 2, y + 40);
    ctx.fillText('Beste: ' + g.best + '   Golf: ' + g.wave.wave + '   Kills: ' + g.score.kills, W / 2, y + 68);
    const bw = Math.min(260, W - 40);
    button((W - bw) / 2, y + 100, bw, 60, 'Opnieuw', true, newGame, '#27ae60');
  }

  // ---------- Tekenhulpjes ----------
  function overlay() { ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, W, H); }
  function title(text, y) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(text, W / 2, y);
  }
  function button(x, y, w, h, label, enabled, onTap, color) {
    ctx.fillStyle = enabled ? (color || '#2c3e50') : '#555';
    roundRect(x, y, w, h, 10);
    ctx.fillStyle = enabled ? '#fff' : '#999';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 5);
    g.buttons.push({ x, y, w, h, enabled, onTap });
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.fill();
  }
  function bar(x, y, w, h, frac, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  }
  function fmt(v) { return Number.isInteger(v) ? String(v) : v.toFixed(1); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---------- Spelloop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); // max 50 ms: geen sprong na tab-wissel
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  newGame();
  requestAnimationFrame(frame);
})();
