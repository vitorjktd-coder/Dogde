import { World } from './world.js';
import { CARS, RIVAL_NAMES, TRACK } from './cars.js';
import { EngineAudio } from './audio.js';

/* ------------------------------------------------------------------ *
 *  Helpers
 * ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fmt = (v, digits = 3) => (v == null || !Number.isFinite(v) ? '--' : v.toFixed(digits));
const pad3 = (v) => String(Math.max(0, Math.round(v))).padStart(3, '0');

function setText(el, value) {
  if (el && el.textContent !== String(value)) el.textContent = value;
}

function show(el) { el?.classList.remove('hidden'); }
function hide(el) { el?.classList.add('hidden'); }

/* ------------------------------------------------------------------ *
 *  DOM
 * ------------------------------------------------------------------ */

const dom = {
  canvas: $('scene'),
  boot: $('boot'),
  bootBar: $('bootBar'),
  bootLabel: $('bootLabel'),
  bootPct: $('bootPct'),
  menu: $('menu'),
  hud: $('hud'),
  result: $('result'),

  qualityBtn: $('qualityBtn'),
  creditsBtn: $('creditsBtn'),
  audioBtn: $('audioBtn'),
  startBtn: $('startBtn'),
  carIndex: $('carIndex'),
  carTier: $('carTier'),
  carBrand: $('carBrand'),
  carName: $('carName'),
  carTrim: $('carTrim'),
  carEngine: $('carEngine'),
  statHp: $('statHp'),
  statTq: $('statTq'),
  statWeight: $('statWeight'),
  stat060: $('stat060'),
  statQuarter: $('statQuarter'),
  statTrap: $('statTrap'),
  statDrive: $('statDrive'),
  statTrans: $('statTrans'),
  statClass: $('statClass'),
  carNote: $('carNote'),
  carHighlights: $('carHighlights'),
  bestTime: $('bestTime'),
  bestLine: $('bestLine'),
  cards: [...document.querySelectorAll('.car-card')],

  treeWidget: $('treeWidget'),
  treeStatus: $('treeStatus'),
  etReadout: $('etReadout'),
  rtReadout: $('rtReadout'),
  sixtyReadout: $('sixtyReadout'),
  eighthReadout: $('eighthReadout'),
  rivalName: $('rivalName'),
  rivalCar: $('rivalCar'),
  rivalBar: $('rivalBar'),
  rivalGap: $('rivalGap'),
  gearHint: $('gearHint'),
  shiftLights: [...document.querySelectorAll('.shift-lights i')],

  progressNum: $('progressNum'),
  progressFill: $('progressFill'),
  progressMarker: $('progressMarker'),
  raceMessage: $('raceMessage'),
  centerFlash: $('centerFlash'),
  shiftFlash: $('shiftFlash'),

  gearReadout: $('gearReadout'),
  shiftState: $('shiftState'),
  rpmReadout: $('rpmReadout'),
  speedReadout: $('speedReadout'),
  boostFill: $('boostFill'),
  boostReadout: $('boostReadout'),
  boostLed: $('boostLed'),
  tachTrack: $('tachTrack'),
  tachArc: $('tachArc'),
  tachTicks: $('tachTicks'),
  tachNeedle: $('tachNeedle'),
  cameraLabel: $('cameraLabel'),

  camBtn: $('camBtn'),
  hudAudioBtn: $('hudAudioBtn'),
  throttleBtn: $('throttleBtn'),
  shiftBtn: $('shiftBtn'),

  resultOutcome: $('resultOutcome'),
  resultHeadline: $('resultHeadline'),
  resultSub: $('resultSub'),
  resultEt: $('resultEt'),
  resultSpeed: $('resultSpeed'),
  resultRt: $('resultRt'),
  resultSixty: $('resultSixty'),
  resultEighth: $('resultEighth'),
  resultYou: $('resultYou'),
  resultRival: $('resultRival'),
  resultRivalName: $('resultRivalName'),
  youBar: $('youBar'),
  rivalResultBar: $('rivalResultBar'),
  resultBest: $('resultBest'),
  newBest: $('newBest'),
  againBtn: $('againBtn'),
  garageBtn: $('garageBtn'),
  resultCredits: $('resultCredits'),

  creditsModal: $('creditsModal'),
  closeCredits: $('closeCredits'),
  pauseModal: $('pauseModal'),
  resumeBtn: $('resumeBtn'),
  pauseGarageBtn: $('pauseGarageBtn'),
};

/* ------------------------------------------------------------------ *
 *  Game state
 * ------------------------------------------------------------------ */

const STORAGE_BEST = 'midnight-apex-best';
const STORAGE_MUTE = 'midnight-apex-muted';

const game = {
  screen: 'boot',
  carIndex: 0,
  rivalIndex: 1,
  quality: 'auto',
  muted: false,
  paused: false,
  audioReady: false,
  best: Number.parseFloat(localStorage.getItem(STORAGE_BEST)) || null,
};

try {
  game.muted = localStorage.getItem(STORAGE_MUTE) === '1';
} catch {
  game.muted = false;
}

const world = new World(dom.canvas);
const audio = new EngineAudio();
audio.muted = game.muted;

let race = null;
let lastFrame = performance.now();
let cameraMode = 0;
const cameraNames = ['CHASE', 'HOOD', 'SIDE'];

const input = {
  key: false,
  touch: false,
  get throttle() { return this.key || this.touch; },
};

