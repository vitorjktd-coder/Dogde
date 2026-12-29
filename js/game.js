// Core game state: encounters, combat, objectives, FX bookkeeping.
import { clamp, TAU, angleDiff, formatTime, mulberry32 } from './utils.js';
import {
  W, H, PLAZAS, DISTRICTS, BOSS_INFO, PLAYER_START, NPC_START, GATE_RECT, CRISTO, GROUND_SCALE,
} from './world.js';
import { Player, makeEnemy } from './entities.js';
import { moveCircle, canStand, pointInWalk, isBlockedAt, gateBand } from './physics.js';
import { renderGame } from './render.js';
import { drawTitleScene } from './title.js';
import { movementVector } from './input.js';

const P_ATTACK_REACH = [80, 80, 94];
const P_ATTACK_ARC = [2.3, 2.3, 4.6];
const P_ATTACK_DMG = [20, 20, 34];

function rectContains(r, x, y, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

const GUIDE_LINES = [
  'Você voltou, Fantasma… O Comando tomou as três áreas do morro.',
  'Comece pelo Beco do Samba, aqui pertinho. Derrube o capitão Beto Bumbo.',
  'Clique ou J para golpear. Espaço para esquivar. Se esquivar na hora certa, o tempo desacelera.',
  'Cada golpe enche a Fúria. Quando a barra dourada estiver cheia, aperte Q.',
  'Com as três áreas livres, o portão do Largo do Cristo se abre. Cuidado com o Jaguar.',
];

const DANCER_PALETTES = [
  ['#f2c14e', '#d84a3f', '#2f9e97'],
  ['#ffd27a', '#e05a8a', '#3a7ca5'],
  ['#7fe3d4', '#f08a4b', '#f6e2ba'],
  ['#ff9d76', '#7b5cc4', '#f3d06a'],
  ['#f5e1ae', '#2d8d8a', '#d8423b'],
  ['#f4c15d', '#b8477c', '#2f7d6e'],
];

export class Game {
  constructor(world, sound) {
    this.world = world;
    this.sound = sound;
    this.state = 'title';
    this.view = { w: 1440, h: 900 };
    this.realTime = 0;
    this.worldTime = 0;
    this.cam = { x: PLAZAS[0].x + PLAZAS[0].w / 2, y: PLAZAS[0].y + PLAZAS[0].h / 2, zoom: 1 };
    this.ambientRng = mulberry32(4242);
    this.ambient = [];
    for (let i = 0; i < 34; i++) {
      const kinds = ['mote', 'mote', 'petal'];
      const colors = ['#ffd27a', '#ffb36b', '#8ff0dc', '#ff9d76', '#ffe6b0'];
      this.ambient.push({
        x: (this.ambientRng() - 0.5) * 1500,
        y: (this.ambientRng() - 0.5) * 1000,
        vx: (this.ambientRng() - 0.5) * 20,
        vy: -8 - this.ambientRng() * 16,
        phase: this.ambientRng() * TAU,
        size: 1.2 + this.ambientRng() * 1.8,
        kind: kinds[Math.floor(this.ambientRng() * kinds.length)],
        color: colors[Math.floor(this.ambientRng() * colors.length)],
      });
    }
    this.reset();
  }

  // ------------------------------------------------------------------ setup
  reset() {
    const world = this.world;
    this.time = 0;
    this.kills = 0;
    this.hitsTaken = 0;
    this.damageDealt = 0;
    this.bestCombo = 0;
    this.perfectDodges = 0;
    this.enemies = [];
    this.projectiles = [];
    this.waves = [];
    this.pickups = [];
    this.particles = [];
    this.texts = [];
    this.slashes = [];
    this.afterimages = [];
    this.hitstop = 0;
    this.slowmo = 0;
    this.shake = 0;
    this.damageFlash = 0;
    this.perfectDodgeFlash = 0;
    this.perfectCd = 0;
    this.gateOpen = 0;
    this.gateTarget = 0;
    this.gateTimer = 0;
    this.gateSoundArmed = false;
    this.bossSpawned = false;
    this.bossActive = false;
    this.bossDefeated = false;
    this.victoryPending = false;
    this.victoryTimer = 0;
    this.victoryConfettiT = 0;
    this.deathTimer = 0;
    this.flagFlash = [0, 0, 0];
    this.banner = null;
    this.toast = null;
    this.dialog = null;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.guideLine = 0;
    this.nearGuide = false;
    this.attackHintT = 0;
    this.nearGateHint = false;

    this.districts = DISTRICTS.map((d) => ({
      id: d.id,
      key: d.key,
      name: d.name,
      label: d.label,
      tagline: d.tagline,
      color: d.color,
      center: { ...d.center },
      liberated: false,
      alerted: false,
      zone: PLAZAS.find((p) => p.id === d.key),
    }));
    this.captains = [];

    // district crews
    for (const d of DISTRICTS) {
      const zone = this.districts[d.id].zone;
      for (const s of d.spawns) {
        const e = makeEnemy(s.type, s.x, s.y, { district: d.id, zone, facing: Math.PI / 2 });
        this.enemies.push(e);
      }
      const cap = makeEnemy('captain', d.captain.x, d.captain.y, {
        district: d.id, zone, name: d.captain.name, title: d.captain.title, facing: Math.PI / 2,
      });
      this.captains[d.id] = cap;
      this.enemies.push(cap);
    }

    // Largo do Cristo: boss + two guards
    const largo = PLAZAS.find((p) => p.id === 'largo');
    for (const s of BOSS_INFO.spawns) {
      this.enemies.push(makeEnemy(s.type, s.x, s.y, { district: -2, zone: largo, facing: Math.PI / 2 }));
    }
    this.boss = makeEnemy('boss', BOSS_INFO.x, BOSS_INFO.y, {
      district: -2, zone: largo, name: BOSS_INFO.name, title: BOSS_INFO.title, facing: Math.PI / 2,
    });
    this.enemies.push(this.boss);
    this.bossGhost = this.boss.maxHp;

    // residents
    world.npcs = [{ kind: 'guide', x: NPC_START.x, y: NPC_START.y, facing: 0.7, glow: 1, name: 'DONA CIDA' }];

    this.player = new Player(PLAYER_START.x, PLAYER_START.y);
    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
    this.cam.zoom = this.baseZoom();
    this.controlState = {
      moveX: 0, moveY: 0, aimAngle: null, autoAim: true, assistAngle: null,
      attackPressed: false, attackHeld: false, dashPressed: false, furyPressed: false,
      interactPressed: false,
    };
    this.pointerWorld = { x: this.player.x, y: this.player.y };
  }

  baseZoom() {
    const { w, h } = this.view;
    if (w < 820) return clamp(w / 540, 0.72, 1.02);
    return clamp(Math.min(w / 1340, h / 810), 0.82, 1.22);
  }

  // ------------------------------------------------------------------ state transitions
  startRun() {
    this.reset();
    this.state = 'playing';
    this.sound.start();
    this.sound.setIntensity(1);
    this.showBanner('MORRO DA ESPERANÇA', 'O Comando tomou as três áreas. Liberte o morro.', '#f2b95a', 3.6, 'PORTAL DO MORRO');
    this.showFloatText(this.player.x, this.player.y - 46, 'A FANTASMA DESPERTA', '#ffe09a', 22, 1.6);
  }

  /** Soft reset from the pause menu / death / victory screens. */
  restart() {
    this.reset();
    this.state = 'playing';
    this.sound.setIntensity(1);
    this.showBanner('MORRO DA ESPERANÇA', 'O Comando tomou as três áreas. Liberte o morro.', '#f2b95a', 3.2, 'NOVA JORNADA');
  }

  pause() {
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    if (this.state === 'paused') this.state = 'playing';
  }

  dismissVictory() {
    if (this.state === 'victory') this.state = 'playing';
  }

  // ------------------------------------------------------------------ FX helpers
  addShake(n) {
    this.shake = Math.min(26, Math.max(this.shake, n) + n * 0.25);
  }

  addParticle(p) {
    if (this.particles.length > 620) this.particles.splice(0, this.particles.length - 600);
    const def = { x: 0, y: 0, vx: 0, vy: 0, life: 0.5, maxLife: 0.5, size: 2, color: '#fff', type: 'spark', gravity: 0, drag: 0, rot: 0, vr: 0 };
    const part = Object.assign(def, p);
    part.maxLife = part.maxLife || part.life;
    this.particles.push(part);
  }

  addBurst(x, y, color, count = 8, speed = 200, dir = null) {
    for (let i = 0; i < count; i++) {
      const a = dir !== null ? dir + (Math.random() - 0.5) * 1.7 : Math.random() * TAU;
      const sp = speed * (0.3 + Math.random() * 0.75);
      const life = 0.24 + Math.random() * 0.28;
      this.addParticle({
        type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life, maxLife: life, size: 1.5 + Math.random() * 2.1, color, drag: 0.9,
      });
    }
  }

  addDust(x, y, count = 4, color = '#d9c8ac', alpha = 0.55) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, sp = 10 + Math.random() * 32;
      const life = 0.4 + Math.random() * 0.35;
      this.addParticle({
        type: 'dust', x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 8, life, maxLife: life,
        size: 8 + Math.random() * 10, color, alpha, drag: 0.9,
      });
    }
  }

  addRing(x, y, color, r0, r1, life = 0.45) {
    this.addParticle({ type: 'ring', x, y, life, maxLife: life, size: r0, size1: r1, color });
  }

  addConfetti(n = 26, x = null, y = null) {
    const colors = ['#ffd27a', '#ff8d6b', '#7fe3d4', '#f4e2be', '#e4553f', '#c95b8d'];
    for (let i = 0; i < n; i++) {
      const px = x !== null ? x + (Math.random() - 0.5) * 220 : this.cam.x + (Math.random() - 0.5) * this.view.w;
      const py = y !== null ? y + (Math.random() - 0.5) * 120 : this.cam.y - this.view.h / 2 + 30;
      const life = 1.4 + Math.random() * 1.2;
      this.addParticle({
        type: 'confetti', x: px, y: py, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 140,
        life, maxLife: life, size: 3 + Math.random() * 4, color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 150, drag: 0.985, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  addDamageText(x, y, amount, kind = 'normal') {
    if (this.texts.length > 50) this.texts.shift();
    this.texts.push({
      x: x + (Math.random() - 0.5) * 14, y, vy: -52, life: 0.78, maxLife: 0.78,
      text: typeof amount === 'number' ? String(Math.round(amount)) : String(amount),
      color: kind === 'player' ? '#ff8a76' : kind === 'heavy' ? '#ffe09a' : '#fff6e2',
      size: kind === 'heavy' ? 28 : kind === 'player' ? 21 : 21,
      weight: 1,
    });
  }

  showFloatText(x, y, text, color = '#ffe09a', size = 22, dur = 1.0) {
    if (this.texts.length > 50) this.texts.shift();
    this.texts.push({ x, y, vy: -30, life: dur, maxLife: dur, text, color, size, weight: 0.5 });
  }

  addSlash(x, y, angle, arc, radius, kind = 'normal') {
    this.slashes.push({ x, y, angle, arc, radius, kind, t: 0, dur: kind === 'heavy' ? 0.28 : kind === 'enemy' ? 0.22 : 0.2 });
  }

  addAfterimage(player, strength = 1) {
    if (this.afterimages.length > 26) this.afterimages.shift();
    this.afterimages.push({
      x: player.x, y: player.y, facing: player.facing, attackAnim: player.attackAnim,
      state: player.state, t: 0, life: 0.28, strength,
    });
  }

  showBanner(title, sub = '', color = '#f2b95a', dur = 2.6, kicker = '') {
    this.banner = { title, sub, color, dur, t: 0, kicker };
  }

  showToast(text, color = '#ffe09a', dur = 2.0) {
    this.toast = { text, color, dur, t: 0 };
  }

  // ------------------------------------------------------------------ combat events
  onPerfectDodge(source) {
    if (this.perfectCd > 0) return;
    this.perfectCd = 0.8;
    this.slowmo = Math.max(this.slowmo, 0.5);
    this.perfectDodges++;
    this.perfectDodgeFlash = 1;
    this.player.addFury(16);
    this.addShake(2.5);
    this.addRing(this.player.x, this.player.y, '#9ef5ea', 16, 92, 0.42);
    this.addBurst(this.player.x, this.player.y, '#9ef5ea', 14, 240);
    this.showFloatText(this.player.x, this.player.y - 46, 'ESQUIVA PERFEITA', '#9ef5ea', 22, 1.05);
  }

  playerStrike(kind) {
    const p = this.player;
    const reach = P_ATTACK_REACH[kind];
    const arc = P_ATTACK_ARC[kind];
    const dmg = P_ATTACK_DMG[kind];
    let hits = 0;
    let killed = 0;
    for (const e of this.enemies.slice()) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > reach + e.r + 2) continue;
      const ang = Math.atan2(dy, dx);
      if (Math.abs(angleDiff(p.facing, ang)) > arc / 2 && d > e.r + p.r + 4) continue;
      this.applyHit(e, dmg, ang, kind);
      hits++;
    }
    if (hits > 0) {
      const heavy = kind === 2;
      this.hitstop = Math.max(this.hitstop, heavy ? 0.085 : 0.042);
      this.addShake(heavy ? 8.5 : 4);
      this.sound.play(heavy ? 'hitHeavy' : 'hit');
      p.addFury(heavy ? 15 : 8);
      this.comboCount += hits;
      this.comboTimer = 2.3;
      this.bestCombo = Math.max(this.bestCombo, this.comboCount);
    } else if (kind === 2) {
      this.addShake(2);
    }
  }

  playerFuryStrike() {
    const p = this.player;
    const radius = 94;
    let hits = 0;
    for (const e of this.enemies.slice()) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > radius + e.r) continue;
      const ang = Math.atan2(dy, dx);
      this.applyHit(e, 17, ang, 1);
      e.kx += Math.cos(ang) * 150;
      e.ky += Math.sin(ang) * 150;
      hits++;
    }
    // gold sparks around the spinning blade
    for (let i = 0; i < 3; i++) {
      const a = p.furyAngle + Math.random() * TAU;
      const rr = radius * (0.55 + Math.random() * 0.45);
      const life = 0.24 + Math.random() * 0.2;
      this.addParticle({
        type: 'spark', x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr,
        vx: Math.cos(a + 1.4) * 90, vy: Math.sin(a + 1.4) * 90, life, maxLife: life,
        size: 2 + Math.random() * 2, color: i === 0 ? '#fff1c4' : '#ffc45c', drag: 0.9,
      });
    }
    if (hits > 0) {
      this.sound.play('hit');
      this.addShake(3);
      this.hitstop = Math.max(this.hitstop, 0.018);
      this.comboCount += hits;
      this.comboTimer = 2.3;
      this.bestCombo = Math.max(this.bestCombo, this.comboCount);
    }
  }

  applyHit(e, dmg, ang, kind = 1) {
    if (e.dead) return;
    e.hp -= dmg;
    this.damageDealt += dmg;
    e.flash = 1;
    const kb = e.def.knock * (kind === 2 ? 1.25 : 1) * (e.type === 'boss' ? 0.18 : e.type === 'captain' ? 0.42 : 1);
    e.kx += Math.cos(ang) * kb;
    e.ky += Math.sin(ang) * kb;
    this.addDamageText(e.x, e.y - e.r * 1.4 - 10, dmg, kind === 2 ? 'heavy' : 'normal');
    this.addBurst(e.x - Math.cos(ang) * e.r * 0.35, e.y - Math.sin(ang) * e.r * 0.35, kind === 2 ? '#ffe09a' : '#fff2d0', kind === 2 ? 14 : 7, kind === 2 ? 290 : 210, ang);
    e.onDamaged(dmg, ang, kind, this);
    if (e.hp <= 0) e.die(this);
  }

  spawnBullet(x, y, angle, dmg, source) {
    const bossShot = source && source.type === 'boss';
    const speed = bossShot ? 415 : 340;
    this.projectiles.push({
      kind: 'bullet', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      angle, r: bossShot ? 6 : 5, dmg, life: 2.6, dead: false, source,
      color: bossShot ? '#ffb04a' : '#ff8a62',
    });
  }

  spawnWave(x, y, opts) {
    this.waves.push({
      kind: 'wave', x, y, radius: 0, speed: opts.speed || 320, maxR: opts.maxR || 280,
      dmg: opts.dmg || 16, delay: opts.delay || 0, hit: false, color: opts.color || '#ff7d52',
      life: 0, source: opts.source || this.boss, dead: false, width: 22,
    });
  }

  spawnPickup(x, y, kind = 'essencia') {
    this.pickups.push({ x, y, kind, r: 14, t: 0, life: 24, bob: Math.random() * TAU });
  }

  spawnDancers(d) {
    const plaza = this.districts[d.id].zone;
    const rng = mulberry32(900 + d.id * 37);
    const spots = [];
    let tries = 0;
    while (spots.length < 6 && tries < 260) {
      tries++;
      const x = plaza.x + 70 + rng() * (plaza.w - 140);
      const y = plaza.y + 90 + rng() * (plaza.h - 160);
      if (!canStand(x, y, 22, this.world, this)) continue;
      if (dist2(x, y, this.player.x, this.player.y) < 90 * 90) continue;
      if (spots.some((s) => dist2(x, y, s.x, s.y) < 84 * 84)) continue;
      if (dist2(x, y, plaza.x + plaza.w / 2, plaza.y + plaza.h * 0.62) > (Math.min(plaza.w, plaza.h) * 0.42) ** 2 && spots.length > 2) continue;
      spots.push({ x, y });
    }
    spots.forEach((s, i) => {
      this.world.npcs.push({
        kind: 'dancer', x: s.x, y: s.y,
        facing: Math.PI / 2 + (rng() - 0.5) * 1.4,
        colors: DANCER_PALETTES[(d.id * 2 + i) % DANCER_PALETTES.length],
        accessory: ['flower', 'cap', 'crown', 'flower', 'cap', 'crown'][i % 6],
        skin: ['#9c6540', '#7f4b31', '#b57c54', '#693e2c', '#a56b46', '#c18a62'][(i + d.id) % 6],
        hair: ['#1d1518', '#3a241d', '#160f14', '#4a2c1f'][i % 4],
        phase: rng() * TAU,
        scale: 0.92 + rng() * 0.16,
        tempo: 1 + (i % 3) * 0.06,
      });
    });
  }

  alertDistrict(id) {
    const d = this.districts[id];
    if (!d || d.liberated || d.alerted) return;
    d.alerted = true;
    for (const e of this.enemies) {
      if (e.district === id && !e.dead) {
        e.alert();
        e.alertT = 0.45 + Math.random() * 0.35;
        e.state = 'chase';
      }
    }
    this.showBanner(d.name.toUpperCase(), 'Emboscada do Comando — derrote o capitão', d.color, 2.8, d.label);
    this.sound.play('alert');
    this.sound.setIntensity(2);
    this.addShake(4);
    this.addRing(this.player.x, this.player.y, d.color, 20, 150, 0.55);
  }

  checkDistrict(id) {
    const d = this.districts[id];
    if (!d || d.liberated) return;
    const remaining = this.enemies.some((e) => e.district === id && !e.dead);
    if (remaining) return;
    d.liberated = true;
    d.alerted = false;
    this.flagFlash[id] = 2.0;
    this.player.heal(30, null);
    this.player.addFury(15);
    this.sound.play('liberate');
    this.showBanner('ÁREA LIBERTADA', `${d.name} — ${d.tagline}`, d.color, 3.1, d.label);
    this.addShake(5);
    this.addRing(this.player.x, this.player.y, d.color, 24, 260, 0.8);
    this.addConfetti(34, this.player.x, this.player.y - 40);
    this.spawnDancers(d);
    const freeCount = this.districts.filter((x) => x.liberated).length;
    if (freeCount >= 3) {
      this.gateTimer = 3.1;
    } else {
      const next = this.districts.find((x) => !x.liberated);
      if (next) this.showToast(`Próxima área: ${next.name}`, next.color, 3.0);
    }
  }

  onEnemyKilled(e) {
    this.kills++;
    this.sound.play('enemyDown');
    this.addBurst(e.x, e.y, '#ffd9a0', e.type === 'boss' ? 36 : 14, e.type === 'boss' ? 420 : 230);
    const isBoss = e.type === 'boss';
    const isCaptain = e.type === 'captain';
    if (isBoss) {
      this.addShake(22);
      this.slowmo = Math.max(this.slowmo, 0.22);
      this.hitstop = Math.max(this.hitstop, 0.24);
      this.bossDefeated = true;
      this.bossActive = false;
      this.victoryPending = true;
      this.victoryTimer = 0;
      this.sound.play('win');
      this.sound.setIntensity(1);
      this.showBanner('CORONEL JAGUAR CAIU', 'O morro é livre!', '#ffe09a', 3.6, 'LARGO DO CRISTO');
      this.addConfetti(80, e.x, e.y - 30);
      this.addRing(e.x, e.y, '#ffe09a', 30, 360, 1.0);
      this.projectiles.length = 0;
      this.waves.length = 0;
      return;
    }
    this.addShake(isCaptain ? 12 : 3);
    this.slowmo = Math.max(this.slowmo, isCaptain ? 0.55 : 0);
    if (isCaptain) this.hitstop = Math.max(this.hitstop, 0.12);
    if (isCaptain) {
      this.spawnPickup(e.x, e.y, 'feast');
      this.player.addFury(25);
      this.showBanner('CAPITÃO DERROTADO', `${e.name} — ${e.title}`, '#ffe09a', 2.3, 'O COMANDO TREME');
    } else {
      if (Math.random() < 0.4) this.spawnPickup(e.x + (Math.random() - 0.5) * 18, e.y + (Math.random() - 0.5) * 18, 'essencia');
      this.player.addFury(6);
    }
    if (e.district >= 0) this.checkDistrict(e.district);
  }

  onPlayerDeath() {
    this.slowmo = Math.max(this.slowmo, 0.7);
    this.sound.play('death');
    this.addShake(14);
    this.banner = null;
    this.deathTimer = 0;
    this.addBurst(this.player.x, this.player.y, '#ff8a76', 26, 280);
  }

  startBoss() {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    this.bossActive = true;
    this.gateTarget = 0;
    this.gateTimer = 0;
    this.gateSoundArmed = false;
    this.sound.play('gate');
    this.sound.setIntensity(2);
    this.addShake(11);
    if (this.boss && !this.boss.dead) {
      this.boss.enterBoss('intro', 1.2);
      this.bossGhost = this.boss.hp;
      this.boss.aggro = true;
      this.boss.attackCd = 0.3;
      this.boss.chargeCd = 1.3;
      this.boss.slamCd = 2.4;
      this.boss.fanCd = 2.4;
    }
    for (const e of this.enemies) {
      if (e.district === -2 && e.type !== 'boss' && !e.dead) {
        e.aggro = true;
        e.alertT = 0.9;
        e.state = 'chase';
        e.attackCd = 0.7 + Math.random() * 0.6;
      }
    }
    this.showBanner('CORONEL JAGUAR', 'O dono do morro desce para a luta', '#ff7a5c', 2.8, 'LARGO DO CRISTO');
    this.addRing(this.player.x, this.player.y, '#ff7a5c', 26, 300, 0.7);
    this.addConfetti(30, this.boss ? this.boss.x : 1420, this.boss ? this.boss.y : 442);
  }

  spawnBossAdds() {
    const largo = PLAZAS.find((p) => p.id === 'largo');
    const spots = [{ x: 1110, y: 250 }, { x: 1730, y: 250 }];
    for (const s of spots) {
      const e = makeEnemy('brawler', s.x, s.y, { district: -2, zone: largo, facing: Math.PI / 2, aggro: true, spawnDelay: 0.4 });
      e.state = 'chase';
      e.attackCd = 0.8 + Math.random() * 0.6;
      this.enemies.push(e);
      this.addRing(s.x, s.y, '#ff7a5c', 8, 70, 0.5);
    }
    this.showFloatText(this.boss.x, this.boss.y - this.boss.r - 30, 'CAPANGAS!', '#ff9d76', 22, 1.0);
  }

  // ------------------------------------------------------------------ objectives
  objectiveInfo() {
    const next = this.districts.find((d) => !d.liberated);
    if (next) {
      const cap = this.captains[next.id];
      if (next.alerted && cap && !cap.dead) {
        return {
          text: `Derrote ${cap.name} e libere o ${next.name}`, x: cap.x, y: cap.y,
          kicker: next.label, short: next.name, color: next.color,
        };
      }
      const plaza = next.zone;
      return {
        text: `Liberte o ${next.name}`, x: plaza.x + plaza.w / 2, y: plaza.y + plaza.h * 0.6,
        kicker: next.label, short: next.name, color: next.color,
      };
    }
    if (!this.bossDefeated) {
      const gx = GATE_RECT.x + GATE_RECT.w / 2, gy = GATE_RECT.y + 46;
      if (this.bossActive && this.boss && !this.boss.dead) {
        return { text: 'Derrote o Coronel Jaguar', x: this.boss.x, y: this.boss.y, kicker: 'LARGO DO CRISTO', short: 'Coronel Jaguar', color: '#ff7a5c' };
      }
      if (this.gateTarget >= 1 || this.bossSpawned) {
        return { text: 'Entre no Largo do Cristo e enfrente o Coronel Jaguar', x: gx, y: gy, kicker: 'LARGO DO CRISTO', short: 'Largo do Cristo', color: '#f2b95a' };
      }
      return { text: 'O portão do Largo do Cristo está se abrindo…', x: gx, y: gy, kicker: 'LARGO DO CRISTO', short: 'Largo do Cristo', color: '#f2b95a' };
    }
    return { text: 'O morro é livre — explore à vontade', x: CRISTO.x, y: CRISTO.y + 46, kicker: 'LARGO DO CRISTO', short: 'Largo do Cristo', color: '#f2b95a' };
  }

  // ------------------------------------------------------------------ update
  /**
   * @param {number} dtReal seconds since last frame
   * @param {import('./input.js').Input} input
   */
  update(dtReal, input) {
    dtReal = Math.min(0.05, dtReal);
    this.realTime += dtReal;

    if (this.state === 'title' || this.state === 'paused' || this.state === 'dead' || this.state === 'victory') {
      // Let decorative world particles settle under modals.
      if (this.state !== 'title') this.updateFxOnly(dtReal);
      return;
    }

    // ---------- real-time timers ----------
    this.time += dtReal;
    this.shake *= Math.exp(-7.5 * dtReal);
    if (this.shake < 0.06) this.shake = 0;
    this.damageFlash = Math.max(0, this.damageFlash - dtReal * 2.6);
    this.perfectDodgeFlash = Math.max(0, this.perfectDodgeFlash - dtReal * 2.2);
    this.perfectCd = Math.max(0, this.perfectCd - dtReal);
    for (let i = 0; i < 3; i++) this.flagFlash[i] = Math.max(0, this.flagFlash[i] - dtReal);
    if (this.banner) {
      this.banner.t += dtReal;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }
    if (this.toast) {
      this.toast.t += dtReal;
      if (this.toast.t >= this.toast.dur) this.toast = null;
    }
    if (this.boss && !this.boss.dead) {
      // delayed "ghost" health bar that drains toward the real value
      this.bossGhost = Math.max(this.boss.hp, (this.bossGhost ?? this.boss.hp) - 130 * dtReal);
    }
    if (this.dialog) {
      this.dialog.t += dtReal;
      if (this.dialog.t >= this.dialog.dur) this.dialog = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dtReal;
      if (this.comboTimer <= 0) { this.comboTimer = 0; this.comboCount = 0; }
    }

    // gate animation
    if (this.gateTimer > 0) {
      this.gateTimer -= dtReal;
      if (this.gateTimer <= 0) {
        this.gateTimer = 0;
        this.gateTarget = 1;
        this.gateSoundArmed = false;
        this.sound.play('gate');
        this.addShake(6);
        this.showBanner('O LARGO SE ABRE', 'O portão do Coronel Jaguar destravou', '#f2b95a', 3.0, '3 ÁREAS LIVRES');
      }
    }
    if (this.gateOpen !== this.gateTarget) {
      const sp = this.gateTarget > this.gateOpen ? 1 / 1.5 : 1 / 0.42;
      this.gateOpen = clamp(this.gateOpen + Math.sign(this.gateTarget - this.gateOpen) * sp * dtReal, 0, 1);
      if (this.gateTarget > 0 && this.gateOpen > 0.65 && !this.gateSoundArmed) {
        this.gateSoundArmed = true;
        this.sound.play('gate');
      }
    }

    // ---------- hitstop / slow motion ----------
    let simDt = 0;
    if (this.hitstop > 0) {
      this.hitstop -= dtReal;
    } else {
      simDt = dtReal * (this.slowmo > 0 ? 0.3 : 1);
      if (this.slowmo > 0) this.slowmo = Math.max(0, this.slowmo - dtReal);
    }
    this.worldTime += simDt;

    // ---------- camera ----------
    this.updateCamera(dtReal);

    // ---------- controls ----------
    const view = this.view;
    const mv = movementVector(input);
    const p = this.player;
    let aimAngle = null;
    let autoAim = true;
    const mouseActive = !input.touchMode && (performance.now() - input.mouse.movedAt) < 5000;
    const stickMag = Math.hypot(input.touchAim.x, input.touchAim.y);
    if (simDt > 0) {
      const cam = this.cam;
      if (input.touchAim.active && stickMag > 0.35) {
        aimAngle = Math.atan2(input.touchAim.y, input.touchAim.x);
        autoAim = false;
      } else if (mouseActive) {
        const wx = cam.x + (input.mouse.x - view.w / 2) / cam.zoom;
        const wy = cam.y + (input.mouse.y - view.h / 2) / cam.zoom;
        this.pointerWorld.x = wx;
        this.pointerWorld.y = wy;
        aimAngle = Math.atan2(wy - p.y, wx - p.x);
        autoAim = false;
      }
      if (p.state === 'attack' || p.state === 'fury') {
        const dx = this.pointerWorld.x - p.x, dy = this.pointerWorld.y - p.y;
        if (mouseActive && Math.hypot(dx, dy) > 1) aimAngle = Math.atan2(dy, dx);
      }
    }
    // nearest enemy assist
    let assistAngle = null;
    let bestD = Infinity;
    const assistR = aimAngle === null ? 260 : 160;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = dist2(p.x, p.y, e.x, e.y);
      if (d < assistR * assistR && d < bestD) { bestD = d; assistAngle = Math.atan2(e.y - p.y, e.x - p.x); }
    }
    // keep facing for assists when the mouse isn't steering
    const controls = this.controlState;
    controls.moveX = mv.x; controls.moveY = mv.y;
    controls.aimAngle = simDt > 0 ? aimAngle : null;
    controls.autoAim = autoAim;
    controls.assistAngle = assistAngle;
    controls.attackPressed = input.take('attack');
    controls.attackHeld = input.attackHeld || input.mouse.down || input.keys.has('KeyJ') || input.keys.has('KeyK');
    controls.dashPressed = input.take('dash');
    controls.furyPressed = input.take('fury');
    controls.interactPressed = input.take('interact');

    if (simDt > 0) {
      p.update(simDt, this, controls);

      // district trigger zones
      for (const d of this.districts) {
        if (!d.liberated && !d.alerted && rectContains(d.zone, p.x, p.y, 6)) {
          this.alertDistrict(d.id);
        }
      }
      if (!this.bossSpawned && !this.bossDefeated && this.gateOpen > 0.55 && p.y < 566 && p.x > 1010 && p.x < 1830) {
        this.startBoss();
      }

      // enemies
      for (const e of this.enemies) e.update(simDt, this);
      this.separateEnemies();
      this.enemies = this.enemies.filter((e) => !(e.dead && e.deadT > 2.4));

      // interact
      this.nearGuide = !p.dead && dist2(p.x, p.y, NPC_START.x, NPC_START.y) < 86 * 86;
      this.nearGateHint = !p.dead && this.gateOpen > 0.6 && this.gateOpen < 1 && dist2(p.x, p.y, GATE_RECT.x + GATE_RECT.w / 2, GATE_RECT.y + 40) < 150 * 150;
      if (controls.interactPressed && this.nearGuide) {
        const line = GUIDE_LINES[this.guideLine % GUIDE_LINES.length];
        this.guideLine++;
        this.dialog = { speaker: 'DONA CIDA', text: line, t: 0, dur: 4.6 };
        this.world.npcs[0].glow = 1;
        this.sound.play('click');
      }
    } else {
      // consume edges during hitstop so inputs aren't dropped into the next frame twice
      controls.attackPressed = false;
      controls.interactPressed = false;
    }

    // ---------- projectiles & waves & pickups (simulation time) ----------
    if (simDt > 0) this.updateCombat(simDt);

    // ---------- FX (real time-ish) ----------
    this.updateFx(dtReal * (this.slowmo > 0 && this.hitstop <= 0 ? 0.55 : 1));

    // ---------- victory / death sequencing ----------
    if (this.victoryPending) {
      this.victoryTimer += dtReal;
      this.victoryConfettiT -= dtReal;
      if (this.victoryConfettiT <= 0 && this.victoryTimer < 2.6) {
        this.victoryConfettiT = 0.12;
        this.addConfetti(14, this.cam.x + (Math.random() - 0.5) * this.view.w * 0.8, this.cam.y - this.view.h * 0.35);
      }
      if (this.victoryTimer >= 2.6) {
        this.victoryPending = false;
        this.state = 'victory';
        this.sound.play('win');
      }
    }
    if (p.dead && this.state === 'playing') {
      this.deathTimer += dtReal;
      if (this.deathTimer > 1.15) {
        this.state = 'dead';
        this.sound.play('death');
      }
    }
  }

  updateFxOnly(dtReal) {
    this.shake *= Math.exp(-7.5 * dtReal);
    this.damageFlash = Math.max(0, this.damageFlash - dtReal * 2.6);
    this.updateFx(dtReal);
    if (this.banner) {
      this.banner.t += dtReal;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }
  }

  updateCamera(dtReal) {
    const { w, h } = this.view;
    const targetZoom = this.baseZoom() * (this.bossActive && !this.bossDefeated ? 0.92 : 1);
    this.cam.zoom += (targetZoom - this.cam.zoom) * (1 - Math.exp(-3.0 * dtReal));
    const p = this.player;
    const lx = p.x + Math.cos(p.facing) * 28 + (p.x - (this.cam.x)) * 0;
    const ly = p.y + Math.sin(p.facing) * 28 - 16;
    const halfW = w / (2 * this.cam.zoom), halfH = h / (2 * this.cam.zoom);
    let cx, cy;
    if (this.bossActive && !this.bossDefeated) {
      // frame the Largo a little more tightly while fighting the boss
      const bx = 1420, by = 370;
      const fx = p.x * 0.45 + bx * 0.55, fy = p.y * 0.45 + by * 0.55 - 10;
      cx = halfW * 2 >= W ? W / 2 : clamp(fx, halfW, W - halfW);
      cy = halfH * 2 >= H ? H / 2 : clamp(fy, halfH, H - halfH);
    } else {
      cx = halfW * 2 >= W ? W / 2 : clamp(lx, halfW, W - halfW);
      cy = halfH * 2 >= H ? H / 2 : clamp(ly, halfH, H - halfH);
    }
    const k = 1 - Math.exp(-6.0 * dtReal);
    this.cam.x += (cx - this.cam.x) * k;
    this.cam.y += (cy - this.cam.y) * k;
  }

  separateEnemies() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead) continue;
        // only bother when close
        const dx = b.x - a.x, dy = b.y - a.y;
        const minD = (a.r + b.r) * 0.92;
        if (Math.abs(dx) > minD || Math.abs(dy) > minD) continue;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d >= minD) continue;
        const overlap = minD - d;
        const nx = dx / d, ny = dy / d;
        const aFixed = a.type === 'boss', bFixed = b.type === 'boss';
        if (aFixed && bFixed) continue;
        if (aFixed) {
          moveCircle(b, nx * overlap, ny * overlap, this.world, this);
        } else if (bFixed) {
          moveCircle(a, -nx * overlap, -ny * overlap, this.world, this);
        } else {
          moveCircle(a, -nx * overlap * 0.5, -ny * overlap * 0.5, this.world, this);
          moveCircle(b, nx * overlap * 0.5, ny * overlap * 0.5, this.world, this);
        }
      }
    }
  }

  updateCombat(dt) {
    const p = this.player;
    const world = this.world;

    // bullets
    for (const b of this.projectiles) {
      if (b.dead) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 10 || b.y < 10 || b.x > W - 10 || b.y > H - 10) { b.dead = true; continue; }
      if (isBlockedAt(b.x, b.y, 5, world, this)) {
        b.dead = true;
        this.addBurst(b.x, b.y, b.color, 4, 120);
        continue;
      }
      if (!p.dead && Math.hypot(p.x - b.x, p.y - b.y) < b.r + p.r * 0.85) {
        p.takeDamage(b.dmg, b.angle, this, b.source || { type: 'bullet' });
        b.dead = true;
        this.addBurst(b.x, b.y, b.color, 6, 150);
      }
    }
    this.projectiles = this.projectiles.filter((b) => !b.dead);

    // expanding shockwaves
    for (const w of this.waves) {
      if (w.dead) continue;
      if (w.delay > 0) { w.delay -= dt; continue; }
      w.life += dt;
      const prev = w.radius;
      w.radius += w.speed * dt;
      if (!w.hit && !p.dead) {
        const d = Math.hypot(p.x - w.x, p.y - w.y);
        const band = 26 + p.r * 0.6;
        if (d >= prev - band && d <= w.radius + band) {
          const before = p.hp;
          p.takeDamage(w.dmg, Math.atan2(p.y - w.y, p.x - w.x), this, w.source);
          if (p.hp < before || p.state === 'dash') w.hit = true;
        }
      }
      if (w.radius >= w.maxR) w.dead = true;
    }
    this.waves = this.waves.filter((w) => !w.dead);

    // pickups
    for (const pk of this.pickups) {
      pk.t += dt;
      pk.life -= dt;
      if (!p.dead && pk.life > 0 && Math.hypot(p.x - pk.x, p.y - pk.y) < pk.r + p.r + 4) {
        if (p.hp < p.maxHp) {
          const amount = pk.kind === 'feast' ? 30 : 12;
          p.heal(amount, this);
          this.addBurst(pk.x, pk.y, '#8df0b0', 12, 160);
          this.addRing(pk.x, pk.y, '#8df0b0', 8, 56, 0.4);
          pk.life = 0;
        }
      }
    }
    this.pickups = this.pickups.filter((pk) => pk.life > 0);
  }

  updateFx(dt) {
    // particles
    for (const q of this.particles) {
      q.life -= dt;
      if (q.type === 'ring') continue;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.gravity) q.vy += q.gravity * dt;
      if (q.drag) { const f = Math.exp(-q.drag * 4 * dt); q.vx *= f; q.vy *= f; }
      if (q.vr) q.rot += q.vr * dt;
    }
    if (this.particles.length) this.particles = this.particles.filter((q) => q.life > 0);

    for (const t of this.texts) {
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-1.6 * dt);
    }
    if (this.texts.length) this.texts = this.texts.filter((t) => t.life > 0);

    for (const s of this.slashes) s.t += dt;
    if (this.slashes.length) this.slashes = this.slashes.filter((s) => s.t < s.dur);

    for (const a of this.afterimages) a.t += dt;
    if (this.afterimages.length) this.afterimages = this.afterimages.filter((a) => a.t < a.life);

    // ambient motes drift relative to the player
    const p = this.player;
    for (const m of this.ambient) {
      m.x += m.vx * dt;
      m.y += (m.vy + Math.sin(this.worldTime * 1.4 + m.phase) * 9) * dt;
      let rx = m.x - p.x;
      let ry = m.y - p.y;
      const halfW = Math.max(640, this.view.w / (2 * this.cam.zoom) + 90);
      const halfH = Math.max(460, this.view.h / (2 * this.cam.zoom) + 90);
      if (rx < -halfW) m.x += halfW * 2; else if (rx > halfW) m.x -= halfW * 2;
      if (ry < -halfH) m.y += halfH * 2; else if (ry > halfH) m.y -= halfH * 2;
    }
  }

  // ------------------------------------------------------------------ rendering
  render(ctx, w, h) {
    this.view.w = w;
    this.view.h = h;
    if (this.state === 'title') {
      drawTitleScene(ctx, w, h, this.realTime);
      // gentle film vignette over the title painting
      const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      vg.addColorStop(0, 'rgba(5,4,14,0)');
      vg.addColorStop(1, 'rgba(5,4,14,0.55)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    renderGame(ctx, this, w, h);
  }

  stats() {
    return {
      time: formatTime(this.time),
      kills: this.kills,
      combo: this.bestCombo,
      dodges: this.perfectDodges,
      districts: this.districts.filter((d) => d.liberated).length,
    };
  }
}
