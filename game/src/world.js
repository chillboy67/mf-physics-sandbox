// GameWorld: the sandbox state around the physics engine — parts, challenges, goals,
// explosions, sparks, confetti and the score. The physics does the falling; this file
// decides what counts as winning and what blows up.
import { WORLD, CHALLENGES } from './config.js';
import { Physics, Particle, Segment } from './physics.js';
import {
  makeBeam,
  makeBeamJoints,
  makeRopeJoints,
  makeSpringJoints,
  makeBox,
  makeBall,
  makeWheel,
  makeRope,
  makeSpring,
  makeBomb,
  makeBalloon,
  makeAnchor,
} from './parts.js';
import { playBoom, playCrack, playThud, playWin } from './audio.js';

export const GOAL_NONE = 0;
export const GOAL_WON = 1;

/** A short-lived visual speck: spark, smoke puff, or confetti piece. */
export class Speck {
  constructor(x, y, vx, vy, life, color, size, gravity = 300) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.color = color;
    this.size = size;
    this.gravity = gravity;
    this.spin = Math.random() * 6.28;
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += this.gravity * dt;
    this.life -= dt;
    this.spin += dt * 5;
  }
}

const MAKERS = {
  beam: (ph, x0, y0, x1, y1) => makeBeam(ph, x0, y0, x1, y1),
  box: (ph, x) => makeBox(ph, x, 0, 46),
  ball: (ph, x, y) => makeBall(ph, x, y),
  wheel: (ph, x, y) => makeWheel(ph, x, y),
  rope: (ph, x0, y0, x1, y1) => makeRope(ph, x0, y0, x1, y1),
  spring: (ph, x0, y0, x1, y1) => makeSpring(ph, x0, y0, x1, y1),
  bomb: (ph, x, y) => makeBomb(ph, x, y),
  balloon: (ph, x, y) => makeBalloon(ph, x, y),
  anchor: (ph, x, y) => makeAnchor(ph, x, y),
};

export class GameWorld {
  constructor() {
    this.physics = new Physics();
    this.parts = [];
    this.specks = [];
    this.challengeId = 'free';
    this.challenge = CHALLENGES[0];
    this.score = 0;
    this.placed = 0;
    this.snapped = 0;
    this.bombsUsed = 0;
    this.goalState = GOAL_NONE;
    this.goalText = '';
    this.paused = false;
    this.slowmo = false;
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.wonAt = 0;
    this.buildGround();
  }

  /** Ground segments for the current challenge (a gap leaves a hole to bridge). */
  buildGround() {
    this.physics.segments.length = 0;
    const gap = this.challenge.gap;
    if (gap) {
      this.physics.segments.push(new Segment(0, WORLD.groundY, gap.x0, WORLD.groundY, true));
      this.physics.segments.push(new Segment(gap.x1, WORLD.groundY, WORLD.width, WORLD.groundY, true));
    } else {
      this.physics.segments.push(new Segment(0, WORLD.groundY, WORLD.width, WORLD.groundY, true));
    }
  }

  clearAll() {
    this.physics.clear();
    this.parts.length = 0;
    this.specks.length = 0;
    this.score = 0;
    this.placed = 0;
    this.snapped = 0;
    this.bombsUsed = 0;
    this.goalState = GOAL_NONE;
    this.goalText = '';
    this.shake = 0;
    this.flash = 0;
  }

  setChallenge(id) {
    const found = CHALLENGES.find((c) => c.id === id) || CHALLENGES[0];
    this.challengeId = found.id;
    this.challenge = found;
    this.clearAll();
    this.buildGround();
    if (found.tower) this.buildKnockdownTower(found.tower);
    this.goalState = GOAL_NONE;
    this.goalText = '';
  }

  /** The knockdown tower: stacked crates with a golden crown crate on top. */
  buildKnockdownTower(spec) {
    const size = 46;
    let count = 0;
    for (let floor = 0; floor < spec.floors; floor += 1) {
      const y = spec.baseY - size / 2 - floor * size;
      const n = floor === 0 ? 3 : 2;
      for (let i = 0; i < n; i += 1) {
        const x = spec.x + (i - (n - 1) / 2) * (size + 2);
        const box = makeBox(this.physics, x, y, size);
        box.kind = floor === spec.floors - 1 ? 'crown' : 'box';
        this.parts.push(box);
        count += 1;
      }
    }
    const crown = makeBall(this.physics, spec.x, spec.baseY - size / 2 - spec.floors * size - 20, 16);
    crown.kind = 'crownball';
    this.parts.push(crown);
    this.placed += count + 1;
  }

