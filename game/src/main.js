// Harbour Rush boot + game loop: builds the race from the selected
// car and track, drives the state machine (title → countdown → race
// → results), and steps physics on a fixed timestep. With ?shot=
// in the URL it stages a screenshot scene instead of playing.

import {
  CAR_ORDER, CARS, RIVALS, TRACK_ORDER, TRACKS, VIEW_H, VIEW_W,
} from './config.js';
import { makeRng } from './random.js';
import { buildTrack } from './track.js';
import { makeCar, placeOnGrid, resolveCollisions, stepCar } from './physics.js';
import { driveAI } from './ai.js';
import {
  createRace, formatTime, placeOf, startCountdown, stepRace,
} from './state.js';
import {
  attachInput, createInput, driveInput, endFrame, held, wasPressed,
} from './input.js';
import {
  beep, createAudio, fanfare, toggleMute, unlockAudio, updateEngine,
} from './audio.js';
import {
  addPuff, addSkid, createFx, draw, stepFx,
} from './render.js';
import { stageShot } from './shots.js';
import { CAR_LENGTH, CAR_WIDTH } from './config.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 0) || 20261202;
const rng = makeRng(seed);
const shotName = params.get('shot');
void rng;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const fx = createFx();

const ui = {
  carIndex: 0,
  trackIndex: 0,
  get carDef() {
    return CARS[CAR_ORDER[this.carIndex]];
  },
  get trackDef() {
    return TRACKS[TRACK_ORDER[this.trackIndex]];
  },
};

let race = null;
let buttons = [];

function buildRace() {
  const track = buildTrack(ui.trackDef, 116);
  const cars = [];
  const playerDef = { ...ui.carDef };
  cars.push(makeCar(playerDef, 'You', true));
  for (const r of RIVALS) {
    const def = { ...CARS[r.car], body: r.colour };
    cars.push(makeCar(def, r.name, false));
  }
  cars.forEach((car, i) => placeOnGrid(car, track, i, cars.length));
  return createRace(cars, track);
}

function resetRace() {
  race = buildRace();
  fx.skids.length = 0;
  fx.puffs.length = 0;
}

function rearWheels(car) {
  const fx0 = Math.cos(car.angle);
  const fy0 = Math.sin(car.angle);
  const px = -fy0;
  const py = fx0;
  const bx = car.x - fx0 * (CAR_LENGTH / 2);
  const by = car.y - fy0 * (CAR_LENGTH / 2);
  return [
    [bx + px * (CAR_WIDTH / 2), by + py * (CAR_WIDTH / 2)],
    [bx - px * (CAR_WIDTH / 2), by - py * (CAR_WIDTH / 2)],
  ];
}

function stepLive(dt) {
  const player = race.cars[0];
  const prevWheels = new Map();
  for (const car of race.cars) prevWheels.set(car, rearWheels(car));
  for (const car of race.cars) {
    let carInput;
    if (race.screen === 'countdown' || race.screen === 'race') {
      carInput = car.isPlayer ? driveInput(input) : driveAI(car, race.track, dt, player.progress, 1);
      if (race.screen === 'countdown') carInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
      stepCar(car, carInput, dt, race.track);
    }
  }
  resolveCollisions(race.cars);
  for (const car of race.cars) {
    if (!car.drifting) continue;
    const [l, r] = rearWheels(car);
    const [pl, pr] = prevWheels.get(car);
    addSkid(fx, pl[0], pl[1], l[0], l[1]);
    addSkid(fx, pr[0], pr[1], r[0], r[1]);
    addPuff(fx, l[0], l[1]);
    addPuff(fx, r[0], r[1]);
  }
  const events = stepRace(race, dt);
  for (const ev of events) {
    if (ev.type === 'lap' && ev.car.isPlayer) beep(audio, 1174, 0.1);
    if (ev.type === 'finish') {
      if (ev.car.isPlayer) {
        fanfare(audio);
        race.screen = 'results';
        race.raceOver = true;
      }
    }
  }
  stepFx(fx, dt);
  updateEngine(audio, Math.abs(player.speed) * 3.6, player.drifting);
}

function setStatus(text) {
  if (statusEl.textContent !== text) statusEl.textContent = text;
}

