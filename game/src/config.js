// Tuning, cars, tracks and palette for Harbour Rush. Everything the
// other modules need to agree on lives here: the three cars, the two
// tracks, the race format and the colours.

export const VIEW_W = 1280;
export const VIEW_H = 860;
export const TOTAL_LAPS = 3;
export const COUNTDOWN_MS = 3200;
export const TRACK_WIDTH = 116;
export const CAR_LENGTH = 30;
export const CAR_WIDTH = 16;

// Cars: top speed in m/s, accel in m/s^2, grip 0..1 (higher sticks
// more, slides less), steer in rad/s at low speed. Each also has its
// own silhouette and paint so rivals read apart at a glance.
export const CARS = {
  comet: {
    id: 'comet',
    name: 'Comet',
    blurb: 'Balanced — quick everywhere, forgiving in the hairpin.',
    topSpeed: 58,
    accel: 24,
    brake: 34,
    grip: 0.82,
    steer: 2.5,
    body: '#e8542f',
    trim: '#ffd23e',
    nose: 'pointed',
  },
  dart: {
    id: 'dart',
    name: 'Dart',
    blurb: 'Fastest on the straights, loose tail under braking.',
    topSpeed: 64,
    accel: 27,
    brake: 30,
    grip: 0.68,
    steer: 2.7,
    body: '#2f7fe8',
    trim: '#eaf3ff',
    nose: 'wedge',
  },
  anchor: {
    id: 'anchor',
    name: 'Anchor',
    blurb: 'Grips and goes — slower up top, planted in corners.',
    topSpeed: 53,
    accel: 22,
    brake: 36,
    grip: 0.94,
    steer: 2.3,
    body: '#37a05a',
    trim: '#123f22',
    nose: 'square',
  },
};
export const CAR_ORDER = ['comet', 'dart', 'anchor'];

export const RIVALS = [
  { name: 'Pip', car: 'dart', colour: '#2f7fe8' },
  { name: 'Moss', car: 'anchor', colour: '#37a05a' },
  { name: 'Rook', car: 'comet', colour: '#8a5a2b' },
];

// Tracks: closed loops of control points in world units. Harbour Loop
// runs fast sweepers along the sea with one tight hairpin; Old Town
// is a rectangle of 90-degree corners with a chicane cut through it.
export const TRACKS = {
  harbour: {
    id: 'harbour',
    name: 'Harbour Loop',
    blurb: 'Fast sweepers, sea on the north edge, one hairpin.',
    points: [
      [240, 420], [520, 240], [900, 180], [1280, 210], [1620, 300],
      [1880, 520], [1960, 820], [1820, 1080], [1500, 1220], [1180, 1180],
      [980, 1000], [900, 760], [700, 700], [420, 760], [260, 620],
    ],
  },
  oldtown: {
    id: 'oldtown',
    name: 'Old Town Circuit',
    blurb: 'Tight 90-degree corners and a chicane. Brake early.',
    points: [
      [300, 300], [900, 300], [1500, 300], [1800, 330], [1830, 700],
      [1830, 1050], [1500, 1100], [1180, 1100], [1120, 820], [820, 820],
      [760, 1080], [420, 1100], [300, 900], [300, 600],
    ],
  },
};
export const TRACK_ORDER = ['harbour', 'oldtown'];

export const PALETTE = {
  page: '#10151d',
  sea: '#17384f',
  seaDeep: '#0f2a3d',
  grass: '#3d6b34',
  grassDry: '#6b7a35',
  sand: '#b39b62',
  asphalt: '#3a3f46',
  asphaltEdge: '#2c3036',
  kerbRed: '#c73e2e',
  kerbWhite: '#e8e4d8',
  line: '#e8e4d8',
  hud: '#ffffff',
  hudDim: '#c8d0d8',
  panel: 'rgba(12, 18, 26, 0.82)',
  accent: '#ffd23e',
};
