// Arcade car physics: one forward speed plus a sideways slide, so a
// handbrake turn throws the tail out, grass drags, and cars can bump
// each other without any of it ever feeling like a spreadsheet.

import { TRACK_WIDTH } from './config.js';
import { nearestS, pointAt } from './track.js';

export function makeCar(def, name, isPlayer) {
  return {
    def,
    name,
    isPlayer: !!isPlayer,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0, // m/s along the heading
    slide: 0, // m/s sideways (drift)
    steerVis: 0,
    sIndex: 0, // nearest centreline sample, for lap math
    distOff: 0, // metres from the centreline
    progress: 0, // unwrapped lap distance, grows every lap
    lap: 0,
    lapStart: 0, // race clock when this lap started
    lapTimes: [],
    finished: false,
    finishTime: 0,
    lastLapMs: 0,
    offTrack: false,
    drifting: false,
    smoke: 0,
  };
}

export function placeOnGrid(car, track, slot, slots) {
  const start = pointAt(track, -14 - Math.floor(slot / 2) * 42);
  const side = slot % 2 === 0 ? -1 : 1;
  const nx = Math.cos(start.angle + Math.PI / 2) * side * (TRACK_WIDTH / 4);
  const ny = Math.sin(start.angle + Math.PI / 2) * side * (TRACK_WIDTH / 4);
  car.x = start.x + nx;
  car.y = start.y + ny;
  car.angle = start.angle;
  car.speed = 0;
  car.slide = 0;
  car.sIndex = start.index;
  car.progress = -14 - Math.floor(slot / 2) * 42;
  car.lap = 0;
  car.lapTimes = [];
  car.finished = false;
  car.finishTime = 0;
}

// One physics step. Input: {throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool}. Returns nothing; the car is mutated in place.
//
// Lap progress is advanced by the car's own forward travel, projected
// onto the centreline heading — never by snapping to the nearest
// sample, which would hand a car on the inside of a bend free metres
// at the start line.
export function stepCar(car, input, dt, track) {
  const def = car.def;
  const ox = car.x;
  const oy = car.y;
  const grip = car.offTrack ? def.grip * 0.45 : def.grip;
  const top = car.offTrack ? def.topSpeed * 0.62 : def.topSpeed;

  // Lengthwise: throttle, brakes, rolling drag, grass drag.
  let accel = 0;
  if (input.throttle > 0) accel += def.accel * input.throttle;
  if (input.brake > 0) {
    accel -= car.speed > 0.5 ? def.brake * input.brake : def.accel * 0.6 * input.brake;
  }
  const drag = 0.1 + 0.005 * Math.abs(car.speed) + (car.offTrack ? 0.9 : 0);
  accel -= drag * car.speed;
  car.speed += accel * dt;
  if (car.speed > top) car.speed = top;
  if (car.speed < -14) car.speed = -14;
  if (Math.abs(car.speed) < 0.05 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  // Steering bites less the faster you go: corners reward braking early.
  const speedFactor = 1 / (1 + Math.abs(car.speed) * 0.045);
  const steerRate = input.steer * def.steer * speedFactor;
  car.angle += steerRate * dt * (car.speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(car.speed) / 6 + 0.15);
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);

  // Sideways slide: grip kills it, handbrake feeds it.
  const targetSlide = input.handbrake ? input.steer * Math.abs(car.speed) * 0.55 : 0;
  const slideRate = input.handbrake ? 3.2 : 6 * grip + 2;
  car.slide += (targetSlide - car.slide) * Math.min(1, slideRate * dt);
  if (!input.handbrake) car.slide *= Math.max(0, 1 - (5 * grip + 1.5) * dt);
  car.drifting = input.handbrake && Math.abs(car.speed) > 12 && Math.abs(car.slide) > 4;
  car.smoke = car.drifting ? 1 : Math.max(0, car.smoke - dt * 2);

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  car.x += (fx * car.speed + px * car.slide) * dt;
  car.y += (fy * car.speed + py * car.slide) * dt;

  // Where the car is now, and how far forward it actually travelled.
  const near = nearestS(track, car.x, car.y, car.sIndex);
  car.sIndex = near.index;
  car.distOff = near.dist;
  car.offTrack = near.dist > TRACK_WIDTH / 2 + 6;
  const hx = Math.cos(track.heading[near.index]);
  const hy = Math.sin(track.heading[near.index]);
  const ds = (car.x - ox) * hx + (car.y - oy) * hy;
  // Ignore wild jumps (a teleport or a bad hint) instead of counting a lap.
  if (Math.abs(ds) < 60) car.progress += ds;
}

// Soft circle collisions: push apart and trade a little speed along
// the impact normal. No car ever stops dead from a nudge.
export function resolveCollisions(cars) {
  const r = 17;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= r * 2) continue;
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (r * 2 - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const rel = (b.speed - a.speed) * 0.25;
      a.speed += rel * 0.5;
      b.speed -= rel * 0.5;
    }
  }
}
