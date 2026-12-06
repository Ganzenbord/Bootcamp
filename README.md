# Dorpswacht

One-thumb mobiele browsergame: verdedig je dorp tegen golven zombies.

## Spelen

Open `index.html` in een browser (telefoon of desktop). Geen build-stap, geen frameworks.

- **Tik of klik** ergens op het veld: je held loopt erheen. Houd je duim op het scherm en sleep om hem te sturen.
- De held **schiet automatisch** op de dichtstbijzijnde zombie binnen zijn bereik (de cirkel).
- Zombies lopen naar je dorp en slopen de muur. Muur op 0 = game over.
- Elke gedode zombie levert **gouden munten** op. Na elke golf koop je upgrades: schade, vuursnelheid, bereik en dorpsmuren.
- Score = overleefde seconden × 10 + killpunten + overleefde golven × 100.
- **Combo:** een kill binnen 2 seconden na de vorige verhoogt je combo. Elke kill is 25 punten × multiplier (1 + 0,25 per extra combo-kill, maximaal ×3).

## Bestanden

| Bestand | Wat het doet |
|---|---|
| `index.html` | Pagina met het canvas, laadt de scripts. |
| `score.js` | Pure scorelogica (tijd, kills, golven, record). Geen rendering. |
| `economy.js` | Moeilijkheidscurve per golf, goud per kill, upgrade-effecten en -prijzen. Geen rendering. |
| `engine.js` | Spelregels van een golf (zombies, held, kogels), zonder tekenen. Gedeeld door game en simulatie. |
| `game.js` | Input (Pointer Events: touch + muis), tekenen, shop- en game-over-scherm. |
| `sim.js` | Play-tester-simulatie met vaste seed en een gesimuleerde one-thumb speler. |
| `tools/balance.js` | Balance-check: 200 rondes per golf 1-10, schrijft `reports/balance-<datum>.md`. |
| `test/score.test.js` | Tests voor `score.js`. |
| `test/economy.test.js` | Tests voor `economy.js`, o.a. dat elke curve lineair is. |
| `test/sim.test.js` | Tests voor de simulatie (determinisme, pass/fail-regels). |

## Testen

```
node --test
```

Vereist Node 18 of nieuwer, geen extra dependencies.

## Balance-check

```
node tools/balance.js --date 2026-12-06 --write
```

Speelt elke golf 200 keer met een gesimuleerde speler en controleert of het win% tussen 5% en 80% ligt en of geen golf makkelijker is dan de vorige.

## De lineaire curve

Elke waarde groeit met een vaste stap per golf (of per upgrade-niveau), zie `economy.js`.
Let op: aantal zombies én hun HP stijgen allebei lineair, dus de **totale** hoeveelheid zombie-HP per golf stijgt kwadratisch. Hetzelfde geldt voor je eigen vuurkracht (schade × vuursnelheid). Per knop lineair, in het geheel niet.