/* ------------------------------------------------------------------ *
 *  Boot
 * ------------------------------------------------------------------ */

function bootProgress(pct, label) {
  const value = clamp(pct, 0, 1);
  if (dom.bootBar) dom.bootBar.style.width = `${Math.round(value * 100)}%`;
  setText(dom.bootPct, `${String(Math.round(value * 100)).padStart(2, '0')}%`);
  if (label) setText(dom.bootLabel, label);
}

async function boot() {
  bootProgress(0.04, 'CALIBRATING THE STRIP');
  applyMenuAccent();
  refreshAudioButtons();
  initTach();
  updateBestReadout();

  try {
    await world.init();
    bootProgress(0.18, 'BUILDING SECTOR 09');

    await sleep(120);
    await world.loadCars((progress, car) => {
      bootProgress(0.18 + progress * 0.74, `ROLLING OUT ${car.brand} ${car.name}`);
    });

    bootProgress(0.95, 'WARMING THE TIRES');
    await document.fonts.ready.catch(() => {});
    await sleep(260);
    bootProgress(1, 'READY TO LAUNCH');
    await sleep(280);

    enterMenu();
    dom.startBtn.disabled = false;
    dom.startBtn.querySelector('.start-copy small').textContent = 'LIGHTS OUT';
  } catch (error) {
    console.error(error);
    bootProgress(1, 'LOAD FAILED — CHECK CONSOLE');
    if (dom.bootBar) dom.bootBar.style.background = 'linear-gradient(90deg,#7a1a04,#ff2f1e)';
    setText(dom.bootPct, 'ERR');
    const p = dom.boot.querySelector('.boot-center p');
    if (p) p.textContent = 'Unable to load the strip. Serve this folder over HTTP and reload.';
  }
}

/* ------------------------------------------------------------------ *
 *  Menu
 * ------------------------------------------------------------------ */

function applyMenuAccent() {
  const car = CARS[game.carIndex];
  document.documentElement.style.setProperty('--accent', car.accent);
  document.documentElement.style.setProperty('--accent-deep', car.accent2);
  document.documentElement.style.setProperty('--accent-soft', car.accent);
}

function renderCar(index) {
  const car = CARS[index];
  const s = car.stats;

  setText(dom.carIndex, car.number);
  setText(dom.carTier, car.tier);
  setText(dom.carBrand, car.brand);
  setText(dom.carName, car.name);
  setText(dom.carTrim, car.trim);
  setText(dom.carEngine, car.engine);
  setText(dom.statHp, s.hp.toLocaleString('en-US'));
  setText(dom.statTq, s.torque.toLocaleString('en-US'));
  setText(dom.statWeight, s.weight.toLocaleString('en-US'));
  dom.stat060.innerHTML = `${s.zeroTo60.toFixed(1)}<i>s</i>`;
  dom.statQuarter.innerHTML = `${s.quarter.toFixed(1)}<i>s</i>`;
  dom.statTrap.innerHTML = `${s.trap}<i>mph</i>`;
  setText(dom.statDrive, car.drive);
  setText(dom.statTrans, car.transmission);
  setText(dom.statClass, `${car.class} / APEX`);
  setText(dom.carNote, car.note);
  dom.carHighlights.innerHTML = car.highlights.map((h) => `<span>${h}</span>`).join('');

  dom.cards.forEach((card, i) => {
    card.classList.toggle('selected', i === index);
    card.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });

  applyMenuAccent();
}

function selectCar(index) {
  const next = ((index % CARS.length) + CARS.length) % CARS.length;
  if (next === game.carIndex && game.screen === 'menu') return;
  game.carIndex = next;
  renderCar(next);
  world.setMenuCar(next);
  audio.backfire(0.32);
}

function enterMenu() {
  game.screen = 'menu';
  game.paused = false;
  race = null;
  hide(dom.boot);
  hide(dom.hud);
  hide(dom.result);
  hide(dom.pauseModal);
  show(dom.menu);
  dom.startBtn.disabled = false;
  renderCar(game.carIndex);
  world.setMenuCar(game.carIndex);
  if (audio.ctx) audio.setRpm(900, 0, 0, 0, false);
  refreshAudioButtons();
}

function updateBestReadout() {
  setText(dom.bestTime, game.best == null ? '--.---' : game.best.toFixed(3));
  if (dom.bestLine) {
    const pct = game.best == null ? 0 : clamp((13.5 - game.best) / 5.5, 0.08, 1) * 100;
    dom.bestLine.style.width = `${pct}%`;
  }
}

function cycleQuality() {
  const modes = ['auto', 'high', 'low'];
  game.quality = modes[(modes.indexOf(game.quality) + 1) % modes.length];
  world.setQuality(game.quality);
  const labels = { auto: 'GFX AUTO', high: 'GFX HIGH', low: 'GFX LOW' };
  setText(dom.qualityBtn, labels[game.quality]);
  dom.qualityBtn.dataset.mode = game.quality;
}

/* ------------------------------------------------------------------ *
 *  Audio
 * ------------------------------------------------------------------ */

async function ensureAudio() {
  if (game.audioReady) return true;
  try {
    await audio.start();
    audio.setMuted(game.muted);
    game.audioReady = true;
    refreshAudioButtons();
    return true;
  } catch (error) {
    console.warn('Audio unavailable', error);
    return false;
  }
}

