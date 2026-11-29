// TUMBLEWORKS — audio.js
// Tiny WebAudio synth: no audio files, every sound is an oscillator + noise burst
// shaped in code. Created lazily on the first user gesture (browsers require it).

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    } catch {
      return false;
    }
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, dur, type, vol) {
    if (this.muted || !this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.6), t + dur);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* audio is decoration; never break the game */ }
  }

  thud(strength) {
    // Low knock for impacts; strength 0..1 sets pitch and volume.
    this.blip(90 + strength * 60, 0.12, 'triangle', 0.05 + strength * 0.22);
  }

  snap() {
    // A sharp crack when a joint breaks.
    this.blip(1400, 0.06, 'square', 0.08);
    this.blip(700, 0.09, 'sawtooth', 0.05);
  }

  pop() { this.blip(520, 0.08, 'sine', 0.1); }

  boom() {
    this.blip(60, 0.5, 'sine', 0.3);
    this.blip(45, 0.6, 'triangle', 0.22);
  }

  whoosh() {
    if (this.muted || !this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      src.connect(f).connect(g).connect(this.ctx.destination);
      src.start(t);
    } catch { /* ignore */ }
  }

  winFanfare() {
    // A little ascending arpeggio when a challenge completes.
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => {
      setTimeout(() => this.blip(n, 0.22, 'triangle', 0.14), i * 110);
    });
  }
}
