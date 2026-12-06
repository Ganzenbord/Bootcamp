# Dorpswacht

One-thumb mobiele browsergame: verdedig je dorp tegen golven zombies.

## Spelen

Open `index.html` in een browser (telefoon of desktop). Geen build-stap, geen frameworks.

- **Tik of klik** ergens op het veld: je held loopt erheen. Houd je duim op het scherm en sleep om hem te sturen.
- De held **schiet automatisch** op de dichtstbijzijnde zombie binnen zijn bereik (de cirkel).
- Zombies lopen naar je dorp en slopen de muur. Muur op 0 = game over.
- Elke gedode zombie levert **gouden munten** op. Na elke golf koop je upgrades: schade, vuursnelheid, bereik en dorpsmuren.
- Score = overleefde seconden × 10 + kills × 25 + overleefde golven × 100.

## Bestanden

| Bestand | Wat het doet |
|---|---|
| `index.html` | Pagina met het canvas, laadt de scripts. |
| `score.js` | Pure scorelogica (tijd, kills, golven, record). Geen rendering. |
| `economy.js` | Moeilijkheidscurve per golf, goud per kill, upgrade-effecten en -prijzen. Geen rendering. |
| `game.js` | Spelloop, input (Pointer Events: touch + muis), tekenen, shop- en game-over-scherm. |
| `test/score.test.js` | Tests voor `score.js`. |
| `test/economy.test.js` | Tests voor `economy.js`, o.a. dat elke curve lineair is. |

## Testen

```
node --test
```

Vereist Node 18 of nieuwer, geen extra dependencies.

## De lineaire curve

Elke waarde groeit met een vaste stap per golf (of per upgrade-niveau), zie `economy.js`.
Let op: aantal zombies én hun HP stijgen allebei lineair, dus de **totale** hoeveelheid zombie-HP per golf stijgt kwadratisch. Hetzelfde geldt voor je eigen vuurkracht (schade × vuursnelheid). Per knop lineair, in het geheel niet.
