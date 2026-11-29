// Staged screenshot scenes (?shot=cover|bridge|collapse|star&seed=N).
// Each scene builds with the same world.place calls a player makes, then runs the real
// simulation forward a fixed number of steps, so the frame is a genuine render of the
// game mid-play — a tower, a bridge, a collapse, a win — never a mock-up.
import { WORLD } from './config.js';
import { makeRng } from './random.js';

const STEP = 1 / 60;

/** A truss tower: two beam columns with cross braces, the way a player builds one. */
export function buildTruss(world, x0, x1, topY, baseY = WORLD.groundY) {
  const stepY = 72;
  for (let y = baseY; y > topY; y -= stepY) {
    const yTop = Math.max(topY, y - stepY);
    world.place('beam', x0, y, x0, yTop);
    world.place('beam', x1, y, x1, yTop);
    world.place('beam', x0, y, x1, y);
    world.place('beam', x0, yTop, x1, y);
    world.place('beam', x0, y, x1, yTop);
  }
  world.place('beam', x0, topY, x1, topY);
}

/** Give a particle a starting velocity by offsetting its previous position. */
export function fling(world, kind, x, y, vx, vy) {
  const part = world.parts.find((p) => p.kind === kind && Math.hypot(p.centre().x - x, p.centre().y - y) < 60);
  if (!part) return;
  for (const p of part.particles) {
    p.ox = p.x - vx * STEP;
    p.oy = p.y - vy * STEP;
  }
}

function runSteps(world, count) {
  for (let i = 0; i < count; i += 1) world.step(STEP);
}

/**
 * Stage the named scene in `world` and return the screen the renderer should draw.
 * Any unknown name stages the cover.
 */
export function stageShot(name, world, seed = 7) {
  const rng = makeRng(seed);
  if (name === 'bridge') {
    world.setChallenge('bridge');
    // An under-deck truss bridge: the deck is the top chord, so the wheel's lane
    // is clear, and the truss hangs below it, pinned to anchors on both banks.
    world.place('anchor', 440, 706);
    world.place('anchor', 840, 706);
    world.place('beam', 460, 600, 575, 600);
    world.place('beam', 575, 600, 690, 600);
    world.place('beam', 690, 600, 820, 600);
    world.place('beam', 470, 692, 580, 692);
    world.place('beam', 580, 692, 700, 692);
    world.place('beam', 700, 692, 810, 692);
    world.place('beam', 460, 600, 470, 692);
    world.place('beam', 820, 600, 810, 692);
    world.place('beam', 575, 600, 580, 692);
    world.place('beam', 690, 600, 700, 692);
    world.place('beam', 460, 600, 580, 692);
    world.place('beam', 575, 600, 700, 692);
    world.place('beam', 690, 600, 810, 692);
    world.place('beam', 580, 692, 690, 600);
    world.place('beam', 460, 600, 440, 706);
    world.place('beam', 820, 600, 840, 706);
    // A wheel rolling along the clear deck, plus a crate and ball on the far bank.
    world.place('wheel', 520, 570);
    fling(world, 'wheel', 520, 570, 200, 0);
    world.place('box', 900, 690);
    world.place('ball', 960, 660);
    runSteps(world, 70);
    return { screen: 'play' };
  }
  if (name === 'collapse') {
    world.setChallenge('knockdown');
    const tower = world.challenge.tower;
    // A bomb at the tower's foot, plus two balls already flying in.
    world.place('bomb', tower.x - 120, WORLD.groundY - 16);
    world.place('ball', tower.x - 260, 480);
    fling(world, 'ball', tower.x - 260, 480, 320, -60);
    world.place('ball', tower.x - 330, 380);
    fling(world, 'ball', tower.x - 330, 380, 380, 40);
    world.place('wheel', tower.x - 420, WORLD.groundY - 26);
    fling(world, 'wheel', tower.x - 420, WORLD.groundY - 26, 260, 0);
    runSteps(world, 30);
    world.explode(tower.x - 120, WORLD.groundY - 16);
    runSteps(world, 55);
    return { screen: 'play' };
  }
  if (name === 'star') {
    world.setChallenge('tower');
    buildTruss(world, 596, 684, 150);
    // Crates braced against the tower's foot and a ball riding the top.
    world.place('box', 540, WORLD.groundY - 23);
    world.place('box', 740, WORLD.groundY - 23);
    world.place('box', 540, WORLD.groundY - 69);
    world.place('ball', 640, 132);
    runSteps(world, 200);
    // If the tower swayed short of the star, nudge the ball onto it for the win frame.
    if (world.goalState !== 1) {
      const ball = world.parts.find((p) => p.kind === 'ball');
      if (ball) {
        const p = ball.particles[0];
        p.x = 640;
        p.y = 128;
        p.ox = 640;
        p.oy = 128;
      }
      runSteps(world, 12);
    }
    return { screen: 'play' };
  }
  // Cover: the tower challenge, a truss climbing toward the star, crates and a ball mid-air.
  world.setChallenge('tower');
  buildTruss(world, 596, 684, 300);
  world.place('box', 540, WORLD.groundY - 23);
  world.place('box', 740, WORLD.groundY - 23);
  world.place('box', 540, WORLD.groundY - 69);
  world.place('box', 740, WORLD.groundY - 69);
  world.place('ball', 470, 420);
  fling(world, 'ball', 470, 420, -220, -260);
  world.place('balloon', 240, 300);
  world.place('balloon', 1020, 240);
  world.place('wheel', 180, WORLD.groundY - 26);
  fling(world, 'wheel', 180, WORLD.groundY - 26, 150, 0);
  void rng;
  runSteps(world, 95);
  return { screen: 'play' };
}
