// Verlet point-mass physics: particles, distance constraints, collisions, breakage.
// Beams, crates and ropes are all built from the same two primitives, so a tower, a bridge
// and a chain all collapse the same honest way: constraints stretch, strain, and snap.
import { WORLD, BREAK_STRAIN } from './config.js';

/** A point with mass. fixed points never move (anchors, pinned beam ends). */
export class Particle {
  constructor(x, y, radius, mass, fixed = false) {
    this.x = x;
    this.y = y;
    this.ox = x;
    this.oy = y;
    this.r = radius;
    this.invM = fixed ? 0 : 1 / mass;
    this.fixed = fixed;
    this.dead = false;
    this.kind = 'dot';
    this.spin = 0;
    this.angle = 0;
  }

  speed() {
    const dx = this.x - this.ox;
    const dy = this.y - this.oy;
    return Math.hypot(dx, dy) * 60;
  }
}

/**
 * A link between two particles. kind decides the behaviour:
 * stiff (beam/crate edge: holds its length), rope (only pulls, never pushes),
 * spring (soft, bouncy). breakAt is the strain that snaps it; 0 means unbreakable.
 */
export class Constraint {
  constructor(a, b, kind = 'stiff', breakAt = BREAK_STRAIN, solid = false) {
    this.a = a;
    this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.kind = kind;
    this.breakAt = breakAt;
    // solid links (beams, crate edges) are surfaces other particles rest and roll on.
    this.solid = solid;
    this.strain = 0;
    this.dead = false;
  }

  solve() {
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - this.rest) / dist;
    this.strain = Math.abs(diff);
    if (this.kind === 'rope' && diff < 0) return;
    const stiffness = this.kind === 'spring' ? 0.12 : 0.9;
    const w = this.a.invM + this.b.invM;
    if (w === 0) return;
    const pull = diff * stiffness;
    const ax = (dx * pull * this.a.invM) / w;
    const ay = (dy * pull * this.a.invM) / w;
    const bx = (dx * pull * this.b.invM) / w;
    const by = (dy * pull * this.b.invM) / w;
    this.a.x += ax;
    this.a.y += ay;
    this.b.x -= bx;
    this.b.y -= by;
  }
}

/** A static ground segment the particles rest and roll on. */
export class Segment {
  constructor(x0, y0, x1, y1, oneSided = false) {
    this.x0 = x0;
    this.y0 = y0;
    this.x1 = x1;
    this.y1 = y1;
    // oneSided (ground): always resolve to the upper side, so a particle gravity
    // pulled a hair below the surface is pushed back up, never through the floor.
    this.oneSided = oneSided;
  }
}

/** The simulation: particles, constraints, static segments, wind and gravity. */
export class Physics {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.segments = [];
    this.gravity = WORLD.gravity;
    this.wind = 0;
    this.broken = 0;
    this.impacts = [];
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addSegment(s) {
    this.segments.push(s);
    return s;
  }

  clear() {
    this.particles.length = 0;
    this.constraints.length = 0;
    this.segments.length = 0;
    this.broken = 0;
  }

  /** One fixed step: integrate, solve constraints, collide, snap overstretched links. */
  step(dt, onBreak, onImpact) {
    const g = this.gravity * dt * dt;
    const w = this.wind * dt * dt;
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const vx = (p.x - p.ox) * WORLD.damping;
      const vy = (p.y - p.oy) * WORLD.damping;
      p.ox = p.x;
      p.oy = p.y;
      const lift = p.kind === 'balloon' ? -1.7 : 1;
      p.x += vx + w;
      p.y += vy + g * lift;
      if (p.kind === 'wheel') p.angle += vx * 0.02;
    }
    for (let i = 0; i < WORLD.iterations; i += 1) {
      for (const c of this.constraints) {
        if (!c.dead) c.solve();
      }
      this.collide(onImpact);
    }
    for (const c of this.constraints) {
      if (c.dead || c.breakAt <= 0) continue;
      if (c.strain > c.breakAt) {
        c.dead = true;
        this.broken += 1;
        if (onBreak) onBreak((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2);
      }
    }
    this.particles = this.particles.filter((p) => !p.dead);
    this.constraints = this.constraints.filter((c) => !c.dead);
  }

  /** Solid surfaces this step: every live beam and crate edge, as a line segment. */
  solidSegments() {
    const out = [];
    for (const c of this.constraints) {
      if (c.dead || !c.solid) continue;
      out.push({ x0: c.a.x, y0: c.a.y, x1: c.b.x, y1: c.b.y, a: c.a, b: c.b });
    }
    return out;
  }

