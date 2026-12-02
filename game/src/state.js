// Race state: the screens (title, countdown, race, paused, results), the
// grid, the clock, lap times and positions. Physics lives in physics.js,
// drivers in ai.js; this file only decides what a race means.

import { BEST_KEY, CARS, FIELD_SIZE, LAPS, RIVALS, TRACKS } from './config.js';
import { createTrack } from './track.js';
import { checkLap, collideCars, createCar, stepCar } from './physics.js';
import { createRivalDriver, driveRival } from './ai.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

export const EVENT_NONE = 0;
export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_COUNTDOWN_GO = 4;

/** Grid slots behind the start line, in metres back and metres across. */
const GRID = [
  { back: 10, across: -6 },
  { back: 10, across: 6 },
  { back: 22, across: -6 },
  { back: 22, across: 6 },
];

export function createRace(random) {
  const race = {
    screen: SCREEN_TITLE,
    trackIndex: 0,
    carIndex: 0,
    track: createTrack(TRACKS[0]),
    cars: [],
    drivers: [],
    time: 0,
    countdown: 0,
    countdownStep: -1,
    message: '',
    messageUntil: 0,
    results: null,
    bestLap: readBest(TRACKS[0].id),
    // Skid marks and smoke: short-lived visuals, capped so memory is flat.
    skids: [],
    smoke: [],
    random,
  };
  placeGrid(race);
  return race;
}