function refreshAudioButtons() {
  const on = !game.muted;
  dom.audioBtn?.classList.toggle('muted', !on);
  const label = dom.audioBtn?.querySelector('span');
  if (label) label.textContent = on ? 'SOUND ON' : 'SOUND OFF';
  if (dom.audioBtn) dom.audioBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  dom.hudAudioBtn?.classList.toggle('muted', !on);
  const hudLabel = dom.hudAudioBtn?.querySelector('b');
  if (hudLabel) hudLabel.textContent = on ? 'ON' : 'OFF';
}

async function toggleMute() {
  game.muted = !game.muted;
  if (!game.muted) await ensureAudio();
  audio.setMuted(game.muted);
  try { localStorage.setItem(STORAGE_MUTE, game.muted ? '1' : '0'); } catch {}
  refreshAudioButtons();
}

/* ------------------------------------------------------------------ *
 *  Tachometer
 * ------------------------------------------------------------------ */

const TACH = { cx: 160, cy: 147, r: 104, start: 150, sweep: 240, maxRpm: 8000 };

function tachPoint(angleDeg, radius) {
  const a = (angleDeg * Math.PI) / 180;
  return [TACH.cx + Math.cos(a) * radius, TACH.cy + Math.sin(a) * radius];
}

function initTach() {
  if (!dom.tachTrack || !dom.tachArc || !dom.tachTicks) return;
  const [sx, sy] = tachPoint(TACH.start, TACH.r);
  const [ex, ey] = tachPoint(TACH.start + TACH.sweep, TACH.r);
  const d = `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${TACH.r} ${TACH.r} 0 1 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  dom.tachTrack.setAttribute('d', d);
  dom.tachArc.setAttribute('d', d);
  dom.tachArc.setAttribute('pathLength', '100');
  dom.tachArc.style.strokeDasharray = '0 100';
  dom.tachArc.style.strokeLinecap = 'round';

  let markup = '';
  for (let i = 0; i <= 16; i++) {
    const major = i % 2 === 0;
    const angle = TACH.start + (i / 16) * TACH.sweep;
    const [x1, y1] = tachPoint(angle, TACH.r - (major ? 14 : 8));
    const [x2, y2] = tachPoint(angle, TACH.r - 2);
    markup += `<line class="${major ? 'major' : ''}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    if (major) {
      const [tx, ty] = tachPoint(angle, TACH.r - 27);
      markup += `<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}">${i / 2}</text>`;
    }
  }
  dom.tachTicks.innerHTML = markup;
}

function updateTach(rpm) {
  const frac = clamp(rpm / TACH.maxRpm, 0, 1);
  const angle = TACH.start + frac * TACH.sweep;
  if (dom.tachNeedle) dom.tachNeedle.setAttribute('transform', `rotate(${angle.toFixed(2)} 160 147)`);
  if (dom.tachArc) dom.tachArc.style.strokeDasharray = `${(frac * 100).toFixed(2)} 100`;
  setText(dom.rpmReadout, (rpm / 1000).toFixed(1));
}

/* ------------------------------------------------------------------ *
 *  Race flow
 * ------------------------------------------------------------------ */

function pickRival(playerIndex) {
  const options = CARS.map((_, i) => i).filter((i) => i !== playerIndex);
  return options[Math.floor(Math.random() * options.length)];
}

function startRace() {
  const player = CARS[game.carIndex];
  game.rivalIndex = pickRival(game.carIndex);
  const rival = CARS[game.rivalIndex];

  world.prepareRace(game.carIndex, game.rivalIndex);
  world.setCameraMode(0);
  cameraMode = 0;
  updateCameraLabel();

  const targetEt = player.stats.quarter + rnd(-0.18, 0.32);
  const rivalReaction = rnd(0.045, 0.28);

  race = {
    phase: 'staging',
    time: 0,
    greenAt: null,
    rivalReaction,
    finishTimer: 0,
    tree: { pre: [false, false], amber: [false, false, false], green: false, red: false },
    treeKey: '',
    message: '',
    player: {
      car: player,
      distance: 0,
      speed: 0,
      rpm: 900,
      gear: 1,
      accel: 0,
      throttle: 0,
      wheelspin: 0,
      launched: false,
      finished: false,
      launchAt: null,
      launchRpm: 0,
      rt: null,
      et: 0,
      sixty: null,
      eighth: null,
      trap: 0,
      shiftTimer: 0,
      shiftFlashTimer: 0,
      limiter: 0,
      perfectShifts: 0,
      throttleHeld: false,
    },
    rival: {
      car: rival,
      distance: 0,
      speed: 0,
      accel: 0,
      wheelspin: 0,
      launched: false,
      finished: false,
      launchAt: null,
      targetEt,
      trap: rival.stats.trap + rnd(-2, 4),
      name: `K. ${RIVAL_NAMES[Math.floor(Math.random() * RIVAL_NAMES.length)]}`,
      finishEt: null,
    },
  };

  setText(dom.rivalName, race.rival.name);
  setText(dom.rivalCar, `${rival.name} ${rival.trim}`);
  setText(dom.gearReadout, '1');
  setText(dom.etReadout, '0.000');
  setText(dom.speedReadout, '000');
  setText(dom.rtReadout, '--');
  setText(dom.sixtyReadout, '--');
  setText(dom.eighthReadout, '--');
  setText(dom.progressNum, '000');
  if (dom.progressFill) dom.progressFill.style.width = '0%';
  if (dom.progressMarker) dom.progressMarker.style.left = '0%';
  setCameraMessage(`HOLD ${THROTTLE_HINT} TO REV`, false);
  setTreeStatus('STAGED');

  hide(dom.menu);
  hide(dom.result);
  hide(dom.creditsModal);
  hide(dom.pauseModal);
  show(dom.hud);
  game.screen = 'hud';
  game.paused = false;

  input.key = false;
  input.touch = false;
  lastFrame = performance.now();

  ensureAudio();
}

