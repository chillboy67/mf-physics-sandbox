// Tumbleworks — the app: boot, loop, toolbar, HUD and screenshots.
// Live play runs on requestAnimationFrame with a fixed-step accumulator.
// A ?shot=cover|bridge|collapse|star URL instead builds one staged scene,
// settles it with a fixed number of steps, renders once and raises a
// ready flag for the screenshot driver.

import { Yard, STEP, FLOOR_Y } from './engine.js';
import { CHALLENGES, GAP, SCENES, STAR, floorFor, starterFor, tallyScore } from './stage.js';
import { TOOLS, toolById } from './catalog.js';
import { Painter } from './draw.js';
import { SoundBank } from './sound.js';
import { Controls } from './controls.js';

const GOAL_BONUS = { free: 0, star: 500, bridge: 300, knockdown: 100 };

function readQuery() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || '',
    seed: parseInt(q.get('seed') || '7', 10) || 7,
    mode: q.get('mode') || 'free',
  };
}

class Game {
  constructor() {
    const q = readQuery();
    this.query = q;
    this.canvas = document.getElementById('stage');
    this.ctx = this.canvas.getContext('2d');
    this.painter = new Painter();
    this.sounds = new SoundBank();
    this.mode = q.shot ? this.modeForShot(q.shot) : q.mode;
    this.yard = this.freshYard();
    this.stats = { placed: 0, toppled: 0, snapped: 0, goalDone: false, goalBonus: GOAL_BONUS[this.mode] || 0 };
    this.score = 0;
    this.paused = false;
    this.slow = false;
    this.slowCounter = 0;
    this.banner = '';
    this.bannerUntil = 0;
    this.ready = false;
    this.wheel = null;
    this.buildToolbar();
    this.buildChallengeTabs();
    this.wirePanel();
    this.controls = new Controls(this.canvas, {
      yard: () => this.yard,
      onTool: (id) => this.markTool(id),
      onGesture: () => this.sounds.ensure(),
      onPlaced: (tool) => this.notePlaced(tool),
      onPause: () => this.togglePause(),
      onSlow: () => this.toggleSlow(),
      onClear: () => this.clearYard(),
      onRestart: () => this.restartChallenge(),
    });
    this.markTool('grab');
    this.updateHud();
  }

  modeForShot(shot) {
    if (shot === 'star') return 'star';
    if (shot === 'bridge') return 'bridge';
    if (shot === 'collapse') return 'knockdown';
    return 'free';
  }

  freshYard() {
    const yard = new Yard(this.query.seed);
    yard.floorAt = (x) => floorFor(this.mode, x);
    return yard;
  }

  restartChallenge() {
    this.yard = this.freshYard();
    this.stats = { placed: 0, toppled: 0, snapped: 0, goalDone: false, goalBonus: GOAL_BONUS[this.mode] || 0 };
    this.score = 0;
    this.banner = '';
    this.wheel = null;
    starterFor(this.yard, this.mode);
    this.updateHud();
    this.render();
  }

  setMode(mode) {
    this.mode = mode;
    this.restartChallenge();
    this.markChallengeTab();
  }

  clearYard() {
    this.yard = this.freshYard();
    this.stats.placed = 0;
    this.stats.toppled = 0;
    this.stats.snapped = 0;
    this.stats.goalDone = false;
    this.score = 0;
    this.banner = '';
    this.updateHud();
    this.render();
  }

  notePlaced(tool) {
    this.stats.placed++;
    this.sounds.place();
    this.refreshScore();
  }

