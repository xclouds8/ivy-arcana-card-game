# Ivy Arcana — Neon Duel of Suits

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/xclouds8/ivy-arcana-card-game/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/xclouds8/ivy-arcana-card-game/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original neon card battler for the make.fun [best card game](https://make.fun/c/best-card-game-20261218-0000) bounty ([bounty page](https://make.fun/bounty/best-card-game-20261218-0000)). Static files, no build step, no network: open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit the local page).

## The game

Four duels against named opponents — Mira the Cardsharp, Baron Volt, Madame Hex, and THE HOUSE, Sovereign of Suits. Each turn: 3 energy, draw 5, play cards, end turn; the opponent then executes its telegraphed **NEXT MOVE** (attack / defend / charge / drain / heal / hex), so blocking the heavy blows is a real decision.

**Two named twists.** **SUIT RESONANCE:** play 3 cards of one suit in a single turn to fire its bonus — ♠ BLADE +7 damage, ♥ PULSE heal 7, ♦ AEGIS +9 block, ♣ SURGE draw 2 +1 energy, ★ ARCANA +5 damage, heal 4, +5 block. **SUIT COUNTER:** each suit beats the next in the cycle ♠ > ♥ > ♦ > ♣ > ★ > ♠, and a card whose suit counters the opponent's suit lands +3 on its main number — badged **COUNTER +3** in hand, with the opponent's weak-to suit chipped on the table. The live resonance tracker, the face-up row of cards played this turn and the counter cycle panel turn every hand into a small puzzle: spend now, steer toward a resonance, or hold the counter card?

- 18 original cards across 5 suits, rarities, multi-hit strikes, thorns, draw and energy effects
- Win a duel: draft 1 of 3 cards and shop 4 relics with gold (Ivory Chip, Neon Heart, Overclock Coil, Gilded Sleeve)
- Visible HP/block/energy/combo/score/gold, battle log, opponent dialogue, duel ladder, opponent hand
- Cards fly from hand to the table row, hands deal with a staggered slide, victory sunburst + confetti
- Title, battle, draft, victory (stars + rank + 6 achievements) and defeat screens; best score saved locally
- Mouse and keyboard (1–9 play, Enter/E end turn, arrows focus, H help, M mute, R restart)
- Generative WebAudio music and SFX — no audio files; all art is drawn in canvas, no image files
- `?seed=N` fixes the shuffle; `?shot=title|battle|draft|win|lose` stages the screenshot scenes

## Layout

- `game/index.html` + `game/src/` (`main.js` state machine and screens, `cards.js` card/opponent/relic data, `render.js` canvas art, `audio.js` generative sound)
- `main.ts` hands the entry in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)
- `screenshots/` — 4 real renders (battle cover, title, victory, defeat); `shots.json` lists their scenes

## License

MIT — see `LICENSE`.
