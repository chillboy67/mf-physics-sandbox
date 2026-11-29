// Renderer: everything the player sees in the canvas — sky, ground, the star, every part
// with a material look, sparks and confetti, the drag preview, and the goal banner.
// The toolbar and sliders are DOM above the canvas; this file only draws the world.
import { WORLD, COLORS } from './config.js';

const CLOUDS = [
  { x: 140, y: 90, s: 1.1 },
  { x: 520, y: 60, s: 0.8 },
  { x: 900, y: 110, s: 1.3 },
  { x: 1150, y: 70, s: 0.9 },
];

/** Draw the whole scene for this frame. `ghost` is the in-progress drag preview. */
export function drawWorld(ctx, world, ghost, time) {
  const w = WORLD.width;
  const h = WORLD.height;
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, w + 40, h + 40);

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of CLOUDS) {
    const cx = ((c.x + time * 6) % (w + 240)) - 120;
    cloud(ctx, cx, c.y, c.s);
  }

  // Distant hills.
  ctx.fillStyle = '#a8d8a0';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  ctx.quadraticCurveTo(220, 600, 480, WORLD.groundY);
  ctx.quadraticCurveTo(760, 620, 1040, WORLD.groundY);
  ctx.quadraticCurveTo(1180, 640, w, WORLD.groundY);
  ctx.closePath();
  ctx.fill();

  drawGround(ctx, world);
  drawStar(ctx, world, time);
  drawParts(ctx, world);
  drawSpecks(ctx, world);
  if (ghost) drawGhost(ctx, ghost);
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,240,180,${world.flash * 0.55})`;
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }
  ctx.restore();

  drawGoalBanner(ctx, world, time);
  if (world.paused) {
    ctx.fillStyle = 'rgba(20,30,45,0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', w / 2, h / 2 - 10);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Press Space to keep playing', w / 2, h / 2 + 34);
  }
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y - 8 * s, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 24 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world) {
  const g = WORLD.groundY;
  ctx.fillStyle = COLORS.dirt;
  ctx.fillRect(0, g, WORLD.width, WORLD.height - g);
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, g, WORLD.width, 14);
  // Dirt speckles.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 20; x < WORLD.width; x += 46) {
    ctx.beginPath();
    ctx.arc(x, g + 34 + ((x * 7) % 26), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gap warning stripes for the bridge challenge.
  const gap = world.challenge.gap;
  if (gap) {
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(gap.x0, g, gap.x1 - gap.x0, WORLD.height - g);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE GAP', (gap.x0 + gap.x1) / 2, g + 46);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('build across it', (gap.x0 + gap.x1) / 2, g + 70);
  }
}

function drawStar(ctx, world, time) {
  const star = world.challenge.star;
  if (!star) return;
  const pulse = 1 + Math.sin(time * 3) * 0.08;
  const won = world.goalState === 1;
  ctx.save();
  ctx.translate(star.x, star.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = won ? '#fff3b0' : COLORS.star;
  ctx.strokeStyle = '#e0a800';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? star.r : star.r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#5b4a00';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'REACHED!' : 'TOUCH THE STAR', star.x, star.y - star.r - 12);
}

function drawParts(ctx, world) {
  for (const part of world.parts) {
    if (part.kind === 'beam') drawBeam(ctx, part);
    else if (part.kind === 'box' || part.kind === 'crown') drawBox(ctx, part);
    else if (part.kind === 'rope') drawRope(ctx, part);
    else if (part.kind === 'spring') drawSpring(ctx, part);
    else drawDotPart(ctx, part);
  }
}

function drawBeam(ctx, part) {
  const [a, b] = part.particles;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  ctx.fillStyle = COLORS.wood;
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 2;
  roundRect(ctx, 0, -8, len, 16, 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = COLORS.woodLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, -3);
  ctx.lineTo(len - 6, -3);
  ctx.stroke();
  ctx.fillStyle = COLORS.woodDark;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.arc(len, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBox(ctx, part) {
  const pts = part.particles;
  if (pts.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = part.kind === 'crown' ? '#ffd23f' : '#c98f4e';
  ctx.fill();
  ctx.strokeStyle = part.kind === 'crown' ? '#b8860b' : COLORS.woodDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Cross planks so the crate reads as wood, not a flat square.
  ctx.strokeStyle = 'rgba(90,55,20,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
  if (part.kind === 'crown') {
    const c = part.centre();
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', c.x, c.y + 7);
  }
}

function drawRope(ctx, part) {
  const [a, b] = part.particles;
  ctx.strokeStyle = COLORS.rope;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const mx = (a.x + b.x) / 2;
  const my = Math.max(a.y, b.y) + Math.hypot(b.x - a.x, b.y - a.y) * 0.12;
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = COLORS.rope;
  for (const p of part.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpring(ctx, part) {
  const [a, b] = part.particles;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.strokeStyle = COLORS.spring;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const coils = 7;
  for (let i = 1; i < coils; i += 1) {
    const t = i / coils;
    const off = (i % 2 === 0 ? -1 : 1) * 9;
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = COLORS.metalDark;
  for (const p of part.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDotPart(ctx, part) {
  const p = part.particles[0];
  if (!p) return;
  if (part.kind === 'crownball') {
    // The golden crown ball on top of the knockdown tower.
    const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 3, p.x, p.y, p.r);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(1, COLORS.star);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', p.x, p.y + 5);
  } else if (part.kind === 'ball') {
    const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 3, p.x, p.y, p.r);
    grad.addColorStop(0, '#ff8a5c');
    grad.addColorStop(1, COLORS.ball);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a32e12';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(p.x - 6, p.y - 7, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (part.kind === 'wheel') {
    ctx.fillStyle = COLORS.wheel;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#141c26';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#d7dee8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = p.angle + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.r - 3), p.y + Math.sin(a) * (p.r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = '#d7dee8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (part.kind === 'bomb') {
    ctx.fillStyle = COLORS.bomb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
    const flick = 0.5 + Math.sin(Date.now() / 90) * 0.5;
    ctx.fillStyle = `rgba(255,${Math.floor(140 + flick * 80)},0,1)`;
    ctx.beginPath();
    ctx.arc(p.x + 8, p.y - 12, 3 + flick * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + 4, p.y - 12);
    ctx.quadraticCurveTo(p.x + 10, p.y - 20, p.x + 8, p.y - 12);
    ctx.stroke();
  } else if (part.kind === 'balloon') {
    ctx.strokeStyle = '#c94f7c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + p.r);
    ctx.lineTo(p.x + 4, p.y + p.r + 26);
    ctx.stroke();
    const grad = ctx.createRadialGradient(p.x - 6, p.y - 8, 3, p.x, p.y, p.r);
    grad.addColorStop(0, '#ff9ebb');
    grad.addColorStop(1, COLORS.balloon);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 0.85, p.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x - 6, p.y - 8, 4, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (part.kind === 'anchor') {
    ctx.fillStyle = COLORS.anchor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f3841';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#d7dee8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y);
    ctx.lineTo(p.x + 4, p.y);
    ctx.moveTo(p.x, p.y - 4);
    ctx.lineTo(p.x, p.y + 4);
    ctx.stroke();
  }
}

function drawSpecks(ctx, world) {
  for (const s of world.specks) {
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.spin);
    ctx.fillStyle = s.color;
    ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
    ctx.restore();
  }
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (ghost.kind === 'beam' || ghost.kind === 'rope' || ghost.kind === 'spring') {
    ctx.beginPath();
    ctx.moveTo(ghost.x0, ghost.y0);
    ctx.lineTo(ghost.x1, ghost.y1);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(ghost.x0, ghost.y0, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGoalBanner(ctx, world, time) {
  if (world.goalState !== 1) return;
  const w = WORLD.width;
  const bob = Math.sin(time * 2.5) * 4;
  ctx.save();
  ctx.translate(w / 2, 120 + bob);
  ctx.fillStyle = 'rgba(20,30,45,0.82)';
  roundRect(ctx, -330, -34, 660, 84, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ GOAL! ★', 0, 2);
  ctx.fillStyle = '#fff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(world.goalText, 0, 32);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
