// Tumbleworks boot and game loop: wire the DOM toolbar to the world, run the fixed-step
// simulation, draw every frame, and keep the HUD (score, parts, goal) honest.
// With ?shot=<name> in the URL it stages one deterministic scene and holds that frame
// so a screenshot captures the game mid-play.
import { WORLD, TOOLS, CHALLENGES } from './config.js';
import { GameWorld } from './world.js';
import { drawWorld } from './render.js';
import { Input } from './input.js';
import { setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = new GameWorld();
const input = new Input(canvas, world, (tool) => highlightTool(tool));

const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const goalEl = document.getElementById('goal');
const statusEl = document.getElementById('status');
const toolbarEl = document.getElementById('toolbar');
const challengesEl = document.getElementById('challenges');
const gravityEl = document.getElementById('gravity');
const windEl = document.getElementById('wind');
const gravityVal = document.getElementById('gravity-val');
const windVal = document.getElementById('wind-val');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
let shotMode = false;
let shotTime = 0;

function buildToolbar() {
  for (const tool of TOOLS) {
    const b = document.createElement('button');
    b.className = 'tool';
    b.dataset.tool = tool.id;
    b.title = `${tool.label} (${tool.key}) — ${tool.hint}`;
    b.textContent = `${tool.label} [${tool.key}]`;
    b.addEventListener('click', () => input.setTool(tool.id));
    toolbarEl.appendChild(b);
  }
}

function highlightTool(tool) {
  for (const b of toolbarEl.querySelectorAll('.tool')) {
    b.classList.toggle('active', b.dataset.tool === tool);
  }
  const found = TOOLS.find((t) => t.id === tool);
  if (found) statusEl.textContent = `${found.label}: ${found.hint}`;
}

function buildChallenges() {
  for (const c of CHALLENGES) {
    const b = document.createElement('button');
    b.className = 'challenge';
    b.dataset.challenge = c.id;
    b.textContent = c.label;
    b.addEventListener('click', () => setChallenge(c.id));
    challengesEl.appendChild(b);
  }
}

function setChallenge(id) {
  world.setChallenge(id);
  syncChallengeUI();
  statusEl.textContent = `${world.challenge.label} — ${world.challenge.goal}`;
}

/** Refresh the challenge buttons and goal line from the world, without resetting it. */
function syncChallengeUI() {
  for (const b of challengesEl.querySelectorAll('.challenge')) {
    b.classList.toggle('active', b.dataset.challenge === world.challengeId);
  }
  goalEl.textContent = `Goal: ${world.challenge.goal}`;
}

function bindControls() {
  document.getElementById('play-pause').addEventListener('click', () => {
    world.paused = !world.paused;
    document.getElementById('play-pause').textContent = world.paused ? '▶ Play' : '⏸ Pause';
  });
  document.getElementById('slowmo').addEventListener('click', () => {
    world.slowmo = !world.slowmo;
    document.getElementById('slowmo').classList.toggle('active', world.slowmo);
  });
  document.getElementById('clear').addEventListener('click', () => {
    world.setChallenge(world.challengeId);
  });
  document.getElementById('mute').addEventListener('click', () => {
    setMuted(!isMuted());
    document.getElementById('mute').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
  });
  gravityEl.addEventListener('input', () => {
    world.physics.gravity = Number(gravityEl.value);
    gravityVal.textContent = `${gravityEl.value} px/s²`;
  });
  windEl.addEventListener('input', () => {
    world.physics.wind = Number(windEl.value);
    windVal.textContent = windEl.value > 0 ? `→ ${windEl.value}` : windEl.value < 0 ? `← ${-windEl.value}` : '0';
  });
  gravityEl.value = String(world.physics.gravity);
  gravityVal.textContent = `${world.physics.gravity} px/s²`;
  windVal.textContent = '0';
}

function updateHud() {
  scoreEl.textContent = `Score ${world.score}`;
  partsEl.textContent = `Parts ${world.placed} · Snapped ${world.snapped} · Bombs ${world.bombsUsed}`;
  if (world.goalState === 1) {
    goalEl.textContent = `★ ${world.goalText}  (+500)`;
  }
}

let last = performance.now();
let acc = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    acc += dt;
    while (acc >= WORLD.step) {
      world.step(WORLD.step);
      acc -= WORLD.step;
    }
    drawWorld(ctx, world, input.ghost, world.time);
    updateHud();
    requestAnimationFrame(loop);
  }
}

window.addEventListener('error', (e) => {
  const where = e.error && e.error.stack ? e.error.stack.split('\n').slice(0, 4).join(' | ') : `${e.filename}:${e.lineno}`;
  document.title = `Tumbleworks ERROR: ${e.message} @ ${where}`;
});

buildToolbar();
buildChallenges();
bindControls();
highlightTool(input.tool);
setChallenge('tower');

if (shotName) {
  shotMode = true;
  const seed = Number(params.get('seed') || 7);
  stageShot(shotName, world, seed);
  shotTime = world.time;
  syncChallengeUI();
  drawWorld(ctx, world, null, shotTime);
  updateHud();
  document.title = `Tumbleworks shot:${shotName}`;
} else {
  requestAnimationFrame(loop);
}
