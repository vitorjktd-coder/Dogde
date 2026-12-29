// Entry point: boot, canvas sizing, input wiring, UI overlays and the main loop.
import { Input } from './input.js';
import { SoundSystem } from './audio.js';
import { buildWorld } from './world.js';
import { Game } from './game.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d', { alpha: false });
const bootEl = $('boot');
const bootMsg = $('bootMsg');
const titleUI = $('titleUI');
const howto = $('howto');
const pauseUI = $('pauseUI');
const deathUI = $('deathUI');
const victoryUI = $('victoryUI');
const touchEl = $('touch');

const view = { w: window.innerWidth, h: window.innerHeight, dpr: 1 };
let game = null;
let input = null;
let sound = null;
let lastState = null;
const isCoarse = window.matchMedia('(pointer: coarse)').matches;

function computeDpr() {
  const cap = window.innerWidth < 820 ? 2 : 1.75;
  return Math.max(1, Math.min(window.devicePixelRatio || 1, cap));
}

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  view.dpr = computeDpr();
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  if (game) { game.view.w = view.w; game.view.h = view.h; }
  if (game && game.state === 'title') game.realTime = game.realTime || 0;
}

const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res()));

function wantsTouchUI() {
  return isCoarse || window.innerWidth <= 820;
}

function fillStats(el, stats, mode) {
  const items = mode === 'victory'
    ? [[stats.time, 'Tempo de jornada'], [`${stats.districts}/3`, 'Áreas libertadas'], [String(stats.kills), 'Inimigos derrotados'], [`x${stats.combo}`, 'Melhor combo'], [String(stats.dodges), 'Esquivas perfeitas']]
    : [[`${stats.districts}/3`, 'Áreas libertadas'], [String(stats.kills), 'Inimigos derrotados'], [stats.time, 'Tempo em jogo']];
  el.innerHTML = items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
}

function syncState() {
  const st = game.state;
  if (st === lastState) {
    // touch layout can change with resize
    if (st === 'playing') touchEl.classList.toggle('hidden', !wantsTouchUI());
    return;
  }
  lastState = st;
  titleUI.classList.toggle('hidden', st !== 'title');
  pauseUI.classList.toggle('hidden', st !== 'paused');
  deathUI.classList.toggle('hidden', st !== 'dead');
  victoryUI.classList.toggle('hidden', st !== 'victory');
  howto.classList.add('hidden');
  touchEl.classList.toggle('hidden', !(st === 'playing' && wantsTouchUI()));
  document.body.classList.toggle('in-game', st !== 'title');
  canvas.style.cursor = st === 'playing' ? 'none' : 'default';
  if (st !== 'playing') input.releaseAll();
  if (st === 'dead') {
    fillStats($('deathStats'), game.stats(), 'death');
    const retry = $('btnRetry');
    if (retry) setTimeout(() => retry.focus({ preventScroll: true }), 60);
  }
  if (st === 'victory') {
    fillStats($('victoryStats'), game.stats(), 'victory');
    const again = $('btnAgain');
    if (again) setTimeout(() => again.focus({ preventScroll: true }), 60);
  }
  if (st === 'title') sound.setIntensity(1);
  if (st === 'playing' || st === 'title') document.activeElement?.blur?.();
}

function toggleMute() {
  if (!sound) return;
  const on = sound.toggle();
  const btn = $('btnMute');
  if (btn) btn.textContent = on ? 'SOM: LIGADO' : 'SOM: DESLIGADO';
  if (on) sound.start();
  if (game && game.state === 'playing') game.showToast(on ? 'Som ligado' : 'Som desligado', '#7fe3d4', 1.3);
}

function releaseFocusAndStart() {
  document.activeElement?.blur?.();
}

function startRun() {
  if (input) input.releaseAll();
  sound.start();
  game.startRun();
  lastState = null;
  sound.play('click');
  syncState();
}

