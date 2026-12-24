// WebAudio synthesis: every sound is made in code, nothing is loaded.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    // A soft two-oscillator engine hum whose pitch follows the buggy.
    this.engine = this.ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 55;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(filter).connect(this.engineGain).connect(this.master);
    this.engine.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  setEngine(speedRatio, driving) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(52 + speedRatio * 95, t, 0.08);
    this.engineGain.gain.setTargetAtTime(driving ? 0.035 + speedRatio * 0.05 : 0, t, 0.12);
  }

  tone(freq, dur = 0.16, type = 'sine', vol = 0.16, delay = 0, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  pickup() { this.tone(880, 0.14, 'sine', 0.16); this.tone(1318, 0.2, 'sine', 0.14, 0.07); }
  collect(n) { this.tone(660 + n * 90, 0.16, 'triangle', 0.18); this.tone(990 + n * 90, 0.22, 'sine', 0.12, 0.06); }
  questDone() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, i * 0.11)); }
  bell() { this.tone(392, 1.1, 'sine', 0.22); this.tone(587, 0.9, 'sine', 0.1, 0.02); this.tone(784, 0.7, 'sine', 0.06, 0.04); }
  door() { this.tone(196, 0.12, 'square', 0.07, 0, -60); this.tone(147, 0.16, 'square', 0.06, 0.09, -40); }
  splash() { this.tone(320, 0.18, 'sine', 0.06, 0, -180); }
  bird() { const f = 1900 + Math.sin(performance.now() * 0.001) * 300; this.tone(f, 0.09, 'sine', 0.035, 0, 500); this.tone(f + 240, 0.08, 'sine', 0.03, 0.12, 420); }
  denied() { this.tone(220, 0.16, 'square', 0.06); this.tone(185, 0.2, 'square', 0.06, 0.1); }
}
