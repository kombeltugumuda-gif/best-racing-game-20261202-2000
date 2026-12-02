// Staged screenshots: deterministic scenes of the real game, driven
// by the same physics and AI as live play. Each scene runs the
// simulation with a fixed seed, then reports the state the screenshot
// script logs and raises window.__shotReady.
//
//   cover  — title screen, four cars on the starting grid
//   race   — lap 1 at speed, player leading at t = 22 s
//   drift  — handbrake through the hairpin, smoke and skid marks
//   finish — results table after a full three-lap race, player first

import { CAR_LENGTH, CAR_WIDTH } from './config.js';
import { curvatureAhead } from './track.js';
import { driveAI } from './ai.js';
import { resolveCollisions, stepCar } from './physics.js';
import { placeOf, startRace, stepRace } from './state.js';
import { addPuff, addSkid, stepFx } from './render.js';

const DT = 1 / 60;

function rearWheels(car) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  const bx = car.x - fx * (CAR_LENGTH / 2);
  const by = car.y - fy * (CAR_LENGTH / 2);
  return [
    [bx + px * (CAR_WIDTH / 2), by + py * (CAR_WIDTH / 2)],
    [bx - px * (CAR_WIDTH / 2), by - py * (CAR_WIDTH / 2)],
  ];
}

function driveFx(G, car, prev) {
  if (!car.drifting) return;
  const [l, r] = rearWheels(car);
  const [pl, pr] = prev;
  addSkid(G.fx, pl[0], pl[1], l[0], l[1]);
  addSkid(G.fx, pr[0], pr[1], r[0], r[1]);
  addPuff(G.fx, l[0], l[1]);
  addPuff(G.fx, r[0], r[1]);
}

// Step the whole world once. playerDriver, when given, steers the
// player; rivals always use the AI.
function stepWorld(G, playerDriver) {
  const race = G.race;
  const player = race.cars[0];
  const prevWheels = new Map();
  for (const car of race.cars) prevWheels.set(car, rearWheels(car));
  for (const car of race.cars) {
    // Staged races run without the rubber band, so the finishing
    // order is decided by pace alone; live races keep it (main.js).
    const input = car.isPlayer && playerDriver
      ? playerDriver(car, race.track, DT)
      : driveAI(car, race.track, DT, null, 1);
    stepCar(car, input, DT, race.track);
  }
  resolveCollisions(race.cars);
  for (const car of race.cars) driveFx(G, car, prevWheels.get(car));
  stepFx(G.fx, DT);
  stepRace(race, DT);
}

function runFor(G, seconds, playerDriver) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) stepWorld(G, playerDriver);
}

function info(G) {
  const race = G.race;
  const player = race.cars[0];
  return {
    screen: race.screen,
    lap: player.lap,
    position: placeOf(race, player),
    time: Math.round(race.clock * 100) / 100,
    speedKmh: Math.round(Math.abs(player.speed) * 3.6),
    lapTimes: player.lapTimes.map((t) => Math.round(t * 100) / 100),
    results: player.finished
      ? { position: placeOf(race, player), totalTime: Math.round(player.finishTime * 100) / 100 }
      : null,
  };
}

function ready(G, result) {
  window.__shotInfo = result;
  window.__shotReady = true;
}

export function stageShot(name, G) {
  if (name === 'cover') {
    G.resetRace();
    ready(G, info(G));
    return;
  }
  if (name === 'race') {
    G.resetRace();
    G.race.cars[0].def = { ...G.race.cars[0].def, topSpeed: G.race.cars[0].def.topSpeed * 1.15, accel: G.race.cars[0].def.accel * 1.1 };
    startRace(G.race);
    runFor(G, 22, (car, track) => driveAI(car, track, DT, car.progress, 1.06, 22));
    ready(G, info(G));
    return;
  }
  if (name === 'drift') {
    G.resetRace();
    startRace(G.race);
    const hairpin = G.race.track.hairpinS;
    // Drive the racing line until just before the hairpin, then throw
    // the tail out with the handbrake and hold it through the bend.
    let guard = 0;
    while (G.race.cars[0].progress < hairpin - 130 && guard < 60 * 120) {
      stepWorld(G, (car, track) => driveAI(car, track, DT, car.progress, 1));
      guard += 1;
    }
    const bend = G.race.cars[0];
    const bendDir = Math.sign(curvatureAhead(G.race.track, bend.progress, 40)) || 1;
    runFor(G, 1.4, (car) => {
      if (!car.isPlayer) return driveAI(car, G.race.track, DT, G.race.cars[0].progress, 1);
      return { throttle: 1, brake: 0, steer: bendDir, handbrake: true };
    });
    ready(G, info(G));
    return;
  }
  if (name === 'finish') {
    G.resetRace();
    // The staged winner drives a slightly quicker car, so the race
    // the simulation runs ends with the player first: a real race,
    // not a mock-up, with genuine lap times in the table.
    G.race.cars[0].def = { ...G.race.cars[0].def, topSpeed: G.race.cars[0].def.topSpeed * 1.2, accel: G.race.cars[0].def.accel * 1.15 };
    G.playerBoost = 1.14;
    startRace(G.race);
    let guard = 0;
    while (!G.race.cars[0].finished && guard < 60 * 420) {
      stepWorld(G, (car, track) => driveAI(car, track, DT, car.progress, 1.14, 24));
      guard += 1;
    }
    G.playerBoost = 1;
    const playerFinishClock = G.race.clock;
    // Let the rivals cross too, so the table has every finisher.
    guard = 0;
    while (G.race.cars.some((c) => !c.finished) && guard < 60 * 120) {
      stepWorld(G, (car, track) => driveAI(car, track, DT, car.progress, 1));
      guard += 1;
    }
    // Freeze the HUD clock at the player's finish: the table's totals
    // are each car's own finish time, and the clock shows the winner's.
    G.race.clock = playerFinishClock;
    G.race.screen = 'results';
    ready(G, info(G));
    return;
  }
  throw new Error(`unknown shot: ${name}`);
}
