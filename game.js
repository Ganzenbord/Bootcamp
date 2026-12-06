// game.js — tekenen, input en schermen. Spelregels staan in engine.js, score in score.js, economie in economy.js.
(function () {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const BEST_KEY = 'dorpswacht-best';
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

  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* privémodus */ }
  }

  // g = schermstaat (modus, knoppen, effecten); g.w = spelwereld uit engine.js
  let g;
  function newGame() {
    g = {
      mode: 'play',
      best: loadBest(),
      w: Engine.createWorld({ W, H, wave: 1 }),
      floaters: [],
      buttons: [],
      inputLockedUntil: 0,
    };
  }

  function nextWave() {
    Engine.startWave(g.w, g.w.wave.wave + 1);
    g.mode = 'play';
  }

  function stat(type) { return Engine.stat(g.w, type); }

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
    if (g.mode === 'play') Engine.setTarget(g.w, p.x, p.y);
    else if (performance.now() >= g.inputLockedUntil) tapButtons(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointerDown && g.mode === 'play') { const p = pointerPos(e); Engine.setTarget(g.w, p.x, p.y); }
  });
  window.addEventListener('pointerup', () => { pointerDown = false; });
  window.addEventListener('pointercancel', () => { pointerDown = false; });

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
    for (const f of g.floaters) { f.t -= dt; f.y -= 30 * dt; }
    g.floaters = g.floaters.filter((f) => f.t > 0);
    if (g.mode !== 'play') return;

    g.w.W = W; g.w.H = H; // schermformaat kan veranderen (draaien)
    Engine.step(g.w, dt);
    for (const ev of g.w.events) {
      if (ev.type === 'kill') {
        g.floaters.push({ x: ev.x, y: ev.y, t: 0.8, text: '+' + ev.gold + (ev.combo > 1 ? '  combo ' + ev.combo : '') });
      }
    }
    g.w.events = [];

    if (g.w.status === 'lost') gameOver();
    else if (g.w.status === 'cleared') waveCleared();
  }

  function waveCleared() {
    const maxHp = stat('walls');
    g.w.villageHp = Math.min(maxHp, g.w.villageHp + maxHp * REPAIR_BETWEEN_WAVES);
    g.floaters = [];
    g.mode = 'shop';
    g.inputLockedUntil = performance.now() + MENU_INPUT_LOCK_MS;
  }

  function gameOver() {
    g.mode = 'over';
    g.inputLockedUntil = performance.now() + MENU_INPUT_LOCK_MS;
    const final = Score.computeScore(g.w.score);
    g.isRecord = final > g.best;
    g.best = Score.bestScore(g.best, final);
    saveBest(g.best);
  }

  function buy(type) {
    const r = Economy.buyUpgrade(g.w.gold, g.w.upgrades, type);
    if (!r) return;
    const oldMax = stat('walls');
    g.w.gold = r.gold;
    g.w.upgrades = r.upgrades;
    if (type === 'walls') g.w.villageHp += stat('walls') - oldMax; // extra muur = extra HP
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
    const h = g.w.hero;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(h.x, h.y, stat('range'), 0, Math.PI * 2); ctx.stroke();

    // Zombies
    for (const z of g.w.zombies) {
      ctx.fillStyle = '#7fb069';
      ctx.beginPath(); ctx.arc(z.x, z.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(z.x - 5, z.y - 3, 3, 3); ctx.fillRect(z.x + 2, z.y - 3, 3, 3);
      bar(z.x - 12, z.y - 20, 24, 4, z.hp / z.maxHp, '#e74c3c');
    }

    // Kogels
    ctx.fillStyle = '#f9e79f';
    for (const b of g.w.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill(); }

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
    const top = Engine.villageTop(g.w);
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
    ctx.fillText('Score ' + Score.computeScore(g.w.score), 12, 22);
    ctx.fillStyle = '#f1c40f';
    ctx.fillText('● ' + g.w.gold, 12, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText('Golf ' + g.w.wave.wave, W - 12, 22);
    bar(W - 132, 34, 120, 10, g.w.villageHp / maxHp, '#2ecc71');
    const combo = Score.activeCombo(g.w.score);
    if (combo > 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f39c12';
      ctx.fillText('Combo ' + combo + '  x' + Score.comboMultiplier(combo).toFixed(2), W / 2, 44);
    }
  }

  function drawShop() {
    overlay();
    const bw = Math.min(320, W - 40), bh = 54, x = (W - bw) / 2;
    let y = Math.max(80, H / 2 - 190);
    title('Golf ' + g.w.wave.wave + ' overleefd!', y);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#f1c40f';
    ctx.fillText('Goud: ' + g.w.gold + '   Dorp: ' + Math.ceil(g.w.villageHp) + '/' + stat('walls'), W / 2, y + 30);
    y += 52;
    for (const type of Object.keys(Economy.UPGRADES)) {
      const lvl = g.w.upgrades[type];
      const cost = Economy.upgradeCost(type, lvl);
      const now = Economy.upgradeValue(type, lvl), next = Economy.upgradeValue(type, lvl + 1);
      const label = Economy.UPGRADES[type].label + ' ' + fmt(now) + ' → ' + fmt(next) + '  (' + cost + ' goud)';
      button(x, y, bw, bh, label, g.w.gold >= cost, () => buy(type));
      y += bh + 10;
    }
    button(x, y + 8, bw, bh + 6, 'Volgende golf ▶', true, nextWave, '#27ae60');
  }

  function drawGameOver() {
    overlay();
    const y = H / 2 - 90;
    title('Het dorp is gevallen', y);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Score: ' + Score.computeScore(g.w.score) + (g.isRecord ? '  — nieuw record!' : ''), W / 2, y + 40);
    ctx.fillText('Beste: ' + g.best + '   Golf: ' + g.w.wave.wave + '   Kills: ' + g.w.score.kills, W / 2, y + 68);
    ctx.fillText('Beste combo: ' + g.w.score.maxCombo, W / 2, y + 94);
    const bw = Math.min(260, W - 40);
    button((W - bw) / 2, y + 120, bw, 60, 'Opnieuw', true, newGame, '#27ae60');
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
