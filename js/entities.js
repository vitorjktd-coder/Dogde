// Player and enemy behaviour for Fantasma do Morro.
import { TAU, clamp, angleDiff, approachAngle } from './utils.js';
import { moveCircle } from './physics.js';
import { FIGHTER_STYLES } from './characters.js';

let NEXT_ID = 1;

const P_SPEED = 214;
const DASH_SPEED = 590;
const DASH_DUR = 0.2;
const DASH_CD = 0.52;
const ATTACK_DUR = [0.26, 0.26, 0.4];
const ATTACK_HIT = [0.085, 0.085, 0.125];
const ATTACK_DMG = [20, 20, 34];
const ATTACK_REACH = [74, 74, 88];
const ATTACK_ARC = [2.3, 2.3, 4.5];

export class Player {
  constructor(x, y) {
    this.id = 0;
    this.type = 'player';
    this.style = FIGHTER_STYLES.player;
    this.x = x;
    this.y = y;
    this.r = 16;
    this.facing = -Math.PI / 2;
    this.hp = 100;
    this.maxHp = 100;
    this.fury = 0;
    this.furyMax = 100;
    this.state = 'idle';
    this.stateT = 0;
    this.attackIndex = 0;
    this.attackKind = 0;
    this.attackDur = 0;
    this.hitTime = 0;
    this.attackDir = 1;
    this.hitDone = true;
    this.queued = false;
    this.comboT = 0;
    this.dashCd = 0;
    this.invuln = 0;
    this.hitInvuln = 0;
    this.flash = 0;
    this.hurtT = 0;
    this.healGlow = 0;
    this.kx = 0;
    this.ky = 0;
    this.dashDir = 0;
    this.dashDur = DASH_DUR;
    this.furyDur = 1.65;
    this.furyTick = 0;
    this.furyAngle = 0;
    this.attackAnim = null;
    this.moving = false;
    this.movePhase = 0;
    this.dead = false;
    this.deadT = 0;
    this.windDir = 1;
    this.afterimageT = 0;
    this.furyFxT = 0;
    this.god = false;
  }

  startAttack(idx, game, controls) {
    this.attackKind = idx;
    this.attackIndex = (idx + 1) % 3;
    this.attackDur = ATTACK_DUR[idx];
    this.hitTime = ATTACK_HIT[idx];
    this.state = 'attack';
    this.stateT = 0;
    this.hitDone = false;
    this.queued = false;
    this.attackDir = idx === 2 ? 1 : idx === 1 ? -1 : 1;
    this.moving = false;
    if (controls && controls.assistAngle !== null && controls.assistAngle !== undefined) {
      const diff = Math.abs(angleDiff(this.facing, controls.assistAngle));
      if (diff < (controls.autoAim ? Math.PI * 0.95 : 0.72)) this.facing = controls.assistAngle;
    }
    if (game) {
      game.sound.play(idx === 2 ? 'slashHeavy' : 'slash', { pitch: idx === 1 ? 1.12 : idx === 2 ? 0.82 : 1 });
      game.addSlash(this.x, this.y, this.facing, idx === 2 ? ATTACK_ARC[2] : ATTACK_ARC[0], idx === 2 ? 92 : 82, idx === 2 ? 'heavy' : 'normal');
      game.addShake(idx === 2 ? 3.5 : 1.5);
    }
  }

  startDash(angle, game) {
    this.state = 'dash';
    this.stateT = 0;
    this.dashDur = DASH_DUR;
    this.dashDir = angle;
    this.facing = angle;
    this.invuln = Math.max(this.invuln, DASH_DUR + 0.04);
    this.dashCd = DASH_CD;
    this.afterimageT = 0;
    this.attackAnim = null;
    this.queued = false;
    if (game) {
      game.sound.play('dodge');
      game.addDust(this.x, this.y, 6, '#d9c8ac');
    }
  }

  startFury(game) {
    this.state = 'fury';
    this.stateT = 0;
    this.furyDur = 1.65;
    this.furyTick = 0.02;
    this.furyAngle = this.facing;
    this.fury = 0;
    this.invuln = Math.max(this.invuln, this.furyDur + 0.1);
    this.queued = false;
    if (game) {
      game.sound.play('fury');
      game.addShake(10);
      game.addBurst(this.x, this.y, '#ffd27a', 22, 260);
      game.slowmo = Math.max(game.slowmo, 0.18);
      game.showFloatText(this.x, this.y - 46, 'FÚRIA DO MORRO', '#ffe09a', 24, 1.2);
    }
  }

  addFury(n) {
    if (this.dead) return;
    this.fury = clamp(this.fury + n, 0, this.furyMax);
  }

  heal(n, game) {
    if (this.dead) return;
    this.hp = Math.min(this.maxHp, this.hp + n);
    this.healGlow = 1;
    if (game) {
      game.showFloatText(this.x, this.y - 34, `+${n}`, '#8df0b0', 22, 0.9);
      game.sound.play('heal');
    }
  }

