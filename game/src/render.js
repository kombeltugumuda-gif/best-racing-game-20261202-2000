// All canvas drawing: the harbour and its streets, the track with
// kerbs and a chequered start line, the cars, drift smoke and skid
// marks, the HUD that stays off the road, and the title, countdown
// and results screens.

import { CAR_LENGTH, CAR_WIDTH, PALETTE, TOTAL_LAPS, TRACK_WIDTH, VIEW_H, VIEW_W } from './config.js';
import { pointAt } from './track.js';
import { formatLap, formatTime, positions } from './state.js';

export function createFx() {
  return { skids: [], puffs: [] };
}

export function addSkid(fx, x1, y1, x2, y2) {
  fx.skids.push({ x1, y1, x2, y2, life: 6 });
  if (fx.skids.length > 420) fx.skids.splice(0, fx.skids.length - 420);
}

export function addPuff(fx, x, y) {
  fx.puffs.push({ x, y, r: 5 + Math.random() * 4, life: 0.7 });
  if (fx.puffs.length > 90) fx.puffs.splice(0, fx.puffs.length - 90);
}

export function stepFx(fx, dt) {
  for (const s of fx.skids) s.life -= dt;
  fx.skids = fx.skids.filter((s) => s.life > 0);
  for (const p of fx.puffs) {
    p.life -= dt;
    p.r += 14 * dt;
  }
  fx.puffs = fx.puffs.filter((p) => p.life > 0);
}

