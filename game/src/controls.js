// Tumbleworks — mouse and keyboard controls.
// Pointer down starts a gesture per tool (drag a beam, drop a crate,
// grab a dot, paint-erase), pointer move updates the ghost preview,
// pointer up finishes it. Keys 1-0/- pick tools, Space pauses,
// S slows time, C clears, R restarts the challenge.

import { spawnBeam, spawnRope, spawnSpring, toolById, TOOLS } from './catalog.js';
import { placePart } from './catalog.js';

const TOOLS_BY_KEY = {};
for (const t of TOOLS) TOOLS_BY_KEY[t.key] = t.id;

export class Controls {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.tool = 'grab';
    this.down = false;
    this.startX = 0;
    this.startY = 0;
    this.x = 0;
    this.y = 0;
    this.springFrom = null;
    this.erasing = false;

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 800,
    };
  }

  setTool(id) {
    this.tool = id;
    this.springFrom = null;
    this.hooks.onTool(id);
  }

  onDown(e) {
    const p = this.toWorld(e);
    this.down = true;
    this.startX = p.x;
    this.startY = p.y;
    this.x = p.x;
    this.y = p.y;
    this.hooks.onGesture();
    const yard = this.hooks.yard();
    if (this.tool === 'grab') {
      const d = yard.nearestDot(p.x, p.y, 46);
      if (d && !d.pinned) {
        yard.grabDot = d;
        yard.grabX = p.x;
        yard.grabY = p.y;
      }
    } else if (this.tool === 'erase') {
      this.erasing = true;
      yard.eraseNear(p.x, p.y, 34);
    } else if (this.tool === 'spring') {
      if (!this.springFrom) {
        this.springFrom = { x: p.x, y: p.y };
      } else {
        if (spawnSpring(yard, this.springFrom.x, this.springFrom.y, p.x, p.y)) {
          this.hooks.onPlaced('spring');
        }
        this.springFrom = null;
      }
    } else if (['crate', 'ball', 'wheel', 'bomb', 'balloon', 'anchor'].includes(this.tool)) {
      const anchorDot = this.tool === 'balloon' ? yard.nearestDot(p.x, p.y + 120, 90) : null;
      const made = placePart(yard, this.tool, p.x, p.y, { anchorDot });
      if (made) this.hooks.onPlaced(this.tool);
    }
  }

  onMove(e) {
    const p = this.toWorld(e);
    this.x = p.x;
    this.y = p.y;
    const yard = this.hooks.yard();
    if (yard.grabDot) {
      yard.grabX = p.x;
      yard.grabY = p.y;
    }
    if (this.down && this.erasing) yard.eraseNear(p.x, p.y, 34);
  }

  onUp(e) {
    const p = this.toWorld(e);
    const yard = this.hooks.yard();
    if (this.down && this.tool === 'beam') {
      const moved = Math.hypot(p.x - this.startX, p.y - this.startY);
      if (moved > 14) {
        if (spawnBeam(yard, this.startX, this.startY, p.x, p.y)) this.hooks.onPlaced('beam');
      } else if (spawnBeam(yard, p.x, p.y - 46, p.x, p.y + 46)) {
        this.hooks.onPlaced('beam');
      }
    }
    if (this.down && this.tool === 'rope') {
      const moved = Math.hypot(p.x - this.startX, p.y - this.startY);
      if (moved > 20) {
        spawnRope(yard, this.startX, this.startY, p.x, p.y);
        this.hooks.onPlaced('rope');
      }
    }
    yard.grabDot = null;
    this.down = false;
    this.erasing = false;
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const tool = TOOLS_BY_KEY[e.key];
    if (tool) {
      this.setTool(tool);
      e.preventDefault();
      return;
    }
    if (e.key === ' ') {
      this.hooks.onPause();
      e.preventDefault();
    } else if (e.key === 's' || e.key === 'S') {
      this.hooks.onSlow();
    } else if (e.key === 'c' || e.key === 'C') {
      this.hooks.onClear();
    } else if (e.key === 'r' || e.key === 'R') {
      this.hooks.onRestart();
    }
  }

  ghost() {
    if (this.tool === 'beam' && this.down) {
      return { shape: 'line', x1: this.startX, y1: this.startY, x2: this.x, y2: this.y, color: '#c98f4e' };
    }
    if (this.tool === 'rope' && this.down) {
      return { shape: 'line', x1: this.startX, y1: this.startY, x2: this.x, y2: this.y, color: '#b08968' };
    }
    if (this.tool === 'spring' && this.springFrom) {
      return { shape: 'line', x1: this.springFrom.x, y1: this.springFrom.y, x2: this.x, y2: this.y, color: '#7fb069' };
    }
    const shapeFor = { crate: ['crate', 23], ball: ['circle', 18], wheel: ['circle', 24], bomb: ['circle', 15], balloon: ['circle', 26], anchor: ['circle', 8] };
    const spec = shapeFor[this.tool];
    if (spec && !this.down) {
      const tool = toolById(this.tool);
      return { shape: spec[0], x: this.x, y: this.y, r: spec[1], color: tool.color };
    }
    return null;
  }
}
