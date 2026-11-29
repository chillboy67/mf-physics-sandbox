// Part factory: every buildable thing in the sandbox is a small group of particles
// joined by constraints. A part keeps its own particle/constraint lists so the eraser
// and the bomb can remove exactly that part and nothing else.
import { Particle, Constraint } from './physics.js';

/** A placed part: kind, its particles, its constraints, and a centre for picking. */
export class Part {
  constructor(kind, particles, constraints) {
    this.kind = kind;
    this.particles = particles;
    this.constraints = constraints;
    this.born = Date.now();
  }

  centre() {
    let x = 0;
    let y = 0;
    for (const p of this.particles) {
      x += p.x;
      y += p.y;
    }
    return { x: x / this.particles.length, y: y / this.particles.length };
  }

  destroy() {
    for (const p of this.particles) p.dead = true;
    for (const c of this.constraints) c.dead = true;
  }
}

function dot(physics, x, y, r, mass, fixed = false, kind = 'dot') {
  const p = new Particle(x, y, r, mass, fixed);
  p.kind = kind;
  return physics.addParticle(p);
}

function link(physics, a, b, kind = 'stiff', breakAt = 0.45, solid = false) {
  return physics.addConstraint(new Constraint(a, b, kind, breakAt, solid));
}

/** A wooden beam between two points: two joints, one stiff link. */
export function makeBeam(physics, x0, y0, x1, y1) {
  const a = dot(physics, x0, y0, 4, 2, false, 'beam');
  const b = dot(physics, x1, y1, 4, 2, false, 'beam');
  const c = link(physics, a, b, 'stiff', 0.35, true);
  return new Part('beam', [a, b], [c]);
}

/** A crate: four corner joints, edges plus both diagonals so it holds its shape. */
export function makeBox(physics, cx, cy, size = 46) {
  const h = size / 2;
  const corners = [
    dot(physics, cx - h, cy - h, 8, 3, false, 'box'),
    dot(physics, cx + h, cy - h, 8, 3, false, 'box'),
    dot(physics, cx + h, cy + h, 8, 3, false, 'box'),
    dot(physics, cx - h, cy + h, 8, 3, false, 'box'),
  ];
  const cs = [
    link(physics, corners[0], corners[1], 'stiff', 0.5, true),
    link(physics, corners[1], corners[2], 'stiff', 0.5, true),
    link(physics, corners[2], corners[3], 'stiff', 0.5, true),
    link(physics, corners[3], corners[0], 'stiff', 0.5, true),
    link(physics, corners[0], corners[2], 'stiff', 0.6),
    link(physics, corners[1], corners[3], 'stiff', 0.6),
  ];
  return new Part('box', corners, cs);
}

/** A wooden beam between two existing joints: no new particles, just one stiff link. */
export function makeBeamJoints(physics, a, b) {
  const c = link(physics, a, b, 'stiff', 0.35, true);
  return new Part('beam', [a, b], [c]);
}

/** A rope between two existing joints. */
export function makeRopeJoints(physics, a, b) {
  const c = link(physics, a, b, 'rope', 0);
  return new Part('rope', [a, b], [c]);
}

/** A spring between two existing joints. */
export function makeSpringJoints(physics, a, b) {
  const c = link(physics, a, b, 'spring', 0);
  return new Part('spring', [a, b], [c]);
}

/** A bouncy ball: one heavy particle that loves to roll and bounce. */
export function makeBall(physics, x, y, radius = 18) {
  const p = dot(physics, x, y, radius, 4, false, 'ball');
  return new Part('ball', [p], []);
}

/** A wheel: one particle drawn with spokes; it rolls along the ground. */
export function makeWheel(physics, x, y, radius = 24) {
  const p = dot(physics, x, y, radius, 5, false, 'wheel');
  return new Part('wheel', [p], []);
}

/** A rope between two points: pulls when taut, flops when slack. */
export function makeRope(physics, x0, y0, x1, y1) {
  const a = dot(physics, x0, y0, 5, 1, false, 'rope');
  const b = dot(physics, x1, y1, 5, 1, false, 'rope');
  const c = link(physics, a, b, 'rope', 0);
  return new Part('rope', [a, b], [c]);
}

/** A spring between two points: soft, stretchy, bouncy. */
export function makeSpring(physics, x0, y0, x1, y1) {
  const a = dot(physics, x0, y0, 6, 2, false, 'spring');
  const b = dot(physics, x1, y1, 6, 2, false, 'spring');
  const c = link(physics, a, b, 'spring', 0);
  return new Part('spring', [a, b], [c]);
}

/** A bomb: sits still until clicked again (or its fuse runs out), then booms. */
export function makeBomb(physics, x, y) {
  const p = dot(physics, x, y, 14, 6, false, 'bomb');
  return new Part('bomb', [p], []);
}

/** A balloon: one light particle that floats up instead of falling down. */
export function makeBalloon(physics, x, y) {
  const p = dot(physics, x, y, 20, 1, false, 'balloon');
  return new Part('balloon', [p], []);
}

/** An anchor: a fixed bolt that never moves. Beams tied to it hang in the air. */
export function makeAnchor(physics, x, y) {
  const p = dot(physics, x, y, 9, 1, true, 'anchor');
  return new Part('anchor', [p], []);
}
