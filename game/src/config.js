// Tumbleworks: a physics sandbox. Shared constants: world size, palette, tools and challenges.
// Every number here is tuned so a beam tower can stand, a bridge can sag, and a bomb can ruin both.
export const WORLD = {
  width: 1280,
  height: 800,
  groundY: 720,
  gravity: 900,
  damping: 0.999,
  airDrag: 0.998,
  iterations: 9,
  step: 1 / 60,
};

export const COLORS = {
  skyTop: '#7ec8f7',
  skyBottom: '#dff3ff',
  wood: '#b07a3e',
  woodDark: '#8a5c28',
  woodLight: '#d9a45f',
  metal: '#7d8aa0',
  metalDark: '#4d5a6e',
  ball: '#e4572e',
  wheel: '#2e4057',
  rope: '#e8d8a8',
  spring: '#3fa7d6',
  bomb: '#22242a',
  balloon: '#ff5d8f',
  anchor: '#5b6770',
  star: '#ffd23f',
  grass: '#58a34a',
  dirt: '#8a6a44',
  spark: '#ffb703',
};

export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'Drag parts around' },
  { id: 'beam', label: 'Beam', key: '2', hint: 'Drag to lay a wooden beam' },
  { id: 'box', label: 'Crate', key: '3', hint: 'Click to drop a crate' },
  { id: 'ball', label: 'Ball', key: '4', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', key: '5', hint: 'Click to drop a rolling wheel' },
  { id: 'rope', label: 'Rope', key: '6', hint: 'Drag between two points' },
  { id: 'spring', label: 'Spring', key: '7', hint: 'Drag to stretch a spring' },
  { id: 'bomb', label: 'Bomb', key: '8', hint: 'Click to plant, click again to boom' },
  { id: 'balloon', label: 'Balloon', key: '9', hint: 'Click to float a balloon up' },
  { id: 'anchor', label: 'Anchor', key: '0', hint: 'Click to pin a fixed bolt' },
  { id: 'erase', label: 'Erase', key: 'X', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  {
    id: 'free',
    label: 'Free Play',
    goal: 'Build anything. Break it however you like.',
    star: null,
    gap: null,
    tower: null,
  },
  {
    id: 'tower',
    label: 'Reach the Star',
    goal: 'Build a tower tall enough to touch the star.',
    star: { x: 640, y: 110, r: 30 },
    gap: null,
    tower: null,
  },
  {
    id: 'bridge',
    label: 'Bridge the Gap',
    goal: 'Span the gap, then roll a wheel across to the far side.',
    star: null,
    gap: { x0: 470, x1: 810 },
    tower: null,
  },
  {
    id: 'knockdown',
    label: 'Knockdown',
    goal: 'Topple the crown off the tower. Balls and bombs welcome.',
    star: null,
    gap: null,
    tower: { x: 930, baseY: 720, floors: 4 },
  },
];

// Break strain: a constraint snaps when stretched past rest length by this fraction.
export const BREAK_STRAIN = 0.45;
// How hard a hit must be (px/s of closing speed) to play a thud and count as an impact.
export const IMPACT_SPEED = 260;
