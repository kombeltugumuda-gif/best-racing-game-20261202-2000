// Closed Catmull-Rom spline track: sample the centreline once, then
// answer "where is distance s?" and "how far along am I?" for cars,
// AI and the minimap. Distances are in world units (metres).

const SAMPLES_PER_SPAN = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def, width) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SPAN; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SPAN));
    }
  }
  // Cumulative length and per-sample heading; curvature flags the
  // hairpin and the tight corners for kerbs and AI braking.
  const cum = [0];
  const heading = [];
  const curve = [];
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    cum.push(cum[i] + Math.hypot(dx, dy));
    heading.push(Math.atan2(dy, dx));
  }
  const total = cum[samples.length];
  for (let i = 0; i < samples.length; i += 1) {
    const prev = heading[(i - 1 + samples.length) % samples.length];
    const next = heading[(i + 1) % samples.length];
    let d = next - prev;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const seg = Math.max(1, cum[i + 1] - cum[i]);
    curve.push(Math.abs(d) / seg);
  }
  // Tightest bend on the lap: the hairpin the drift shot stages at.
  let hairpin = 0;
  for (let i = 0; i < samples.length; i += 1) {
    if (curve[i] > curve[hairpin]) hairpin = i;
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  return {
    def,
    width,
    samples,
    cum,
    heading,
    curve,
    total,
    hairpinS: cum[hairpin],
    hairpinIndex: hairpin,
    bounds: { minX, maxX, minY, maxY },
  };
}

function wrapS(track, s) {
  let v = s % track.total;
  if (v < 0) v += track.total;
  return v;
}

// Point + heading at lap distance s (wraps around the loop).
export function pointAt(track, s) {
  const d = wrapS(track, s);
  let lo = 0;
  let hi = track.cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const i = lo % track.samples.length;
  const segLen = Math.max(0.0001, track.cum[i + 1] - track.cum[i]);
  const f = (d - track.cum[i]) / segLen;
  const a = track.samples[i];
  const b = track.samples[(i + 1) % track.samples.length];
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: track.heading[i],
    index: i,
  };
}

// Closest lap distance to a point, searching near a hint index and
// falling back to a full scan when the hint has gone stale (a car
// spun, teleported, or just started).
export function nearestS(track, x, y, hint) {
  const n = track.samples.length;
  const dist2 = (i) => {
    const p = track.samples[i];
    const dx = p[0] - x;
    const dy = p[1] - y;
    return dx * dx + dy * dy;
  };
  let best = hint | 0;
  let bestD = dist2(((best % n) + n) % n);
  const scan = (from, to) => {
    for (let k = from; k <= to; k += 1) {
      const i = ((k % n) + n) % n;
      const d = dist2(i);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  };
  scan(best - 80, best + 80);
  if (bestD > 120 * 120) {
    best = 0;
    bestD = dist2(0);
    scan(0, n - 1);
  }
  return { s: track.cum[best], index: best, dist: Math.sqrt(bestD) };
}

// Signed curvature a short way ahead, in radians per metre:
// positive bends left, negative bends right. The AI brakes on it;
// the renderer paints kerbs on it.
export function curvatureAhead(track, s, ahead) {
  const p = pointAt(track, s + ahead);
  const i = p.index;
  const n = track.samples.length;
  const a = track.heading[(i - 2 + n) % n];
  const b = track.heading[(i + 2) % n];
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  // Arc length between the two heading samples: four sample spacings.
  const i0 = (i - 2 + n) % n;
  const i1 = (i + 2) % n;
  let arc = track.cum[i1] - track.cum[i0];
  if (arc <= 0) arc += track.total;
  if (arc <= 0) arc = 25;
  return d / arc;
}
