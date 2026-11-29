// Tiny synthesized sound effects: no audio files, everything is an oscillator.
// A thud when parts collide, a crack when a beam snaps, a boom, and a little win arpeggio.
let ctx = null;
let muted = false;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function blip(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Dull thud, volume scales with impact speed. */
export function playThud(strength) {
  blip(90 + Math.min(80, strength / 8), 0.12, 'sine', Math.min(0.25, 0.05 + strength / 4000));
}

/** Sharp crack when a beam or rope snaps. */
export function playCrack() {
  blip(1400, 0.07, 'square', 0.08, 300);
}

/** Deep boom for the bomb, with a low rumble underneath. */
export function playBoom() {
  blip(160, 0.5, 'sine', 0.4, 30);
  blip(60, 0.6, 'triangle', 0.3, 24);
}

/** Pop when a part is placed. */
export function playPlace() {
  blip(520, 0.07, 'triangle', 0.08, 780);
}

/** Happy little arpeggio when a challenge goal is reached. */
export function playWin() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => {
    setTimeout(() => blip(n, 0.22, 'triangle', 0.14), i * 110);
  });
}
