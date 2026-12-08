# stadium-kings-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Evernode1/stadium-kings-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Evernode1/stadium-kings-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Stadium Kings — a complete, original 5-a-side soccer game that plays offline in a desktop
browser from its own static files. No build step, no network requests, no
libraries: one canvas, a handful of ES modules, and sounds synthesised live
with the Web Audio API.

## The match

Azure FC (blue, you) against Crimson Rovers (red, AI) at Kings Park Arena —
a 5-a-side match: one goalkeeper and four outfield players a side. A full
90-minute match runs in two real minutes, from kick-off to the final whistle.

- **You control the blue player nearest the ball** — control switches live as
  play moves. WASD or arrow keys to move, Shift to sprint (stamina drains and
  recovers), aim with the mouse, left click or Space to shoot, X or right
  click to pass to the most open teammate in that direction.
- **The red team plays to win**: the nearest red presses the ball, the rest
  hold a shifting formation, the ball carrier dribbles upfield and shoots in
  range, and both goalkeepers track the ball along their line and dive at
  shots. Lofted shots rise and fall with a shadow; the ball can be trapped,
  dribbled, passed and intercepted.
- **The Laws, in miniature**: kick-offs after every goal, throw-ins, corners
  and goal kicks when the ball leaves play, a goal celebration with confetti
  and a jumping crowd, and a full-time screen with the final score, match
  stats and a restart.
- **The arena**: striped pitch with full markings, goals with nets, four banks
  of crowd that jump when a goal goes in, floodlight glow, ad boards, a live
  scoreboard with clock and match progress, and an event log.

## Sound

Every sound is synthesised in `game/src/audio.js` — referee's whistle,
boot-on-ball thump, crowd murmur and goal roar. Press M to mute.

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. The screenshots under
`screenshots/` are real renders of this code (`?shot=start|play|goal|end`
sets each one up deterministically).

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's vendored library.
- `game/index.html` — the page: a full-screen canvas and nothing else.
- `game/src/config.js` — pitch, teams, formations, timings, colours.
- `game/src/audio.js` — synthesised whistle, kicks and crowd (Web Audio).
- `game/src/input.js` — keyboard and mouse state.
- `game/src/physics.js` — ball friction, loft, trapping, goals, bounds.
- `game/src/ai.js` — red-team pressing and shooting, teammates, goalkeepers.
- `game/src/match.js` — players, clock, score, kick-offs, restarts, full time.
- `game/src/render.js` — stadium, pitch, players, ball, HUD and screens.
- `game/src/shots.js` — deterministic screenshot setups (`?shot=…`).
- `game/src/main.js` — game loop and screen wiring.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `screenshots/` — 1-play (cover), 2-start, 3-goal, 4-end, all real renders.

## Licence

MIT — see `LICENSE`.
