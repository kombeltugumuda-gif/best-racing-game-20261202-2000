// Rival drivers. Each one chases a point ahead on the centreline, brakes
// for the corner it can see coming, and holds its own racing line — then a
// rubber band pulls the whole field back towards the player, so the race
// stays close for all three laps instead of spreading out.

import { RUBBER_BAND, RUBBER_BAND_MAX } from './config.js';

/** Per-rival tuning: a little spread in skill so the field has character. */
const SKILL = [0.97, 1.0, 0.94];

export function createRivalDriver(index, random) {
  return {
    skill: SKILL[index % SKILL.length],
    // Each rival holds a different line through the corners.
    lateral: (random() - 0.5) * 10,
    wobble: random() * Math.PI * 2,
  };
}

/**
 * Drive one rival for a step. Returns { throttle, steer, handbrake }.
 * `playerProgress` is the player's unwrapped progress, for the rubber band.
 */
export function driveRival(driver, car, track, dt, playerProgress, time) {
  const near = track.nearest(car.x, car.y);
  const speedAbs = Math.abs(car.speed);
  const lookAhead = 14 + speedAbs * 0.9;
  const target = track.pointAt(near.s + lookAhead, driver.lateral);
  // Steer towards the target point.
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Brake for the corner ahead: the sharper the turn, the slower the entry.
  const corner = track.curvature[near.index];
  const cornerSpeed = 50 - Math.min(1, corner / 1.1) * 26;
  // Rubber band: a rival behind the player is a touch faster, one ahead a
  // touch slower, capped so it never looks rigged.
  const gap = playerProgress - car.progress;
  const band = Math.max(-RUBBER_BAND_MAX, Math.min(RUBBER_BAND_MAX, gap * RUBBER_BAND));
  const targetSpeed = Math.max(12, (cornerSpeed + band) * driver.skill);
  // A little human wobble on the straights.
  const wobble = Math.sin(time * 0.7 + driver.wobble) * 0.06;

  return {
    throttle: speedAbs < targetSpeed ? 1 : (speedAbs > targetSpeed + 6 ? -0.6 : 0),
    steer: Math.max(-1, Math.min(1, steer + wobble)),
    handbrake: false,
  };
}
