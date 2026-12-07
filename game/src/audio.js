// audio.js — every sound the game makes, synthesized live with WebAudio.
// No audio files, no network: a kick is a falling sine, a whistle is a
// square wave with a warble, a goal is a burst of filtered noise from the crowd.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  click() { this._tone(660, 0.06, 'triangle', 0.12); }
  kick() { this._tone(150, 0.12, 'sine', 0.35, 55); this._noise(0.08, 0.12, 900); }
  pass() { this._tone(220, 0.08, 'sine', 0.2, 90); }
  tackle() { this._noise(0.12, 0.22, 500); }
  save() { this._noise(0.2, 0.25, 1400); this._tone(300, 0.15, 'triangle', 0.15, 180); }
  post() { this._tone(1180, 0.25, 'square', 0.12, 1150); }

  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      this._tone(2350, 0.28, 'square', 0.07, 2450, i * 0.38);
      this._tone(2470, 0.28, 'square', 0.05, 2520, i * 0.38);
    }
  }

  // A goal: the crowd erupts, then a horn over the top.
  goalCheer() {
    this._noise(1.8, 0.5, 800);
    this._noise(1.4, 0.3, 1600, 0.1);
    this._tone(392, 0.5, 'sawtooth', 0.08, 392, 0.15);
    this._tone(523, 0.5, 'sawtooth', 0.08, 523, 0.15);
  }

  // A low murmur that swells while the home team attacks — the crowd leaning in.
  crowdMurmur() { this._noise(0.9, 0.06, 500); }
}
