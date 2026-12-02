// Race state: the countdown, the clock, lap crossings, positions
// and the results table. Lap math is just unwrapped progress over
// the track length, so a lap is one clean crossing of the line.

import { TOTAL_LAPS } from './config.js';

export function createRace(cars, track) {
  return {
    cars,
    track,
    screen: 'title', // title | countdown | race | results | paused
    prevScreen: 'title',
    clock: 0, // seconds since lights out
    countdownLeft: 0,
    lights: 0,
    bestLap: null,
    bestLapBy: null,
    raceOver: false,
  };
}

export function startCountdown(race) {
  race.screen = 'countdown';
  race.clock = 0;
  race.countdownLeft = 3.2;
  race.lights = 0;
  race.raceOver = false;
  race.bestLap = null;
  race.bestLapBy = null;
  for (const car of race.cars) {
    car.lap = 0;
    car.lapTimes = [];
    car.finished = false;
    car.finishTime = 0;
    car.speed = 0;
    car.slide = 0;
  }
}

export function startRace(race) {
  race.screen = 'race';
  race.clock = 0;
  for (const car of race.cars) {
    car.lapStart = 0;
  }
}

// Advance the clock and the lap bookkeeping by dt seconds. Returns
// the events this step produced ('lap' with car+time, 'finish').
export function stepRace(race, dt) {
  const events = [];
  if (race.screen === 'countdown') {
    race.countdownLeft -= dt;
    race.lights = Math.min(3, Math.floor((3.2 - race.countdownLeft) / 0.8) + (race.countdownLeft <= 0.4 ? 1 : 0));
    if (race.countdownLeft <= 0) startRace(race);
    return events;
  }
  if (race.screen !== 'race') return events;
  race.clock += dt;
  const lapLen = race.track.total;
  for (const car of race.cars) {
    if (car.finished) continue;
    const lap = Math.floor(car.progress / lapLen);
    if (lap > car.lap) {
      const lapTime = race.clock - car.lapStart;
      car.lapTimes.push(lapTime);
      car.lapStart = race.clock;
      car.lap = lap;
      events.push({ type: 'lap', car, time: lapTime });
      if (race.bestLap === null || lapTime < race.bestLap) {
        race.bestLap = lapTime;
        race.bestLapBy = car.name;
      }
      if (lap >= TOTAL_LAPS) {
        car.finished = true;
        car.finishTime = race.clock;
        events.push({ type: 'finish', car, time: race.clock });
      }
    }
  }
  return events;
}

// Field order: finished cars first by finish time, then everyone
// else by how far along the lap they are.
export function positions(race) {
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return order;
}

export function placeOf(race, car) {
  return positions(race).indexOf(car) + 1;
}

export function formatTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '—';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function formatLap(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '—';
  return `${t.toFixed(2)}s`;
}
