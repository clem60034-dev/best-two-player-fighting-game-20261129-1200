// Ember Grove Clash — all sound is synthesized with WebAudio, no files.
// One file, one job: bleeps, thumps and the intro jingle.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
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
    filter.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  punch() { this.noise(0.09, 0.9, 900); this.tone(160, 0.1, 'sine', 0.7, 60); }
  kick() { this.noise(0.13, 1.0, 600); this.tone(120, 0.14, 'sine', 0.8, 45); }
  block() { this.tone(520, 0.08, 'square', 0.25, 380); this.noise(0.05, 0.3, 3000); }
  whiff() { this.noise(0.07, 0.25, 1800); }
  special() { this.noise(0.3, 0.8, 2400); this.tone(220, 0.3, 'sawtooth', 0.3, 880); }
  jump() { this.tone(280, 0.12, 'sine', 0.25, 520); }
  hit() { this.tone(90, 0.18, 'triangle', 0.8, 40); }
  ko() {
    this.noise(0.6, 1.0, 500);
    this.tone(70, 0.6, 'sine', 0.9, 30);
    this.tone(140, 0.4, 'sawtooth', 0.3, 50);
  }

  // UI click for buttons, and a rising blip that climbs with the combo count.
  click() { this.tone(740, 0.06, 'triangle', 0.35, 980); }
  comboBlip(n) {
    const f = 620 + Math.min(n, 8) * 90;
    this.tone(f, 0.12, 'triangle', 0.4, f * 1.4);
    setTimeout(() => this.tone(f * 1.5, 0.1, 'triangle', 0.3), 60);
  }

  // Little rising arpeggio for a match win.
  fanfare() {
    if (!this.ctx || this.muted) return;
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.3, 'triangle', 0.45), i * 120);
    });
  }

  jingle() {
    if (!this.ctx || this.muted) return;
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.4), i * 110);
    });
  }

  roundCall() { this.tone(440, 0.15, 'square', 0.2); setTimeout(() => this.tone(660, 0.2, 'square', 0.2), 140); }
}
