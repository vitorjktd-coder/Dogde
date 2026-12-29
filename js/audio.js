// Procedural soundscape: a little batucada, berimbau plucks and sword-song, all synthesized with WebAudio.

export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.started = false;
    this.bpm = 102;
    this.step = 0;
    this.nextStepTime = 0;
    this.timer = null;
    this.intensity = 1;
    this.muted = false;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.62;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.46;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.8;
    this.sfxBus.connect(this.master);

    // Pre-render a second of white noise for percussion and whooshes.
    const len = Math.floor(ctx.sampleRate * 1.2);
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  start() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.started) return;
    this.started = true;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 45);
  }

  toggle() {
    this.init();
    this.enabled = !this.enabled;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.linearRampToValueAtTime(this.enabled ? 0.62 : 0, t + 0.12);
    }
    return this.enabled;
  }

  setIntensity(level) {
    this.intensity = level;
  }

  // ---------- low level voices ----------
  noise(dur, vol, filterFreq = 1800, type = 'bandpass', when = 0, q = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = when || ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random() * 0.3);
    src.stop(t + dur + 0.05);
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, when = 0, bus = null, attack = 0.006) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ---------- percussion (music bus) ----------
  surdo(t, vol = 0.5, pitch = 62) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(pitch * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(pitch, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g);
    g.connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.34);
    // skin slap
    this.musicNoise(t, 0.1, 520, 'lowpass', 0.045);
  }

  musicNoise(t, vol, freq, type, dur, q = 1.2) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }

  tamborim(t, vol = 0.16) {
    this.musicNoise(t, vol, 2600, 'bandpass', 0.075, 2.4);
    this.tone(780 + Math.random() * 80, 0.05, 'triangle', vol * 0.28, 520, t, this.musicBus);
  }

  agogo(t, high, vol = 0.1) {
    const f = high ? 1320 : 880;
    this.tone(f, 0.16, 'triangle', vol, f * 0.985, t, this.musicBus, 0.003);
    this.tone(f * 2.02, 0.07, 'sine', vol * 0.35, f * 2, t, this.musicBus, 0.002);
  }

  pluck(t, freq, vol = 0.14, dur = 0.45) {
    // berimbau-ish: bright attack into a mellow triangle tail
    this.tone(freq, dur, 'triangle', vol, freq * 0.995, t, this.musicBus, 0.004);
    this.tone(freq * 2, dur * 0.5, 'sine', vol * 0.35, freq * 1.99, t, this.musicBus, 0.003);
  }

  // ---------- public SFX ----------
  play(name, opt = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    switch (name) {
      case 'click':
        this.tone(520, 0.08, 'triangle', 0.16, 760, t);
        break;
      case 'slash': {
        const p = opt.pitch || 1;
        this.noise(0.16, 0.28, 2600 * p, 'bandpass', t, 1.8);
        this.noise(0.1, 0.18, 5200 * p, 'highpass', t + 0.02);
        this.tone(880 * p, 0.12, 'sine', 0.06, 320 * p, t);
        break;
      }
      case 'slashHeavy': {
        this.noise(0.28, 0.38, 1300, 'bandpass', t, 1.2);
        this.tone(210, 0.24, 'sawtooth', 0.08, 70, t);
        this.noise(0.2, 0.16, 3800, 'highpass', t + 0.05);
        break;
      }
      case 'hit':
        this.tone(140, 0.16, 'sine', 0.38, 54, t);
        this.noise(0.09, 0.26, 950, 'lowpass', t, 0.8);
        this.tone(330, 0.06, 'square', 0.06, 180, t);
        break;
      case 'hitHeavy':
        this.tone(92, 0.3, 'sine', 0.55, 38, t);
        this.noise(0.2, 0.38, 620, 'lowpass', t, 0.7);
        break;
      case 'dodge':
        this.noise(0.22, 0.22, 900, 'bandpass', t, 0.9);
        this.noise(0.14, 0.12, 2200, 'highpass', t + 0.03);
        break;
      case 'hurt':
        this.tone(240, 0.22, 'sawtooth', 0.2, 90, t);
        this.noise(0.12, 0.24, 500, 'lowpass', t);
        break;
      case 'heal':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.11, null, t + i * 0.07));
        break;
      case 'fury':
        this.tone(70, 1.1, 'sawtooth', 0.24, 38, t);
        this.tone(210, 0.8, 'sawtooth', 0.1, 640, t);
        this.noise(0.9, 0.36, 420, 'lowpass', t, 0.8);
        this.noise(0.55, 0.26, 2800, 'bandpass', t + 0.05, 1.4);
        [293.66, 349.23, 440, 587.33].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.085, null, t + 0.08 * i));
        break;
      case 'shoot':
        this.noise(0.12, 0.4, 1900, 'bandpass', t, 0.7);
        this.tone(190, 0.14, 'square', 0.12, 60, t);
        break;
      case 'alert':
        this.tone(880, 0.09, 'square', 0.09, null, t);
        this.tone(1180, 0.12, 'square', 0.08, null, t + 0.08);
        break;
      case 'enemyDown':
        this.tone(330, 0.2, 'triangle', 0.12, 160, t);
        this.noise(0.25, 0.16, 1200, 'bandpass', t, 0.8);
        break;
      case 'liberate': {
        const notes = [293.66, 369.99, 440, 587.33, 659.25, 880];
        notes.forEach((f, i) => this.pluck(t + i * 0.11, f, 0.22, 0.8));
        this.surdo(t, 0.55, 70);
        this.surdo(t + 0.36, 0.5, 70);
        this.surdo(t + 0.72, 0.6, 60);
        for (let i = 0; i < 8; i++) this.tamborim(t + 0.05 + i * 0.09, 0.2);
        this.noise(0.8, 0.2, 5000, 'highpass', t + 0.2);
        break;
      }
      case 'wind':
        this.noise(1.1, 0.26, 700, 'bandpass', t, 0.6);
        this.noise(0.7, 0.13, 1500, 'bandpass', t + 0.2, 0.9);
        this.tone(392, 0.8, 'sine', 0.05, 587, t + 0.1);
        break;
      case 'bossRoar':
        this.tone(64, 0.9, 'sawtooth', 0.3, 42, t);
        this.tone(96, 0.8, 'square', 0.1, 58, t);
        this.noise(0.9, 0.28, 380, 'lowpass', t, 0.9);
        break;
      case 'gate':
        this.noise(0.8, 0.3, 240, 'lowpass', t, 0.7);
        this.tone(82, 0.5, 'sawtooth', 0.16, 54, t);
        this.tone(110, 0.7, 'sawtooth', 0.1, 78, t + 0.25);
        break;
      case 'win':
        [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => this.pluck(t + i * 0.14, f, 0.24, 1.2));
        this.surdo(t + 0.3, 0.55, 68);
        this.surdo(t + 0.9, 0.6, 60);
        this.noise(1.4, 0.2, 5200, 'highpass', t + 0.4);
        break;
      case 'death':
        this.tone(220, 1.2, 'sawtooth', 0.16, 60, t);
        this.tone(110, 1.4, 'sine', 0.22, 40, t + 0.1);
        break;
      default:
        break;
    }
  }

  // ---------- batucada scheduler ----------
  schedule() {
    if (!this.ctx || !this.started) return;
    const ctx = this.ctx;
    const stepDur = 60 / this.bpm / 4;
    while (this.nextStepTime < ctx.currentTime + 0.16) {
      this.scheduleStep(this.step, this.nextStepTime);
      this.step = (this.step + 1) % 64;
      this.nextStepTime += stepDur;
    }
  }

  scheduleStep(step, t) {
    const s = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const inten = this.intensity;
    // Surdo: heartbeat of the samba
    const surdoSteps = bar === 3 ? [0, 6, 10, 14] : [0, 6, 8, 14];
    if (surdoSteps.includes(s)) {
      const accent = s === 0 || s === 8 ? 0.52 : 0.36;
      this.surdo(t, accent * (inten >= 2 ? 1.1 : 1), s === 0 ? 60 : 68);
    }
    // Tamborim telecoteco
    const tamPattern = [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1];
    if (tamPattern[s] || (inten >= 2 && s % 2 === 0)) {
      const accent = s % 4 === 0 ? 0.14 : 0.09;
      this.tamborim(t, accent * (0.9 + Math.random() * 0.25));
    }
    // Shaker / ganzá
    if (s % 2 === 0 || inten >= 2) {
      this.musicNoise(t, s % 4 === 0 ? 0.048 : 0.028, 6800, 'highpass', 0.04, 0.8);
    }
    // Agogô
    if ([2, 5, 10, 13].includes(s)) this.agogo(t, s === 5 || s === 13, 0.075);
    if (inten >= 2 && s === 7) this.agogo(t, false, 0.06);
    // Berimbau bass line (D minor-ish)
    const bassNotes = [146.83, 146.83, 174.61, 130.81];
    if ([0, 8].includes(s) || (bar === 3 && s === 11)) {
      const f = bassNotes[bar];
      this.pluck(t, s === 0 ? f : f * 1.5, 0.125, 0.6);
    }
    // Sparse berimbau melody, two-bar phrases
    const melody = [
      [2, 293.66], [6, 349.23], [10, 440], [15, 392],
      [3, 440], [7, 349.23], [11, 293.66],
      [2, 293.66], [6, 349.23], [10, 440], [14, 587.33],
      [1, 523.25], [6, 440], [10, 349.23], [13, 392],
    ];
    if (step % 32 < 16) {
      for (const [ms, f] of melody) if (ms === s) this.pluck(t, f, 0.08, 0.5);
    }
    if (step % 32 >= 16 && (s === 0 || s === 5 || s === 12)) {
      this.pluck(t, [440, 587.33, 523.25][Math.floor(s / 5)] || 440, 0.07, 0.45);
    }
  }
}
