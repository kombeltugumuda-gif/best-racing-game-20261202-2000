// Every tuning number, colour, car and track in one place. The world is in
// metres; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const FIELD_SIZE = 4; // player + 3 rivals

export const PALETTE = {
  grass: '#3f7a3a',
  grassDark: '#376b33',
  sand: '#c9a86a',
  water: '#2e6f8e',
  asphalt: '#3a3d44',
  asphaltEdge: '#2c2e34',
  kerbRed: '#d8443a',
  kerbWhite: '#f2ede2',
  lineWhite: '#f2ede2',
  lineYellow: '#f2c94c',
  hudPanel: 'rgba(12, 16, 24, 0.78)',
  hudText: '#f2ede2',
  hudMuted: '#9aa3ad',
  hudAccent: '#ffb02e',
  title: '#ffb02e',
  panel: '#171c26',
};

/** The font stack for every canvas label. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap per track is kept between visits (this browser only). */
export const BEST_KEY = 'harbour-rush.best-lap.';

// Car handling: top speed in m/s, accel, grip (steering authority) and how
// much the tail steps out under handbrake. Each car reads differently.
export const CARS = [
  {
    id: 'comet',
    name: 'COMET',
    blurb: 'Balanced — quick everywhere, forgiving in the hairpin.',
    color: '#ff5a3c',
    dark: '#a92e1c',
    topSpeed: 56,
    accel: 28,
    brake: 46,
    grip: 2.6,
    drift: 1.0,
    length: 4.6,
    width: 2.2,
  },
  {
    id: 'dart',
    name: 'DART',
    blurb: 'Top speed king — loose tail, brake early or pay for it.',
    color: '#38b6ff',
    dark: '#1668a8',
    topSpeed: 62,
    accel: 26,
    brake: 42,
    grip: 2.2,
    drift: 1.35,
    length: 4.9,
    width: 2.0,
  },
  {
    id: 'anchor',
    name: 'ANCHOR',
    blurb: 'Grips like it is bolted down — slower on the straights.',
    color: '#ffd23e',
    dark: '#a8841a',
    topSpeed: 51,
    accel: 32,
    brake: 52,
    grip: 3.1,
    drift: 0.75,
    length: 4.3,
    width: 2.4,
  },
];

/** Rival liveries: the same three bodies, different paint and drivers. */
export const RIVALS = [
  { name: 'PIP', color: '#7ee081', dark: '#2f7a33' },
  { name: 'MOSS', color: '#c77dff', dark: '#6d28a8' },
  { name: 'ROOK', color: '#f2ede2', dark: '#8b8578' },
];

// Two tracks that play differently: one fast and sweeping, one tight and
// technical. Control points are world metres; the spline closes the loop.
export const TRACKS = [
  {
    id: 'harbour',
    name: 'HARBOUR LOOP',
    blurb: 'Fast sweeps, one hairpin, sea air. Brake late, trust the grip.',
    width: 26,
    points: [
      [0, -560], [330, -540], [560, -420], [640, -180], [560, 40],
      [700, 260], [620, 520], [330, 580], [60, 460], [-180, 560],
      [-480, 520], [-640, 300], [-560, 40], [-680, -220], [-480, -460],
      [-220, -560],
    ],
  },
  {
    id: 'oldtown',
    name: 'OLD TOWN CIRCUIT',
    blurb: 'Tight 90° corners and a chicane. Slow in, fast out.',
    width: 24,
    points: [
      [0, -480], [300, -470], [520, -380], [560, -120], [380, -40],
      [420, 200], [560, 330], [420, 520], [120, 540], [-80, 420],
      [-260, 540], [-540, 480], [-600, 220], [-420, 120], [-580, -140],
      [-560, -380], [-280, -480],
    ],
  },
];

/** Off-track (grass/sand) drag and how much slower the car turns there. */
export const OFFTRACK = { drag: 0.55, grip: 0.55 };

/** Rubber-band: rivals gain/lose this much target speed per metre of gap. */
export const RUBBER_BAND = 0.012;
export const RUBBER_BAND_MAX = 3.2;
