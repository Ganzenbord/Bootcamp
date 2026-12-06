// Balance-check: node tools/balance.js [--date YYYY-MM-DD] [--rounds 200] [--seed 20261206]
// Draait de simulatie, print de tabel en schrijft reports/balance-<datum>.md.
'use strict';
const fs = require('fs');
const path = require('path');
const Sim = require('../sim.js');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const today = new Date();
const date = arg('date', today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0'));
const rounds = Number(arg('rounds', 200));
const seed = Number(arg('seed', 20261206));
const maxWave = 10;

const started = Date.now();
const rows = Sim.evaluate(Sim.runBalance({ rounds, maxWave, seed }));

const wallRows = Sim.evaluate(Sim.runBalance({ rounds, maxWave, seed, bot: Sim.WALL_BOT }));
const seconds = ((Date.now() - started) / 1000).toFixed(1);
const failing = rows.filter((r) => !r.pass).map((r) => r.wave);
const verdict = failing.length === 0 ? 'BALANCE OK' : 'BALANCE PROBLEEM: golf ' + failing.join(', ');

function makeTable(rows) {
  return [
  '| Golf | Gewonnen | Win% | Gem. score | Upgrades (S/V/B/M) | Haalbaar 5-80% | Curve | Resultaat |',
  '|---:|---:|---:|---:|:--|:--|:--|:--|',
  ...rows.map((r) => `| ${r.wave} | ${r.wins}/${r.rounds} | ${r.winPct.toFixed(1)} | ${r.avgScore.toFixed(0)} | ${r.upgrades.damage}/${r.upgrades.fireRate}/${r.upgrades.range}/${r.upgrades.walls} | ${r.feasible ? 'pass' : 'fail'} | ${r.curveOk ? 'pass' : 'fail'} | ${r.pass ? 'PASS' : 'FAIL'}${r.timeouts ? ' (' + r.timeouts + ' time-outs)' : ''} |`),
  ].join('\n');
}
const table = makeTable(rows);
const wallTable = makeTable(wallRows);

// Conclusie uit de cijfers zelf, max 5 regels.
function conclude(rows, wallRows) {
  const tooEasy = rows.filter((r) => r.winPct > Sim.LIMITS.maxWinPct).map((r) => r.wave);
  const tooHard = rows.filter((r) => r.winPct < Sim.LIMITS.minWinPct).map((r) => r.wave);
  const curve = rows.filter((r) => !r.curveOk).map((r) => r.wave);
  const wallFail = wallRows.filter((r) => !r.pass).map((r) => r.wave);
  const lines = [];
  lines.push(tooEasy.length ? `- Te makkelijk (win% > ${Sim.LIMITS.maxWinPct}): golf ${tooEasy.join(', ')}.` : `- Geen golf boven ${Sim.LIMITS.maxWinPct}% win.`);
  lines.push(tooHard.length ? `- Te moeilijk (win% < ${Sim.LIMITS.minWinPct}): golf ${tooHard.join(', ')}.` : `- Geen golf onder ${Sim.LIMITS.minWinPct}% win.`);
  lines.push(curve.length ? `- Curve breekt (makkelijker dan vorige golf): golf ${curve.join(', ')}.` : '- Curve: geen golf makkelijker dan de vorige.');
  lines.push(`- Controle met speler "muurwacht": ${wallFail.length ? 'FAIL op golf ' + wallFail.join(', ') : 'alles PASS'}.`);
  lines.push('- Cijfers gelden voor een gesimuleerde speler, niet voor mensen; zie Opzet.');
  return lines.join('\n');
}
const conclusion = conclude(rows, wallRows);

console.log(table);
console.log('\nControle, speler muurwacht:');
console.log(wallTable);
console.log('\n' + conclusion);
console.log('\nRekentijd: ' + seconds + ' s');
console.log(verdict);

if (process.argv.includes('--write')) {
  const md = `# Balance-rapport Dorpswacht ${date}

Gemaakt met \`node tools/balance.js --date ${date} --write\`: ${rounds} gesimuleerde rondes per golf (golf 1 t/m ${maxWave}), seed ${seed}, rekentijd ${seconds} s.

## Opzet

- Elke ronde speelt één golf met \`engine.js\`, dezelfde spelregels als de echte game, op een scherm van ${Sim.SCREEN.W}×${Sim.SCREEN.H}.
- De speler start "op schema": alle eerdere golven gehaald, al het goud direct uitgegeven aan de goedkoopste upgrade, dorp op volle HP.
- Gesimuleerde duim ("jager"): tikt elke ${Sim.DEFAULT_BOT.reactionMinMs}-${Sim.DEFAULT_BOT.reactionMaxMs} ms bij de voorste zombie, met ${Sim.DEFAULT_BOT.aimNoisePx} px spreiding. De pass/fail en de slotregel gaan over deze speler.
- Controlespeler ("muurwacht"): zelfde reactietijd en spreiding, maar blijft vlak boven de muur.
- Haalbaarheid: win% tussen ${Sim.LIMITS.minWinPct}% en ${Sim.LIMITS.maxWinPct}%. Curve: win% mag niet hoger zijn dan bij de vorige golf.
- Combo-plafondcheck vervalt (op verzoek). Upgrades S/V/B/M = niveaus schade/vuursnelheid/bereik/muren.

## Resultaat (speler jager)

${table}

## Controle (speler muurwacht)

${wallTable}

## Conclusie

${conclusion}

${verdict}
`;
  const out = path.join(__dirname, '..', 'reports', 'balance-' + date + '.md');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, md);
  console.log('Geschreven: ' + path.relative(process.cwd(), out));
}