  takeDamage(dmg, ang, game, source) {
    if (this.dead) return false;
    if (this.god) return false;
    if (this.state === 'dash' || this.state === 'fury' || this.invuln > 0) {
      if (this.state === 'dash' && source) game.onPerfectDodge(source);
      return false;
    }
    if (this.hitInvuln > 0) return false;
    this.hp = Math.max(0, this.hp - dmg);
    this.hitInvuln = 0.7;
    this.flash = 1;
    this.hurtT = 0;
    this.kx += Math.cos(ang) * 260;
    this.ky += Math.sin(ang) * 260;
    if (this.state === 'attack') {
      this.state = 'idle';
      this.attackAnim = null;
      this.queued = false;
    }
    this.fury = Math.min(this.furyMax, this.fury + 4);
    game.damageFlash = 1;
    game.addShake(8 + Math.min(6, dmg * 0.25));
    game.hitstop = Math.max(game.hitstop, 0.055);
    game.sound.play('hurt');
    game.addBurst(this.x, this.y, '#ff6b5b', 10, 190);
    game.showFloatText(this.x, this.y - 30, `-${dmg}`, '#ff8a76', 20, 0.8);
    if (this.hp <= 0) {
      this.die(game);
      return true;
    }
    return true;
  }

  die(game) {
    if (this.dead) return;
    this.dead = true;
    this.deadT = 0;
    this.state = 'dead';
    this.attackAnim = null;
    this.moving = false;
    this.kx = 0;
    this.ky = 0;
    game.onPlayerDeath();
  }

  update(dt, game, controls) {
    this.flash = Math.max(0, this.flash - dt * 3.4);
    this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.healGlow = Math.max(0, this.healGlow - dt * 2.2);
    this.hurtT += dt;

    if (this.dead) {
      this.deadT += dt;
      this.moving = false;
      if (Math.abs(this.kx) + Math.abs(this.ky) > 2) {
        moveCircle(this, this.kx * dt, this.ky * dt, game.world, game);
        const f = Math.exp(-7 * dt);
        this.kx *= f; this.ky *= f;
      }
      return;
    }

    // free movement ends the combo chain after a beat
    if (this.state === 'idle' && this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) { this.comboT = 0; this.attackIndex = 0; }
    }

    // knockback decay
    if (Math.abs(this.kx) + Math.abs(this.ky) > 2) {
      moveCircle(this, this.kx * dt, this.ky * dt, game.world, game);
      const f = Math.exp(-9 * dt);
      this.kx *= f; this.ky *= f;
    } else { this.kx = 0; this.ky = 0; }

    const c = controls;
    const moveMag = Math.hypot(c.moveX, c.moveY);
    let desiredFacing = this.facing;
    if (c.aimAngle !== null && c.aimAngle !== undefined) desiredFacing = c.aimAngle;
    else if (moveMag > 0.25) desiredFacing = Math.atan2(c.moveY, c.moveX);

    if (this.state === 'idle' || this.state === 'dash') this.facing = approachAngle(this.facing, desiredFacing, 15 * dt);
    else if (this.state === 'attack' && this.stateT < 0.05) this.facing = approachAngle(this.facing, desiredFacing, 24 * dt);

    const wantsFury = c.furyPressed && this.fury >= this.furyMax - 0.01 && this.state !== 'fury' && this.state !== 'dash';
    const wantsDash = c.dashPressed && this.dashCd <= 0 && this.state !== 'dash' && this.state !== 'fury';
    const wantsAttack = (c.attackPressed || (c.attackHeld && this.state === 'idle')) && (this.state === 'idle' || this.state === 'attack');

    if (wantsFury) {
      this.startFury(game);
    } else if (wantsDash) {
      let dx = c.moveX, dy = c.moveY;
      const m = Math.hypot(dx, dy);
      let ang;
      if (m > 0.25) ang = Math.atan2(dy, dx);
      else ang = this.facing;
      this.startDash(ang, game);
    } else if (wantsAttack) {
      if (this.state === 'attack') {
        if (this.stateT > this.attackDur * 0.36) this.queued = true;
      } else {
        this.startAttack(this.attackIndex % 3, game, c);
      }
    }

    let movedThisFrame = false;
    const ox = this.x, oy = this.y;

