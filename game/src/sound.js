// Tumbleworks — synthesized sound effects.
// No audio files: every blip is an oscillator or a burst of filtered
// noise through the Web Audio API. The context only starts after the
// player's first gesture, so staged screenshots stay silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastThud = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    return true;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, cutoff) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  click() { this.tone(660, 0.06, 'triangle', 0.12); }
  place() { this.tone(320, 0.09, 'triangle', 0.18, 520); }
  snap() { this.noise(0.08, 0.25, 2400); this.tone(180, 0.08, 'square', 0.1, 90); }
  boom() { this.noise(0.5, 0.5, 500); this.tone(90, 0.45, 'sine', 0.4, 38); }
  chime() {
    this.tone(523, 0.22, 'sine', 0.2);
    setTimeout(() => this.tone(659, 0.22, 'sine', 0.2), 110);
    setTimeout(() => this.tone(784, 0.4, 'sine', 0.22), 220);
  }
  thud(hard) {
    const now = performance.now();
    if (now - this.lastThud < 70) return;
    this.lastThud = now;
    const v = Math.min(0.3, 0.05 + hard / 4000);
    this.tone(110, 0.1, 'sine', v, 55);
  }
}
