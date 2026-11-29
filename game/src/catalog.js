// Tumbleworks — the parts catalog.
// Eleven tools and what each one drops into the yard. Every spawn goes
// through here, so the toolbar, the staged screenshots and the challenge
// starters all build with the same pieces and the same scoring.

export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around', color: '#ffd166' },
  { id: 'beam', key: '2', label: 'Beam', hint: 'Drag between two points', color: '#c98f4e' },
  { id: 'crate', key: '3', label: 'Crate', hint: 'A sturdy box', color: '#d9a05b' },
  { id: 'ball', key: '4', label: 'Ball', hint: 'Bounces and rolls', color: '#e4572e' },
  { id: 'wheel', key: '5', label: 'Wheel', hint: 'Rolls across bridges', color: '#3a3f4a' },
  { id: 'rope', key: '6', label: 'Rope', hint: 'Drag a hanging line', color: '#b08968' },
  { id: 'spring', key: '7', label: 'Spring', hint: 'Click two points', color: '#7fb069' },
  { id: 'bomb', key: '8', label: 'Bomb', hint: 'Boom after a short fuse', color: '#2b2d42' },
  { id: 'balloon', key: '9', label: 'Balloon', hint: 'Floats up on a string', color: '#ef476f' },
  { id: 'anchor', key: '0', label: 'Anchor', hint: 'A bolt that never moves', color: '#8d99ae' },
  { id: 'erase', key: '-', label: 'Erase', hint: 'Drag to remove parts', color: '#adb5bd' },
];

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || TOOLS[0];
}

// Snap an endpoint to a nearby existing dot so beams join into trusses.
export function jointAt(yard, x, y, radius) {
  const near = yard.nearestDot(x, y, radius || 26);
  if (near && (near.kind === 'joint' || near.kind === 'beam' || near.kind === 'anchor' || near.kind === 'crate')) {
    return near;
  }
  return null;
}

export function spawnBeam(yard, x1, y1, x2, y2) {
  let a = jointAt(yard, x1, y1);
  let b = jointAt(yard, x2, y2);
  if (!a) a = yard.addDot(x1, y1, 6, 'beam', '#c98f4e');
  if (!b) b = yard.addDot(x2, y2, 6, 'beam', '#c98f4e');
  a.kind = 'beam';
  b.kind = 'beam';
  if (a === b) return null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 18) return null;
  yard.addTie(a, b, 'beam');
  return { dots: [a, b] };
}

export function spawnCrate(yard, cx, cy) {
  const s = 23;
  const c = '#d9a05b';
  const tl = yard.addDot(cx - s, cy - s, 7, 'crate', c);
  const tr = yard.addDot(cx + s, cy - s, 7, 'crate', c);
  const br = yard.addDot(cx + s, cy + s, 7, 'crate', c);
  const bl = yard.addDot(cx - s, cy + s, 7, 'crate', c);
  for (const [p, q] of [[tl, tr], [tr, br], [br, bl], [bl, tl], [tl, br], [tr, bl]]) {
    yard.addTie(p, q, 'strut');
  }
  const group = { kind: 'crate', dots: [tl, tr, br, bl], homeX: cx, homeY: cy, homeOff: [[-s, -s], [s, -s], [s, s], [-s, s]], toppled: false };
  yard.groups.push(group);
  return { dots: [tl, tr, br, bl], group };
}

export function spawnBall(yard, x, y) {
  const d = yard.addDot(x, y, 18, 'ball', '#e4572e');
  return { dots: [d] };
}

export function spawnWheel(yard, x, y) {
  const d = yard.addDot(x, y, 24, 'wheel', '#3a3f4a');
  return { dots: [d] };
}

export function spawnRope(yard, x1, y1, x2, y2) {
  const segs = 5;
  let prev = jointAt(yard, x1, y1);
  if (!prev) {
    prev = yard.addDot(x1, y1, 6, 'anchor', '#8d99ae');
    prev.pinned = true;
  }
  const dots = [prev];
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const d = yard.addDot(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 5, 'rope', '#b08968');
    yard.addTie(prev, d, 'rope');
    dots.push(d);
    prev = d;
  }
  return { dots };
}

export function spawnSpring(yard, x1, y1, x2, y2) {
  let a = jointAt(yard, x1, y1);
  let b = jointAt(yard, x2, y2);
  if (!a) a = yard.addDot(x1, y1, 7, 'spring', '#7fb069');
  if (!b) b = yard.addDot(x2, y2, 7, 'spring', '#7fb069');
  if (a === b) return null;
  yard.addTie(a, b, 'spring');
  return { dots: [a, b] };
}

export function spawnBomb(yard, x, y) {
  const d = yard.addDot(x, y, 15, 'bomb', '#2b2d42');
  d.fuse = 1.5;
  return { dots: [d] };
}

export function spawnBalloon(yard, x, y, anchorDot) {
  const d = yard.addDot(x, y, 26, 'balloon', '#ef476f');
  d.lift = 1150;
  d.invM = 1.8;
  let tie = null;
  if (anchorDot && !anchorDot.dead) {
    // The string starts at its natural length: taut, never strained.
    tie = yard.addTie(d, anchorDot, 'rope');
  } else {
    const weight = yard.addDot(x, y + 90, 7, 'crate', '#d9a05b');
    tie = yard.addTie(d, weight, 'rope');
  }
  return { dots: [d], tie };
}

export function spawnAnchor(yard, x, y) {
  const d = yard.addDot(x, y, 8, 'anchor', '#8d99ae');
  d.pinned = true;
  d.invM = 0;
  return { dots: [d] };
}

// Place one part by tool id at a point; used by the toolbar and the shots.
export function placePart(yard, toolId, x, y, extra) {
  switch (toolId) {
    case 'crate': return spawnCrate(yard, x, y);
    case 'ball': return spawnBall(yard, x, y);
    case 'wheel': return spawnWheel(yard, x, y);
    case 'bomb': return spawnBomb(yard, x, y);
    case 'balloon': return spawnBalloon(yard, x, y, extra && extra.anchorDot);
    case 'anchor': return spawnAnchor(yard, x, y);
    default: return null;
  }
}