    if (this.state === 'idle') {
      if (moveMag > 0.05) {
        const sp = P_SPEED * Math.min(1, moveMag);
        moveCircle(this, (c.moveX / Math.max(moveMag, 0.0001)) * sp * dt, (c.moveY / Math.max(moveMag, 0.0001)) * sp * dt, game.world, game);
      }
      this.attackAnim = null;
    } else if (this.state === 'attack') {
      this.stateT += dt;
      const p = clamp(this.stateT / this.attackDur, 0, 1);
      this.attackAnim = { type: 'slash', dir: this.attackDir, p, ease: 'out' };
      if (this.stateT < 0.1) {
        const lunge = (this.attackKind === 2 ? 190 : 145) * (1 - this.stateT / 0.1);
        moveCircle(this, Math.cos(this.facing) * lunge * dt, Math.sin(this.facing) * lunge * dt, game.world, game);
      }
      if (!this.hitDone && this.stateT >= this.hitTime) {
        this.hitDone = true;
        game.playerStrike(this.attackKind);
      }
      if (this.stateT >= this.attackDur) {
        if (this.queued) {
          this.queued = false;
          const next = this.attackIndex % 3;
          this.comboT = 0.55;
          this.startAttack(next, game, null);
        } else {
          this.state = 'idle';
          this.stateT = 0;
          this.attackAnim = null;
          this.comboT = 0.42;
        }
      }
    } else if (this.state === 'dash') {
      this.stateT += dt;
      const p = clamp(this.stateT / this.dashDur, 0, 1);
      const sp = DASH_SPEED * (1 - 0.5 * p * p);
      moveCircle(this, Math.cos(this.dashDir) * sp * dt, Math.sin(this.dashDir) * sp * dt, game.world, game);
      this.attackAnim = { type: 'slash', dir: 1, p: 0.85, ease: 'linear' };
      this.afterimageT -= dt;
      if (this.afterimageT <= 0) {
        this.afterimageT = 0.03;
        game.addAfterimage(this);
        game.addDust(this.x, this.y, 1, '#cfc0a8', 0.35);
      }
      if (this.stateT >= this.dashDur) {
        this.state = 'idle';
        this.stateT = 0;
        this.attackAnim = null;
      }
    } else if (this.state === 'fury') {
      this.stateT += dt;
      this.furyAngle += dt * 14.5;
      this.furyTick -= dt;
      const p = clamp(this.stateT / this.furyDur, 0, 1);
      this.attackAnim = { type: 'fury', p: (this.stateT * 2.4) % 1, dir: 1, ease: 'linear' };
      if (moveMag > 0.05) {
        const sp = P_SPEED * 0.82;
        moveCircle(this, (c.moveX / moveMag) * sp * dt, (c.moveY / moveMag) * sp * dt, game.world, game);
      }
      this.facing = this.furyAngle;
      if (this.furyTick <= 0) {
        this.furyTick = 0.13;
        game.playerFuryStrike();
        game.addAfterimage(this, 0.24);
      }
      if (this.stateT >= this.furyDur) {
        this.state = 'idle';
        this.stateT = 0;
        this.attackAnim = null;
        this.facing = this.furyAngle;
        this.comboT = 0.2;
        this.attackIndex = 0;
      }
    }

    movedThisFrame = Math.hypot(this.x - ox, this.y - oy) > 0.3;
    this.moving = movedThisFrame && (this.state === 'idle' || this.state === 'dash' || this.state === 'fury' || this.state === 'attack');
    if (movedThisFrame) this.movePhase += dt * (this.state === 'fury' ? 16 : 11.5);
  }
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

export const ENEMY_DEFS = {
  brawler: {
    hp: 44, speed: 121, dmg: 11, reach: 60, windup: 0.46, strike: 0.17, recover: 0.5, aggro: 340,
    cd: 1.05, knock: 215,
  },
  shooter: {
    hp: 30, speed: 106, dmg: 10, reach: 0, windup: 0.74, strike: 0.14, recover: 0.8, aggro: 430,
    cd: 1.75, knock: 230, prefer: 235,
  },
  captain: {
    hp: 240, speed: 124, dmg: 17, reach: 78, windup: 0.5, strike: 0.17, recover: 0.56, aggro: 620,
    cd: 1.0, knock: 55,
  },
  boss: {
    hp: 560, speed: 138, dmg: 22, reach: 92, windup: 0.4, strike: 0.16, recover: 0.6, aggro: 2000,
    cd: 0.6, knock: 12,
  },
};

const SKIN_OPTIONS = ['#9c6540', '#7f4b31', '#b57c54', '#693e2c', '#a56b46', '#c18a62'];
const BANDANA_COLORS = ['#ce3a35', '#e2a53f', '#2f9e97', '#8a5fb0', '#d0643f'];

export function makeEnemy(type, x, y, opts = {}) {
  const def = ENEMY_DEFS[type];
  const e = new Enemy(type, def, x, y, opts);
  return e;
}

