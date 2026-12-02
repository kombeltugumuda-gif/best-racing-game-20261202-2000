// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// countdown, race, paused and results.
//
// ?seed=N fixes the race. ?shot=cover|race|drift|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_NEXT_CAR,
  ACTION_NEXT_TRACK,
  ACTION_PAUSE,
  ACTION_PREV_CAR,
  ACTION_PREV_TRACK,
  ACTION_RESTART,
  ACTION_TITLE,
  createInput,
} from './input.js';
import {
  EVENT_COUNTDOWN_GO,
  EVENT_FINISH,
  EVENT_LAP,
  SCREEN_COUNTDOWN,
  SCREEN_PAUSED,
  SCREEN_RACE,
  SCREEN_RESULTS,
  SCREEN_TITLE,
  createRace,
  positionOf,
  selectCar,
  selectTrack,
  startCountdown,
  stepRace,
} from './state.js';
import { createRenderer, titleHit } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
const renderer = createRenderer(canvas, seed);
const audio = createAudio();
renderer.snapCamera(race);

function runShot(name) {
  const scene = stageShot(name, race);
  renderer.snapCamera(race);
  window.__shotInfo = {
    screen: scene.screen,
    lap: race.cars[0].lapsDone,
    position: positionOf(race, 0),
    time: Number(race.time.toFixed(2)),
    speedKmh: Math.round(Math.abs(race.cars[0].speed) * 3.6),
    lapTimes: race.cars[0].lapTimes.map((t) => Number(t.toFixed(2))),
    results: race.results ? { position: race.results.position, totalTime: Number(race.results.totalTime.toFixed(2)) } : null,
  };
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, { muted: audio.isMuted() });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let countdownSounded = -1;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    audio.unlock();
    startCountdown(race);
    screen = SCREEN_COUNTDOWN;
    countdownSounded = 4;
    renderer.snapCamera(race);
    announce('Lights out in 3, 2, 1. Hold W to launch.');
  }

  function backToTitle() {
    race.screen = SCREEN_TITLE;
    screen = SCREEN_TITLE;
    announce('Harbour Rush. Choose a car and a track, then start the race.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      const click = input.takeClick();
      if (click) {
        audio.unlock();
        const hit = titleHit(click.x, click.y);
        if (hit === 'start') startRace();
        else if (hit === 'prevCar') selectCar(race, race.carIndex - 1);
        else if (hit === 'nextCar') selectCar(race, race.carIndex + 1);
        else if (hit === 'prevTrack') selectTrack(race, race.trackIndex - 1);
        else if (hit === 'nextTrack') selectTrack(race, race.trackIndex + 1);
      } else {
        // Selection keys are independent `if`s, not `else if`: two presses
        // landing in one frame must both land, not just the first.
        if (actions & ACTION_NEXT_CAR) selectCar(race, race.carIndex + 1);
        if (actions & ACTION_PREV_CAR) selectCar(race, race.carIndex - 1);
        if (actions & ACTION_NEXT_TRACK) selectTrack(race, race.trackIndex + 1);
        if (actions & ACTION_PREV_TRACK) selectTrack(race, race.trackIndex - 1);
        if (actions & ACTION_CONFIRM) startRace();
      }
    } else if (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE) {
      if (actions & ACTION_PAUSE && screen === SCREEN_RACE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACTION_RESTART) {
        startRace();
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_RACE;
        announce('Racing.');
      } else if (actions & ACTION_RESTART) {
        startRace();
      }
    } else if (screen === SCREEN_RESULTS) {
      if (actions & ACTION_TITLE) backToTitle();
      else if (actions & ACTION_CONFIRM) startRace();
      else if (actions & ACTION_RESTART) startRace();
    }
  }

  function step() {
    const events = stepRace(race, input.drive(), STEP);
    if (events & EVENT_LAP) audio.lap();
    if (events & EVENT_FINISH) audio.finish();
    if (events & EVENT_COUNTDOWN_GO) audio.countdown(true);
    if (race.screen === SCREEN_RESULTS) screen = SCREEN_RESULTS;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN) {
      const n = Math.ceil(race.countdown);
      if (n !== countdownSounded && n >= 1 && n <= 3) {
        countdownSounded = n;
        audio.countdown(false);
      }
      while (accumulator >= STEP && screen === SCREEN_COUNTDOWN) {
        stepRace(race, { throttle: 0, steer: 0, handbrake: false }, STEP);
        accumulator -= STEP;
        if (race.screen === SCREEN_RACE) {
          screen = SCREEN_RACE;
          audio.countdown(true);
        }
      }
    } else if (screen === SCREEN_RACE) {
      while (accumulator >= STEP && screen === SCREEN_RACE) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Engine hum follows the player's speed while racing.
    if (screen === SCREEN_RACE) {
      audio.engine(Math.min(1, Math.abs(race.cars[0].speed) / 55), true);
      audio.skid(Math.abs(race.cars[0].slip) > 0.2 && Math.abs(race.cars[0].speed) > 14);
    } else {
      audio.engine(0, false);
      audio.skid(false);
    }
    renderer.draw(race, screen, { muted: audio.isMuted() });
  }

  // Leaving the tab pauses a running race rather than letting rivals go on.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Harbour Rush. Choose a car and a track, then start the race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