function setTreeStatus(text) {
  setText(dom.treeStatus, text);
}

const TOUCH_INPUT = typeof window.matchMedia === 'function'
  && window.matchMedia('(pointer: coarse)').matches;
const THROTTLE_HINT = TOUCH_INPUT ? '<b>THROTTLE</b>' : '<b>W</b>';

function setCameraMessage(html, green = false) {
  if (!dom.raceMessage) return;
  if (race) {
    if (race.message === html) return;
    race.message = html;
  }
  dom.raceMessage.innerHTML = html;
  dom.raceMessage.classList.toggle('green', green);
}

function flashCenter(text) {
  if (!dom.centerFlash) return;
  dom.centerFlash.textContent = text;
  dom.centerFlash.classList.remove('show');
  void dom.centerFlash.offsetWidth;
  dom.centerFlash.classList.add('show');
}

function flashShift(perfect = false) {
  if (!dom.shiftFlash) return;
  dom.shiftFlash.classList.toggle('perfect', perfect);
  dom.shiftFlash.classList.remove('show');
  void dom.shiftFlash.offsetWidth;
  dom.shiftFlash.classList.add('show');
}

function treeSnapshot() {
  const t = race.time;
  race.tree.pre = [t >= 0.18, t >= 0.46];
  race.tree.amber = [t >= TRACK.treeDelay, t >= TRACK.treeDelay + TRACK.amberGap, t >= TRACK.treeDelay + TRACK.amberGap * 2];
  race.tree.green = race.phase !== 'staging' && t >= TRACK.greenDelay;
  race.tree.red = false;
}

function pushTree() {
  const key = [...race.tree.pre, ...race.tree.amber, race.tree.green, race.tree.red].map(Number).join('');
  if (key === race.treeKey) return;
  race.treeKey = key;
  world.setTree({
    pre: race.tree.pre,
    amber: race.tree.amber,
    green: race.tree.green,
    red: race.tree.red,
  });

  const bulbs = document.querySelectorAll('#hud [data-bulb]');
  bulbs.forEach((bulb) => {
    const id = bulb.dataset.bulb;
    let on = false;
    if (id === 'pre0') on = race.tree.pre[0];
    if (id === 'pre1') on = race.tree.pre[1];
    if (id === 'amber0') on = race.tree.amber[0];
    if (id === 'amber1') on = race.tree.amber[1];
    if (id === 'amber2') on = race.tree.amber[2];
    if (id === 'green') on = race.tree.green;
    if (id === 'red') on = race.tree.red;
    bulb.classList.toggle('on', on);
  });
}

function launchPlayer() {
  if (!race || race.player.launched) return;
  const p = race.player;
  p.launched = true;
  p.launchAt = race.time;
  p.rt = Math.max(0, race.time - (race.greenAt ?? race.time));
  p.launchRpm = p.rpm;
  p.et = 0;
  p.gear = 1;
  p.limiter = 0;

  const optimal = clamp(1 - Math.abs(p.launchRpm - 5100) / 2600, 0, 1);
  p.wheelspin = 0.26 + (1 - optimal) * 0.52;
  p.launchBog = clamp((3000 - p.launchRpm) / 2100, 0, 1);

  race.phase = 'racing';
  setCameraMessage('SHIFT ON THE LIGHT', true);
  flashCenter('GO');
  setTreeStatus('GREEN');
  audio.backfire(1);
  world.flameBurst(1);
}

function requestShift() {
  if (!race || race.phase !== 'racing') return;
  const p = race.player;
  if (!p.launched || p.finished) return;
  const car = p.car;
  if (p.gear >= car.stats.gearRatios.length) return;

  const rpm = p.rpm;
  if (rpm < 2800) {
    setText(dom.shiftState, 'TOO EARLY');
    return;
  }

  const perfect = rpm >= car.stats.shiftRpm - 420 && rpm <= car.stats.redline + 40;
  const early = rpm < 3900;

  p.gear += 1;
  p.shiftTimer = perfect ? 0.12 : early ? 0.3 : 0.2;
  p.limiter = 0;
  p.wheelspin = Math.max(p.wheelspin, perfect ? 0.12 : 0.24);
  if (perfect) p.perfectShifts += 1;

  audio.shiftBurst();
  flashShift(perfect);
  setText(dom.shiftState, perfect ? 'PERFECT' : early ? 'EARLY' : 'SHIFT');

  if (perfect) {
    flashCenter('PERFECT');
  }
}