class Enemy {
  constructor(type, def, x, y, opts) {
    this.id = NEXT_ID++;
    this.type = type;
    this.style = FIGHTER_STYLES[type];
    this.def = def;
    this.r = this.style.r;
    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;
    this.homeFacing = opts.facing ?? (Math.PI / 2);
    this.facing = this.homeFacing;
    this.maxHp = opts.hp || def.hp;
    this.hp = this.maxHp;
    this.speed = def.speed;
    this.dmg = def.dmg;
    this.reach = def.reach;
    this.district = opts.district ?? -1;
    this.zone = opts.zone || null;
    this.name = opts.name || '';
    this.title = opts.title || '';
    this.skin = opts.skin || SKIN_OPTIONS[Math.floor(Math.random() * SKIN_OPTIONS.length)];
    this.bandana = opts.bandana || BANDANA_COLORS[Math.floor(Math.random() * BANDANA_COLORS.length)];
    this.prefer = def.prefer || 200;
    this.attackCdMax = def.cd;
    this.attackCd = 0.4 + Math.random() * 0.6;
    this.chargeCd = 1.5;
    this.slamCd = 2.2;
    this.fanCd = 2.0;
    this.state = 'idle';
    this.stateT = 0;
    this.stateDur = 0;
    this.windupDur = def.windup;
    this.strikeDur = def.strike;
    this.recoverDur = def.recover;
    this.staggerDur = 0.28;
    this.aimDir = this.facing;
    this.windDir = 1;
    this.lx = 0;
    this.ly = 0;
    this.comboLeft = 0;
    this.hitDone = false;
    this.chargeHit = false;
    this.attackAnim = null;
    this.aggro = !!opts.aggro;
    this.alertT = 0;
    this.flash = 0;
    this.kx = 0;
    this.ky = 0;
    this.dead = false;
    this.deadT = 0;
    this.moving = false;
    this.movePhase = Math.random() * 6;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = 1.2 + Math.random() * 1.2;
    this.enraged = false;
    this.attackCd = 0.35 + Math.random() * 0.55;
    this.spawnDelay = opts.spawnDelay || 0;
  }

  clampZone(game) {
    const z = this.zone;
    if (!z) return;
    const m = 18;
    this.x = clamp(this.x, z.x + m, z.x + z.w - m);
    this.y = clamp(this.y, z.y + m, z.y + z.h - m);
  }

  alert() {
    if (this.aggro || this.dead) return;
    this.aggro = true;
    this.alertT = 0.75;
  }

  startWindup(game, angToP) {
    this.state = 'windup';
    this.stateT = 0;
    this.moving = false;
    this.attackAnim = null;
    this.aimDir = angToP;
    this.facing = angToP;
    this.hitDone = false;
    const def = this.def;
    this.windupDur = def.windup * (this.enraged ? 0.78 : 1) * (this.type === 'brawler' ? 0.9 + Math.random() * 0.22 : 1);
    this.strikeDur = def.strike;
    this.recoverDur = def.recover * (this.enraged ? 0.8 : 1);
    this.windDir = this.type === 'captain' && this.enraged && Math.random() < 0.5 ? -1 : 1;
  }

  startCharge(game, angToP) {
    this.state = 'chargeWind';
    this.stateT = 0;
    this.moving = false;
    this.attackAnim = null;
    this.aimDir = angToP;
    this.facing = angToP;
    this.windupDur = 0.64 * (this.enraged ? 0.8 : 1);
    game.sound.play('alert');
  }