  refreshScore() {
    this.score = tallyScore(this.stats);
    this.updateHud();
  }

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    bar.innerHTML = '';
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tool';
      b.dataset.tool = t.id;
      b.innerHTML = `<span class="swatch" style="background:${t.color}"></span>` +
        `<span class="tlabel">${t.label}</span><span class="tkey">${t.key}</span>`;
      b.title = t.hint;
      b.addEventListener('click', () => this.controls.setTool(t.id));
      bar.appendChild(b);
    }
  }

  markTool(id) {
    for (const b of document.querySelectorAll('#toolbar .tool')) {
      b.classList.toggle('active', b.dataset.tool === id);
    }
    const t = toolById(id);
    document.getElementById('toolHint').textContent = `${t.label} — ${t.hint}`;
  }

  buildChallengeTabs() {
    const tabs = document.getElementById('challenges');
    tabs.innerHTML = '';
    for (const c of CHALLENGES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'challenge';
      b.dataset.mode = c.id;
      b.textContent = c.name;
      b.addEventListener('click', () => this.setMode(c.id));
      tabs.appendChild(b);
    }
    this.markChallengeTab();
  }

  markChallengeTab() {
    for (const b of document.querySelectorAll('#challenges .challenge')) {
      b.classList.toggle('active', b.dataset.mode === this.mode);
    }
    const c = CHALLENGES.find((x) => x.id === this.mode) || CHALLENGES[0];
    document.getElementById('goalLine').textContent = `Goal: ${c.goal}`;
  }

  wirePanel() {
    document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
    document.getElementById('slowBtn').addEventListener('click', () => this.toggleSlow());
    document.getElementById('clearBtn').addEventListener('click', () => this.clearYard());
    document.getElementById('muteBtn').addEventListener('click', (e) => {
      this.sounds.muted = !this.sounds.muted;
      e.target.textContent = this.sounds.muted ? 'Sound: Off' : 'Sound: On';
    });
    document.getElementById('gravity').addEventListener('input', (e) => {
      this.yard.gravityScale = parseFloat(e.target.value);
      document.getElementById('gravityVal').textContent = `${this.yard.gravityScale.toFixed(1)}×`;
    });
    document.getElementById('wind').addEventListener('input', (e) => {
      this.yard.wind = parseFloat(e.target.value);
      document.getElementById('windVal').textContent = `${this.yard.wind > 0 ? '+' : ''}${this.yard.wind}`;
    });
  }

  togglePause() {
    this.paused = !this.paused;
    document.getElementById('pauseBtn').textContent = this.paused ? 'Resume' : 'Pause';
    document.getElementById('pauseBtn').classList.toggle('active', this.paused);
  }

  toggleSlow() {
    this.slow = !this.slow;
    document.getElementById('slowBtn').classList.toggle('active', this.slow);
  }

  updateHud() {
    document.getElementById('score').textContent = String(this.score);
    document.getElementById('parts').textContent = String(this.stats.placed);
    document.getElementById('toppled').textContent = String(this.stats.toppled);
  }

  checkToppled() {
    for (const g of this.yard.groups) {
      if (g.toppled || g.kind !== 'crate') continue;
      let cx = 0;
      let cy = 0;
      let n = 0;
      for (const d of g.dots) {
        if (d.dead) continue;
        cx += d.x;
        cy += d.y;
        n++;
      }
      if (n === 0) continue;
      cx /= n;
      cy /= n;
      // A crate that only dropped straight down to the floor has not
      // toppled; one shoved sideways or tipped over has.
      const dx = Math.abs(cx - g.homeX);
      const d0 = g.dots[0];
      let turn = 0;
      if (d0 && !d0.dead) {
        const now = Math.atan2(d0.y - cy, d0.x - cx);
        const was = Math.atan2(g.homeOff[0][1], g.homeOff[0][0]);
        turn = Math.abs(now - was);
        if (turn > Math.PI) turn = 2 * Math.PI - turn;
      }
      if (dx > 45 || turn > 0.6) {
        g.toppled = true;
        this.stats.toppled++;
        this.refreshScore();
      }
    }
  }

  checkGoal() {
    if (this.stats.goalDone) return;
    if (this.mode === 'star') {
      for (const d of this.yard.dots) {
        if (!d.dead && Math.hypot(d.x - STAR.x, d.y - STAR.y) < 46) {
          this.winGoal('STAR REACHED! +500', STAR.x, STAR.y);
          return;
        }
      }
    } else if (this.mode === 'bridge') {
      for (const d of this.yard.dots) {
        if (d.kind === 'wheel' && !d.dead && d.x > GAP.right + 40 && d.y < FLOOR_Y + 4) {
          this.winGoal('GAP CROSSED! +300', GAP.right + 60, FLOOR_Y - 30);
          return;
        }
      }
    } else if (this.mode === 'knockdown') {
      if (this.stats.toppled >= 10) this.winGoal('TOWER DOWN! +100', 950, 600);
    }
  }

  winGoal(text, bx, by) {
    this.stats.goalDone = true;
    this.banner = text;
    this.bannerUntil = this.yard.time + 4;
    this.sounds.chime();
    this.yard.burst(bx, by, 24, '#ffd166', 260);
    this.refreshScore();
  }

  drainEvents() {
    for (const ev of this.yard.events) {
      if (ev.type === 'boom') this.sounds.boom();
      else if (ev.type === 'snap') {
        this.sounds.snap();
        this.stats.snapped = this.yard.snapped;
        this.refreshScore();
      } else if (ev.type === 'thud') this.sounds.thud(ev.hard);
    }
    this.yard.events.length = 0;
  }

  tick() {
    if (!this.paused) {
      this.slowCounter++;
      if (!this.slow || this.slowCounter % 2 === 0) this.yard.step();
    }
    this.checkToppled();
    this.checkGoal();
    this.drainEvents();
    if (this.banner && this.yard.time > this.bannerUntil) this.banner = '';
    this.render();
  }

  render() {
    const grab = this.yard.grabDot;
    this.painter.paint(this.ctx, this.yard, {
      mode: this.mode,
      shot: this.query.shot,
      ghost: this.controls.ghost(),
      grabLine: grab ? { x1: grab.x, y1: grab.y, x2: this.yard.grabX, y2: this.yard.grabY } : null,
      banner: this.banner,
    });
  }

  runShot() {
    const scene = SCENES[this.query.shot];
    if (!scene) return false;
    const out = scene(this.yard);
    this.stats.placed = out.placed;
    for (let i = 0; i < out.steps; i++) this.yard.step();
    this.checkToppled();
    this.checkGoal();
    this.drainEvents();
    this.refreshScore();
    this.banner = '';
    this.render();
    this.ready = true;
    document.title = `Tumbleworks — ${this.query.shot} ready`;
    return true;
  }

  expose() {
    const wheel = this.yard.dots.find((d) => d.kind === 'wheel');
    window.__tumble = {
      mode: this.mode,
      shot: this.query.shot,
      score: this.score,
      placed: this.stats.placed,
      toppled: this.stats.toppled,
      snapped: this.stats.snapped,
      goal: this.stats.goalDone,
      dots: this.yard.dots.length,
      ties: this.yard.ties.length,
      wheelX: wheel ? Math.round(wheel.x) : -1,
      wheelY: wheel ? Math.round(wheel.y) : -1,
      ready: this.ready,
    };
  }

  loop() {
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      const dt = Math.min(100, now - last);
      last = now;
      acc += dt;
      while (acc >= STEP * 1000) {
        acc -= STEP * 1000;
        this.tick();
      }
      if (!this.paused) this.expose();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  start() {
    if (this.query.shot) {
      this.runShot();
      this.expose();
      return;
    }
    starterFor(this.yard, this.mode);
    this.render();
    this.loop();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.start();
});
