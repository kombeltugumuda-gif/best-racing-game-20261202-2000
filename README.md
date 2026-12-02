# Harbour Rush

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kombeltugumuda-gif/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kombeltugumuda-gif/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down arcade racer built for the [make.fun best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000): three laps, four cars, two tracks, one harbour. It runs entirely from static files — open `game/index.html` in desktop Chrome, or serve it with `node serve.ts` and play at http://localhost:8080.

## How it plays

You race Pip, Moss and Rook over three laps. The rivals rubber-band just enough that the field never strings out: push hard and they push back.

- **Controls** — W or ↑ to accelerate, S or ↓ to brake and reverse, A/D or ←/→ to steer, SPACE for the handbrake. P pauses, R restarts, M mutes, T goes back to the title, Enter starts.
- **Braking matters** — steering goes soft at top speed, so the quick way through a corner is to lift early, not to slide through it. Run wide onto grass or sand and you pay for it in grip and speed.
- **Three cars, three feels** — Comet is the all-rounder, Dart is quickest in a straight line but loose at the back, Anchor holds the road and gives up top speed for it. Switch with Q and E; every car has its own shape and paint.
- **Two tracks** — Harbour Loop sweeps along the sea and finishes with a hairpin; Old Town Circuit is a run of right angles with a chicane in the middle. Switch with Z and C.
- **The race is the point** — lights count you in, the HUD shows lap, place, speed and the clock, a minimap tracks the field, and the results table lists every finisher with their times and best lap.
- **Sound is synthesized** — engine hum, skid noise, beeps and a fanfare, all made by WebAudio at run time. Nothing is downloaded.

## Files

- `game/index.html` — the page, canvas plus status line.
- `game/src/` — the game, one job per file: `config.js` (cars, tracks, tuning), `random.js` (seeded RNG), `track.js` (spline centreline and lap maths), `physics.js` (movement, drift, bumps), `ai.js` (rival drivers), `state.js` (race clock, laps, results), `input.js` (keyboard and mouse), `audio.js` (synthesized sound), `render.js` (drawing, camera, HUD), `shots.js` (the four staged screenshot scenes), `main.js` (boot and loop).
- `screenshots/` — four real renders of the game, cover first.
- `main.ts` — the make.fun hand-in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — local static server for playtesting.

## License

MIT — see `LICENSE`.