  /**
   * A joint is a live particle a new beam, rope or spring can snap onto, so parts
   * built end-to-end share a joint and hold together instead of falling as a pile
   * of loose sticks. Anchors and box corners count as joints too.
   */
  jointAt(x, y, radius = 18) {
    let best = null;
    let bestD = radius;
    for (const p of this.physics.particles) {
      if (p.dead) continue;
      if (!['beam', 'box', 'rope', 'spring', 'anchor'].includes(p.kind)) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** Find or make the joint particle at a point (for drag-to-place tools). */
  jointOrNew(x, y, kind) {
    const found = this.jointAt(x, y);
    if (found) return found;
    const p = new Particle(x, y, 4, 2, false);
    p.kind = kind;
    return this.physics.addParticle(p);
  }

  /** Remove a part, keeping any joint particle another part still uses. */
  removePart(part) {
    for (const c of part.constraints) c.dead = true;
    for (const p of part.particles) {
      const stillUsed = this.parts.some(
        (other) =>
          other !== part &&
          other.constraints.some((cc) => !cc.dead && (cc.a === p || cc.b === p)),
      );
      if (!stillUsed) p.dead = true;
    }
    this.parts = this.parts.filter((pt) => pt !== part);
  }

  /** Place a part; drag tools pass two points, click tools pass one. */
  place(kind, x0, y0, x1, y1) {
    if (kind === 'beam' || kind === 'rope' || kind === 'spring') {
      if (Math.hypot(x1 - x0, y1 - y0) < 18) return null;
      const a = this.jointOrNew(x0, y0, kind);
      const b = this.jointOrNew(x1, y1, kind);
      if (a === b) return null;
      const maker = kind === 'beam' ? makeBeamJoints : kind === 'rope' ? makeRopeJoints : makeSpringJoints;
      const part = maker(this.physics, a, b);
      this.parts.push(part);
      this.placed += 1;
      this.score += 5;
      return part;
    }
    const maker = MAKERS[kind];
    if (!maker) return null;
    let part;
    if (kind === 'box') {
      part = makeBox(this.physics, x0, y0 - 23, 46);
    } else {
      part = maker(this.physics, x0, y0);
    }
    this.parts.push(part);
    this.placed += 1;
    this.score += 5;
    return part;
  }

  /** The nearest part whose centre is within radius of a point. */
  partNear(x, y, radius = 34) {
    let best = null;
    let bestD = radius;
    for (const part of this.parts) {
      const c = part.centre();
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
    return best;
  }

  /** The nearest live particle within radius of a point (for grabbing). */
  particleNear(x, y, radius = 30) {
    let best = null;
    let bestD = radius;
    for (const p of this.physics.particles) {
      if (p.fixed || p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  eraseAt(x, y) {
    const part = this.partNear(x, y, 40);
    if (!part) return false;
    this.removePart(part);
    this.burst(x, y, '#9aa5b1', 10, 120);
    return true;
  }

  /** Detonate a bomb: radial impulse, snapped links nearby, flash, shake and smoke. */
  explode(x, y, power = 520) {
    this.flash = 1;
    this.shake = 14;
    this.bombsUsed += 1;
    playBoom();
    this.burst(x, y, '#ffb703', 26, 420);
    this.burst(x, y, '#ff6b35', 18, 300);
    this.burst(x, y, '#6c757d', 12, 160);
    for (const p of this.physics.particles) {
      if (p.fixed || p.dead) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 260) continue;
      const force = (1 - d / 260) * power;
      p.x += (dx / d) * force * 0.016;
      p.y += (dy / d) * force * 0.016 - force * 0.008;
    }
    for (const c of this.physics.constraints) {
      if (c.dead) continue;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < 150) {
        c.dead = true;
        this.snapped += 1;
      }
    }
    this.score += 10;
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.specks.push(
        new Speck(x, y, Math.cos(a) * v, Math.sin(a) * v - 60, 0.4 + Math.random() * 0.5, color, 2 + Math.random() * 4),
      );
    }
  }

  confetti(x, y) {
    const colors = ['#ffd23f', '#ff5d8f', '#3fa7d6', '#58a34a', '#e4572e'];
    for (let i = 0; i < 90; i += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 260 + Math.random() * 320;
      const s = new Speck(x, y, Math.cos(a) * v, Math.sin(a) * v, 1.2 + Math.random(), colors[i % colors.length], 4 + Math.random() * 4, 500);
      this.specks.push(s);
    }
  }

  win(text) {
    if (this.goalState === GOAL_WON) return;
    this.goalState = GOAL_WON;
    this.goalText = text;
    this.score += 500;
    this.wonAt = this.time;
    playWin();
    this.confetti(WORLD.width / 2, 300);
  }

  /** Check the current challenge's goal after each step. */
  checkGoals() {
    if (this.goalState === GOAL_WON) return;
    const c = this.challenge;
    if (c.star) {
      for (const p of this.physics.particles) {
        if (!p.dead && Math.hypot(p.x - c.star.x, p.y - c.star.y) < c.star.r + p.r) {
          this.win('STAR REACHED! Your tower touched the sky.');
          return;
        }
      }
    }
    if (c.gap) {
      for (const p of this.physics.particles) {
        if (!p.dead && p.kind === 'wheel' && p.x > c.gap.x1 + 20 && p.y > WORLD.groundY - 60) {
          this.win('BRIDGE CROSSED! The wheel made it to the far side.');
          return;
        }
      }
    }
    if (c.tower) {
      const crowns = this.parts.filter((part) => part.kind === 'crown' || part.kind === 'crownball');
      for (const crown of crowns) {
        const ctr = crown.centre();
        // Toppled means it fell to the ground (or onto the rubble) or was flung
        // well clear of the tower's footprint. The crown starts ~200 px up.
        if (ctr.y > WORLD.groundY - 90 || Math.abs(ctr.x - c.tower.x) > 150) {
          this.win('CROWN TOPPLED! The tower came crashing down.');
          return;
        }
      }
    }
  }

  step(dt) {
    if (this.paused) return;
    const scaled = this.slowmo ? dt * 0.35 : dt;
    this.time += scaled;
    this.physics.step(
      scaled,
      (x, y) => {
        this.snapped += 1;
        this.score = Math.max(0, this.score - 2);
        playCrack();
        this.burst(x, y, '#d9a45f', 6, 140);
      },
      (x, y, speed) => {
        playThud(speed);
        if (speed > 500) this.burst(x, y, '#ffffff', 4, 100);
      },
    );
    for (const s of this.specks) s.step(scaled);
    this.specks = this.specks.filter((s) => s.life > 0);
    this.shake = Math.max(0, this.shake - scaled * 30);
    this.flash = Math.max(0, this.flash - scaled * 2.2);
    this.checkGoals();
  }
}