function bindUI() {
  $('btnStart').addEventListener('click', () => { releaseFocusAndStart(); startRun(); });
  $('btnHow').addEventListener('click', () => { sound.init(); sound.start(); sound.play('click'); howto.classList.remove('hidden'); });
  $('btnHowClose').addEventListener('click', () => { sound.play('click'); howto.classList.add('hidden'); $('btnHow')?.focus({ preventScroll: true }); });
  $('btnHowOk').addEventListener('click', () => { sound.play('click'); howto.classList.add('hidden'); releaseFocusAndStart(); startRun(); });
  howto.addEventListener('pointerdown', (e) => { if (e.target === howto) howto.classList.add('hidden'); });

  $('btnResume').addEventListener('click', () => { sound.play('click'); game.resume(); releaseFocusAndStart(); lastState = null; syncState(); });
  $('btnRestart').addEventListener('click', () => { sound.play('click'); game.restart(); releaseFocusAndStart(); lastState = null; input.releaseAll(); syncState(); });
  $('btnMute').addEventListener('click', () => { toggleMute(); });
  $('btnRetry').addEventListener('click', () => { sound.play('click'); game.restart(); releaseFocusAndStart(); input.releaseAll(); lastState = null; syncState(); });
  $('btnAgain').addEventListener('click', () => { sound.play('click'); game.restart(); releaseFocusAndStart(); input.releaseAll(); lastState = null; syncState(); });
  $('btnExplore').addEventListener('click', () => { sound.play('click'); game.dismissVictory(); releaseFocusAndStart(); lastState = null; input.releaseAll(); syncState(); });

  // ---- touch controls ----
  const joyZone = $('joyZone'), joyBase = $('joyBase'), joyKnob = $('joyKnob');
  let joyId = null, joyCx = 0, joyCy = 0;
  const JOY_R = 42;
  const joyStart = (e) => {
    if (joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    const r = joyBase.getBoundingClientRect();
    joyCx = r.left + r.width / 2;
    joyCy = r.top + r.height / 2;
    input.touchMode = true;
    try { joyZone.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    joyMove(e);
  };
  const joyMove = (e) => {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - joyCx, dy = e.clientY - joyCy;
    const len = Math.hypot(dx, dy);
    if (len > JOY_R) { dx = (dx / len) * JOY_R; dy = (dy / len) * JOY_R; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.joy.x = dx / JOY_R;
    input.joy.y = dy / JOY_R;
    input.joy.active = true;
  };
  const joyEnd = (e) => {
    if (e.pointerId !== joyId) return;
    joyId = null;
    joyKnob.style.transform = '';
    input.joy.x = 0; input.joy.y = 0; input.joy.active = false;
  };
  joyZone.addEventListener('pointerdown', joyStart);
  joyZone.addEventListener('pointermove', joyMove);
  joyZone.addEventListener('pointerup', joyEnd);
  joyZone.addEventListener('pointercancel', joyEnd);
  joyZone.addEventListener('lostpointercapture', joyEnd);

  const tAtk = $('tAtk'), tDash = $('tDash'), tFury = $('tFury');
  tAtk.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input.touchMode = true;
    input.press('attack');
    input.setAttackHeld(true);
    tAtk.classList.add('on');
    try { tAtk.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  const endAtk = () => { input.setAttackHeld(false); tAtk.classList.remove('on'); };
  tAtk.addEventListener('pointerup', endAtk);
  tAtk.addEventListener('pointercancel', endAtk);
  tAtk.addEventListener('lostpointercapture', endAtk);
  const tapBtn = (btn, action, hold) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.touchMode = true;
      input.press(action);
      btn.classList.add('on');
      if (hold) {
        btn._hold = setInterval(() => input.press(action), 140);
      }
      try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    const up = () => {
      btn.classList.remove('on');
      if (btn._hold) { clearInterval(btn._hold); btn._hold = null; }
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
  };
  tapBtn(tDash, 'dash');
  tapBtn(tFury, 'fury', true);
  $('tPause').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (game.state === 'playing') { game.pause(); lastState = null; syncState(); }
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game && game.state === 'playing') { game.pause(); lastState = null; syncState(); }
  });
  window.addEventListener('keydown', (e) => {
    // Space/Enter on title should not scroll or activate hidden controls
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && game && game.state === 'title') {
      if (!document.activeElement || document.activeElement === document.body) startRun();
    }
    if (e.code === 'Escape' && !howto.classList.contains('hidden')) howto.classList.add('hidden');
  });
}

function tickFactory() {
  let last = performance.now();
  return function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    // global hotkeys
    if (input.take('mute')) toggleMute();
    if (input.take('pause')) {
      if (game.state === 'playing') { game.pause(); lastState = null; syncState(); }
      else if (game.state === 'paused') { game.resume(); lastState = null; syncState(); }
    }

    game.cursorScreen = (!input.touchMode && game.state === 'playing' && (performance.now() - input.mouse.movedAt) < 5000)
      ? { x: input.mouse.x, y: input.mouse.y } : null;

    game.view.w = view.w;
    game.view.h = view.h;
    game.update(dt, input);
    syncState();

    // touch button glow when Fúria is ready
    const fury = $('tFury');
    if (fury && game.player) fury.classList.toggle('ready', game.player.fury >= game.player.furyMax - 0.01);

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    game.render(ctx, view.w, view.h);

    input.endFrame();
    requestAnimationFrame(tick);
  };
}

async function boot() {
  resize();
  document.body.style.background = '#090913';
  try {
    await Promise.all([
      document.fonts.load('400 48px "Bebas Neue"', 'FANTASMA DO MORRO AÇÃO É 0123'),
      document.fonts.load('400 32px "Permanent Marker"', 'MORRO SAMBA AXÉ'),
      document.fonts.load('600 20px "Barlow Condensed"', 'OBJETIVO FÚRIA 0123'),
      document.fonts.load('500 16px "DM Sans"', 'O Comando tomou as três áreas.'),
    ]);
    await document.fonts.ready;
  } catch (err) {
    console.warn('Font load issue', err);
  }
  if (bootMsg) bootMsg.textContent = 'Pintando o morro…';
  await nextFrame();
  await nextFrame();

  sound = new SoundSystem();
  input = new Input(canvas);
  input.onFirstGesture = () => {
    if (!sound.started) { sound.init(); sound.start(); }
  };

  const world = buildWorld();
  if (bootMsg) bootMsg.textContent = 'Acendendo as luzes…';
  await nextFrame();

  game = new Game(world, sound);
  game.view.w = view.w;
  game.view.h = view.h;

  bindUI();
  // The input's pause handler is consumed in the tick; stop the title scene from
  // pausing before play.
  bootEl.classList.add('hidden');
  syncState();
  requestAnimationFrame(tickFactory());
}

boot().catch((err) => {
  console.error(err);
  if (bootMsg) {
    bootMsg.textContent = 'Não foi possível iniciar o jogo: ' + (err && err.message ? err.message : err);
    bootMsg.style.color = '#ff8a76';
  }
});

// Expose a tiny debug handle for automated checks.
window.__FANTASMA__ = {
  get game() { return game; },
  get input() { return input; },
  get sound() { return sound; },
  start: () => startRun(),
};
