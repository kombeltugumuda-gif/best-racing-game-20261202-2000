# Harbour Rush — best-racing-game-20261202-2000

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kombeltugumuda-gif/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kombeltugumuda-gif/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

An original top-down racing game for the [make.fun best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000). Play it with keyboard and mouse, offline, from static files: open `game/index.html` in desktop Chrome, or run `node serve.ts` and play at http://localhost:8080.

## The game

Three laps around the harbour against three rivals — Pip, Moss and Rook — who stay close all race thanks to a rubber band that never looks rigged.

- **Drive** — W/↑ accelerate, S/↓ brake and reverse, A D/← → steer, SPACE handbrake to throw the tail out through the hairpin (smoke and skid marks included).
- **Corners reward braking early** — steering authority falls off at top speed, so lifting before a corner is faster than sliding through it. Grass and sand drag hard and cost grip.
- **Pick your car** — Comet (balanced), Dart (top speed, loose tail), Anchor (grips, slower on the straights). Each has its own silhouette and handling.
- **Pick your track** — Harbour Loop (fast sweeps, one hairpin, sea along the top edge) or Old Town Circuit (tight 90° corners and a chicane).
- **A race that means something** — countdown lights, lap counter, live position, speed in km/h, race clock, best lap, minimap, and a results table with every finisher's time when you cross the line.
- **Sound** — procedural WebAudio engine hum, skid noise, countdown beeps and a finish fanfare. M mutes. P pauses, R restarts, T returns to the title.

## Layout

- `game/` — the static game (no build step, no network requests)
  - `index.html` — the page
  - `src/config.js` — tuning, cars, tracks, palette
  - `src/track.js` — closed Catmull-Rom spline centreline, lap math
  - `src/physics.js` — car movement, drift, collisions, lap crossings
  - `src/ai.js` — rival drivers with corner braking and rubber-banding
  - `src/state.js` — screens, grid, clock, lap times, results
  - `src/input.js` — keyboard + mouse
  - `src/audio.js` — procedural WebAudio sounds
  - `src/render.js` — all canvas drawing, camera, HUD, minimap
  - `src/shots.js` — deterministic screenshot scenes (`?shot=cover|race|drift|finish`)
  - `src/random.js` — seeded randomness
  - `src/main.js` — boot + game loop
- `screenshots/` — 4 real renders of the game (cover first)
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `serve.ts` — `node serve.ts`, then play at http://localhost:8080

## License

MIT — see `LICENSE`.
