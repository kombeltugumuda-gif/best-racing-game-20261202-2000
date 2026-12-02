// The track: a closed Catmull-Rom spline through the control points,
// sampled into a dense centreline with a length, a tangent and a normal at
// every sample. Everything else — lap counting, off-track checks, the AI's
// racing line, the minimap — reads from this one table.

/** Samples per spline segment: 720 samples makes the nearest-point scan cheap. */
const SAMPLES_PER_SEGMENT = 45;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function createTrack(def) {
  // Scale the control points down: the raw layout is a ~4 km lap; at 0.62
  // a lap takes about 70 seconds, so a 3-lap race runs ~3.5 minutes.
  const pts = def.points.map(([x, y]) => [x * 0.62, y * 0.62]);
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = samples.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = cum[count];
  // Tangents and normals, from neighbours, normalised.
  const tx = new Float64Array(count);
  const ty = new Float64Array(count);
  const nx = new Float64Array(count);
  const ny = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    tx[i] = dx;
    ty[i] = dy;
    nx[i] = -dy;
    ny[i] = dx;
  }
  // Curvature ahead: how sharply the track turns in the next 60 m.
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const ahead = (i + 24) % count;
    const dot = tx[i] * tx[ahead] + ty[i] * ty[ahead];
    curvature[i] = Math.acos(Math.max(-1, Math.min(1, dot)));
  }

  const halfWidth = def.width / 2;

  /** World point at centreline distance `s` (wrapped) plus lateral offset `o`. */
  function pointAt(s, o) {
    const wrapped = ((s % length) + length) % length;
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid + 1] < wrapped) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.min(lo, count - 1);
    const segLen = cum[i + 1] - cum[i] || 1;
    const f = (wrapped - cum[i]) / segLen;
    const a = samples[i];
    const b = samples[(i + 1) % count];
    return {
      x: (a[0] + (b[0] - a[0]) * f) + nx[i] * o,
      y: (a[1] + (b[1] - a[1]) * f) + ny[i] * o,
      angle: Math.atan2(ty[i], tx[i]),
      index: i,
    };
  }

  /** Nearest centreline sample to (x, y): index, distance along, lateral offset.
   * Coarse scan every 8th sample, then refine around the best — the samples
   * are ~6 m apart, so the true nearest is always inside the refined window. */
  function nearest(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < count; i += 8) {
      const dx = samples[i][0] - x;
      const dy = samples[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    for (let k = -8; k <= 8; k += 1) {
      const i = (best + k + count) % count;
      const dx = samples[i][0] - x;
      const dy = samples[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    const lx = x - samples[best][0];
    const ly = y - samples[best][1];
    return {
      index: best,
      s: cum[best],
      lateral: lx * nx[best] + ly * ny[best],
      dist: Math.sqrt(bestD),
      onTrack: Math.abs(lx * nx[best] + ly * ny[best]) <= halfWidth,
    };
  }

  // World bounds, for the title-screen overview and the camera clamp.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of samples) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  return {
    def,
    samples,
    count,
    length,
    halfWidth,
    curvature,
    pointAt,
    nearest,
    /** Centreline distance of sample `i` (for staging scenes). */
    sAt: (i) => cum[i],
    bounds: { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY },
    /** Start/finish line: sample 0, facing along the track. */
    startAngle: Math.atan2(ty[0], tx[0]),
  };
}
