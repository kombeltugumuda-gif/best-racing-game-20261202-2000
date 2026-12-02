// Rival drivers: follow the racing line, brake for the bend ahead,
// and rubber-band so the field stays close for a whole race. The
// same driver steers the player during staged screenshots.

import { curvatureAhead, pointAt } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Drive one car for a step. boost multiplies the target speed and
// aLat raises the cornering limit (the staged finish gives the
// player a quicker car, not a shortcut).
export function driveAI(car, track, dt, playerProgress, boost = 1, aLat = 18) {
  const look = 22 + Math.abs(car.speed) * 0.55;
  const target = pointAt(track, car.progress + look);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  let steer = angleDiff(wantAngle, car.angle) * 1.9;
  steer = Math.max(-1, Math.min(1, steer));

  // Brake for the bend ahead: a bend of curvature k taken at speed v
  // pulls v*v*k sideways, so the quickest safe speed is sqrt(aLat/k).
  // Check both the bend just ahead and the one after it, and take
  // the slower of the two, so braking starts before the corner.
  const speedFor = (k) => {
    const v = Math.sqrt(aLat / Math.max(0.0008, Math.abs(k)));
    return Math.max(18, Math.min(car.def.topSpeed * 0.98, v));
  };
  const bendNear = curvatureAhead(track, car.progress, 46);
  const bendFar = curvatureAhead(track, car.progress, 110);
  let targetSpeed = Math.min(speedFor(bendNear), speedFor(bendFar));
  // A whisper of variation, so no two laps ever drive identically.
  targetSpeed *= 1 + 0.012 * Math.sin(car.lap * 2.3 + car.progress * 0.0007);

  // Rubber band: a rival dropped far behind finds pace, a runaway
  // leader is reeled in, so nobody ever disappears up the road.
  if (playerProgress !== null && !car.isPlayer) {
    const gap = playerProgress - car.progress;
    if (gap > 130) targetSpeed *= 1.10;
    else if (gap < -170) targetSpeed *= 0.93;
  }
  targetSpeed *= boost;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 3 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}