function updateTreeAndStaging(dt) {
  const p = race.player;

  if (race.phase === 'staging') {
    const revving = input.throttle;
    p.throttleHeld = revving;
    const target = revving ? 5500 + Math.sin(race.time * 8.5) * 170 : 900;
    p.rpm = damp(p.rpm, target, revving ? 3.1 : 2.2, dt);
    p.throttle = revving ? clamp((p.rpm - 900) / 4300, 0, 1) : 0;

    if (race.time < TRACK.treeDelay) {
      setCameraMessage(revving ? 'REVS BUILDING' : `HOLD ${THROTTLE_HINT} TO REV`, false);
      setTreeStatus('STAGED');
    } else if (race.time < TRACK.greenDelay) {
      setCameraMessage('WATCH THE <b>AMBER</b>', false);
      setTreeStatus('AMBER');
    }

    if (race.time >= TRACK.greenDelay) {
      race.phase = 'green';
      race.greenAt = race.time;
      race.tree.green = true;
      setTreeStatus('GREEN');
      if (p.throttleHeld) {
        setCameraMessage(`RELEASE ${THROTTLE_HINT} TO LAUNCH`, true);
      } else {
        setCameraMessage(`HIT ${THROTTLE_HINT} TO LAUNCH`, true);
      }
      flashCenter('GO');
      audio.backfire(0.55);
    }
    return;
  }

  if (race.phase === 'green') {
    const target = p.throttleHeld ? 5500 + Math.sin(race.time * 8.5) * 170 : 900;
    p.rpm = damp(p.rpm, target, 3.1, dt);
    if (race.time - race.greenAt > 0.92 && !p.launched) {
      p.launchRpm = p.rpm;
      launchPlayer();
    }
  }
}

function updatePlayer(dt) {
  const p = race.player;
  if (!p.launched || p.finished) return;
  const car = p.car;
  const s = car.stats;
  p.et = race.time - p.launchAt;

  if (p.shiftTimer > 0) p.shiftTimer = Math.max(0, p.shiftTimer - dt);
  if (p.shiftFlashTimer > 0) p.shiftFlashTimer = Math.max(0, p.shiftFlashTimer - dt);

  const ratio = s.gearRatios[p.gear - 1] * s.finalDrive;
  const rev = clamp((p.rpm - 700) / (s.redline - 700), 0, 1);
  const torqueCurve = 0.7 + Math.sin(Math.pow(rev, 0.82) * Math.PI * 0.97) * 0.34;
  let force = (s.torqueNm * torqueCurve * ratio) / s.wheelRadius * 1.25;
  let accel = force / s.massKg;

  if (p.wheelspin > 0.01) {
    accel *= 1 - Math.min(0.5, p.wheelspin * 0.58);
    p.wheelspin *= Math.exp(-dt * 1.75);
  }
  if (p.et < 1.5) accel *= 1 - 0.38 * (1 - p.et / 1.5);
  if (p.launchBog > 0 && p.et < 0.75) {
    accel *= 1 - p.launchBog * 0.45 * (1 - p.et / 0.75);
  }
  if (p.shiftTimer > 0) accel *= 0.08;

  const drag = 0.00035 * p.speed * p.speed + 0.25;
  accel = Math.max(-3, accel - drag);
  if (p.rpm >= s.redline - 40) accel *= 0.4;

  p.accel = accel;
  p.speed = Math.max(0, p.speed + accel * dt);
  p.distance += p.speed * dt;
  p.throttle = 1;

  // Clutch slip for the first fraction of a second, then engine speed follows
  // the drivetrain. This keeps launch rpm audible and connected to the tires.
  const wheelRps = p.speed / (2 * Math.PI * s.wheelRadius);
  const gearedRpm = (wheelRps * ratio * 60) + 900;
  if (p.et < 0.5) {
    const blend = p.et / 0.5;
    p.rpm = clamp(p.launchRpm * (1 - blend) + gearedRpm * blend, 850, s.redline + 130);
  } else {
    p.rpm = clamp(gearedRpm, 850, s.redline + 130);
  }

  if (p.rpm >= s.redline - 20) p.limiter += dt;
  else p.limiter = 0;
  const autoShiftAt = Math.min(s.redline + 100, s.shiftRpm + 150);
  if (p.rpm >= autoShiftAt || p.limiter > 0.32) requestShift();

  if (p.sixty == null && p.distance >= 18.288) p.sixty = p.et;
  if (p.eighth == null && p.distance >= 201.168) p.eighth = p.et;

  if (!p.finished && p.distance >= TRACK.quarterMile) {
    p.distance = TRACK.quarterMile;
    p.et = race.time - p.launchAt;
    p.trap = p.speed * 2.236936;
    p.finished = true;
    p.accel = 0;
    p.throttle = 0;
    race.phase = 'finish';
    race.finishTimer = 0;
    setCameraMessage('RUN COMPLETE', true);
    setTreeStatus('FINISH');
    flashCenter('FINISH');
    audio.backfire(0.75);
    world.flameBurst(0.8);
  }
}

function updateRival(dt) {
  const r = race.rival;
  if (!race.greenAt) return;
  const launchAt = race.greenAt + race.rivalReaction;
  if (race.time < launchAt) {
    r.wheelspin = 0;
    return;
  }
  if (!r.launched) {
    r.launched = true;
    r.launchAt = launchAt;
  }
  if (r.finished) return;

  const t = race.time - r.launchAt;
  const u = clamp(t / r.targetEt, 0, 1);
  r.distance = TRACK.quarterMile * Math.pow(u, 1.55);
  r.speed = (TRACK.quarterMile * 1.55 / r.targetEt) * Math.pow(u, 0.55);
  r.wheelspin = t < 1.1 ? 0.35 * (1 - t / 1.1) : 0;

  if (r.distance >= TRACK.quarterMile) {
    r.distance = TRACK.quarterMile;
    r.finished = true;
    r.finishEt = r.targetEt;
    r.speed = (TRACK.quarterMile * 1.55 / r.targetEt);
  }
}

