// Ember Grove Clash — shared constants and the move table.
// One file, one job: every number the fight balances on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 596;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;

// A move: how far it reaches, how hard it hits, how long each phase lasts
// (frames at 60fps), how far it shoves the victim, and what it costs.
export const MOVES = {
  punch:   { name: 'Punch',   range: 78,  damage: 6,  startup: 4,  active: 4,  recover: 11, knock: 5,  meterGain: 9,  meterCost: 0,  hitstop: 4 },
  kick:    { name: 'Kick',    range: 112, damage: 10, startup: 8,  active: 5,  recover: 16, knock: 9,  meterGain: 13, meterCost: 0,  hitstop: 6 },
  special: { name: 'Special', range: 150, damage: 16, startup: 13, active: 6,  recover: 24, knock: 16, meterGain: 0,  meterCost: 50, hitstop: 9 },
};

// Per-fighter flavour: reach tweaks, speed and colours. The fox brawler is
// quicker up close; the heron swordsman reaches further with every move.
export const FIGHTER_DEFS = {
  fox: {
    id: 'fox',
    name: 'Rook',
    title: 'the Fox Brawler',
    body: '#e8712a',
    belly: '#f7c98b',
    dark: '#a34a12',
    accent: '#ffd23e',
    speed: 5.4,
    jump: 15.5,
    reachBonus: 0,
    height: 132,
    width: 56,
  },
  heron: {
    id: 'heron',
    name: 'Sable',
    title: 'the Heron Swordsman',
    body: '#5b7fa6',
    belly: '#e8eef4',
    dark: '#2e4a66',
    accent: '#7fe3c3',
    speed: 4.6,
    jump: 14.5,
    reachBonus: 26,
    height: 158,
    width: 50,
  },
};

export const CONTROLS = {
  p1: [
    ['A / D', 'Move'],
    ['W', 'Jump'],
    ['S', 'Block'],
    ['F', 'Punch'],
    ['G', 'Kick'],
    ['H', 'Special (50 meter)'],
  ],
  p2: [
    ['← / →', 'Move'],
    ['↑', 'Jump'],
    ['↓', 'Block'],
    ['K', 'Punch'],
    ['L', 'Kick'],
    [';', 'Special (50 meter)'],
  ],
};
