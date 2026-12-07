// Harbor City Cup — synthesized sound: whistle, kicks, crowd, UI clicks. No audio files.
// Everything is built from oscillators and filtered noise through one WebAudio context.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    crowdGain: null,
    crowdSource: null,

    // Call from the first user gesture; browsers block audio before one.
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        this.startCrowdBed();
      } catch (e) {
        this.ctx = null;
      }
    },

    // A low looped crowd bed: filtered noise, quiet until a goal swells it.
    startCrowdBed() {
      const ctx = this.ctx;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 500;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.value = 0.015;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
      this.crowdGain = gain;
      this.crowdSource = src;
    },

    swellCrowd(amount) {
      if (!this.ctx || !this.crowdGain) return;
      const t = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(t);
      this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, t);
      this.crowdGain.gain.linearRampToValueAtTime(Math.min(0.22, 0.015 + amount), t + 0.15);
      this.crowdGain.gain.linearRampToValueAtTime(0.015, t + 3.2);
    },

    // Short noise burst, low-passed: a boot striking the ball.
    kick(power) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150 + power * 90, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.25 + power * 0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.14);
    },

    pass() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.07);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    },

    // Two-tone pea whistle: short blast, or long blast for full time.
    whistle(long) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t0 = ctx.currentTime;
      const blasts = long ? [0, 0.45, 0.9] : [0];
      const dur = long ? 0.35 : 0.55;
      for (const off of blasts) {
        const t = t0 + off;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2150, t + dur * 0.5);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
        gain.gain.setValueAtTime(0.12, t + dur - 0.05);
        gain.gain.linearRampToValueAtTime(0.0001, t + dur);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2300;
        filter.Q.value = 2;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      }
    },

    // Goal: crowd roar swell plus a rising three-note horn.
    goalCheer() {
      if (!this.ctx) return;
      this.swellCrowd(0.2);
      const ctx = this.ctx;
      const t0 = ctx.currentTime;
      [523, 659, 784].forEach((freq, i) => {
        const t = t0 + i * 0.12;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1600;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.75);
      });
    },

    click() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 880;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.07);
    },

    // A soft thud when the ball hits the woodwork or a tackle lands.
    thud() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.16);
    },
  };
}