function trackPath(ctx, track) {
  ctx.beginPath();
  const pts = track.samples;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawWorld(ctx, track, cam) {
  // Sea along the north edge, a sand shoreline, grass everywhere else.
  const top = track.bounds.minY - 420;
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.fillRect(cam.x - 1600, top - 600, 4200, 600);
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(cam.x - 1600, top, 4200, 300);
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(cam.x - 1600, top + 300, 4200, 26);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(cam.x - 1600, top + 326, 4200, 2600);
  // Dry grass patches and trees, scattered deterministically.
  ctx.fillStyle = PALETTE.grassDry;
  for (let i = 0; i < 26; i += 1) {
    const px = track.bounds.minX + ((i * 613) % (track.bounds.maxX - track.bounds.minX));
    const py = track.bounds.minY + ((i * 397) % (track.bounds.maxY - track.bounds.minY));
    ctx.beginPath();
    ctx.ellipse(px, py, 60 + (i % 5) * 22, 34 + (i % 3) * 14, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2c5226';
  for (let i = 0; i < 60; i += 1) {
    const px = track.bounds.minX + ((i * 911) % (track.bounds.maxX - track.bounds.minX));
    const py = track.bounds.minY + ((i * 557) % (track.bounds.maxY - track.bounds.minY));
    const near = track.samples.some((s) => Math.hypot(s[0] - px, s[1] - py) < 90);
    if (near) continue;
    ctx.beginPath();
    ctx.arc(px, py, 9 + (i % 4) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Harbour pier jutting into the sea.
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(track.bounds.minX + 260, top + 180, 180, 14);
  ctx.fillRect(track.bounds.minX + 260, top + 180, 14, 120);

  // Track ribbon: dark edge, asphalt, centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = TRACK_WIDTH + 10;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK_WIDTH;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Kerbs on the tight bends: red/white blocks along both edges.
  const n = track.samples.length;
  for (let i = 0; i < n; i += 6) {
    if (track.curve[i] < 0.004) continue;
    const p = track.samples[i];
    const a = track.heading[i];
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    ctx.fillStyle = Math.floor(i / 6) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    for (const side of [-1, 1]) {
      ctx.fillRect(
        p[0] + nx * side * (TRACK_WIDTH / 2 - 2) - 7,
        p[1] + ny * side * (TRACK_WIDTH / 2 - 2) - 7,
        14,
        14,
      );
    }
  }

  // Chequered start line at s = 0.
  const s0 = pointAt(track, 0);
  const nx = Math.cos(s0.angle + Math.PI / 2);
  const ny = Math.sin(s0.angle + Math.PI / 2);
  for (let r = -3; r < 3; r += 1) {
    for (let c = 0; c < 2; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f2f2f2';
      ctx.fillRect(
        s0.x + nx * r * (TRACK_WIDTH / 6) - 6 + Math.cos(s0.angle) * c * 12,
        s0.y + ny * r * (TRACK_WIDTH / 6) - 6 + Math.sin(s0.angle) * c * 12,
        12,
        12,
      );
    }
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const body = car.isPlayer ? car.def.body : car.def.body;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(-CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH);
  // Body: silhouette differs by nose shape.
  ctx.fillStyle = body;
  ctx.beginPath();
  if (car.def.nose === 'wedge') {
    ctx.moveTo(CAR_LENGTH / 2 + 4, 0);
    ctx.lineTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2);
    ctx.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2);
  } else if (car.def.nose === 'square') {
    ctx.rect(-CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH);
  } else {
    ctx.moveTo(CAR_LENGTH / 2, 0);
    ctx.lineTo(CAR_LENGTH / 2 - 6, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2 + 4, -CAR_WIDTH / 2);
    ctx.quadraticCurveTo(-CAR_LENGTH / 2 - 4, 0, -CAR_LENGTH / 2 + 4, CAR_WIDTH / 2);
    ctx.lineTo(CAR_LENGTH / 2 - 6, CAR_WIDTH / 2);
  }
  ctx.closePath();
  ctx.fill();
  // Cabin + nose stripe.
  ctx.fillStyle = 'rgba(20, 28, 38, 0.85)';
  ctx.fillRect(-4, -CAR_WIDTH / 2 + 3, 12, CAR_WIDTH - 6);
  ctx.fillStyle = car.def.trim;
  ctx.fillRect(CAR_LENGTH / 2 - 8, -2, 8, 4);
  // Front wheels show the steering angle.
  ctx.fillStyle = '#14181d';
  const steer = car.steerVis * 0.45;
  for (const [wx, wy] of [[9, -CAR_WIDTH / 2 - 2], [9, CAR_WIDTH / 2 - 2], [-10, -CAR_WIDTH / 2 - 2], [-10, CAR_WIDTH / 2 - 2]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (wy < 0 || wx > 0) ctx.rotate(wx > 0 ? steer : 0);
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
  ctx.restore();
  // Name tag above rivals.
  if (!car.isPlayer) {
    ctx.fillStyle = 'rgba(12, 18, 26, 0.75)';
    const w = ctx.measureText(car.name).width + 12;
    ctx.fillRect(car.x - w / 2, car.y - 34, w, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(car.name, car.x, car.y - 21);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function drawHud(ctx, race, player) {
  const place = positions(race).indexOf(player) + 1;
  const speedKmh = Math.round(Math.abs(player.speed) * 3.6);
  ctx.textAlign = 'left';
  panel(ctx, 18, 16, 210, 74);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`LAP ${Math.min(TOTAL_LAPS, player.lap + 1)}/${TOTAL_LAPS}`, 32, 48);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = place === 1 ? PALETTE.accent : PALETTE.hud;
  ctx.fillText(place === 1 ? '1st PLACE' : `${place}${place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'} PLACE`, 32, 76);

  panel(ctx, VIEW_W - 228, 16, 210, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${speedKmh} km/h`, VIEW_W - 32, 48);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(formatTime(race.clock), VIEW_W - 32, 76);

  // Best / last lap, bottom right.
  const last = player.lapTimes[player.lapTimes.length - 1];
  panel(ctx, VIEW_W - 258, VIEW_H - 66, 240, 50);
  ctx.textAlign = 'right';
  ctx.font = '15px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`BEST  ${formatLap(race.bestLap)}${race.bestLapBy === player.name ? '  ★' : ''}`, VIEW_W - 32, VIEW_H - 42);
  ctx.fillText(`LAST  ${formatLap(last ?? null)}`, VIEW_W - 32, VIEW_H - 22);

  // Minimap, bottom left: the whole loop with every car on it.
  const t = race.track;
  const mw = 230;
  const mh = 132;
  const mx = 18;
  const my = VIEW_H - mh - 16;
  panel(ctx, mx - 6, my - 6, mw + 12, mh + 12);
  const bw = t.bounds.maxX - t.bounds.minX;
  const bh = t.bounds.maxY - t.bounds.minY;
  const sc = Math.min(mw / bw, mh / bh);
  const ox = mx + (mw - bw * sc) / 2;
  const oy = my + (mh - bh * sc) / 2;
  ctx.strokeStyle = '#8b95a1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  t.samples.forEach((p, i) => {
    const x = ox + (p[0] - t.bounds.minX) * sc;
    const y = oy + (p[1] - t.bounds.minY) * sc;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? PALETTE.accent : car.def.body;
    ctx.beginPath();
    ctx.arc(ox + (car.x - t.bounds.minX) * sc, oy + (car.y - t.bounds.minY) * sc, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCountdown(ctx, race) {
  const left = race.countdownLeft;
  const lit = left > 2.4 ? 0 : left > 1.6 ? 1 : left > 0.8 ? 2 : 3;
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 70 + i * 70, 120, 26, 0, Math.PI * 2);
    ctx.fillStyle = i < lit ? '#d33' : '#3a2020';
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(lit < 3 ? `${3 - lit}` : 'GO!', VIEW_W / 2, 190);
}

function drawTitle(ctx, ui) {
  ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('HARBOUR RUSH', VIEW_W / 2, 120);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Three laps around the harbour. Beat Pip, Moss and Rook.', VIEW_W / 2, 152);

  // Car picker.
  panel(ctx, VIEW_W / 2 - 330, 190, 660, 150);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('YOUR CAR  —  Q / E to change', VIEW_W / 2, 216);
  const car = ui.carDef;
  ctx.fillStyle = car.body;
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 90, 236, 180, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(car.name.toUpperCase(), VIEW_W / 2, 260);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(car.blurb, VIEW_W / 2, 288);
  ctx.fillText(`Top ${Math.round(car.topSpeed * 3.6)} km/h   •   Grip ${Math.round(car.grip * 100)}%`, VIEW_W / 2, 314);

  // Track picker.
  panel(ctx, VIEW_W / 2 - 330, 360, 660, 130);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('TRACK  —  Z / C to change', VIEW_W / 2, 386);
  const tr = ui.trackDef;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(tr.name.toUpperCase(), VIEW_W / 2, 414);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(tr.blurb, VIEW_W / 2, 442);
  ctx.fillText('3 laps  •  4 cars  •  first across the line wins', VIEW_W / 2, 468);

  // Start button + controls.
  const bx = VIEW_W / 2 - 130;
  const by = 520;
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.roundRect(bx, by, 260, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#10151d';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('▶  START RACE', VIEW_W / 2, by + 38);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px sans-serif';
  ctx.fillText('W/↑ accelerate   S/↓ brake   A D steer   SPACE handbrake', VIEW_W / 2, 612);
  ctx.fillText('P pause   R restart   M mute   T title   Enter start', VIEW_W / 2, 638);
  return [
    { id: 'carPrev', x: VIEW_W / 2 - 330, y: 236, w: 60, h: 40 },
    { id: 'carNext', x: VIEW_W / 2 + 270, y: 236, w: 60, h: 40 },
    { id: 'trackPrev', x: VIEW_W / 2 - 330, y: 396, w: 60, h: 40 },
    { id: 'trackNext', x: VIEW_W / 2 + 270, y: 396, w: 60, h: 40 },
    { id: 'start', x: bx, y: by, w: 260, h: 58 },
  ];
}

function drawResults(ctx, race, player) {
  ctx.fillStyle = 'rgba(8, 12, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const order = positions(race);
  const pw = 620;
  const px = VIEW_W / 2 - pw / 2;
  const py = 150;
  const rowH = 52;
  const ph = 120 + order.length * rowH + 70;
  panel(ctx, px, py, pw, ph);
  ctx.textAlign = 'center';
  const place = order.indexOf(player) + 1;
  ctx.fillStyle = place === 1 ? PALETTE.accent : '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(place === 1 ? '🏆 YOU WIN!' : `P${place} — RACE OVER`, VIEW_W / 2, py + 56);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`${race.track.def.name}  •  total ${formatTime(player.finishTime || race.clock)}`, VIEW_W / 2, py + 86);
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px sans-serif';
  order.forEach((car, i) => {
    const y = py + 118 + i * rowH;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.0)';
    ctx.fillRect(px + 16, y - 24, pw - 32, rowH - 8);
    ctx.fillStyle = car.isPlayer ? PALETTE.accent : '#fff';
    ctx.fillText(`${i + 1}`, px + 36, y + 6);
    ctx.fillStyle = car.def.body;
    ctx.fillRect(px + 66, y - 8, 18, 18);
    ctx.fillStyle = '#fff';
    ctx.fillText(car.name, px + 100, y + 6);
    ctx.fillStyle = PALETTE.hudDim;
    const timeText = car.finished
      ? formatTime(car.finishTime)
      : `LAP ${Math.min(TOTAL_LAPS, car.lap + 1)}/${TOTAL_LAPS}`;
    ctx.fillText(timeText, px + 300, y + 6);
    const best = car.lapTimes.length ? Math.min(...car.lapTimes) : null;
    ctx.fillText(`best ${formatLap(best)}${race.bestLapBy === car.name ? '  ★ NEW BEST' : ''}`, px + 440, y + 6);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px sans-serif';
  ctx.fillText('Enter — race again      T — back to title', VIEW_W / 2, py + ph - 22);
}

// Main entry: draw the whole frame for the current screen. Returns
// the title screen's clickable buttons (empty on other screens).
export function draw(ctx, race, fx, ui) {
  const player = race.cars[0];
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  // Camera follows the player with a little look-ahead.
  const scale = 0.72;
  const lookX = Math.cos(player.angle) * 90;
  const lookY = Math.sin(player.angle) * 90;
  const camX = player.x + lookX - VIEW_W / 2 / scale;
  const camY = player.y + lookY - VIEW_H / 2 / scale;
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);
  drawWorld(ctx, race.track, { x: camX, y: camY });
  // Skid marks, then smoke, then cars.
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.55)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of fx.skids) {
    ctx.globalAlpha = Math.min(0.55, s.life / 6);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of fx.puffs) {
    ctx.fillStyle = `rgba(220, 220, 215, ${0.3 * (p.life / 0.7)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const car of race.cars) drawCar(ctx, car);
  ctx.restore();

  // Speed lines at high speed, drawn in screen space.
  if (Math.abs(player.speed) > 44 && race.screen === 'race') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + race.clock;
      const r0 = 330 + (i % 3) * 40;
      const x0 = VIEW_W / 2 + Math.cos(a) * r0;
      const y0 = VIEW_H / 2 + Math.sin(a) * r0 * 0.7;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(a) * 46, y0 + Math.sin(a) * 46);
      ctx.stroke();
    }
  }

  if (race.screen === 'title') return drawTitle(ctx, ui);
  drawHud(ctx, race, player);
  if (race.screen === 'countdown') drawCountdown(ctx, race);
  if (race.screen === 'results') drawResults(ctx, race, player);
  if (race.screen === 'paused') {
    ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '18px sans-serif';
    ctx.fillText('P to resume', VIEW_W / 2, VIEW_H / 2 + 36);
  }
  return [];
}
