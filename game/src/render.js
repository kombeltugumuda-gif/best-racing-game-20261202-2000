// Drawing only: the race state and the current screen in, pixels out. The
// world is drawn through a camera that follows the player; the HUD is drawn
// in screen space and stays off the road. All decoration (trees, stands,
// tyre stacks) is placed once from a seeded random, so the title overview
// and the race show the same harbour.

import { CARS, FONT, LAPS, PALETTE, TRACKS, VIEW } from './config.js';
import { formatSpeed, formatTime, positionOf } from './state.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

// Title-screen buttons, in 1280x720 screen space; main.js reads clicks here.
export const TITLE_BUTTONS = {
  prevCar: { x: 180, y: 452, w: 44, h: 44 },
  nextCar: { x: 496, y: 452, w: 44, h: 44 },
  prevTrack: { x: 740, y: 452, w: 44, h: 44 },
  nextTrack: { x: 1056, y: 452, w: 44, h: 44 },
  start: { x: 490, y: 560, w: 300, h: 64 },
};

const ORDINALS = ['1st', '2nd', '3rd', '4th'];

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed);
  // Decoration: trees and tyre stacks scattered outside the track, and a
  // few grandstands along the main straight. Placed once, at boot.
  const trees = [];
  const stacks = [];
  for (let i = 0; i < 90; i += 1) {
    trees.push({ x: (random() - 0.5) * 1700, y: (random() - 0.5) * 1500, r: 5 + random() * 7 });
  }
  for (let i = 0; i < 16; i += 1) {
    stacks.push({ x: (random() - 0.5) * 1500, y: (random() - 0.5) * 1300, r: 4 + random() * 3 });
  }

  let scale = 1;
  let camX = 0;
  let camY = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  }
  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- world drawing (camera space) ----

  function drawGround(race) {
    const t = race.track;
    const b = t.bounds;
    // Grass base, then a darker mown patchwork so the green is not flat.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(b.minX - 200, b.minY - 200, b.w + 400, b.h + 400);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const x = b.minX + ((i * 173) % b.w);
      const y = b.minY + ((i * 311) % b.h);
      ctx.fillRect(x, y, 90 + (i % 5) * 30, 60 + (i % 3) * 40);
    }
    // The sea along the top edge of the harbour track.
    if (race.trackIndex === 0) {
      ctx.fillStyle = PALETTE.water;
      ctx.fillRect(b.minX - 200, b.minY - 200, b.w + 400, 130);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let i = 0; i < 8; i += 1) {
        ctx.fillRect(b.minX + i * 180, b.minY - 160 + (i % 3) * 30, 90, 3);
      }
    }
    // Grandstands along the top edge of the circuit.
    for (let i = 0; i < 5; i += 1) {
      const sx = b.minX + ((i + 0.5) / 5) * b.w - 35;
      ctx.fillStyle = '#8a6f4d';
      ctx.fillRect(sx, b.minY - 36, 70, 18);
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(sx, b.minY - 36, 70, 4);
    }
    // Trees, tyre stacks and stands that sit clear of the asphalt.
    for (const tree of trees) {
      const near = t.nearest(tree.x, tree.y);
      if (near.dist < t.halfWidth + 24) continue;
      ctx.fillStyle = '#2c5c2a';
      ctx.beginPath();
      ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c8a3f';
      ctx.beginPath();
      ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of stacks) {
      const near = t.nearest(s.x, s.y);
      if (near.dist < t.halfWidth + 14) continue;
      ctx.fillStyle = '#22242a';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3d44';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    // (Grandstands are drawn from the track bounds above.)
  }

  function drawTrackSurface(race) {
    const t = race.track;
    const pts = t.samples;
    // Asphalt: a thick polyline along the centreline, then a thinner darker
    // edge so the road reads against the grass.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = t.def.width + 3;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = t.def.width;
    ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = PALETTE.lineWhite;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([6, 9]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white kerbs where the track turns hard: short segments between
    // neighbouring samples, so they follow the curve instead of cutting it.
    for (let i = 0; i < t.count; i += 2) {
      if (t.curvature[i] < 0.45) continue;
      const a = pts[i];
      const b = pts[(i + 1) % t.count];
      const nx = -(b[1] - a[1]);
      const ny = b[0] - a[0];
      const d = Math.hypot(nx, ny) || 1;
      const ox = (nx / d) * (t.halfWidth + 1.5);
      const oy = (ny / d) * (t.halfWidth + 1.5);
      ctx.strokeStyle = (i / 2) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a[0] + ox, a[1] + oy);
      ctx.lineTo(b[0] + ox, b[1] + oy);
      ctx.stroke();
    }
    // Start/finish: a checkered band across the road at sample 0.
    const p0 = t.pointAt(0, -t.halfWidth);
    const p1 = t.pointAt(0, t.halfWidth);
    const squares = 8;
    for (let i = 0; i < squares; i += 1) {
      const f0 = i / squares;
      const f1 = (i + 1) / squares;
      ctx.fillStyle = i % 2 === 0 ? '#111111' : '#f2ede2';
      ctx.beginPath();
      ctx.moveTo(p0.x + (p1.x - p0.x) * f0, p0.y + (p1.y - p0.y) * f0);
      ctx.lineTo(p0.x + (p1.x - p0.x) * f1, p0.y + (p1.y - p0.y) * f1);
      const tx = Math.cos(t.startAngle) * 4;
      const ty = Math.sin(t.startAngle) * 4;
      ctx.lineTo(p0.x + (p1.x - p0.x) * f1 + tx, p0.y + (p1.y - p0.y) * f1 + ty);
      ctx.lineTo(p0.x + (p1.x - p0.x) * f0 + tx, p0.y + (p1.y - p0.y) * f0 + ty);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawSkidsAndSmoke(race) {
    ctx.lineCap = 'round';
    for (const s of race.skids) {
      ctx.strokeStyle = `rgba(20, 20, 24, ${0.55 * s.life})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    for (const s of race.smoke) {
      ctx.fillStyle = `rgba(230, 230, 230, ${0.35 * s.life})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCar(car, isPlayer, sizeScale) {
    const spec = car.spec;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle + car.slip * 0.6);
    if (sizeScale && sizeScale !== 1) ctx.scale(sizeScale, sizeScale);
    const l = spec.length;
    const w = spec.width;
    // Wheels.
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-l * 0.32, -w / 2 - 0.5, l * 0.2, 0.9);
    ctx.fillRect(l * 0.18, -w / 2 - 0.5, l * 0.2, 0.9);
    ctx.fillRect(-l * 0.32, w / 2 - 0.4, l * 0.2, 0.9);
    ctx.fillRect(l * 0.18, w / 2 - 0.4, l * 0.2, 0.9);
    // Body: nose to the right, spoiler at the back.
    ctx.fillStyle = spec.dark;
    roundRect(-l / 2 - 0.4, -w / 2 - 0.2, l + 0.8, w + 0.4, 0.7);
    ctx.fill();
    ctx.fillStyle = spec.color;
    roundRect(-l / 2, -w / 2, l, w, 0.7);
    ctx.fill();
    // Nose stripe and cabin.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(l * 0.28, -w * 0.18, l * 0.14, w * 0.36);
    ctx.fillStyle = '#1b2431';
    roundRect(-l * 0.12, -w * 0.32, l * 0.34, w * 0.64, 0.4);
    ctx.fill();
    ctx.fillStyle = '#7ec8e8';
    roundRect(l * 0.1, -w * 0.3, l * 0.1, w * 0.6, 0.3);
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = spec.dark;
    ctx.fillRect(-l / 2 - 0.5, -w / 2 - 0.5, 0.7, w + 1);
    if (isPlayer) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 0.35;
      roundRect(-l / 2 - 1.2, -w / 2 - 1.2, l + 2.4, w + 2.4, 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpeedLines(player) {
    const speed01 = Math.min(1, Math.abs(player.speed) / 55);
    if (speed01 < 0.55) return;
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${(speed01 - 0.55) * 0.5})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + player.angle;
      const r0 = 300 + (i % 3) * 60;
      const x0 = VIEW.width / 2 + Math.cos(a) * r0;
      const y0 = VIEW.height / 2 + Math.sin(a) * r0;
      const x1 = VIEW.width / 2 + Math.cos(a) * (r0 + 40 + speed01 * 60);
      const y1 = VIEW.height / 2 + Math.sin(a) * (r0 + 40 + speed01 * 60);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- HUD (screen space) ----

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(race) {
    const player = race.cars[0];
    const lap = Math.min(player.lapsDone + 1, LAPS);
    const pos = positionOf(race, 0);
    ctx.textBaseline = 'top';
    // Top-left: lap and position.
    panel(16, 14, 210, 92);
    text(`LAP ${lap}/${LAPS}`, 32, 24, 30, PALETTE.hudText, 'left', true);
    text(ORDINALS[pos - 1], 32, 60, 24, pos === 1 ? PALETTE.hudAccent : PALETTE.hudText, 'left', true);
    text('PLACE', 150, 66, 14, PALETTE.hudMuted, 'left');
    // Top-right: speed and race clock.
    panel(VIEW.width - 226, 14, 210, 92);
    text(String(formatSpeed(player.speed)), VIEW.width - 96, 22, 44, PALETTE.hudText, 'right', true);
    text('km/h', VIEW.width - 32, 44, 16, PALETTE.hudMuted, 'right');
    text(formatTime(race.time), VIEW.width - 32, 72, 18, PALETTE.hudMuted, 'right');
    // Bottom-right: best lap and last lap, on two lines so they never meet.
    panel(VIEW.width - 226, VIEW.height - 66, 210, 52);
    const lastLap = player.lapTimes.length > 0 ? player.lapTimes[player.lapTimes.length - 1] : null;
    text(`BEST ${formatTime(race.bestLap ?? player.bestLap)}`, VIEW.width - 210, VIEW.height - 56, 15, PALETTE.hudMuted, 'left');
    text(lastLap ? `LAST ${formatTime(lastLap)}` : 'M mute · P pause', VIEW.width - 210, VIEW.height - 34, 15, PALETTE.hudMuted, 'left');
    drawMinimap(race);
    // Centre message (FINAL LAP / lap time).
    if (race.message) {
      ctx.textBaseline = 'alphabetic';
      text(race.message, VIEW.width / 2, 150, 34, PALETTE.hudAccent, 'center', true);
    }
    // Off-track warning.
    if (player.offTrack && Math.abs(player.speed) > 5) {
      text('OFF TRACK — SLOWING', VIEW.width / 2, VIEW.height - 90, 20, PALETTE.kerbRed, 'center', true);
    }
  }

  function drawMinimap(race) {
    const t = race.track;
    const b = t.bounds;
    const mw = 200;
    const mh = 130;
    const mx = 16;
    const my = VIEW.height - mh - 14;
    panel(mx - 8, my - 8, mw + 16, mh + 16);
    const s = Math.min(mw / b.w, mh / b.h);
    const ox = mx + (mw - b.w * s) / 2;
    const oy = my + (mh - b.h * s) / 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = 7;
    ctx.beginPath();
    t.samples.forEach(([x, y], i) => {
      const px = ox + (x - b.minX) * s;
      const py = oy + (y - b.minY) * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (let i = 0; i < race.cars.length; i += 1) {
      const car = race.cars[i];
      ctx.fillStyle = i === 0 ? '#ffd23e' : car.spec.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.minX) * s, oy + (car.y - b.minY) * s, i === 0 ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (i === 0) {
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function drawCountdown(race) {
    const n = Math.ceil(race.countdown);
    ctx.textBaseline = 'alphabetic';
    if (n >= 1 && n <= 3) {
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = i < 3 - n + 1 ? '#e5534b' : '#3a3d44';
        ctx.beginPath();
        ctx.arc(VIEW.width / 2 - 90 + i * 90, 200, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      text(String(n), VIEW.width / 2, 330, 64, PALETTE.hudText, 'center', true);
    } else {
      text('GO!', VIEW.width / 2, 280, 84, '#7ee081', 'center', true);
    }
    text('Hold W / ↑ to launch', VIEW.width / 2, 360, 22, PALETTE.hudMuted, 'center');
  }

  // ---- screens ----

  function drawTitleOverview(race) {
    const t = race.track;
    const b = t.bounds;
    const s = Math.min(1160 / b.w, 430 / b.h);
    const ox = (VIEW.width - b.w * s) / 2;
    const oy = 130 + (430 - b.h * s) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.translate(-b.minX, -b.minY);
    drawGround(race);
    drawTrackSurface(race);
    for (const car of race.cars) drawCar(car, car === race.cars[0], 10);
    ctx.restore();
  }

  function drawTitle(race, muted) {
    ctx.fillStyle = '#10151d';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTitleOverview(race);
    // Dim the top so the title reads (but not the grid below it).
    const grad = ctx.createLinearGradient(0, 0, 0, 140);
    grad.addColorStop(0, 'rgba(16,21,29,0.92)');
    grad.addColorStop(1, 'rgba(16,21,29,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, 140);
    ctx.textBaseline = 'alphabetic';
    text('HARBOUR RUSH', VIEW.width / 2, 68, 64, PALETTE.title, 'center', true);
    text('Three laps. Four cars. One harbour. Brake late, win early.', VIEW.width / 2, 104, 20, PALETTE.hudText, 'center');
    // Car selector (left) and track selector (right).
    const car = CARS[race.carIndex];
    const track = TRACKS[race.trackIndex];
    panel(160, 420, 400, 120);
    text('YOUR CAR', 360, 436, 15, PALETTE.hudMuted, 'center');
    text(`◀  ${car.name}  ▶`, 360, 470, 30, car.color, 'center', true);
    text(car.blurb, 360, 506, 14, PALETTE.hudMuted, 'center');
    panel(720, 420, 400, 120);
    text('TRACK', 920, 436, 15, PALETTE.hudMuted, 'center');
    text(`◀  ${track.name}  ▶`, 920, 470, 30, PALETTE.hudText, 'center', true);
    text(track.blurb, 920, 506, 14, PALETTE.hudMuted, 'center');
    // Start button.
    ctx.fillStyle = PALETTE.hudAccent;
    roundRect(TITLE_BUTTONS.start.x, TITLE_BUTTONS.start.y, TITLE_BUTTONS.start.w, TITLE_BUTTONS.start.h, 12);
    ctx.fill();
    text('START RACE', VIEW.width / 2, TITLE_BUTTONS.start.y + 42, 28, '#171208', 'center', true);
    text('WASD / arrows to drive · SPACE handbrake · R restart · M sound ' + (muted ? '(muted)' : '(on)'), VIEW.width / 2, 668, 15, PALETTE.hudMuted, 'center');
    text('Q / E change car · Z / C change track · click the arrows or press ENTER', VIEW.width / 2, 692, 15, PALETTE.hudMuted, 'center');
  }

  function drawResults(race) {
    const r = race.results;
    ctx.fillStyle = 'rgba(10, 13, 18, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textBaseline = 'alphabetic';
    text(r.position === 1 ? 'YOU WIN THE HARBOUR!' : `FINISHED ${ORDINALS[r.position - 1].toUpperCase()}`, VIEW.width / 2, 130, 48, r.position === 1 ? PALETTE.hudAccent : PALETTE.hudText, 'center', true);
    text(`${TRACKS[race.trackIndex].name} · ${CARS[race.carIndex].name} · ${formatTime(r.totalTime)}`, VIEW.width / 2, 172, 20, PALETTE.hudMuted, 'center');
    panel(VIEW.width / 2 - 280, 200, 560, 250);
    r.rows.forEach((row, i) => {
      const y = 250 + i * 52;
      ctx.fillStyle = row.color;
      ctx.fillRect(VIEW.width / 2 - 250, y - 18, 26, 26);
      text(`${i + 1}.  ${row.name}`, VIEW.width / 2 - 210, y + 4, 24, PALETTE.hudText, 'left', true);
      text(row.time === null ? `ON LAP ${row.lap}` : formatTime(row.time), VIEW.width / 2 + 250, y + 4, 22, PALETTE.hudMuted, 'right');
    });
    const best = r.bestLap !== Infinity ? formatTime(r.bestLap) : '--:--.---';
    text(`BEST LAP ${best}${r.newBest ? '  ★ NEW BEST' : ''}`, VIEW.width / 2, 500, 22, PALETTE.hudAccent, 'center', true);
    text('ENTER — race again   ·   T — back to title', VIEW.width / 2, 560, 18, PALETTE.hudMuted, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 13, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textBaseline = 'alphabetic';
    text('PAUSED', VIEW.width / 2, 330, 56, PALETTE.hudText, 'center', true);
    text('P or ESC to resume · R to restart', VIEW.width / 2, 380, 20, PALETTE.hudMuted, 'center');
  }

  // ---- main draw ----

  function drawRaceWorld(race) {
    const player = race.cars[0];
    const speed01 = Math.min(1, Math.abs(player.speed) / 55);
    const zoom = 9.2 - speed01 * 1.6;
    camX += (player.x - camX) * 0.12;
    camY += (player.y - camY) * 0.12;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);
    drawGround(race);
    drawTrackSurface(race);
    drawSkidsAndSmoke(race);
    // Rivals behind, player on top.
    for (let i = race.cars.length - 1; i >= 0; i -= 1) {
      drawCar(race.cars[i], i === 0);
    }
    ctx.restore();
  }

  return {
    /** Paint the current screen. `extra` carries { muted }. */
    draw(race, screen, extra) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(scale, scale);
      if (screen === SCREEN_TITLE) {
        drawTitle(race, extra.muted);
      } else if (screen === SCREEN_RESULTS) {
        drawRaceWorld(race);
        drawResults(race);
      } else {
        drawRaceWorld(race);
        if (screen === SCREEN_COUNTDOWN) drawCountdown(race);
        else if (screen === SCREEN_PAUSED) drawPaused();
        drawHud(race);
        if (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN) {
          drawSpeedLines(race.cars[0]);
        }
      }
      ctx.restore();
    },
    /** Reset the camera snap (used when a new race starts). */
    snapCamera(race) {
      camX = race.cars[0].x;
      camY = race.cars[0].y;
    },
  };
}

/** Which title button, if any, contains the click (screen coords). */
export function titleHit(x, y) {
  for (const [name, b] of Object.entries(TITLE_BUTTONS)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return name;
  }
  return null;
}
