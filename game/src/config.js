// Gobble Run: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels the world scrolls for each metre the turkey runs. */
export const PX_PER_METRE = 30;

/** How far the turkey must run to reach the forest and be free. */
export const ESCAPE_METRES = 1500;

export const TURKEY = {
  x: 300,
  width: 64,
  height: 58,
  runHeight: 58,
  slideHeight: 30,
  gravity: 2600,
  jumpVelocity: 1050,
  /** Seconds of slide after the key is pressed. */
  slideTime: 0.5,
  /** Seconds the turkey is untouchable after a hit. */
  invulnerable: 1.2,
  /** Seconds the turkey stumbles (slowed) after hitting something. */
  stumbleTime: 0.55,
};

export const FARMER = {
  /** Metres behind the turkey when a run starts. */
  startGap: 12,
  /** The gap never grows past this while running clean. */
  maxGap: 14,
  /** Metres of gap the turkey regains each second of clean running. */
  recoverPerSecond: 0.45,
  /** Metres lost when the turkey stumbles into an obstacle. */
  stumbleCost: 3.5,
  /** Metres lost when a knife hits the turkey. */
  knifeCost: 2.5,
  /** Gap under which the farmer is on screen, reaching for the turkey. */
  closeGap: 4.5,
};

export const LIVES = 3;

export const SPEED = {
  /** World scroll speed (px/s) at the start of the farmyard. */
  base: 380,
  /** Extra px/s gained per stage. */
  perStage: 55,
  /** Extra px/s gained per 100 metres run. */
  perMetre: 0.12,
  /** Cap on scroll speed. */
  max: 720,
  /** Scroll speed while the turkey stumbles. */
  stumble: 170,
  /** Scroll speed during a dash. */
  dash: 860,
  /** Seconds a dash lasts. */
  dashTime: 0.45,
  /** Seconds before the dash can be used again. */
  dashCooldown: 2.2,
};

export const SPAWN = {
  /** Seconds between hazard spawns at the start; shrinks per stage. */
  interval: 1.3,
  intervalPerStage: 0.12,
  minInterval: 0.6,
  /** Seconds between corn spawns. */
  cornInterval: 1.6,
  /** Chance a corn spawn is a golden feather instead. */
  featherChance: 0.1,
  /** Chance a corn spawn is a pie slice instead (rare, and only when hurt). */
  pieChance: 0.06,
};

/** The four legs of the escape, in order, by distance in metres. */
export const STAGES = [
  { name: 'THE FARMYARD', from: 0, sky: ['#f7c873', '#e88f4a'], hill: '#b97a2e', far: '#8a5a22' },
  { name: 'THE BARN', from: 400, sky: ['#e8a35c', '#c96f3a'], hill: '#7d4a24', far: '#5d3418' },
  { name: 'THE KITCHEN', from: 800, sky: ['#d98a4e', '#a34d2c'], hill: '#6e3a1e', far: '#4a2412' },
  { name: 'THE FOREST', from: 1200, sky: ['#9dbb6a', '#5d8a4a'], hill: '#3f6b34', far: '#2c4f26' },
];

export const SCORES = {
  corn: 10,
  feather: 50,
  pie: 100,
  metre: 1,
  nearMiss: 15,
};

export const PALETTE = {
  panel: 'rgba(43, 24, 10, 0.82)',
  panelEdge: '#f2c94c',
  text: '#fff3d6',
  muted: '#e8c98f',
  danger: '#ff5a4e',
  good: '#8fe388',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  turkeyLight: '#b5773f',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c95f2e', '#8a4a1e'],
  head: '#e8d9c0',
  wattle: '#e5534b',
  beak: '#f2a93b',
  farmerShirt: '#4a7ec2',
  farmerOveralls: '#3a5a8a',
  farmerHat: '#d9b25f',
  farmerSkin: '#e8b98a',
  knifeBlade: '#dfe5ec',
  knifeHandle: '#5a3418',
  ovenBody: '#3a3f4a',
  ovenFire: '#ff8c2e',
  corn: '#f2c94c',
  feather: '#ffd94a',
  pie: '#e89a4a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score and best distance are kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