function updateRace(dt) {
  if (!race) return;
  race.time += dt;
  treeSnapshot();
  pushTree();

  updateTreeAndStaging(dt);

  if (race.phase === 'racing' || race.phase === 'finish') {
    updatePlayer(dt);
    updateRival(dt);
  }

  if (race.phase === 'finish' || race.phase === 'done') {
    race.finishTimer += dt;
    updateRival(dt);
    if (race.phase === 'finish' && (race.finishTimer > 3.4 || (race.rival.finished && race.finishTimer > 1.65))) {
      showResult();
    }
  }

  updateHud();
  updateEngineAudio(dt);
}

function updateEngineAudio() {
  if (!game.audioReady || !race) return;
  const p = race.player;
  const active = race.phase !== 'done';
  const mph = p.speed * 2.236936;
  audio.setRpm(p.rpm, p.throttle, mph, p.wheelspin, active);
}

/* ------------------------------------------------------------------ *
 *  HUD
 * ------------------------------------------------------------------ */

function updateHud() {
  if (!race) return;
  const p = race.player;
  const r = race.rival;
  const car = p.car;

  setText(dom.etReadout, fmt(p.et, 3));
  setText(dom.rtReadout, p.rt == null ? '--' : fmt(p.rt, 3));
  setText(dom.sixtyReadout, p.sixty == null ? '--' : fmt(p.sixty, 2));
  setText(dom.eighthReadout, p.eighth == null ? '--' : fmt(p.eighth, 2));

  const gap = p.distance - r.distance;
  setText(dom.rivalGap, `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}`);
  const rivalPct = clamp((r.distance / Math.max(1, p.distance)) * 100, 0, 100);
  dom.rivalBar?.style.setProperty('--gap', `${rivalPct.toFixed(0)}%`);

  const progress = clamp(p.distance / TRACK.quarterMile, 0, 1);
  setText(dom.progressNum, pad3(p.distance));
  if (dom.progressFill) dom.progressFill.style.width = `${(progress * 100).toFixed(1)}%`;
  if (dom.progressMarker) dom.progressMarker.style.left = `${(progress * 100).toFixed(1)}%`;

  const mph = p.speed * 2.236936;
  setText(dom.speedReadout, String(Math.round(mph)).padStart(3, '0'));
  setText(dom.gearReadout, String(p.gear));
  updateTach(p.launched ? p.rpm : Math.max(900, p.rpm));

  const boost = p.throttle * clamp((p.rpm - 1200) / Math.max(1, car.stats.redline - 1200), 0, 1) * 11.8;
  if (dom.boostFill) dom.boostFill.style.width = `${(boost / 12) * 100}%`;
  setText(dom.boostReadout, boost.toFixed(1));
  dom.boostLed?.classList.toggle('on', boost > 2);

  const shiftStart = car.stats.shiftRpm - 850;
  dom.shiftLights.forEach((light, i) => {
    light.classList.toggle('on', p.rpm > shiftStart + i * 300);
  });
  const inWindow = p.rpm >= car.stats.shiftRpm - 380 && p.rpm <= car.stats.redline + 60;
  dom.gearHint?.classList.toggle('ready', inWindow && p.launched && !p.finished);

  if (p.finished) {
    setText(dom.shiftState, 'DONE');
  } else if (p.shiftTimer > 0) {
    setText(dom.shiftState, 'SHIFTING');
  } else if (inWindow && p.launched) {
    setText(dom.shiftState, 'SHIFT NOW');
  } else if (p.rpm >= car.stats.redline - 40 && p.launched) {
    setText(dom.shiftState, 'LIMITER');
  } else {
    setText(dom.shiftState, p.launched ? 'READY' : 'STAGED');
  }

  if (race.phase === 'racing' && p.launched && !p.finished) {
    const remain = Math.max(0, TRACK.quarterMile - p.distance);
    if (remain < 90 && remain > 0) {
      setCameraMessage(`${Math.round(remain)} <b>FT</b> TO GO`, true);
    } else {
      setCameraMessage(p.rt != null && p.rt < 0.12 ? 'GREAT REACTION — HOLD IT' : 'SHIFT ON THE LIGHT', false);
    }
  }
}

/* ------------------------------------------------------------------ *
 *  Results
 * ------------------------------------------------------------------ */

