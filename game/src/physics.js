// Car physics and race progress. One car is a point with a heading and a
// speed; steering turns the heading, throttle moves it forward, and the
// track decides what the ground under it costs. Lap progress is the
// unwrapped distance along the centreline, so crossing the start/finish
// line is just the progress passing a multiple of the track length.

import { OFFTRACK, STEP } from './config.js';

/** A car's live state, created by createCar. */
export function createCar(spec, x, y, angle) {
  return {
    spec,
    x,
    y,
    angle,
    speed: 0,
    // Unwrapped progress along the centreline (metres); the grid starts
    // behind the line, so the first crossing starts lap 1.
    progress: 0,
    lastIndex: 0,
    // Start-line crossings: the first one starts lap 1, the next ones close
    // laps. lapsDone counts closed laps only.
    crossings: 0,
    lapsDone: 0,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: 0,
    // Drift state: how sideways the car is travelling, for smoke and marks.
    slip: 0,
    offTrack: false,
    // Visual wobble for the speed readout; not physics.
    steerVis: 0,
  };
}

/**
 * Advance one car one fixed step. `drive` is { throttle: -1..1, steer: -1..1,
 * handbrake: bool }. Returns events: { drifted, scraped } for sound/marks.
 */
export function stepCar(car, track, drive, dt) {
  const spec = car.spec;
  const near = track.nearest(car.x, car.y);
  car.offTrack = !near.onTrack;

  // Unwrap the centreline index into continuous progress.
  let deltaIndex = near.index - car.lastIndex;
  if (deltaIndex > track.count / 2) deltaIndex -= track.count;
  if (deltaIndex < -track.count / 2) deltaIndex += track.count;
  car.lastIndex = near.index;
  const sPerSample = track.length / track.count;
  car.progress += deltaIndex * sPerSample;

  const grip = car.offTrack ? spec.grip * OFFTRACK.grip : spec.grip;
  const speedAbs = Math.abs(car.speed);
  // Steering authority grows with speed, then falls off at the very top so
  // fast corners need a lift — the corner that rewards braking early.
  const steerAuthority = grip * Math.min(speedAbs / 14, 1) * (1 - Math.max(0, speedAbs - spec.topSpeed * 0.82) / spec.topSpeed);
  const handbrakeTurn = drive.handbrake ? 1.6 * spec.drift : 1;
  car.angle += drive.steer * steerAuthority * handbrakeTurn * dt;
  car.steerVis = drive.steer;

  // Forward force, capped at the car's top speed; grass drags hard.
  const drag = car.offTrack ? OFFTRACK.drag : 1;
  if (drive.throttle > 0) {
    const headroom = Math.max(0, 1 - car.speed / (spec.topSpeed * drag));
    car.speed += drive.throttle * spec.accel * headroom * dt;
  } else if (drive.throttle < 0) {
    if (car.speed > 0.5) car.speed += drive.throttle * spec.brake * dt;
    else car.speed = Math.max(car.speed + drive.throttle * spec.accel * 0.45 * dt, -12);
  }
  // Rolling drag and the handbrake's speed scrub (gentle, so a drift keeps
  // its speed instead of stopping the car mid-corner).
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.22) * dt;
  if (drive.handbrake) car.speed -= car.speed * 0.3 * dt;

  // Slip: how far the velocity direction sits from the heading. Handbrake
  // at speed throws the tail out; it decays as the car straightens.
  const targetSlip = drive.handbrake && speedAbs > 12 ? drive.steer * 0.55 * spec.drift : 0;
  car.slip += (targetSlip - car.slip) * Math.min(1, 6 * dt);

  const moveAngle = car.angle + car.slip;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;

  const drifted = drive.handbrake && speedAbs > 14 && Math.abs(car.slip) > 0.25;
  return { drifted, scraped: car.offTrack && speedAbs > 18 };
}

/** Push two overlapping cars apart and trade a little speed: no ghosting. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = (a.spec.length + b.spec.length) / 2;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.92;
  b.speed = avg * 0.92;
}

/** Lap bookkeeping after a step: 'start' at the first crossing (lap 1 begins),
 * 'lap' when a lap closes, 'finish' when the last lap closes. */
export function checkLap(car, track, lapsTotal) {
  const lapLine = car.crossings * track.length;
  if (car.progress >= lapLine) {
    car.crossings += 1;
    if (car.crossings === 1) return 'start';
    car.lapsDone = car.crossings - 1;
    return car.lapsDone >= lapsTotal ? 'finish' : 'lap';
  }
  return null;
}

export { STEP };