function handleTitleKeys() {
  if (wasPressed(input, 'KeyQ')) {
    ui.carIndex = (ui.carIndex - 1 + CAR_ORDER.length) % CAR_ORDER.length;
  }
  if (wasPressed(input, 'KeyE')) {
    ui.carIndex = (ui.carIndex + 1) % CAR_ORDER.length;
  }
  if (wasPressed(input, 'KeyZ')) {
    ui.trackIndex = (ui.trackIndex - 1 + TRACK_ORDER.length) % TRACK_ORDER.length;
    resetRace();
  }
  if (wasPressed(input, 'KeyC')) {
    ui.trackIndex = (ui.trackIndex + 1) % TRACK_ORDER.length;
    resetRace();
  }
  if (wasPressed(input, 'Enter')) {
    unlockAudio(audio);
    startCountdown(race);
    return;
  }
  const click = input.click;
  if (click) {
    for (const b of buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        unlockAudio(audio);
        if (b.id === 'carPrev') ui.carIndex = (ui.carIndex - 1 + CAR_ORDER.length) % CAR_ORDER.length;
        if (b.id === 'carNext') ui.carIndex = (ui.carIndex + 1) % CAR_ORDER.length;
        if (b.id === 'trackPrev' || b.id === 'trackNext') {
          ui.trackIndex = (ui.trackIndex + (b.id === 'trackNext' ? 1 : -1) + TRACK_ORDER.length) % TRACK_ORDER.length;
          resetRace();
        }
        if (b.id === 'start') startCountdown(race);
      }
    }
  }
}

function handleCommonKeys() {
  if (wasPressed(input, 'KeyM')) {
    const muted = toggleMute(audio);
    setStatus(muted ? 'Muted — M to unmute.' : 'Sound on.');
  }
  if (wasPressed(input, 'KeyT') && race.screen !== 'title') {
    resetRace();
    return;
  }
  if (wasPressed(input, 'KeyR') && race.screen !== 'title') {
    resetRace();
    startCountdown(race);
    return;
  }
  if (wasPressed(input, 'KeyP') && (race.screen === 'race' || race.screen === 'paused')) {
    if (race.screen === 'race') {
      race.prevScreen = 'race';
      race.screen = 'paused';
    } else {
      race.screen = race.prevScreen;
    }
  }
}

function updateStatus() {
  const player = race.cars[0];
  if (race.screen === 'title') {
    setStatus('Pick your car and track, then press Enter or START RACE.');
  } else if (race.screen === 'countdown') {
    setStatus('Lights out in 3, 2, 1. Hold W to launch.');
  } else if (race.screen === 'race') {
    const place = placeOf(race, player);
    setStatus(`Lap ${Math.min(3, player.lap + 1)}/3 — P${place} — ${Math.round(Math.abs(player.speed) * 3.6)} km/h — ${formatTime(race.clock)}`);
  } else if (race.screen === 'results') {
    const place = placeOf(race, player);
    setStatus(place === 1 ? 'You win! Enter to race again.' : `P${place} — Enter to race again.`);
  } else if (race.screen === 'paused') {
    setStatus('Paused — P to resume.');
  }
}

// ---- boot ----
resetRace();

if (shotName) {
  // Staged screenshot: freeze the world exactly as staged.
  const G = {
    race,
    fx,
    playerBoost: 1,
    resetRace: () => {
      resetRace();
      G.race = race;
    },
  };
  stageShot(shotName, G);
  race = G.race;
  buttons = draw(ctx, race, fx, ui);
  updateStatus();
} else {
  let last = performance.now();
  let acc = 0;
  const DT = 1 / 60;
  let lastLights = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleCommonKeys();
    if (race.screen === 'title') handleTitleKeys();
    else if ((race.screen === 'results' || race.screen === 'paused') && wasPressed(input, 'Enter')) {
      resetRace();
      startCountdown(race);
    }
    if (race.screen === 'countdown') {
      const lights = Math.min(3, Math.floor((3.2 - race.countdownLeft) / 0.8) + (race.countdownLeft <= 0.4 ? 1 : 0));
      if (lights !== lastLights) {
        beep(audio, lights < 3 ? 440 : 880, 0.12);
        lastLights = lights;
      }
    }
    if (race.screen === 'countdown' || race.screen === 'race') {
      acc += elapsed;
      let n = 0;
      while (acc >= DT && n < 5) {
        stepLive(DT);
        acc -= DT;
        n += 1;
      }
    }
    buttons = draw(ctx, race, fx, ui);
    updateStatus();
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