function showResult() {
  if (!race || race.phase === 'done') return;
  if (!race.player.finished) return;

  race.phase = 'done';
  game.screen = 'result';
  game.paused = false;
  setText(dom.shiftState, 'DONE');

  const p = race.player;
  const r = race.rival;
  const playerEt = p.finishEt ?? p.et;
  const rivalEt = r.finishEt ?? r.targetEt;
  const rivalName = r.car.name;
  const win = playerEt <= rivalEt;

  setText(dom.resultOutcome, win ? 'RUN COMPLETE / WIN' : 'RUN COMPLETE / LOSS');
  const headline = dom.resultHeadline;
  headline.textContent = win ? 'NIGHT TAKEN' : 'SO CLOSE';
  headline.classList.toggle('loss', !win);
  setText(dom.resultSub, `${p.car.brand} ${p.car.name} ${p.car.trim} vs ${r.car.brand} ${rivalName} ${r.car.trim}`);

  setText(dom.resultEt, fmt(playerEt, 3));
  setText(dom.resultSpeed, fmt(p.trap || p.speed * 2.236936, 1));
  setText(dom.resultRt, fmt(p.rt, 3));
  setText(dom.resultSixty, fmt(p.sixty, 2));
  setText(dom.resultEighth, fmt(p.eighth, 2));

  setText(dom.resultYou, fmt(playerEt, 3));
  setText(dom.resultRival, fmt(rivalEt, 3));
  setText(dom.resultRivalName, rivalName);

  const fastest = Math.min(playerEt, rivalEt);
  const slowest = Math.max(playerEt, rivalEt);
  const range = Math.max(0.001, slowest - fastest);
  const youPct = 45 + ((slowest - playerEt) / range) * 55;
  const rivalPct = 45 + ((slowest - rivalEt) / range) * 55;
  if (dom.youBar) dom.youBar.style.width = `${youPct.toFixed(1)}%`;
  if (dom.rivalResultBar) dom.rivalResultBar.style.width = `${rivalPct.toFixed(1)}%`;

  let newRecord = false;
  if (game.best == null || playerEt < game.best) {
    newRecord = true;
    game.best = playerEt;
    try { localStorage.setItem(STORAGE_BEST, String(playerEt)); } catch {}
  }
  setText(dom.resultBest, game.best == null ? '--.---' : fmt(game.best, 3));
  dom.newBest?.classList.toggle('hidden', !newRecord);
  updateBestReadout();

  hide(dom.hud);
  show(dom.result);
  audio.setRpm(900, 0, 0, 0, false);
  if (win) {
    flashShift(true);
    audio.backfire(0.55);
  }
}

/* ------------------------------------------------------------------ *
 *  Pause / navigation
 * ------------------------------------------------------------------ */

function pauseRace() {
  if (!race || game.screen !== 'hud' || game.paused) return;
  if (race.phase === 'done') return;
  game.paused = true;
  show(dom.pauseModal);
  if (game.audioReady) audio.setRpm(900, 0, 0, 0, false);
  input.key = false;
  input.touch = false;
  dom.throttleBtn?.classList.remove('held');
}

function resumeRace() {
  if (!game.paused) return;
  game.paused = false;
  hide(dom.pauseModal);
  lastFrame = performance.now();
}

function returnToGarage() {
  game.paused = false;
  hide(dom.pauseModal);
  hide(dom.result);
  hide(dom.hud);
  race = null;
  input.key = false;
  input.touch = false;
  cameraMode = 0;
  world.setCameraMode(0);
  updateCameraLabel();
  enterMenu();
}

function updateCameraLabel() {
  setText(dom.cameraLabel, `${cameraNames[cameraMode]} CAM`);
  const label = dom.camBtn?.querySelector('b');
  if (label) label.textContent = cameraNames[cameraMode];
}

function cycleCamera() {
  cameraMode = (cameraMode + 1) % 3;
  world.setCameraMode(cameraMode);
  updateCameraLabel();
}

/* ------------------------------------------------------------------ *
 *  Input
 * ------------------------------------------------------------------ */

function handleThrottleDown() {
  if (game.screen === 'menu') return;
  if (!race) return;

  if (race.phase === 'staging') {
    race.player.throttleHeld = true;
    ensureAudio();
    setCameraMessage(`HOLD ${THROTTLE_HINT} TO REV`, false);
    return;
  }

  if (race.phase === 'green') {
    if (!race.player.launched) {
      race.player.throttleHeld = true;
      launchPlayer();
    }
  }
}

function handleThrottleUp() {
  if (!race) return;
  if (race.phase === 'staging') {
    race.player.throttleHeld = false;
    return;
  }
  if (race.phase === 'green' && !race.player.launched) {
    race.player.throttleHeld = false;
    launchPlayer();
  }
}

function setKeyThrottle(held) {
  if (held) {
    if (!input.key) {
      input.key = true;
      handleThrottleDown();
    }
  } else if (input.key) {
    input.key = false;
    handleThrottleUp();
  }
}

function setTouchThrottle(held) {
  if (held) {
    if (!input.touch) {
      input.touch = true;
      handleThrottleDown();
    }
  } else if (input.touch) {
    input.touch = false;
    handleThrottleUp();
  }
}

/* ------------------------------------------------------------------ *
 *  Events
 * ------------------------------------------------------------------ */

dom.cards.forEach((card) => {
  card.addEventListener('click', () => {
    selectCar(Number(card.dataset.car));
  });
});

dom.startBtn?.addEventListener('click', async () => {
  if (game.screen !== 'menu') return;
  await ensureAudio();
  audio.backfire(0.7);
  startRace();
});

dom.qualityBtn?.addEventListener('click', cycleQuality);

dom.audioBtn?.addEventListener('click', toggleMute);
dom.hudAudioBtn?.addEventListener('click', toggleMute);

dom.creditsBtn?.addEventListener('click', () => show(dom.creditsModal));
dom.resultCredits?.addEventListener('click', () => show(dom.creditsModal));
dom.closeCredits?.addEventListener('click', () => hide(dom.creditsModal));
dom.creditsModal?.querySelectorAll('[data-close-modal]').forEach((el) => {
  el.addEventListener('click', () => hide(dom.creditsModal));
});

dom.camBtn?.addEventListener('click', cycleCamera);
dom.shiftBtn?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  requestShift();
});

