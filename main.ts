// Harbour Rush — hand-in program for the make.fun best racing game bounty.
// Node 22, standard library only. It stages the static game (game/) and the
// four screenshots (screenshots/) into the output directory and writes
// /output/dossier.json with the kit's vendored library, exactly the way the
// kit starter does it. When run outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files: game/index.html plus its ES
// modules under game/src/, no build step, no network request.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The repository root is the directory this file lives in; the output
// directory is the grader's /output, or MAKEFUN_OUTPUT_DIR locally.
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps from the gate (RULES.txt): game/ holds at most 993 entries and
// 48 MiB, index.html at most 1 MiB, screenshots at most 4 files of
// 256 KiB each, dossier text at most 160 KiB. buildDossier enforces
// them and refuses the entry otherwise; a local run is where that
// refusal is read, since the grader keeps a run's output.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