  /** Circle-vs-circle, circle-vs-segment and world-bounds collisions. */
  collide(onImpact) {
    const ps = this.particles;
    const solids = this.solidSegments();
    for (let i = 0; i < ps.length; i += 1) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j += 1) {
        const b = ps[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (min - d) / d;
        const w = a.invM + b.invM;
        if (w === 0) continue;
        const push = overlap * 0.5;
        a.x -= dx * push * (a.invM / w) * 2 * 0.5;
        a.y -= dy * push * (a.invM / w) * 2 * 0.5;
        b.x += dx * push * (b.invM / w) * 2 * 0.5;
        b.y += dy * push * (b.invM / w) * 2 * 0.5;
        // Friction: damp the relative tangential motion so crates stack instead of
        // sliding off each other and balls settle on flat tops. Wheels roll free:
        // a wheel must not lose its roll to every beam joint it crosses.
        const rvx = (b.x - b.ox) - (a.x - a.ox);
        const rvy = (b.y - b.oy) - (a.y - a.oy);
        const tx = -dy / d;
        const ty = dx / d;
        const vt = rvx * tx + rvy * ty;
        const jf = vt * (a.kind === 'wheel' || b.kind === 'wheel' ? 0.05 : 0.35);
        a.ox -= tx * jf * (a.invM / w);
        a.oy -= ty * jf * (a.invM / w);
        b.ox += tx * jf * (b.invM / w);
        b.oy += ty * jf * (b.invM / w);
        const closing = Math.abs((b.x - b.ox - (a.x - a.ox)) * dx / d + (b.y - b.oy - (a.y - a.oy)) * dy / d) * 60;
        if (closing > 260 && onImpact) onImpact((a.x + b.x) / 2, (a.y + b.y) / 2, closing);
      }
      // Walls and ceiling.
      if (a.x < a.r) a.x = a.r;
      if (a.x > WORLD.width - a.r) a.x = WORLD.width - a.r;
      if (a.y < a.r) a.y = a.r;
      if (a.y > WORLD.height + 80) a.dead = true;
      // Static segments (ground, ledges).
      for (const s of this.segments) {
        collideSegment(a, s, onImpact);
      }
      // Solid beams and crate edges: a wheel rolls on a bridge deck, a ball rests
      // on a beam. A particle never collides with a segment it ends.
      for (const s of solids) {
        if (a === s.a || a === s.b) continue;
        collideSegment(a, s, onImpact);
      }
    }
  }
}

/** Push a particle out of a static segment; a hard landing counts as an impact. */
export function collideSegment(p, s, onImpact) {
  const dx = s.x1 - s.x0;
  const dy = s.y1 - s.y0;
  const len2 = dx * dx + dy * dy || 1;
  const len = Math.sqrt(len2);
  let t = ((p.x - s.x0) * dx + (p.y - s.y0) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x0 + dx * t;
  const cy = s.y0 + dy * t;
  let px = p.x - cx;
  let py = p.y - cy;
  const d = Math.hypot(px, py);
  if (d >= p.r) return;
  const before = p.speed();
  // Up-facing normal: for a left-to-right segment this points up.
  let nx = dy / len;
  let ny = -dx / len;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  let ux;
  let uy;
  let pushAmount;
  if (s.oneSided) {
    // Ground: always resolve to the upper side. Gravity pulls a resting particle
    // a hair below the surface line each step; pushing it "away" from the line
    // would shove it further down through the floor instead of back up onto it.
    const sd = px * nx + py * ny;
    if (sd <= -p.r) return;
    ux = nx;
    uy = ny;
    pushAmount = p.r - sd;
  } else {
    if (d === 0) {
      ux = nx;
      uy = ny;
    } else {
      ux = px / d;
      uy = py / d;
    }
    pushAmount = p.r - d;
  }
  p.x += ux * pushAmount;
  p.y += uy * pushAmount;
  // Keep the push from inventing velocity (verlet: moving the particle without
  // moving its previous position looks like a bounce), then kill the part of
  // the velocity that runs into the surface — balls keep a little bounce.
  p.ox += ux * pushAmount;
  p.oy += uy * pushAmount;
  const vn = (p.x - p.ox) * ux + (p.y - p.oy) * uy;
  if (vn < 0) {
    const restitution = p.kind === 'ball' ? 0.45 : p.kind === 'wheel' ? 0.25 : 0;
    p.ox += ux * vn * (1 + restitution);
    p.oy += uy * vn * (1 + restitution);
  }
  // Ground friction for everything but wheels, so crates and beams sit still
  // instead of creeping; wheels keep rolling freely.
  if (p.kind !== 'wheel') {
    const tx = -uy;
    const ty = ux;
    const vt = (p.x - p.ox) * tx + (p.y - p.oy) * ty;
    p.ox += tx * vt * 0.4;
    p.oy += ty * vt * 0.4;
  }
  if (p.kind === 'wheel') p.angle += ux * pushAmount * 0.03;
  if (before > 260 && onImpact) onImpact(p.x, p.y - p.r, before);
}