dom.throttleBtn?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  dom.throttleBtn.setPointerCapture?.(event.pointerId);
  dom.throttleBtn.classList.add('held');
  setTouchThrottle(true);
});
const releaseThrottle = (event) => {
  event?.preventDefault?.();
  dom.throttleBtn?.classList.remove('held');
  setTouchThrottle(false);
};
dom.throttleBtn?.addEventListener('pointerup', releaseThrottle);
dom.throttleBtn?.addEventListener('pointercancel', releaseThrottle);
dom.throttleBtn?.addEventListener('pointerleave', (event) => {
  if (event.buttons) releaseThrottle(event);
});

dom.againBtn?.addEventListener('click', () => {
  hide(dom.result);
  startRace();
});

dom.garageBtn?.addEventListener('click', returnToGarage);
dom.resumeBtn?.addEventListener('click', resumeRace);
dom.pauseGarageBtn?.addEventListener('click', returnToGarage);

dom.pauseModal?.querySelector('[data-close-modal]')?.addEventListener('click', resumeRace);

window.addEventListener('keydown', (event) => {
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (event.code === 'KeyM') {
    event.preventDefault();
    toggleMute();
    return;
  }

  if (event.code === 'KeyC' && game.screen === 'hud') {
    event.preventDefault();
    cycleCamera();
    return;
  }

  if (event.code === 'Escape') {
    if (!dom.creditsModal.classList.contains('hidden')) {
      hide(dom.creditsModal);
    } else if (game.screen === 'hud') {
      game.paused ? resumeRace() : pauseRace();
    }
    return;
  }

  if (game.screen === 'menu') {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      event.preventDefault();
      selectCar(game.carIndex - 1);
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      event.preventDefault();
      selectCar(game.carIndex + 1);
    } else if (event.code === 'Enter') {
      event.preventDefault();
      dom.startBtn?.click();
    }
    return;
  }

  if (game.screen === 'hud') {
    if (event.code === 'KeyW' || event.code === 'ArrowUp') {
      event.preventDefault();
      if (!event.repeat) setKeyThrottle(true);
      return;
    }
    if (event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'ArrowRight') {
      event.preventDefault();
      if (!event.repeat) requestShift();
      return;
    }
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'KeyW' || event.code === 'ArrowUp') {
    event.preventDefault();
    setKeyThrottle(false);
  }
});

window.addEventListener('blur', () => {
  if (race && game.screen === 'hud' && !game.paused) pauseRace();
  input.key = false;
  input.touch = false;
  dom.throttleBtn?.classList.remove('held');
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && race && game.screen === 'hud' && !game.paused) pauseRace();
});

window.addEventListener('resize', () => world.resize());

// ORBIT THE HERO CAR WITH A DRAG
let orbitDrag = null;
dom.canvas.addEventListener('pointerdown', (event) => {
  if (game.screen !== 'menu') return;
  orbitDrag = { x: event.clientX };
  dom.canvas.setPointerCapture?.(event.pointerId);
});
dom.canvas.addEventListener('pointermove', (event) => {
  if (!orbitDrag || game.screen !== 'menu') return;
  world.lookAtMenu((event.clientX - orbitDrag.x) * 0.006);
  orbitDrag.x = event.clientX;
});
dom.canvas.addEventListener('pointerup', () => { orbitDrag = null; });
dom.canvas.addEventListener('pointercancel', () => { orbitDrag = null; });

/* ------------------------------------------------------------------ *
 *  Main loop
 * ------------------------------------------------------------------ */

function worldState(extra = {}) {
  if (!race) return { mode: 'menu' };
  const p = race.player;
  const r = race.rival;
  const mode = race.phase === 'staging' && !p.launched
    ? 'staging'
    : race.phase === 'finish' || race.phase === 'done'
      ? 'finish'
      : race.phase === 'green' && !p.launched
        ? 'staging'
        : 'race';
  return {
    mode,
    player: {
      distance: p.distance,
      speed: p.speed,
      rpm: p.rpm,
      accel: p.accel,
      throttle: p.throttle,
      wheelspin: p.wheelspin,
      launched: p.launched,
    },
    rival: {
      distance: r.distance,
      speed: r.speed,
      rpm: 3000,
      accel: r.accel,
      throttle: 1,
      wheelspin: r.wheelspin,
      launched: r.launched,
    },
    ...extra,
  };
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  const raw = (timestamp - lastFrame) / 1000;
  lastFrame = timestamp;
  const dt = clamp(Number.isFinite(raw) ? raw : 0.016, 0.0001, 0.045);

  if (game.screen === 'boot') return;
  if (game.paused) return;

  if (game.screen === 'menu') {
    world.update(dt, { mode: 'menu' });
    return;
  }

  if (game.screen === 'hud' || game.screen === 'result') {
    if (race) {
      if (game.screen === 'hud') {
        updateRace(dt);
        world.update(dt, worldState());
      } else {
        race.time += dt;
        if (race.phase === 'done' && race.finishTimer < 6) race.finishTimer += dt;
        updateRival(dt);
        world.update(dt, worldState());
      }
    }
    return;
  }
}

/* ------------------------------------------------------------------ *
 *  Go
 * ------------------------------------------------------------------ */

renderCar(0);
updateCameraLabel();
refreshAudioButtons();
window.__apex = { world, game, audio, getRace: () => race };
boot();
requestAnimationFrame(frame);