export function readBest(trackId) {
  try {
    const v = Number.parseFloat(window.localStorage.getItem(BEST_KEY + trackId) ?? '');
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function saveBest(trackId, seconds) {
  try {
    const old = readBest(trackId);
    if (old === null || seconds < old) {
      window.localStorage.setItem(BEST_KEY + trackId, String(seconds));
      return true;
    }
  } catch {
    // Storage off: the best lap lasts this visit only.
  }
  return false;
}

/** Put all four cars on the grid, player at the back of the front row. */
export function placeGrid(race) {
  race.cars = [];
  race.drivers = [];
  const carSpec = CARS[race.carIndex];
  for (let i = 0; i < FIELD_SIZE; i += 1) {
    const slot = GRID[i];
    const p = race.track.pointAt(-slot.back, slot.across);
    const spec = i === 0
      ? carSpec
      : { ...carSpec, color: RIVALS[i - 1].color, dark: RIVALS[i - 1].dark, name: RIVALS[i - 1].name };
    const car = createCar(spec, p.x, p.y, p.angle);
    car.progress = -slot.back;
    car.lastIndex = race.track.nearest(p.x, p.y).index;
    race.cars.push(car);
    if (i > 0) race.drivers.push(createRivalDriver(i - 1, race.random));
  }
  race.skids = [];
  race.smoke = [];
}

export function selectTrack(race, index) {
  race.trackIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
  race.track = createTrack(TRACKS[race.trackIndex]);
  race.bestLap = readBest(TRACKS[race.trackIndex].id);
  placeGrid(race);
}

export function selectCar(race, index) {
  race.carIndex = ((index % CARS.length) + CARS.length) % CARS.length;
  placeGrid(race);
}

export function startCountdown(race) {
  race.screen = SCREEN_COUNTDOWN;
  race.countdown = 3.2;
  race.countdownStep = 4;
  race.time = 0;
  race.results = null;
  race.message = '';
  placeGrid(race);
  for (const car of race.cars) {
    car.speed = 0;
    car.lapStartTime = 0;
  }
}

/** Position of a car (1-based) by unwrapped progress, finished cars first. */
export function positionOf(race, carIndex) {
  const order = race.cars
    .map((car, i) => ({ i, progress: car.finished ? 1e9 - car.finishTime : car.progress }))
    .sort((a, b) => b.progress - a.progress);
  return order.findIndex((o) => o.i === carIndex) + 1;
}

function recordLap(race, car) {
  const lapTime = race.time - (car.lapStartTime ?? 0);
  car.lapStartTime = race.time;
  car.lapTimes.push(lapTime);
  if (lapTime < car.bestLap) car.bestLap = lapTime;
  return lapTime;
}

function finishRace(race) {
  const player = race.cars[0];
  const order = race.cars
    .map((car, i) => ({ i, time: car.finished ? car.finishTime : Infinity }))
    .sort((a, b) => a.time - b.time);
  race.results = {
    position: order.findIndex((o) => o.i === 0) + 1,
    totalTime: player.finishTime,
    laps: player.lapTimes.slice(),
    bestLap: player.bestLap,
    newBest: player.bestLap !== Infinity && saveBest(TRACKS[race.trackIndex].id, player.bestLap),
    rows: order.map((o) => ({
      name: o.i === 0 ? `YOU (${CARS[race.carIndex].name})` : RIVALS[o.i - 1].name,
      color: race.cars[o.i].spec.color,
      time: race.cars[o.i].finished ? race.cars[o.i].finishTime : null,
      lap: race.cars[o.i].lapsDone + 1,
    })),
  };
  race.screen = SCREEN_RESULTS;
}

function addSkid(race, car) {
  const spec = car.spec;
  const bx = car.x - Math.cos(car.angle) * spec.length * 0.4;
  const by = car.y - Math.sin(car.angle) * spec.length * 0.4;
  const px = -Math.sin(car.angle);
  const py = Math.cos(car.angle);
  race.skids.push({ x1: bx - px * spec.width * 0.32, y1: by - py * spec.width * 0.32, x2: bx + px * spec.width * 0.32, y2: by + py * spec.width * 0.32, life: 1 });
  if (race.skids.length > 400) race.skids.splice(0, race.skids.length - 400);
}

function addSmoke(race, car) {
  race.smoke.push({ x: car.x, y: car.y, r: 3 + race.random() * 3, life: 1, vx: (race.random() - 0.5) * 8, vy: (race.random() - 0.5) * 8 });
  if (race.smoke.length > 120) race.smoke.splice(0, race.smoke.length - 120);
}

/**
 * Advance the race one fixed step. `drive` is the player's input for this
 * step. Returns an event bitmask for sounds and announcements.
 */
export function stepRace(race, drive, dt) {
  let events = EVENT_NONE;
  if (race.screen === SCREEN_COUNTDOWN) {
    race.countdown -= dt;
    const step = Math.ceil(race.countdown);
    if (step !== race.countdownStep) {
      race.countdownStep = step;
      if (race.countdown <= 0) {
        race.screen = SCREEN_RACE;
        race.time = 0;
        for (const car of race.cars) car.lapStartTime = 0;
        events |= EVENT_COUNTDOWN_GO;
      }
    }
    return events;
  }
  if (race.screen !== SCREEN_RACE) return events;

  race.time += dt;
  const player = race.cars[0];
  const pEvents = stepCar(player, race.track, drive, dt);
  if (pEvents.drifted) {
    addSkid(race, player);
    addSmoke(race, player);
  }
  for (let i = 1; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    if (car.finished) continue;
    const d = driveRival(race.drivers[i - 1], car, race.track, dt, player.progress, race.time);
    stepCar(car, race.track, d, dt);
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }
  // Lap and finish bookkeeping, player first.
  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    if (car.finished) continue;
    const ev = checkLap(car, race.track, LAPS);
    if (ev === 'start') {
      car.lapStartTime = race.time;
    } else if (ev === 'lap') {
      const lapTime = recordLap(race, car);
      if (i === 0) {
        events |= EVENT_LAP;
        race.message = car.lapsDone === LAPS - 1 ? 'FINAL LAP' : `LAP ${car.lapsDone + 1} — ${formatTime(lapTime)}`;
        race.messageUntil = race.time + 2.2;
      }
    } else if (ev === 'finish') {
      const lapTime = recordLap(race, car);
      car.finished = true;
      car.finishTime = race.time;
      if (i === 0) {
        events |= EVENT_FINISH;
        finishRace(race);
        return events;
      }
    }
  }
  // A rival that finishes keeps its time; the race ends when the player
  // finishes, and the results table shows whoever is already home.
  // Fade old marks and smoke.
  for (const s of race.skids) s.life -= dt * 0.12;
  race.skids = race.skids.filter((s) => s.life > 0);
  for (const s of race.smoke) {
    s.life -= dt * 1.4;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.r += dt * 6;
  }
  race.smoke = race.smoke.filter((s) => s.life > 0);
  if (race.message && race.time > race.messageUntil) race.message = '';
  return events;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatSpeed(ms) {
  return Math.round(Math.abs(ms) * 3.6);
}
