// Tumbleworks — challenges, scoring and staged scenes.
// The four screenshots are built here from the same spawn calls a player
// uses, then settled with a fixed number of physics steps, so every
// render is deterministic for a given seed.

import { FLOOR_Y } from './engine.js';
import {
  spawnAnchor,
  spawnBall,
  spawnBalloon,
  spawnBeam,
  spawnBomb,
  spawnCrate,
  spawnRope,
  spawnSpring,
  spawnWheel,
} from './catalog.js';

export const STAR = { x: 1050, y: 140 };
export const GAP = { left: 560, right: 760 };

export const CHALLENGES = [
  { id: 'free', name: 'Free Play', goal: 'Build anything. Score for every part you place.' },
  { id: 'star', name: 'Reach the Star', goal: 'Get any part within reach of the star. +500' },
  { id: 'bridge', name: 'Bridge the Gap', goal: 'Roll a wheel from the left bank to the right. +300' },
  { id: 'knockdown', name: 'Knockdown', goal: 'Topple at least 10 crates with bombs. +100' },
];

export function floorFor(mode, x) {
  if (mode === 'bridge' && x > GAP.left && x < GAP.right) return 800;
  return FLOOR_Y;
}

// Score: 5 per part placed, 30 per crate toppled, 10 per tie snapped
// under stress, plus the challenge bonus once its goal is met.
export function tallyScore(stats) {
  let score = 5 * stats.placed + 30 * stats.toppled + 10 * stats.snapped;
  if (stats.goalDone) score += stats.goalBonus;
  return score;
}

// --- Staged scenes. Each returns { steps, placed } and leaves the yard
// settled after `steps` fixed steps in the caller. -----------------------

export function sceneCover(yard) {
  let placed = 0;
  // A timber house frame on the left.
  const house = [
    [140, 720, 140, 560], [300, 720, 300, 560], [140, 560, 300, 560],
    [140, 560, 220, 480], [300, 560, 220, 480], [140, 720, 300, 720],
    [140, 720, 300, 560], [300, 720, 140, 560],
  ];
  for (const [x1, y1, x2, y2] of house) if (spawnBeam(yard, x1, y1, x2, y2)) placed++;
  // A crate block in the middle: three wide, two high, on a 60px grid so
  // each crate's drawn box sits exactly on the one below.
  const block = [[500, 690], [560, 690], [620, 690], [500, 630], [560, 630], [620, 630]];
  for (const [x, y] of block) { spawnCrate(yard, x, y); placed++; }
  // A low beam platform on the right with a wheel parked on it.
  const deck = [
    [820, 700, 900, 694], [900, 694, 980, 700], [980, 700, 1060, 694],
    [820, 700, 860, 720], [900, 694, 940, 720], [980, 700, 1020, 720],
    [860, 720, 940, 720], [940, 720, 1020, 720],
  ];
  for (const [x1, y1, x2, y2] of deck) if (spawnBeam(yard, x1, y1, x2, y2)) placed++;
  spawnWheel(yard, 900, 668);
  placed++;
  // Loose balls, ropes, balloons, springs and anchors to fill the yard.
  for (const [x, y] of [[420, 300], [700, 240], [1120, 300], [160, 300]]) { spawnBall(yard, x, y); placed++; }
  for (const [x, y] of [[1080, 660], [1180, 660], [460, 660]]) { spawnWheel(yard, x, y); placed++; }
  spawnRope(yard, 220, 480, 220, 570); placed++;
  spawnRope(yard, 700, 120, 700, 210); placed++;
  spawnRope(yard, 1180, 120, 1180, 210); placed++;
  const anchorDot = yard.nearestDot(560, 630, 60);
  spawnBalloon(yard, 480, 420, anchorDot); placed++;
  spawnBalloon(yard, 760, 380, yard.nearestDot(620, 630, 60)); placed++;
  spawnBalloon(yard, 1120, 400, yard.nearestDot(1020, 720, 60)); placed++;
  spawnSpring(yard, 380, 620, 460, 660); placed++;
  spawnSpring(yard, 640, 620, 700, 660); placed++;
  spawnAnchor(yard, 60, 700); placed++;
  return { steps: 240, placed };
}

export function sceneBridge(yard) {
  let placed = 0;
  const deck = [
    [540, 716, 620, 712], [620, 712, 700, 714], [700, 714, 780, 718],
    [560, 716, 660, 742], [660, 742, 760, 716],
  ];
  for (const [x1, y1, x2, y2] of deck) if (spawnBeam(yard, x1, y1, x2, y2)) placed++;
  // Pin the deck's end joints straight into the banks so the wheel meets
  // no loose bolt on its way across.
  for (const [x, y] of [[540, 716], [780, 718]]) {
    const joint = yard.nearestDot(x, y, 12);
    if (joint) {
      joint.pinned = true;
      joint.invM = 0;
      joint.kind = 'anchor';
    }
  }
  const wheel = spawnWheel(yard, 470, 696).dots[0];
  wheel.push(300, 0);
  placed++;
  return { steps: 420, placed };
}

export function sceneCollapse(yard) {
  let placed = 0;
  const rows = [690, 630, 570, 510];
  for (const y of rows) {
    for (const x of [890, 950, 1010]) { spawnCrate(yard, x, y); placed++; }
  }
  spawnBomb(yard, 845, 700); placed++;
  spawnBall(yard, 950, 460); placed++;
  return { steps: 480, placed };
}

export function sceneStar(yard) {
  let placed = 0;
  spawnAnchor(yard, 990, 720); placed++;
  spawnAnchor(yard, 1080, 720); placed++;
  const leftX = 990;
  const rightX = 1080;
  const levels = 10;
  const rise = 58;
  for (let k = 0; k < levels; k++) {
    const y0 = FLOOR_Y - rise * k;
    const y1 = FLOOR_Y - rise * (k + 1);
    if (spawnBeam(yard, leftX, y0, leftX, y1)) placed++;
    if (spawnBeam(yard, rightX, y0, rightX, y1)) placed++;
    if (spawnBeam(yard, leftX, y1, rightX, y1)) placed++;
    const diag = k % 2 === 0
      ? [leftX, y0, rightX, y1]
      : [rightX, y0, leftX, y1];
    if (spawnBeam(yard, diag[0], diag[1], diag[2], diag[3])) placed++;
  }
  // A finishing touch: the other diagonal low down, a balloon tied to the
  // top, and a little flag beam flying from the top joint.
  if (spawnBeam(yard, leftX, FLOOR_Y - rise, rightX, FLOOR_Y)) placed++;
  const topDot = yard.nearestDot(rightX, FLOOR_Y - rise * levels, 30);
  spawnBalloon(yard, 1150, 220, topDot); placed++;
  if (spawnBeam(yard, rightX, FLOOR_Y - rise * levels, 1122, 100)) placed++;
  return { steps: 300, placed };
}

export const SCENES = {
  cover: sceneCover,
  bridge: sceneBridge,
  collapse: sceneCollapse,
  star: sceneStar,
};

// Challenge starters for live play: a small nudge, not a solution.
export function starterFor(yard, mode) {
  if (mode === 'bridge') {
    const wheel = spawnWheel(yard, 470, 696).dots[0];
    wheel.push(60, 0);
  } else if (mode === 'knockdown') {
    for (const y of [690, 630, 570]) {
      for (const x of [890, 950, 1010]) spawnCrate(yard, x, y);
    }
    spawnBomb(yard, 845, 700);
  }
}
