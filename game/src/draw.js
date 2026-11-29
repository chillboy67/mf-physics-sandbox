// Tumbleworks — the canvas renderer.
// One draw pass paints the sky, the ground, the star, every tie and dot,
// sparks, and the placement ghost. Materials are flat colours with a
// highlight edge so each part reads at a glance when the picture shrinks.

import { FLOOR_Y, WORLD_W, WORLD_H } from './engine.js';
import { GAP, STAR } from './stage.js';
import { makeRng } from './rng.js';

const SKY_TOP = '#7ec8e3';
const SKY_BOTTOM = '#eaf6ff';

function starPath(ctx, x, y, rOuter, rInner, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class Painter {
  constructor() {
    const rng = makeRng(7);
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({ x: rng() * WORLD_W, y: 40 + rng() * 130, s: 0.7 + rng() * 0.9 });
    }
    this.hills = [];
    for (let i = 0; i < 9; i++) {
      this.hills.push({ x: i * 170 - 40, r: 150 + rng() * 120 });
    }
  }

  paint(ctx, yard, view) {
    const mode = view.mode;
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, SKY_TOP);
    grad.addColorStop(0.62, '#bfe6f2');
    grad.addColorStop(1, SKY_BOTTOM);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Sun and drifting clouds.
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(1120, 84, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of this.clouds) {
      const cx = ((c.x + yard.time * 6) % (WORLD_W + 220)) - 110;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 58 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * c.s, c.y + 6, 40 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rolling hills behind the playfield.
    ctx.fillStyle = '#a8d5a2';
    for (const h of this.hills) {
      ctx.beginPath();
      ctx.arc(h.x, FLOOR_Y + 30, h.r, Math.PI, 0);
      ctx.fill();
    }

    this.paintGround(ctx, mode);
    if (mode === 'star' || view.shot === 'star') this.paintStar(ctx, yard);
    if (mode === 'bridge' || view.shot === 'bridge') this.paintGapSign(ctx);

    for (const g of yard.groups) this.paintCrate(ctx, g);
    for (const t of yard.ties) this.paintTie(ctx, t);
    for (const d of yard.dots) this.paintDot(ctx, d, yard.time);
    for (const s of yard.sparks) {
      const a = Math.max(0, s.life / s.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (view.ghost) this.paintGhost(ctx, view.ghost);
    if (view.grabLine) {
      ctx.strokeStyle = 'rgba(43,45,66,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(view.grabLine.x1, view.grabLine.y1);
      ctx.lineTo(view.grabLine.x2, view.grabLine.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (view.banner) {
      ctx.fillStyle = 'rgba(43,45,66,0.82)';
      const w = 460;
      ctx.fillRect((WORLD_W - w) / 2, 120, w, 64);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(view.banner, WORLD_W / 2, 162);
      ctx.textAlign = 'left';
    }
  }

  paintGround(ctx, mode) {
    ctx.fillStyle = '#8a6b46';
    if (mode === 'bridge') {
      ctx.fillRect(0, FLOOR_Y, GAP.left, WORLD_H - FLOOR_Y);
      ctx.fillRect(GAP.right, FLOOR_Y, WORLD_W - GAP.right, WORLD_H - FLOOR_Y);
      ctx.fillStyle = '#6f5638';
      ctx.fillRect(GAP.left, 800 - 14, GAP.right - GAP.left, 14);
      ctx.fillStyle = '#7ec8e3';
      ctx.fillRect(GAP.left, 786, GAP.right - GAP.left, 14);
    } else {
      ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);
    }
    ctx.fillStyle = '#7fb069';
    if (mode === 'bridge') {
      ctx.fillRect(0, FLOOR_Y, GAP.left, 10);
      ctx.fillRect(GAP.right, FLOOR_Y, WORLD_W - GAP.right, 10);
    } else {
      ctx.fillRect(0, FLOOR_Y, WORLD_W, 10);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 24; x < WORLD_W; x += 64) {
      ctx.fillRect(x, FLOOR_Y + 26, 26, 5);
      ctx.fillRect(x + 12, FLOOR_Y + 52, 18, 5);
    }
  }

  paintStar(ctx, yard) {
    const pulse = 1 + Math.sin(yard.time * 3) * 0.07;
    ctx.save();
    ctx.translate(STAR.x, STAR.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd166';
    starPath(ctx, 0, 0, 34, 15, 5);
    ctx.fill();
    ctx.strokeStyle = '#e8a91c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff6d6';
    starPath(ctx, 0, 0, 18, 8, 5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('REACH THE STAR', STAR.x + 48, STAR.y + 6);
  }

  paintGapSign(ctx) {
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BRIDGE THE GAP — ROLL THE WHEEL ACROSS', (GAP.left + GAP.right) / 2, 660);
    ctx.textAlign = 'left';
  }

  paintCrate(ctx, g) {
    if (g.kind !== 'crate' || g.dots.some((d) => d.dead)) return;
    // The corner dots span 46px but touch at 14px apart, so a drawn box
    // through the dots would float 14px above the crate below. Draw the
    // box scaled out to 60px, the grid spacing, so stacked boxes touch.
    let cx = 0;
    let cy = 0;
    for (const d of g.dots) { cx += d.x; cy += d.y; }
    cx /= 4;
    cy /= 4;
    const k = 60 / 46;
    const [tl, tr, br, bl] = g.dots.map((d) => ({ x: cx + (d.x - cx) * k, y: cy + (d.y - cy) * k }));
    ctx.fillStyle = '#d9a05b';
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5a28';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(138,90,40,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(br.x, br.y);
    ctx.moveTo(tr.x, tr.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.stroke();
  }

  paintTie(ctx, t) {
    const { a, b } = t;
    if (t.kind === 'beam' || t.kind === 'strut') {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 5;
      const ny = (dx / len) * 5;
      ctx.fillStyle = t.kind === 'strut' ? '#c98f4e' : '#b57a3e';
      ctx.beginPath();
      ctx.moveTo(a.x + nx, a.y + ny);
      ctx.lineTo(b.x + nx, b.y + ny);
      ctx.lineTo(b.x - nx, b.y - ny);
      ctx.lineTo(a.x - nx, a.y - ny);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,55,15,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (t.kind === 'rope') {
      ctx.strokeStyle = '#8a6d4b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (t.kind === 'spring') {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      ctx.strokeStyle = '#5b8c5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const coils = 7;
      for (let i = 0; i <= coils * 2; i++) {
        const f = i / (coils * 2);
        const off = (i % 2 === 0 ? 0 : 9) * (i === 0 || i === coils * 2 ? 0 : 1);
        const px = a.x + dx * f + nx * off;
        const py = a.y + dy * f + ny * off;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  paintDot(ctx, d, time) {
    const x = d.x;
    const y = d.y;
    if (d.kind === 'beam' || d.kind === 'anchor' || d.kind === 'spring' || d.kind === 'rope') {
      ctx.fillStyle = d.kind === 'anchor' ? '#6c757d' : '#7a5230';
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (d.kind === 'anchor') {
        ctx.strokeStyle = '#e9ecef';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
        ctx.stroke();
      }
      return;
    }
    if (d.kind === 'ball') {
      const grad = ctx.createRadialGradient(x - 6, y - 7, 2, x, y, d.r + 2);
      grad.addColorStop(0, '#ff8a5c');
      grad.addColorStop(1, '#c23b1e');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }
    if (d.kind === 'wheel') {
      ctx.fillStyle = '#2b2d42';
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, d.r - 2, 0, Math.PI * 2);
      ctx.stroke();
      const rot = x * 0.04;
      ctx.strokeStyle = '#e9ecef';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * (d.r - 4), y + Math.sin(a) * (d.r - 4));
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (d.kind === 'bomb') {
      ctx.fillStyle = '#2b2d42';
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, d.r - 3, 0, Math.PI * 2);
      ctx.stroke();
      const blink = Math.sin(time * 18) > 0;
      ctx.fillStyle = blink ? '#ff5a2a' : '#ffb020';
      ctx.beginPath();
      ctx.arc(x + 8, y - 12, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8d99ae';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - d.r + 2);
      ctx.quadraticCurveTo(x + 6, y - d.r - 8, x + 10, y - d.r - 10);
      ctx.stroke();
      return;
    }
    if (d.kind === 'balloon') {
      const grad = ctx.createRadialGradient(x - 8, y - 10, 3, x, y, d.r + 4);
      grad.addColorStop(0, '#ff8fa3');
      grad.addColorStop(1, '#d90452');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, d.r * 0.82, d.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(x - 8, y - 10, 6, 9, -0.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (d.kind === 'crate') {
      ctx.fillStyle = '#d9a05b';
      ctx.beginPath();
      ctx.arc(x, y, d.r + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a5a28';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = d.color || '#999';
    ctx.beginPath();
    ctx.arc(x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  paintGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = ghost.color;
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 1.5;
    if (ghost.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (ghost.shape === 'crate') {
      ctx.fillRect(ghost.x - 30, ghost.y - 30, 60, 60);
      ctx.strokeRect(ghost.x - 30, ghost.y - 30, 60, 60);
    } else if (ghost.shape === 'line') {
      ctx.strokeStyle = ghost.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ghost.x1, ghost.y1);
      ctx.lineTo(ghost.x2, ghost.y2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
