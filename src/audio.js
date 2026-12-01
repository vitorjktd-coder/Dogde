const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function engineLoopBuffer(ctx, refRpm = 2400) {
  const sr = ctx.sampleRate;
  const seconds = 2;
  const n = Math.floor(sr * seconds);
  const buffer = ctx.createBuffer(1, n, sr);
  const data = buffer.getChannelData(0);
  const fireHz = (refRpm / 60) * 4;
  const pulses = Math.round(fireHz * seconds);
  const pattern = [1, 0.78, 0.94, 0.69, 1, 0.8, 0.88, 0.72];
  for (let i = 0; i < pulses; i++) {
    const start = Math.floor((i / pulses) * n);
    const amp = pattern[i % pattern.length] * (0.9 + Math.random() * 0.14);
    const tail = Math.floor(sr * 0.045);
    for (let k = 0; k < tail; k++) {
      const t = k / sr;
      const env = Math.exp(-t * 92) * Math.min(1, k / 18);
      const thump = Math.sin(Math.PI * 2 * 52 * t) * Math.exp(-t * 48);
      const grind = Math.sin(Math.PI * 2 * (135 + Math.random() * 30) * t) * Math.exp(-t * 64);
      const noise = (Math.random() * 2 - 1) * Math.exp(-t * 150);
      data[(start + k) % n] += (thump * 0.9 + grind * 0.23 + noise * 0.34) * env * amp;
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) {
    data[i] += (Math.random() * 2 - 1) * 0.0035;
    data[i] = Math.tanh(data[i] * 1.8);
    peak = Math.max(peak, Math.abs(data[i]));
  }
  const norm = 0.9 / (peak || 1);
  for (let i = 0; i < n; i++) data[i] *= norm;
  return buffer;
}

function noiseBuffer(ctx, seconds = 2) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = white * 0.72 + last * 1.4;
  }
  return buffer;
}

/**
 * Fully procedural V8 + supercharger audio. No external samples, no licensing
 * baggage, and enough layering (uneven firing pulses, intake noise, blower
 * whine, exhaust crackle) to feel mechanical rather than like a synth pad.
 */
