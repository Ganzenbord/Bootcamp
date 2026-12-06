// score.js — pure scorelogica, los van rendering.
// Werkt in de browser (window.Score) en in Node (require('./score.js')).
(function (root) {
  'use strict';

  const POINTS_PER_SECOND = 10;
  const POINTS_PER_KILL = 25;
  const POINTS_PER_WAVE = 100;

  function createScore() {
    return { survivedMs: 0, kills: 0, wavesCleared: 0 };
  }

  // Tijd bijtellen terwijl de speler overleeft. Negatieve of ongeldige dt telt niet.
  function addTime(state, dtMs) {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return state;
    return { ...state, survivedMs: state.survivedMs + dtMs };
  }

  function addKill(state) {
    return { ...state, kills: state.kills + 1 };
  }

  function addWaveCleared(state) {
    return { ...state, wavesCleared: state.wavesCleared + 1 };
  }

  function computeScore(state) {
    const seconds = Math.floor(state.survivedMs / 1000);
    return (
      seconds * POINTS_PER_SECOND +
      state.kills * POINTS_PER_KILL +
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
    createScore,
    addTime,
    addKill,
    addWaveCleared,
    computeScore,
    bestScore,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Score = api;
})(typeof window !== 'undefined' ? window : globalThis);