  tryMeleeHit(game, aimDir, reach, dmg, halfArc) {
    const p = game.player;
    if (p.dead) return false;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d <= reach + p.r + 10) {
      const ang = Math.atan2(dy, dx);
      if (Math.abs(angleDiff(aimDir, ang)) <= halfArc || d < this.r + p.r * 0.6) {
        p.takeDamage(dmg, ang, game, this);
        game.addSlash(this.x, this.y, aimDir, halfArc * 2, reach + 6, this.type === 'boss' ? 'boss' : 'enemy');
        return true;
      }
    }
    return false;
  }

  onDamaged(dmg, ang, kind, game) {
    if (this.dead) return;
    this.aggro = true;
    this.alertT = Math.max(this.alertT, 0.5);
    if (this.type === 'boss') return;
    if (this.type === 'captain') {
      if (!this.enraged && this.hp <= this.maxHp * 0.5) {
        this.enraged = true;
        game.sound.play('bossRoar');
        game.addShake(9);
        game.showFloatText(this.x, this.y - this.r - 24, 'FÚRIA!', '#ffb347', 22, 1.1);
        game.addBurst(this.x, this.y, '#ff8a52', 16, 220);
      }
      const canStagger = this.state !== 'charge' && this.state !== 'chargeWind' && this.state !== 'stagger';
      if (canStagger && (kind === 2 || Math.random() < 0.35)) {
        this.state = 'stagger';
        this.stateT = 0;
        this.staggerDur = kind === 2 ? 0.24 : 0.16;
        this.attackAnim = null;
        this.comboLeft = 0;
      }
      return;
    }
    if (this.state === 'windup' || this.state === 'recover') {
      this.state = 'stagger';
      this.stateT = 0;
      this.staggerDur = 0.3;
      this.attackAnim = null;
    } else if (this.state === 'idle') {
      this.state = 'chase';
      this.stateT = 0;
    }
  }

  die(game) {
    if (this.dead) return;
    this.dead = true;
    this.deadT = 0;
    this.hp = 0;
    this.state = 'dead';
    this.attackAnim = null;
    this.moving = false;
    this.kx = 0;
    this.ky = 0;
    game.onEnemyKilled(this);
  }

  update(dt, game) {
    this.flash = Math.max(0, this.flash - dt * 4.2);
    if (this.dead) {
      this.deadT += dt;
      this.moving = false;
      return;
    }
    this.stateT += dt;
    this.alertT = Math.max(0, this.alertT - dt);
    if (this.attackAnim) {
      this.attackAnim.p = Math.min(1, this.attackAnim.p + dt / (this.attackAnim.dur || 0.2));
      if (this.attackAnim.p >= 1) this.attackAnim = null;
    }
    // knockback
    if (Math.abs(this.kx) + Math.abs(this.ky) > 2) {
      moveCircle(this, this.kx * dt, this.ky * dt, game.world, game);
      const f = Math.exp(-8 * dt);
      this.kx *= f; this.ky *= f;
    } else { this.kx = 0; this.ky = 0; }

    if (this.type === 'boss') {
      this.updateBoss(dt, game);
      this.clampZone(game);
      return;
    }
    this.updateNormal(dt, game);
    this.clampZone(game);
    if (this.enraged && this.type === 'captain' && Math.random() < dt * 14) {
      game.addParticle({ x: this.x + (Math.random() - 0.5) * 24, y: this.y + (Math.random() - 0.5) * 24, vx: 0, vy: -34 - Math.random() * 30, life: 0.5, maxLife: 0.5, size: 2.2, color: '#ff9a52', type: 'ember' });
    }
  }

  updateNormal(dt, game) {
    const p = game.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const angToP = Math.atan2(dy, dx);

    if (!this.aggro) {
      const triggered = this.district >= 0 ? game.districts[this.district].alerted : !!game.bossActive;
      if (triggered && !p.dead && d < 1100) {
        this.aggro = true;
        this.alertT = 0.55 + Math.random() * 0.35;
        this.state = 'chase';
        this.stateT = 0;
      } else {
        this.moving = false;
        this.facing = approachAngle(this.facing, this.homeFacing, 1.5 * dt);
        return;
      }
    }

    if (p.dead) {
      this.moving = false;
      this.state = 'chase';
      this.attackAnim = null;
      this.facing = approachAngle(this.facing, angToP, 2.5 * dt);
      return;
    }

    this.attackCd = Math.max(0, this.attackCd - dt);
    this.chargeCd = Math.max(0, this.chargeCd - dt);
    let moved = false;

    if (this.state === 'chase') {
      this.facing = approachAngle(this.facing, angToP, 7 * dt);
      let vx = 0, vy = 0;
      if (this.type === 'shooter') {
        this.strafeT -= dt;
        if (this.strafeT <= 0) {
          this.strafeT = 1.2 + Math.random() * 1.4;
          this.strafeDir *= -1;
        }
        if (d > this.prefer + 35) { vx = Math.cos(angToP); vy = Math.sin(angToP); }
        else if (d < this.prefer - 60) { vx = -Math.cos(angToP); vy = -Math.sin(angToP); }
        else { vx = Math.cos(angToP + Math.PI / 2) * this.strafeDir; vy = Math.sin(angToP + Math.PI / 2) * this.strafeDir; }
        if (this.attackCd <= 0 && d < 560) this.startWindup(game, angToP);
      } else {
        if (this.type === 'captain' && this.chargeCd <= 0 && d > 115 && d < 340) {
          this.startCharge(game, angToP);
        } else if (d > this.reach * 0.8 + p.r - 2) {
          vx = Math.cos(angToP); vy = Math.sin(angToP);
        } else if (this.attackCd <= 0) {
          if (this.type === 'captain') {
            this.comboLeft = this.enraged && Math.random() < 0.7 ? 1 : 0;
          }
          this.startWindup(game, angToP);
        }
      }
      const m = Math.hypot(vx, vy);
      if (m > 0.01) {
        const sp = this.speed * (this.enraged ? 1.14 : 1);
        moved = moveCircle(this, (vx / m) * sp * dt, (vy / m) * sp * dt, game.world, game);
        this.movePhase += dt * 12;
      }
    } else if (this.state === 'windup') {
      const k = this.stateT / Math.max(0.05, this.windupDur);
      if (k < 0.62) {
        this.aimDir = approachAngle(this.aimDir, angToP, 5.5 * dt);
        this.facing = this.aimDir;
      } else {
        this.facing = approachAngle(this.facing, this.aimDir, 14 * dt);
      }
      if (this.stateT >= this.windupDur) {
        this.state = 'strike';
        this.stateT = 0;
        this.hitDone = false;
        this.attackAnim = null;
        if (this.type === 'shooter') {
          this.facing = this.aimDir;
          this.strikeDur = 0.14;
          const mx = this.x + Math.cos(this.aimDir) * (this.r + 12);
          const my = this.y + Math.sin(this.aimDir) * (this.r + 12);
          game.spawnBullet(mx, my, this.aimDir, this.dmg, this);
          game.sound.play('shoot');
          this.attackAnim = { type: 'pistol', p: 0, dur: 0.2, dir: 1, ease: 'linear' };
        } else {
          this.strikeDur = this.def.strike;
          this.lx = Math.cos(this.aimDir);
          this.ly = Math.sin(this.aimDir);
          this.attackAnim = { type: 'slash', p: 0, dur: 0.24, dir: this.windDir || 1, ease: 'linear' };
          game.sound.play('slash', { pitch: this.type === 'captain' ? 0.7 : 1.14 });
        }
      }
    } else if (this.state === 'strike') {
      if (this.type !== 'shooter') {
        const sp = this.type === 'captain' ? 225 : 150;
        moved = moveCircle(this, this.lx * sp * dt, this.ly * sp * dt, game.world, game);
      }
      if (!this.hitDone && this.stateT >= 0.05) {
        this.hitDone = true;
        if (this.type !== 'shooter') {
          const hit = this.tryMeleeHit(game, this.aimDir, this.type === 'captain' ? this.reach + 4 : this.reach, this.dmg * (this.enraged ? 1.1 : 1), 1.05);
          if (hit) game.addShake(4);
        }
      }
      if (this.stateT >= this.strikeDur) {
        this.state = 'recover';
        this.stateT = 0;
        this.recoverDur = this.def.recover * (this.enraged ? 0.8 : 1);
        this.attackCd = this.attackCdMax * (this.enraged ? 0.72 : 1) * (0.85 + Math.random() * 0.3);
      }
    } else if (this.state === 'recover') {
      if (this.type !== 'shooter') this.facing = approachAngle(this.facing, angToP, 1.8 * dt);
      if (this.stateT >= this.recoverDur) {
        if (this.type === 'captain' && this.comboLeft > 0 && this.enraged) {
          this.comboLeft--;
          this.startWindup(game, angToP);
          this.windupDur *= 0.68;
          this.windDir = -(this.windDir || 1);
          this.stateT = 0;
        } else {
          this.state = 'chase';
          this.stateT = 0;
        }
      }
    } else if (this.state === 'stagger') {
      if (this.stateT >= this.staggerDur) {
        this.state = 'chase';
        this.stateT = 0;
        this.attackCd = Math.max(this.attackCd, 0.25);
      }
    } else if (this.state === 'chargeWind') {
      this.facing = approachAngle(this.facing, this.aimDir, 10 * dt);
      if (this.stateT >= this.windupDur) {
        this.state = 'charge';
        this.stateT = 0;
        this.chargeHit = false;
        this.lx = Math.cos(this.aimDir);
        this.ly = Math.sin(this.aimDir);
        game.sound.play('slashHeavy');
      }
    } else if (this.state === 'charge') {
      const ox = this.x, oy = this.y;
      const sp = this.enraged ? 520 : 480;
      moveCircle(this, this.lx * sp * dt, this.ly * sp * dt, game.world, game);
      const step = Math.hypot(this.x - ox, this.y - oy);
      moved = step > 1;
      if (Math.random() < dt * 30) game.addDust(this.x, this.y, 1, '#d8b58a', 0.5);
      if (!this.chargeHit && Math.hypot(p.x - this.x, p.y - this.y) <= this.r + p.r + 12) {
        const before = p.hp;
        p.takeDamage(this.enraged ? 19 : 15, this.aimDir, game, this);
        if (p.hp < before || p.state === 'dash') this.chargeHit = true;
      }
      if (this.stateT >= 0.42 || step < sp * dt * 0.35) {
        this.state = 'recover';
        this.stateT = 0;
        this.recoverDur = 0.62 * (this.enraged ? 0.8 : 1);
        this.attackCd = 0.4;
        this.chargeCd = 3.2 * (this.enraged ? 0.68 : 1);
        if (step < sp * dt * 0.35) {
          game.addShake(7);
          game.addBurst(this.x + this.lx * this.r, this.y + this.ly * this.r, '#ffcf8a', 10, 200);
        }
      }
    }

    this.moving = moved;
    if (moved) this.movePhase += dt * 3.4;
  }

  // ------------------------------------------------------------------ boss
  enterBoss(state, dur) {
    this.state = state;
    this.stateT = 0;
    this.stateDur = dur;
    this.attackAnim = null;
    this.moving = false;
  }

  startBossSwing(ph2, game) {
    this.state = 'windup';
    this.stateT = 0;
    this.moving = false;
    this.attackAnim = null;
    this.hitDone = false;
    this.windupDur = ph2 ? 0.3 : 0.4;
    this.strikeDur = ph2 ? 0.13 : 0.16;
    this.windDir = this.windDir || 1;
    const p = game.player;
    this.aimDir = Math.atan2(p.y - this.y, p.x - this.x);
    this.facing = this.aimDir;
  }

  startBossCombo(ph2, game) {
    this.comboLeft = ph2 ? 3 : 2;
    this.windDir = 1;
    this.startBossSwing(ph2, game);
  }

  startBossCharge(angToP, ph2, game) {
    this.enterBoss('chargeWind', ph2 ? 0.55 : 0.72);
    this.aimDir = angToP;
    this.facing = angToP;
    game.sound.play('alert');
    game.addShake(4);
  }

  startBossSlam(ph2, game) {
    this.enterBoss('slamWind', ph2 ? 0.55 : 0.72);
    game.sound.play('bossRoar');
  }

  startBossFan(angToP, game) {
    this.enterBoss('fanWind', 0.46);
    this.aimDir = angToP;
    this.facing = angToP;
  }

  updateBoss(dt, game) {
    const p = game.player;
    const ph2 = this.enraged;

    if (!ph2 && this.hp > 0 && this.hp <= this.maxHp * 0.55) {
      this.enraged = true;
      this.enterBoss('roar', 1.15);
      this.comboLeft = 0;
      game.sound.play('bossRoar');
      game.addShake(16);
      game.addBurst(this.x, this.y, '#ff8a52', 30, 320);
      game.showBanner('FÚRIA DO JAGUAR', 'O coronel não vai cair fácil', '#ff7a5c', 1.8, 'FASE 2');
      game.spawnBossAdds();
      return;
    }

    if (!game.bossActive || p.dead) {
      this.moving = false;
      if (this.state !== 'intro' && this.state !== 'roar') {
        this.state = 'idle';
        this.stateT = 0;
        this.attackAnim = null;
        this.comboLeft = 0;
      }
      if (this.state === 'idle') {
        const a = Math.atan2(p.y - this.y, p.x - this.x);
        this.facing = approachAngle(this.facing, a, 1.6 * dt);
      }
      return;
    }

    this.attackCd = Math.max(0, this.attackCd - dt);
    this.chargeCd = Math.max(0, this.chargeCd - dt);
    this.slamCd = Math.max(0, this.slamCd - dt);
    this.fanCd = Math.max(0, this.fanCd - dt);

    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const angToP = Math.atan2(dy, dx);
    const spd = this.speed * (ph2 ? 1.18 : 1);
    let moved = false;

    switch (this.state) {
      case 'intro':
        this.facing = approachAngle(this.facing, angToP, 3 * dt);
        if (this.stateT >= this.stateDur) {
          this.state = 'chase';
          this.stateT = 0;
          this.attackCd = 0.25;
          game.sound.play('bossRoar');
        }
        break;
      case 'roar':
        this.facing = approachAngle(this.facing, angToP, 2 * dt);
        if (Math.random() < dt * 30) game.addDust(p.x, p.y, 1, '#d8b58a', 0.4);
        if (this.stateT >= this.stateDur) {
          this.state = 'chase';
          this.stateT = 0;
          this.attackCd = 0.15;
          this.chargeCd = 0.6;
          this.slamCd = 1.2;
          this.fanCd = 1.6;
        }
        break;
      case 'chase': {
        this.facing = approachAngle(this.facing, angToP, 7.5 * dt);
        let acted = false;
        if (d > 150 && this.chargeCd <= 0 && !(ph2 && d < 190 && this.fanCd <= 0)) {
          this.startBossCharge(angToP, ph2, game);
          acted = true;
        } else if (d < 300 && this.slamCd <= 0) {
          this.startBossSlam(ph2, game);
          acted = true;
        } else if (ph2 && this.fanCd <= 0 && d >= 130 && d < 560) {
          this.startBossFan(angToP, game);
          acted = true;
        } else if (d <= this.reach + p.r + 14 && this.attackCd <= 0) {
          this.startBossCombo(ph2, game);
          acted = true;
        }
        if (!acted) {
          if (d > this.reach + p.r - 8) {
            moved = moveCircle(this, Math.cos(angToP) * spd * dt, Math.sin(angToP) * spd * dt, game.world, game);
            if (moved) this.movePhase += dt * 12;
          }
        }
        break;
      }
      case 'windup':
        if (this.stateT < this.windupDur * 0.62) {
          this.aimDir = approachAngle(this.aimDir, angToP, 5.5 * dt);
          this.facing = this.aimDir;
        } else {
          this.facing = approachAngle(this.facing, this.aimDir, 16 * dt);
        }
        if (this.stateT >= this.windupDur) {
          this.state = 'strike';
          this.stateT = 0;
          this.hitDone = false;
          this.lx = Math.cos(this.aimDir);
          this.ly = Math.sin(this.aimDir);
          this.attackAnim = { type: 'slash', p: 0, dur: 0.25, dir: this.windDir || 1, ease: 'linear' };
          game.sound.play('slash', { pitch: 0.62 });
        }
        break;
      case 'strike':
        moved = moveCircle(this, this.lx * (ph2 ? 270 : 215) * dt, this.ly * (ph2 ? 270 : 215) * dt, game.world, game);
        if (!this.hitDone && this.stateT >= 0.045) {
          this.hitDone = true;
          if (this.tryMeleeHit(game, this.aimDir, this.reach + 10, this.dmg + (ph2 ? 3 : 0), 1.2)) game.addShake(7);
        }
        if (this.stateT >= this.strikeDur) {
          this.attackAnim = null;
          if (this.comboLeft > 0) {
            this.comboLeft--;
            this.windDir = -(this.windDir || 1);
            this.state = 'comboGap';
            this.stateT = 0;
            this.stateDur = ph2 ? 0.1 : 0.17;
          } else {
            this.state = 'recover';
            this.stateT = 0;
            this.stateDur = ph2 ? 0.5 : 0.66;
            this.attackCd = ph2 ? 0.32 : 0.55;
          }
        }
        break;
      case 'comboGap':
        this.facing = approachAngle(this.facing, angToP, 9 * dt);
        if (this.stateT >= this.stateDur) this.startBossSwing(ph2, game);
        break;
      case 'recover':
        this.facing = approachAngle(this.facing, angToP, 2.2 * dt);
        if (this.stateT >= this.stateDur) {
          this.state = 'chase';
          this.stateT = 0;
        }
        break;
      case 'chargeWind':
        if (this.stateT >= this.stateDur) {
          this.state = 'charge';
          this.stateT = 0;
          this.chargeHit = false;
          this.lx = Math.cos(this.aimDir);
          this.ly = Math.sin(this.aimDir);
          this.attackAnim = { type: 'slash', p: 0.9, dir: 1, ease: 'linear' };
          game.sound.play('slashHeavy');
        }
        break;
      case 'charge': {
        const ox = this.x, oy = this.y;
        moveCircle(this, this.lx * 690 * dt, this.ly * 690 * dt, game.world, game);
        const step = Math.hypot(this.x - ox, this.y - oy);
        moved = step > 1;
        if (Math.random() < dt * 40) game.addDust(this.x, this.y, 1, '#ffb066', 0.55);
        if (!this.chargeHit && Math.hypot(p.x - this.x, p.y - this.y) <= this.r + p.r + 12) {
          const before = p.hp;
          p.takeDamage(ph2 ? 26 : 22, this.aimDir, game, this);
          if (p.hp < before || p.state === 'dash') this.chargeHit = true;
        }
        if (this.stateT >= 0.5 || step < 690 * dt * 0.35) {
          const crashed = step < 690 * dt * 0.35;
          this.state = 'recover';
          this.stateT = 0;
          this.attackAnim = null;
          this.stateDur = (ph2 ? 0.52 : 0.74) + (crashed ? 0.25 : 0);
          this.chargeCd = ph2 ? 2.1 : 3.2;
          if (crashed) {
            game.addShake(12);
            game.sound.play('hitHeavy');
            game.addBurst(this.x + this.lx * this.r, this.y + this.ly * this.r, '#ffcf8a', 16, 260);
          }
          if (ph2 && Math.random() < 0.6) this.startBossSwing(ph2, game);
        }
        break;
      }
      case 'slamWind':
        this.facing = approachAngle(this.facing, angToP, 3 * dt);
        if (this.stateT >= this.stateDur) {
          this.state = 'slamRecover';
          this.stateT = 0;
          this.stateDur = ph2 ? 0.62 : 0.86;
          this.attackAnim = null;
          game.spawnWave(this.x, this.y, { maxR: 295, speed: 330, dmg: 17, delay: 0, color: '#ff7d52' });
          if (ph2) game.spawnWave(this.x, this.y, { maxR: 380, speed: 300, dmg: 17, delay: 0.28, color: '#ffb04a' });
          game.sound.play('hitHeavy');
          game.addShake(15);
          game.addBurst(this.x, this.y, '#ffb066', 24, 320);
          this.slamCd = ph2 ? 3.1 : 4.4;
        }
        break;
      case 'slamRecover':
        if (this.stateT >= this.stateDur) {
          this.state = 'chase';
          this.stateT = 0;
        }
        break;
      case 'fanWind':
        if (this.stateT < this.stateDur * 0.72) {
          this.aimDir = approachAngle(this.aimDir, angToP, 6 * dt);
          this.facing = this.aimDir;
        }
        if (this.stateT >= this.stateDur) {
          for (let i = -2; i <= 2; i++) {
            game.spawnBullet(this.x + Math.cos(this.aimDir) * (this.r + 10), this.y + Math.sin(this.aimDir) * (this.r + 10), this.aimDir + i * 0.2, 13, this);
          }
          game.sound.play('shoot');
          this.state = 'recover';
          this.stateT = 0;
          this.stateDur = 0.55;
          this.fanCd = 3.3;
          this.attackAnim = null;
        }
        break;
      default:
        this.state = 'chase';
        this.stateT = 0;
    }

    this.moving = moved;
    if (moved) this.movePhase += dt * 3;
  }
}