export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
    this.volume = 0.72;
    this.nodes = null;
  }

  async start() {
    if (this.started) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.started = true;
    await ctx.resume();

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;
    master.connect(comp).connect(limiter).connect(ctx.destination);

    const engineBus = ctx.createGain();
    engineBus.gain.value = 0.0001;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 620;
    engineFilter.Q.value = 1.15;
    const sat = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 2.1) * 0.84;
    }
    sat.curve = curve;
    sat.oversample = '2x';
    engineBus.connect(sat).connect(engineFilter).connect(master);

    const loop = engineLoopBuffer(ctx);
    const sourceA = ctx.createBufferSource();
    sourceA.buffer = loop;
    sourceA.loop = true;
    sourceA.playbackRate.value = 0.36;
    const gainA = ctx.createGain();
    gainA.gain.value = 0.72;
    sourceA.connect(gainA).connect(engineBus);

    const sourceB = ctx.createBufferSource();
    sourceB.buffer = loop;
    sourceB.loop = true;
    sourceB.playbackRate.value = 0.365;
    sourceB.detune.value = -7;
    const gainB = ctx.createGain();
    gainB.gain.value = 0.3;
    sourceB.connect(gainB).connect(engineBus);

    const lope = ctx.createOscillator();
    lope.type = 'sine';
    lope.frequency.value = 10.2;
    const lopeGain = ctx.createGain();
    lopeGain.gain.value = 0.012;
    lope.connect(lopeGain).connect(engineBus.gain);

    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.value = 28;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.05;
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 150;
    sub.connect(subFilter).connect(subGain).connect(master);

    const whine = ctx.createOscillator();
    whine.type = 'sine';
    whine.frequency.value = 2800;
    const whineGain = ctx.createGain();
    whineGain.gain.value = 0.012;
    const whineFilter = ctx.createBiquadFilter();
    whineFilter.type = 'bandpass';
    whineFilter.frequency.value = 3200;
    whineFilter.Q.value = 8;
    whine.connect(whineFilter).connect(whineGain).connect(master);

    const whine2 = ctx.createOscillator();
    whine2.type = 'triangle';
    whine2.frequency.value = 4200;
    const whine2Gain = ctx.createGain();
    whine2Gain.gain.value = 0.004;
    whine2.connect(whine2Gain).connect(master);

    const noise = noiseBuffer(ctx, 2);
    const intake = ctx.createBufferSource();
    intake.buffer = noise;
    intake.loop = true;
    const intakeFilter = ctx.createBiquadFilter();
    intakeFilter.type = 'bandpass';
    intakeFilter.frequency.value = 850;
    intakeFilter.Q.value = 0.7;
    const intakeGain = ctx.createGain();
    intakeGain.gain.value = 0.0001;
    intake.connect(intakeFilter).connect(intakeGain).connect(master);

    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'highpass';
    windFilter.frequency.value = 480;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    wind.connect(windFilter).connect(windGain).connect(master);

    const tire = ctx.createBufferSource();
    tire.buffer = noise;
    tire.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 1900;
    tireFilter.Q.value = 4;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0.0001;
    tire.connect(tireFilter).connect(tireGain).connect(master);

    sourceA.start();
    sourceB.start();
    lope.start();
    sub.start();
    whine.start();
    whine2.start();
    intake.start();
    wind.start();
    tire.start();

    this.nodes = {
      master, engineBus, engineFilter, sourceA, sourceB, sub, whine, whine2,
      whineGain, whine2Gain, intakeGain, windGain, tireGain, lopeGain,
    };
    this.noise = noise;
    this.setRpm(850, 0.08, 0, 0);
  }

  setRpm(rpm, throttle = 0, speed = 0, wheelspin = 0, active = true) {
    if (!this.ctx || !this.nodes) return;
    const n = this.nodes;
    const now = this.ctx.currentTime;
    const r = clamp(rpm, 650, 7600);
    const t = clamp(throttle, 0, 1);
    const rate = clamp(r / 2400, 0.3, 3.15);
    n.sourceA.playbackRate.setTargetAtTime(rate, now, 0.035);
    n.sourceB.playbackRate.setTargetAtTime(rate * 1.014, now, 0.04);
    n.engineFilter.frequency.setTargetAtTime(420 + r * 0.52 + t * 500, now, 0.045);
    const load = active ? (0.11 + t * 0.86) * (0.74 + Math.min(1, r / 6200) * 0.26) : 0.0001;
    n.engineBus.gain.setTargetAtTime(load, now, 0.035);
    n.sub.frequency.setTargetAtTime(clamp((r / 60) * 3.1, 20, 280), now, 0.04);
    const whineHz = 2100 + r * 0.78 + t * 620;
    n.whine.frequency.setTargetAtTime(whineHz, now, 0.05);
    n.whine2.frequency.setTargetAtTime(whineHz * 1.47, now, 0.05);
    n.whineGain.gain.setTargetAtTime(active ? 0.004 + t * 0.045 * (0.55 + r / 7600) : 0.0001, now, 0.06);
    n.whine2Gain.gain.setTargetAtTime(active ? 0.0015 + t * 0.014 : 0.0001, now, 0.08);
    n.intakeGain.gain.setTargetAtTime(active ? 0.001 + t * 0.032 : 0.0001, now, 0.08);
    n.windGain.gain.setTargetAtTime(clamp(speed / 80, 0, 1) * 0.055, now, 0.25);
    n.tireGain.gain.setTargetAtTime(clamp(wheelspin, 0, 1) * 0.065, now, 0.06);
    n.lopeGain.gain.setTargetAtTime(active ? 0.008 + (650 / r) * 0.012 : 0.0001, now, 0.1);
  }

  backfire(strength = 1) {
    if (!this.ctx || !this.nodes) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.16);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.42 * strength, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    src.connect(filter).connect(gain).connect(this.nodes.master);
    src.start(now);
    src.stop(now + 0.2);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(96, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.exponentialRampToValueAtTime(0.32 * strength, now + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    thump.connect(tg).connect(this.nodes.master);
    thump.start(now);
    thump.stop(now + 0.18);
  }

  shiftBurst() {
    if (!this.ctx || !this.nodes) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    src.connect(filter).connect(gain).connect(this.nodes.master);
    src.start(now);
    src.stop(now + 0.08);
    setTimeout(() => this.backfire(0.72), 28);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.nodes) this.nodes.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
  }

  setVolume(volume) {
    this.volume = clamp(volume, 0, 1);
    if (this.nodes && !this.muted) this.nodes.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
  }
}
