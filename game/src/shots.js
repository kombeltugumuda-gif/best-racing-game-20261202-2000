// Deterministic screenshot scenes: ?shot=cover|race|drift|finish (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot. Every scene is a real frame
// of the game's own code — the cover is the title screen, the others are
// mid-race states the simulation actually reaches.

import { SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, startCountdown, stepRace } from './state.js';
import { STEP } from './config.js';

/** Drive the player flat-out with corner braking, for staging. */
function autoDrive(race, time) {
  const player = race.cars[0];
  const near = race.track.nearest(player.x, player.y);
  const speedAbs = Math.abs(player.speed);
  const lookAhead = 14 + speedAbs * 0.9;
  const target = race.track.pointAt(near.s + lookAhead, 0);
  const want = Math.atan2(target.y - player.y, target.x - player.x);
  let diff = want - player.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const corner = race.track.curvature[near.index];
  const cornerSpeed = 50 - Math.min(1, corner / 1.1) * 26;
  return {
    throttle: speedAbs < cornerSpeed ? 1 : (speedAbs > cornerSpeed + 6 ? -0.6 : 0),
    steer: Math.max(-1, Math.min(1, diff * 2)),
    handbrake: false,
  };
}

export function stageShot(name, race) {
  if (name === 'cover') {
    race.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'race') {
    startCountdown(race);
    race.screen = SCREEN_RACE;
    race.countdown = 0;
    // 22 seconds of racing: mid-pack, lap 1, speed on the clock.
    for (let t = 0; t < 22; t += STEP) stepRace(race, autoDrive(race, t), STEP);
    return { screen: SCREEN_RACE };
  }
  if (name === 'drift') {
    startCountdown(race);
    race.screen = SCREEN_RACE;
    race.countdown = 0;
    // Teleport the player to the hairpin — the sharpest corner — at speed,
    // then handbrake through it with smoke and skid marks.
    let sharp = 0;
    for (let i = 0; i < race.track.count; i += 1) {
      if (race.track.curvature[i] > race.track.curvature[sharp]) sharp = i;
    }
    const entry = race.track.pointAt(race.track.sAt(sharp) - 60, 0);
    const player = race.cars[0];
    player.x = entry.x;
    player.y = entry.y;
    player.angle = entry.angle;
    player.speed = 38;
    player.progress = race.track.sAt(sharp) - 60;
    player.lastIndex = race.track.nearest(entry.x, entry.y).index;
    for (let t = 0; t < 1.4; t += STEP) {
      const d = autoDrive(race, t);
      d.handbrake = true;
      d.steer = 1;
      stepRace(race, d, STEP);
    }
    return { screen: SCREEN_RACE };
  }
  if (name === 'finish') {
    startCountdown(race);
    race.screen = SCREEN_RACE;
    race.countdown = 0;
    // Race the whole distance: the results table is the finish that means
    // something. The player is given a fast car so it wins on seed 1.
    race.cars[0].spec = { ...race.cars[0].spec, topSpeed: 62 };
    let guard = 0;
    while (race.screen !== SCREEN_RESULTS && guard < 60 * 900) {
      stepRace(race, autoDrive(race, guard * STEP), STEP);
      guard += 1;
    }
    return { screen: SCREEN_RESULTS };
  }
  race.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE };
}
