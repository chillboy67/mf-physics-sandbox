// Tumbleworks — the Verlet physics yard.
// Every solid thing is a dot (a point with mass and a radius); dots are
// joined by ties (beams, ropes, springs). Each step integrates the dots
// with Verlet, relaxes the ties, then resolves circle collisions and the
// floor. Ties snap when stretched past their limit, bombs go off, and
// slow dots are put to sleep so a settled tower never jitters.

import { makeRng } from './rng.js';

export const WORLD_W = 1280;
export const WORLD_H = 800;
export const FLOOR_Y = 720;
export const STEP = 1 / 60;

const TIE_BREAK = { beam: 0.32, rope: 0.55, spring: 0.95, strut: Infinity };
const TIE_STIFF = { beam: 1.0, rope: 1.0, spring: 0.4, strut: 1.0 };
const GROUND_GRIP = { ball: 0.985, wheel: 0.996, crate: 0.82, beam: 0.86, default: 0.9 };

let nextDotId = 1;

export class Dot {
  constructor(x, y, r, kind, color) {
    this.id = nextDotId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.r = r;
    this.kind = kind;
    this.color = color;
    this.pinned = false;
    this.invM = 1;
    this.lift = 0;
    this.fuse = -1;
    this.dead = false;
    this.touching = false;
    this.spin = 0;
  }
  push(dx, dy) {
    // Add a velocity in px/s by shifting the previous position.
    this.px -= dx * STEP;
    this.py -= dy * STEP;
  }
  speed() {
    const vx = (this.x - this.px) / STEP;
    const vy = (this.y - this.py) / STEP;
    return Math.hypot(vx, vy);
  }
}

export class Tie {
  constructor(a, b, kind) {
    this.a = a;
    this.b = b;
    this.kind = kind;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.broken = false;
    this.strain = 0;
  }
}

export class Spark {
  constructor(x, y, vx, vy, life, color, size) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.max = life;
    this.color = color;
    this.size = size;
  }
}

export class Yard {
  constructor(seed) {
    this.dots = [];
    this.ties = [];
    this.groups = [];
    this.sparks = [];
    this.events = [];
    this.rng = makeRng(seed || 7);
    this.gravityScale = 1;
    this.wind = 0;
    this.time = 0;
    this.snapped = 0;
    this.booms = 0;
    this.grabDot = null;
    this.grabX = 0;
    this.grabY = 0;
    // Floor height at a given x; replaced by bridge mode to cut a pit.
    this.floorAt = () => FLOOR_Y;
  }

  addDot(x, y, r, kind, color) {
    const d = new Dot(x, y, r, kind, color);
    this.dots.push(d);
    return d;
  }

  addTie(a, b, kind) {
    const t = new Tie(a, b, kind);
    this.ties.push(t);
    return t;
  }

