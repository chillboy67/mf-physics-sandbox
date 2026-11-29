// Input: mouse and keyboard for the sandbox. Tools are drag-to-place (beam, rope, spring),
// click-to-place (crate, ball, wheel, bomb, balloon, anchor), grab-to-drag a live particle,
// and click-to-erase. Number keys switch tools; Space pauses; G toggles slow motion.
import { playPlace } from './audio.js';

export class Input {
  constructor(canvas, world, onToolChange) {
    this.canvas = canvas;
    this.world = world;
    this.onToolChange = onToolChange;
    this.tool = 'beam';
    this.down = false;
    this.startX = 0;
    this.startY = 0;
    this.x = 0;
    this.y = 0;
    this.ghost = null;
    this.grabbed = null;
    this.grabOffsetX = 0;
    this.grabOffsetY = 0;
    this.bombArmed = null;
    this.bind();
  }

  setTool(tool) {
    this.tool = tool;
    this.ghost = null;
    this.grabbed = null;
    if (this.onToolChange) this.onToolChange(tool);
  }

  pos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  bind() {
    this.canvas.addEventListener('mousedown', (e) => this.onDown(e));
    window.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  onDown(e) {
    const p = this.pos(e);
    this.down = true;
    this.startX = p.x;
    this.startY = p.y;
    this.x = p.x;
    this.y = p.y;
    const tool = this.tool;
    if (tool === 'grab') {
      const part = this.world.particleNear(p.x, p.y, 34);
      if (part) {
        this.grabbed = part;
        this.grabOffsetX = part.x - p.x;
        this.grabOffsetY = part.y - p.y;
      }
      return;
    }
    if (tool === 'erase') {
      this.world.eraseAt(p.x, p.y);
      return;
    }
    if (tool === 'bomb') {
      const near = this.world.partNear(p.x, p.y, 46);
      if (near && near.kind === 'bomb') {
        const c = near.centre();
        this.world.removePart(near);
        this.world.explode(c.x, c.y);
        return;
      }
      const placed = this.world.place('bomb', p.x, p.y);
      if (placed) playPlace();
      return;
    }
    if (tool === 'beam' || tool === 'rope' || tool === 'spring') {
      this.ghost = { kind: tool, x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      return;
    }
    const placed = this.world.place(tool, p.x, p.y);
    if (placed) playPlace();
  }

  onMove(e) {
    const p = this.pos(e);
    this.x = p.x;
    this.y = p.y;
    if (this.grabbed) {
      const targetX = p.x + this.grabOffsetX;
      const targetY = p.y + this.grabOffsetY;
      // Drag with a stiff spring so heavy parts feel heavy.
      this.grabbed.x += (targetX - this.grabbed.x) * 0.45;
      this.grabbed.y += (targetY - this.grabbed.y) * 0.45;
      this.grabbed.ox = this.grabbed.x;
      this.grabbed.oy = this.grabbed.y;
      return;
    }
    if (this.down && this.ghost) {
      this.ghost.x1 = p.x;
      this.ghost.y1 = p.y;
    }
  }

  onUp(e) {
    const p = this.pos(e);
    if (this.ghost && this.down) {
      const placed = this.world.place(this.ghost.kind, this.ghost.x0, this.ghost.y0, p.x, p.y);
      if (placed) playPlace();
    }
    this.down = false;
    this.ghost = null;
    this.grabbed = null;
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const keyMap = {
      1: 'grab', 2: 'beam', 3: 'box', 4: 'ball', 5: 'wheel',
      6: 'rope', 7: 'spring', 8: 'bomb', 9: 'balloon', 0: 'anchor',
    };
    if (keyMap[e.key]) {
      this.setTool(keyMap[e.key]);
      return;
    }
    if (e.key === 'x' || e.key === 'X') {
      this.setTool('erase');
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      this.world.paused = !this.world.paused;
      return;
    }
    if (e.key === 'g' || e.key === 'G') {
      this.world.slowmo = !this.world.slowmo;
      return;
    }
    if (e.key === 'c' || e.key === 'C') {
      this.world.setChallenge(this.world.challengeId);
    }
  }
}
