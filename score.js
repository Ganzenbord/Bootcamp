// score.js — pure scorelogica, los van rendering.
// Werkt in de browser (window.Score) en in Node (require('./score.js')).
(function (root) {
  'use strict';

  const POINTS_PER_SECOND = 10;
  const POINTS_PER_KILL = 25;
  const POINTS_PER_WAVE = 100;

  // Combo: een kill binnen COMBO_WINDOW_MS na de vorige kill verhoogt de combo.
  // Multiplier = 1 + COMBO_STEP * (combo - 1), begrensd op COMBO_MAX_MULTIPLIER.
  // De klok is de overleefde speeltijd, dus de shop tussen golven telt niet mee.
  const COMBO_WINDOW_MS = 2000;
  const COMBO_STEP = 0.25;
  const COMBO_MAX_MULTIPLIER = 3;

  function createScore() {
    return { survivedMs: 0, kills: 0, wavesCleared: 0, killPoints: 0, combo: 0, maxCombo: 0, lastKillMs: null };
  }

  function comboMultiplier(combo) {
    if (!(combo > 1)) return 1;
    return Math.min(COMBO_MAX_MULTIPLIER, 1 + COMBO_STEP * (combo - 1));
  }

  // Huidige combo, of 0 als het venster sinds de laatste kill verlopen is.
  function activeCombo(state) {
    if (state.lastKillMs === null) return 0;
    return state.survivedMs - state.lastKillMs <= COMBO_WINDOW_MS ? state.combo : 0;
  }

  // Tijd bijtellen terwijl de speler overleeft. Negatieve of ongeldige dt telt niet.
  function addTime(state, dtMs) {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return state;
    return { ...state, survivedMs: state.survivedMs + dtMs };
  }

  function addKill(state) {
    const combo = activeCombo(state) + 1;
    const points = Math.round(POINTS_PER_KILL * comboMultiplier(combo));
    return {
      ...state,
      kills: state.kills + 1,
      killPoints: state.killPoints + points,
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
      lastKillMs: state.survivedMs,
    };
  }

  function addWaveCleared(state) {
    return { ...state, wavesCleared: state.wavesCleared + 1 };
  }

  function computeScore(state) {
    const seconds = Math.floor(state.survivedMs / 1000);
    return (
      seconds * POINTS_PER_SECOND +
      state.killPoints +
      state.wavesCleared * POINTS_PER_WAVE
    );
  }

  function bestScore(previousBest, current) {
    const prev = Number.isFinite(previousBest) ? previousBest : 0;
    return Math.max(prev, current);
  }

  const api = {
    POINTS_PER_SECOND,
    POINTS_PER_KILL,
    POINTS_PER_WAVE,
    COMBO_WINDOW_MS,
    COMBO_STEP,
    COMBO_MAX_MULTIPLIER,
    createScore,
    comboMultiplier,
    activeCombo,
    addTime,
    addKill,
    addWaveCleared,
    computeScore,
    bestScore,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Score = api;
})(typeof window !== 'undefined' ? window : globalThis);