  nearestDot(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const d of this.dots) {
      if (d.dead) continue;
      const dd = Math.hypot(d.x - x, d.y - y);
      if (dd < bestD) {
        bestD = dd;
        best = d;
      }
    }
    return best;
  }

  eraseNear(x, y, radius) {
    let removed = 0;
    for (const d of this.dots) {
      if (!d.dead && Math.hypot(d.x - x, d.y - y) < radius + d.r) {
        d.dead = true;
        removed++;
      }
    }
    for (const t of this.ties) {
      if (t.a.dead || t.b.dead) t.broken = true;
    }
    this.groups = this.groups.filter((g) => g.dots.some((d) => !d.dead));
    return removed;
  }

  burst(x, y, count, color, power) {
    for (let i = 0; i < count; i++) {
      const ang = this.rng() * Math.PI * 2;
      const sp = power * (0.35 + this.rng() * 0.65);
      this.sparks.push(
        new Spark(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp - 120, 0.5 + this.rng() * 0.5, color, 2 + this.rng() * 3),
      );
    }
  }

  explode(bomb) {
    bomb.dead = true;
    this.booms++;
    const R = 280;
    const POWER = 780;
    for (const d of this.dots) {
      if (d.dead || d === bomb) continue;
      const dx = d.x - bomb.x;
      const dy = d.y - bomb.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < R) {
        const fall = 1 - dist / R;
        const kick = POWER * (0.35 + 0.65 * fall) * (d.invM || 1);
        d.push((dx / dist) * kick, (dy / dist) * kick - 160 * fall);
      }
    }
    for (const t of this.ties) {
      if (t.broken) continue;
      const mx = (t.a.x + t.b.x) / 2;
      const my = (t.a.y + t.b.y) / 2;
      if (Math.hypot(mx - bomb.x, my - bomb.y) < 210 && TIE_BREAK[t.kind] !== Infinity) {
        t.broken = true;
        this.snapped++;
      }
    }
    this.burst(bomb.x, bomb.y, 34, '#ffb020', 420);
    this.burst(bomb.x, bomb.y, 18, '#ff5a2a', 300);
    this.burst(bomb.x, bomb.y, 12, '#5a5a66', 160);
    this.events.push({ type: 'boom', x: bomb.x, y: bomb.y });
  }

  step() {
    this.time += STEP;
    const g = 980 * this.gravityScale;
    const windAcc = this.wind * 2.2;
    for (const d of this.dots) {
      if (d.dead || d.pinned) continue;
      let vx = (d.x - d.px) * 0.999;
      let vy = (d.y - d.py) * 0.999;
      d.px = d.x;
      d.py = d.y;
      d.x += vx + windAcc * STEP * STEP;
      d.y += vy + (g - d.lift) * STEP * STEP;
      if (d.fuse > 0) {
        d.fuse -= STEP;
        if (d.fuse <= 0) this.explode(d);
      }
    }

    if (this.grabDot && !this.grabDot.dead) {
      const d = this.grabDot;
      d.x += (this.grabX - d.x) * 0.4;
      d.y += (this.grabY - d.y) * 0.4;
      d.px = d.x;
      d.py = d.y;
    }

    for (let iter = 0; iter < 8; iter++) {
      for (const t of this.ties) {
        if (t.broken || t.a.dead || t.b.dead) continue;
        const a = t.a;
        const b = t.b;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        if (t.kind === 'rope' && dist <= t.rest) continue;
        const strain = (dist - t.rest) / t.rest;
        t.strain = Math.max(t.strain * 0.9, Math.abs(strain));
        if (Math.abs(strain) > TIE_BREAK[t.kind]) {
          t.broken = true;
          this.snapped++;
          this.events.push({ type: 'snap', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          continue;
        }
        const k = TIE_STIFF[t.kind];
        const diff = ((dist - t.rest) / dist) * 0.5 * k;
        const w1 = a.pinned ? 0 : a.invM;
        const w2 = b.pinned ? 0 : b.invM;
        const sum = w1 + w2;
        if (sum === 0) continue;
        dx *= diff;
        dy *= diff;
        a.x += (dx * w1) / sum;
        a.y += (dy * w1) / sum;
        b.x -= (dx * w2) / sum;
        b.y -= (dy * w2) / sum;
      }
    }

    const dots = this.dots;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        if (a.dead) continue;
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          if (b.dead) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const dist = Math.sqrt(d2);
          const overlap = (min - dist) / dist;
          const w1 = a.pinned ? 0 : a.invM;
          const w2 = b.pinned ? 0 : b.invM;
          const sum = w1 + w2;
          if (sum === 0) continue;
          // Cap one pass's push: nearly coincident dots (a fresh stack)
          // would otherwise explode apart instead of settling gently.
          const cap = 3 / dist;
          const pushScale = Math.min(overlap * 0.5, cap);
          let pushX = dx * pushScale;
          const pushY = dy * pushScale;
          // A crate stacked square on a crate rests on a point, and a
          // point's normal tilts with any offset, so a hair of lean would
          // push the upper crate sideways until it slides off. For a
          // mostly vertical crate-on-crate contact, support straight up.
          const stacking = a.kind === 'crate' && b.kind === 'crate' && Math.abs(dy) > Math.abs(dx);
          if (stacking) pushX = 0;
          a.x -= (pushX * w1) / sum;
          a.y -= (pushY * w1) / sum;
          b.x += (pushX * w2) / sum;
          b.y += (pushY * w2) / sum;
          // Tangential friction: bleed off the relative sliding speed so
          // a crate stacked on crates stays put instead of skating off.
          // Wheels and balls roll, so they keep their slide.
          const rolls = a.kind === 'wheel' || a.kind === 'ball' || b.kind === 'wheel' || b.kind === 'ball';
          if (!rolls) {
            const nx = dx / dist;
            const ny = dy / dist;
            const tx = -ny;
            const ty = nx;
            const rvx = (a.x - a.px) / STEP - (b.x - b.px) / STEP;
            const rvy = (a.y - a.py) / STEP - (b.y - b.py) / STEP;
            const vt = rvx * tx + rvy * ty;
            const damp = vt * 0.35 * STEP;
            a.px += (tx * damp * w1) / sum;
            a.py += (ty * damp * w1) / sum;
            b.px -= (tx * damp * w2) / sum;
            b.py -= (ty * damp * w2) / sum;
          }
          a.touching = true;
          b.touching = true;
        }
      }
    }

    for (const d of this.dots) {
      if (d.dead || d.pinned) continue;
      const floor = this.floorAt(d.x);
      if (d.y + d.r > floor) {
        const impact = Math.abs((d.y - d.py) / STEP);
        if (d.kind === 'bomb' && impact > 520 && d.fuse > 0.2) d.fuse = 0.05;
        d.y = floor - d.r;
        const grip = GROUND_GRIP[d.kind] || GROUND_GRIP.default;
        const vx = (d.x - d.px) * grip;
        d.px = d.x - vx;
        if (Math.abs((d.y - d.py) / STEP) < 26) d.py = d.y;
        d.touching = true;
        if (impact > 340) this.events.push({ type: 'thud', x: d.x, y: d.y, hard: impact });
      }
      if (d.x - d.r < 0) {
        d.x = d.r;
        d.px = d.x;
      } else if (d.x + d.r > WORLD_W) {
        d.x = WORLD_W - d.r;
        d.px = d.x;
      }
      if (d.y - d.r < 0) {
        d.y = d.r;
        d.py = d.y;
      }
      if (d.y > WORLD_H + 80) d.dead = true;
      // Put a slow, supported dot to sleep so settled builds never jitter.
      if (d.touching) {
        const vx = (d.x - d.px) / STEP;
        const vy = (d.y - d.py) / STEP;
        if (vx * vx + vy * vy < 0.25) {
          d.px = d.x;
          d.py = d.y;
        }
      }
      d.touching = false;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= STEP;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy += 500 * STEP;
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
    }
    this.dots = this.dots.filter((d) => !d.dead);
    this.ties = this.ties.filter((t) => !t.broken && !t.a.dead && !t.b.dead);
  }
}
