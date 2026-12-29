// Top-down stylised fighters: a straw-hatted samurai of the morro against the Comando's thugs.
import { TAU, clamp, easeOutCubic, lerp, rgba } from './utils.js';

const SKIN_TONES = ['#9c6540', '#7f4b31', '#b57c54', '#693e2c', '#a56b46', '#c18a62'];

export const FIGHTER_STYLES = {
  player: {
    r: 16, body: '#1b1d33', bodyLight: '#343a5e', bodyDark: '#101120', trim: '#e9d3ad', belt: '#d8423b',
    arm: '#242846', hand: '#c98d62', weapon: 'katana', hat: true, ruffle: true,
  },
  brawler: {
    r: 15, body: '#3c232a', bodyLight: '#5b343b', bodyDark: '#24151c', trim: '#cd3a35', belt: '#17141d',
    arm: '#4a2a31', hand: null, weapon: 'pipe', hat: false,
  },
  shooter: {
    r: 14, body: '#3c2d3d', bodyLight: '#594156', bodyDark: '#241a29', trim: '#e2a53f', belt: '#1a1622',
    arm: '#513852', hand: null, weapon: 'pistol', hat: false,
  },
  captain: {
    r: 22, body: '#5c2128', bodyLight: '#81313a', bodyDark: '#38141c', trim: '#f2bd5b', belt: '#edb84f',
    arm: '#732b35', hand: '#a96944', weapon: 'machete', hat: false,
  },
  boss: {
    r: 29, body: '#414c3a', bodyLight: '#637250', bodyDark: '#293226', trim: '#f3c35a', belt: '#b5302c',
    arm: '#56654a', hand: '#b27a52', weapon: 'bigmachete', hat: false,
  },
};

function shadeEllipse(ctx, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
}

function drawScarfTails(ctx, r, t, e, color, color2) {
  const sway = Math.sin(t * 5.2 + (e.id || 0)) * 5;
  const sway2 = Math.cos(t * 4.1 + (e.id || 0) * 1.7) * 4;
  const wind = e.moving ? 1 : 0.6;
  ctx.fillStyle = color2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, -r * 0.45);
  ctx.bezierCurveTo(-r * 1.3, -r * (1.5 + 0.2 * wind) + sway, -r * (2.6 + wind * 0.7), -r * 1.2 + sway2, -r * (4.0 + wind * 1.1), -r * (1.0 + 0.3 * wind) + sway);
  ctx.bezierCurveTo(-r * 2.7, -r * 0.4 + sway * 0.6, -r * 1.3, -r * 0.25, -r * 0.2, -r * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, r * 0.1);
  ctx.bezierCurveTo(-r * 1.4, r * 0.1 + sway2, -r * (2.4 + wind * 0.6), r * 1.4 + sway, -r * (3.4 + wind * 1.2), r * 1.1 + sway2);
  ctx.bezierCurveTo(-r * 2.3, r * 1.7 + sway * 0.6, -r * 1.2, r * 0.8, -r * 0.2, r * 0.62);
  ctx.closePath(); ctx.fill();
}

function drawArm(ctx, sx, sy, hx, hy, r, color, handColor, widthMul = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.38 * widthMul;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
  // cuff
  const dx = hx - sx, dy = hy - sy, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  ctx.strokeStyle = 'rgba(8,6,16,0.35)';
  ctx.lineWidth = r * 0.42 * widthMul;
  ctx.beginPath(); ctx.moveTo(hx - ux * r * 0.26, hy - uy * r * 0.26); ctx.lineTo(hx - ux * r * 0.16, hy - uy * r * 0.16); ctx.stroke();
  // hand
  ctx.fillStyle = handColor;
  ctx.beginPath(); ctx.arc(hx, hy, r * 0.24 * Math.sqrt(widthMul), 0, TAU); ctx.fill();
}

function drawWeapon(ctx, handX, handY, angle, r, weapon, e) {
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  const rr = r;
  if (weapon === 'katana') {
    // scabbard is hidden; hilt behind hand
    ctx.strokeStyle = '#8f2632'; ctx.lineWidth = rr * 0.34; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-rr * 0.85, 0); ctx.lineTo(-rr * 0.18, 0); ctx.stroke();
    ctx.strokeStyle = '#e5bd69'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const x = -rr * 0.75 + i * rr * 0.15;
      ctx.beginPath(); ctx.moveTo(x, -rr * 0.15); ctx.lineTo(x + rr * 0.07, rr * 0.15); ctx.stroke();
    }
    // guard
    ctx.fillStyle = '#f0c66e'; ctx.beginPath(); ctx.ellipse(0, 0, rr * 0.14, rr * 0.32, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1b24'; ctx.beginPath(); ctx.ellipse(0, 0, rr * 0.06, rr * 0.2, 0, 0, TAU); ctx.fill();
    // blade glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(140,220,255,0.35)';
    ctx.lineWidth = rr * 0.72; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(rr * 0.2, 0); ctx.quadraticCurveTo(rr * 1.6, -rr * 0.18, rr * 2.85, -rr * 0.05); ctx.stroke();
    ctx.restore();
    // blade
    const bg = ctx.createLinearGradient(rr * 0.2, 0, rr * 2.9, 0);
    bg.addColorStop(0, '#f8fbff'); bg.addColorStop(0.5, '#c9edff'); bg.addColorStop(1, '#ffffff');
    ctx.strokeStyle = bg; ctx.lineWidth = rr * 0.2; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(rr * 0.2, 0); ctx.quadraticCurveTo(rr * 1.6, -rr * 0.18, rr * 2.85, -rr * 0.05); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = rr * 0.07;
    ctx.beginPath(); ctx.moveTo(rr * 0.22, rr * 0.02); ctx.quadraticCurveTo(rr * 1.6, -rr * 0.13, rr * 2.82, -rr * 0.02); ctx.stroke();
  } else if (weapon === 'pipe') {
    const g = ctx.createLinearGradient(rr * 0.2, 0, rr * 2.2, 0);
    g.addColorStop(0, '#a8adba'); g.addColorStop(0.5, '#eef0f4'); g.addColorStop(1, '#7e8493');
    ctx.strokeStyle = g; ctx.lineWidth = rr * 0.22; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(rr * 0.2, 0); ctx.lineTo(rr * 2.25, 0); ctx.stroke();
    ctx.fillStyle = '#4b4f5c'; ctx.beginPath(); ctx.arc(rr * 2.25, 0, rr * 0.24, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b6bbc7'; ctx.beginPath(); ctx.arc(rr * 2.25, 0, rr * 0.14, 0, TAU); ctx.fill();
  } else if (weapon === 'pistol') {
    ctx.fillStyle = '#1a1922';
    ctx.fillRect(rr * 0.15, -rr * 0.16, rr * 1.15, rr * 0.32);
    ctx.fillRect(rr * 0.2, rr * 0.05, rr * 0.34, rr * 0.45);
    ctx.fillStyle = '#5e6170';
    ctx.fillRect(rr * 0.3, -rr * 0.16, rr * 0.9, rr * 0.08);
    ctx.fillStyle = '#e8b34a'; ctx.fillRect(rr * 0.12, -rr * 0.22, rr * 0.14, rr * 0.44);
  } else if (weapon === 'machete') {
    ctx.strokeStyle = '#3a2c24'; ctx.lineWidth = rr * 0.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-rr * 0.45, 0); ctx.lineTo(rr * 0.1, 0); ctx.stroke();
    ctx.fillStyle = '#e5b95e'; ctx.beginPath(); ctx.arc(0.15 * rr, 0, rr * 0.2, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(rr * 0.2, 0, rr * 2.0, 0);
    g.addColorStop(0, '#d6dbe4'); g.addColorStop(0.45, '#ffffff'); g.addColorStop(1, '#b9c0cd');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(rr * 0.2, -rr * 0.16);
    ctx.lineTo(rr * 1.4, -rr * 0.26);
    ctx.quadraticCurveTo(rr * 2.0, -rr * 0.3, rr * 2.15, rr * 0.05);
    ctx.lineTo(rr * 1.9, rr * 0.3);
    ctx.lineTo(rr * 0.2, rr * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(80,90,110,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(rr * 0.3, -rr * 0.04); ctx.lineTo(rr * 1.9, -rr * 0.06); ctx.stroke();
  } else if (weapon === 'bigmachete') {
    ctx.strokeStyle = '#3b2a22'; ctx.lineWidth = rr * 0.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-rr * 0.55, 0); ctx.lineTo(rr * 0.15, 0); ctx.stroke();
    ctx.fillStyle = '#f3c35a'; ctx.beginPath(); ctx.arc(rr * 0.2, 0, rr * 0.22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8e242b'; ctx.beginPath(); ctx.arc(rr * 0.2, 0, rr * 0.1, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(rr * 0.25, -rr * 0.3, rr * 2.1, rr * 0.3);
    g.addColorStop(0, '#f9e3a8'); g.addColorStop(0.4, '#f3c35a'); g.addColorStop(0.72, '#fff0c4'); g.addColorStop(1, '#c18e3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(rr * 0.25, -rr * 0.2);
    ctx.lineTo(rr * 1.5, -rr * 0.34);
    ctx.quadraticCurveTo(rr * 2.15, -rr * 0.4, rr * 2.38, rr * 0.08);
    ctx.lineTo(rr * 2.05, rr * 0.42);
    ctx.lineTo(rr * 0.25, rr * 0.26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(100,60,30,0.55)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(rr * 0.35, -rr * 0.06); ctx.lineTo(rr * 2.1, -rr * 0.08); ctx.stroke();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,210,120,0.18)'; ctx.lineWidth = rr * 0.6;
    ctx.beginPath(); ctx.moveTo(rr * 0.4, 0); ctx.lineTo(rr * 2.2, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawPlayerHat(ctx, r, t, e) {
  // face peeking from under the brim
  ctx.fillStyle = '#d29a6c';
  ctx.beginPath(); ctx.ellipse(r * 0.46, 0, r * 0.44, r * 0.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(60,32,26,0.5)';
  ctx.beginPath(); ctx.ellipse(r * 0.8, -r * 0.17, r * 0.07, r * 0.06, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.8, r * 0.17, r * 0.07, r * 0.06, 0, 0, TAU); ctx.fill();
  // hat trailing cord
  ctx.strokeStyle = '#c93a39'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  const w = Math.sin(t * 4.6 + 1.2) * 4;
  ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.5); ctx.quadraticCurveTo(-r * 1.1, r * (1.1 + w * 0.03), -r * 2.0, r * (1.25 + w * 0.06)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.5); ctx.quadraticCurveTo(-r * 1.0, -r * (1.0 - w * 0.03), -r * 1.8, -r * (1.15 - w * 0.06)); ctx.stroke();
  // kasa
  const hx = -r * 0.36, hy = 0, hr = r * 1.1;
  ctx.fillStyle = 'rgba(5,4,12,0.35)';
  ctx.beginPath(); ctx.ellipse(hx + 2, hy + 3, hr, hr, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(hx - hr * 0.28, hy - hr * 0.3, hr * 0.06, hx, hy, hr);
  g.addColorStop(0, '#ffe9b8');
  g.addColorStop(0.42, '#e9c17f');
  g.addColorStop(0.8, '#bf8f55');
  g.addColorStop(1, '#7d5634');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fill();
  // concentric weave
  ctx.strokeStyle = 'rgba(78,46,28,0.42)';
  ctx.lineWidth = 1.2;
  for (const f of [0.86, 0.68, 0.48, 0.28]) {
    ctx.beginPath(); ctx.arc(hx, hy, hr * f, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(78,46,28,0.3)'; ctx.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * hr * 0.16, hy + Math.sin(a) * hr * 0.16); ctx.lineTo(hx + Math.cos(a) * hr * 0.95, hy + Math.sin(a) * hr * 0.95); ctx.stroke();
  }
  // rim highlight & dark rim
  ctx.strokeStyle = 'rgba(255,238,190,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, hr - 1, Math.PI * 0.85, Math.PI * 1.45); ctx.stroke();
  ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.stroke();
  // red cord knot on top
  ctx.fillStyle = '#d23f3a'; ctx.beginPath(); ctx.arc(hx, hy, hr * 0.17, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f5cb76'; ctx.beginPath(); ctx.arc(hx, hy, hr * 0.08, 0, TAU); ctx.fill();
}

function drawEnemyHead(ctx, r, style, e, t) {
  const skin = style.skin;
  // head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(r * 0.2, 0, r * 0.5, r * 0.54, 0, 0, TAU); ctx.fill();
  // jaw shadow
  ctx.fillStyle = 'rgba(40,20,20,0.28)';
  ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.12, r * 0.26, r * 0.34, 0, 0, TAU); ctx.fill();
  if (e.type === 'shooter') {
    // yellow cap with brim
    ctx.fillStyle = '#d8a13c';
    ctx.beginPath(); ctx.ellipse(r * 0.14, 0, r * 0.5, r * 0.54, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e9b64e';
    ctx.beginPath(); ctx.ellipse(r * 0.56, 0, r * 0.4, r * 0.46, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8c6423'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(r * 0.56, 0, r * 0.4, r * 0.46, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#9b6b25'; ctx.beginPath(); ctx.arc(r * 0.14, 0, r * 0.13, 0, TAU); ctx.fill();
  } else if (e.type === 'boss') {
    // red beret, big & tilted
    ctx.fillStyle = '#b1322d';
    ctx.beginPath(); ctx.ellipse(r * 0.04, 0, r * 0.7, r * 0.78, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5e1a1d'; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.ellipse(r * 0.04, 0, r * 0.7, r * 0.78, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#e8b556';
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.2); ctx.lineTo(r * 0.66, 0); ctx.lineTo(r * 0.45, r * 0.2); ctx.lineTo(r * 0.34, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e1f24'; ctx.beginPath(); ctx.ellipse(r * 0.01, 0, r * 0.24, r * 0.28, 0, 0, TAU); ctx.fill();
  } else if (e.type === 'captain') {
    // bandana + gold earring
    ctx.fillStyle = '#1e171b';
    ctx.beginPath(); ctx.ellipse(r * 0.05, 0, r * 0.52, r * 0.56, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = e.bandana || '#d93d36';
    ctx.beginPath(); ctx.ellipse(r * 0.12, 0, r * 0.48, r * 0.54, Math.PI * 1.0, 0, TAU); ctx.fill();
    ctx.fillStyle = e.bandana || '#d93d36';
    ctx.fillRect(r * 0.16, -r * 0.54, r * 0.2, r * 1.08);
    // knot tails flowing behind
    const sway = Math.sin(t * 4 + (e.id || 0)) * 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.1);
    ctx.quadraticCurveTo(-r * 0.8, -r * 0.4 + sway, -r * 1.15, -r * 0.15 + sway);
    ctx.lineTo(-r * 0.95, r * 0.05 + sway); ctx.lineTo(-r * 0.36, r * 0.08); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3c35a'; ctx.beginPath(); ctx.arc(r * 0.42, r * 0.5, r * 0.08, 0, TAU); ctx.fill();
  } else {
    // brawler: dark hair with red or black bandana
    ctx.fillStyle = '#1d1519';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.52, r * 0.56, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = e.bandana || '#cf3a35';
    ctx.beginPath(); ctx.ellipse(r * 0.05, 0, r * 0.5, r * 0.57, Math.PI * 0.95, 0, TAU); ctx.fill();
    ctx.fillRect(r * 0.08, -r * 0.56, r * 0.16, r * 1.12);
    // tails
    const sway = Math.sin(t * 4.5 + (e.id || 0)) * 2.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, r * 0.02);
    ctx.quadraticCurveTo(-r * 0.8, r * 0.22 + sway, -r * 1.0, r * 0.1 + sway);
    ctx.lineTo(-r * 0.82, -r * 0.05 + sway); ctx.lineTo(-r * 0.36, -r * 0.14); ctx.closePath(); ctx.fill();
  }
}

export function drawFighter(ctx, e, t = 0) {
  const base = FIGHTER_STYLES[e.type] || FIGHTER_STYLES.brawler;
  const st = e.style || base;
  const r = e.r || base.r;
  const deadP = e.dead ? clamp((e.deadT || 0) / 0.9, 0, 1) : 0;
  if (e.dead && deadP >= 1) return;
  const alpha = e.dead ? 1 - deadP : 1;

  // shadow in world space
  ctx.save();
  ctx.globalAlpha = 0.42 * alpha;
  ctx.fillStyle = '#05040c';
  ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + 4, r * 1.35, r * 0.82, 0, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(e.x, e.y);
  if (e.dead) ctx.rotate(e.facing + deadP * 0.9);
  else ctx.rotate(e.facing);
  if (e.dead) ctx.scale(1 + deadP * 0.12, 1 - deadP * 0.1);

  const moving = e.moving;
  const stride = moving ? Math.sin(e.movePhase || 0) * r * 0.4 : 0;
  const bob = moving ? Math.sin((e.movePhase || 0) * 2) * 0.035 : Math.sin(t * 2.1 + (e.id || 0)) * 0.02;

  // ---- scarf / coat tails ----
  if (e.type === 'player') drawScarfTails(ctx, r, t, e, '#d83e3a', '#962435');
  if (e.type === 'boss') drawScarfTails(ctx, r, t, e, '#8e232d', '#5b1722');

  // ---- feet ----
  ctx.fillStyle = e.type === 'player' ? '#e8dcc4' : '#131019';
  ctx.beginPath(); ctx.ellipse(stride, -r * 0.46, r * 0.42, r * 0.27, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-stride, r * 0.46, r * 0.42, r * 0.27, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(8,6,14,0.45)';
  ctx.beginPath(); ctx.ellipse(stride + r * 0.1, -r * 0.46, r * 0.25, r * 0.16, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-stride + r * 0.1, r * 0.46, r * 0.25, r * 0.16, 0, 0, TAU); ctx.fill();

  // ---- coat tails for player ----
  if (e.type === 'player') {
    const fl = Math.sin(t * 3.6 + 0.7) * r * 0.08;
    const cg = ctx.createLinearGradient(-r * 1.8, 0, r * 0.2, 0);
    cg.addColorStop(0, '#262a4a'); cg.addColorStop(1, '#14162b');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, -r * 0.8);
    ctx.quadraticCurveTo(-r * 1.25, -r * 0.95 + fl, -r * 1.85, -r * 0.5 + fl);
    ctx.quadraticCurveTo(-r * 1.3, -r * 0.25, -r * 0.4, r * 0.1);
    ctx.lineTo(-r * 0.1, r * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, r * 0.8);
    ctx.quadraticCurveTo(-r * 1.25, r * 1.05 - fl, -r * 1.7, r * 0.55 - fl);
    ctx.quadraticCurveTo(-r * 1.1, r * 0.3, -r * 0.4, -r * 0.05);
    ctx.lineTo(-r * 0.1, -r * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(233,211,173,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.8); ctx.quadraticCurveTo(-r * 1.15, -r * 0.9 + fl, -r * 1.8, -r * 0.52 + fl); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.8); ctx.quadraticCurveTo(-r * 1.15, r * 1.0 - fl, -r * 1.65, r * 0.56 - fl); ctx.stroke();
  }

  // ---- torso ----
  ctx.save();
  ctx.scale(1 + bob, 1 - bob * 0.4);
  const tg = ctx.createLinearGradient(0, -r, 0, r);
  tg.addColorStop(0, st.bodyLight);
  tg.addColorStop(0.5, st.body);
  tg.addColorStop(1, st.bodyDark);
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.8, r * 1.02, 0, 0, TAU); ctx.fill();
  // shoulder ripples
  ctx.fillStyle = 'rgba(8,6,16,0.22)';
  ctx.beginPath(); ctx.ellipse(-r * 0.05, -r * 0.6, r * 0.5, r * 0.32, 0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-r * 0.05, r * 0.6, r * 0.5, r * 0.32, -0.2, 0, TAU); ctx.fill();

  // armor details
  if (e.type === 'player') {
    // cream shoulder guards (sode)
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(r * 0.08, s * r * 0.86);
      ctx.rotate(s * -0.18);
      ctx.fillStyle = 'rgba(6,5,14,0.35)';
      ctx.beginPath(); ctx.ellipse(1.5, 2, r * 0.36, r * 0.5, 0, 0, TAU); ctx.fill();
      const sg = ctx.createLinearGradient(-r * 0.35, 0, r * 0.35, 0);
      sg.addColorStop(0, '#f6e8c9'); sg.addColorStop(0.65, '#d9c19a'); sg.addColorStop(1, '#a88963');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.34, r * 0.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4a362c'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.34, r * 0.5, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#c43b38'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r * 0.2, s * 0.0); ctx.lineTo(r * 0.22, 0); ctx.stroke();
      ctx.restore();
    }
    // crimson obi sash
    ctx.strokeStyle = '#d6403a'; ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.moveTo(-r * 0.18, -r * 0.92); ctx.lineTo(-r * 0.18, r * 0.92); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,130,0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-r * 0.28, -r * 0.86); ctx.lineTo(-r * 0.28, r * 0.86); ctx.stroke();
    // small back crest
    ctx.fillStyle = 'rgba(246,232,206,0.9)';
    ctx.beginPath(); ctx.arc(-r * 0.55, 0, r * 0.17, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#bb3438'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.68, r * 0.02); ctx.lineTo(-r * 0.42, -r * 0.04); ctx.stroke();
  } else if (e.type === 'brawler') {
    ctx.strokeStyle = e.bandana || '#ce3a35'; ctx.lineWidth = r * 0.24;
    ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.84); ctx.lineTo(-r * 0.05, r * 0.84); ctx.stroke();
    // muscle shading
    ctx.fillStyle = 'rgba(255,190,140,0.08)';
    ctx.beginPath(); ctx.ellipse(r * 0.25, -r * 0.35, r * 0.25, r * 0.3, 0, 0, TAU); ctx.fill();
  } else if (e.type === 'shooter') {
    ctx.fillStyle = 'rgba(226,165,63,0.85)';
    ctx.fillRect(-r * 0.08, -r * 0.86, r * 0.16, r * 1.72);
    ctx.fillStyle = '#2a2230';
    ctx.fillRect(-r * 0.24, -r * 0.3, r * 0.3, r * 0.6);
  } else if (e.type === 'captain') {
    // gold chain + red sash
    ctx.strokeStyle = '#f2bd5b'; ctx.lineWidth = r * 0.13;
    ctx.beginPath(); ctx.arc(r * 0.12, 0, r * 0.62, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
    ctx.fillStyle = '#f2bd5b'; ctx.beginPath(); ctx.arc(r * 0.62, 0, r * 0.14, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d23b35'; ctx.lineWidth = r * 0.22;
    ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.9); ctx.lineTo(-r * 0.25, r * 0.9); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,140,0.14)';
    ctx.beginPath(); ctx.ellipse(r * 0.28, -r * 0.3, r * 0.26, r * 0.32, 0, 0, TAU); ctx.fill();
  } else if (e.type === 'boss') {
    // gold epaulettes
    for (const s of [-1, 1]) {
      const eg = ctx.createLinearGradient(-r * 0.4, 0, r * 0.4, 0);
      eg.addColorStop(0, '#fff0b8'); eg.addColorStop(0.5, '#f2c35a'); eg.addColorStop(1, '#b6802f');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.ellipse(r * 0.02, s * r * 0.9, r * 0.42, r * 0.3, s * 0.25, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6b4a1e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r * 0.02, s * r * 0.9, r * 0.42, r * 0.3, s * 0.25, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#d9a23c'; ctx.lineWidth = 1.6;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.moveTo(r * (0.02 + k * 0.13), s * r * 0.74); ctx.lineTo(r * (0.02 + k * 0.13), s * r * 1.05); ctx.stroke();
      }
    }
    // golden chain and medals
    ctx.strokeStyle = '#f2c35a'; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.arc(r * 0.16, 0, r * 0.68, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
    ctx.fillStyle = '#f2c35a'; ctx.beginPath(); ctx.arc(r * 0.74, 0, r * 0.16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a3282d'; for (const [mx, my] of [[r * 0.35, -r * 0.42], [r * 0.35, r * 0.42]]) { ctx.beginPath(); ctx.arc(mx, my, r * 0.11, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#b5302c'; ctx.lineWidth = r * 0.24;
    ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.92); ctx.lineTo(-r * 0.3, r * 0.92); ctx.stroke();
  }
  ctx.restore();

  // ---- head ----
  ctx.save();
  ctx.scale(1 + bob * 0.6, 1 - bob * 0.2);
  if (e.type === 'player') drawPlayerHat(ctx, r, t, e);
  else drawEnemyHead(ctx, r, { ...st, skin: e.skin || (st.skin || '#9a623c') }, e, t);
  ctx.restore();

  // ---- left arm (balance) ----
  if (e.type === 'player') {
    const la = 2.5 + Math.sin(t * 2 + 0.4) * 0.06;
    const lhx = Math.cos(la) * r * 0.95, lhy = Math.sin(la) * r * 0.95;
    drawArm(ctx, -r * 0.1, -r * 0.62, lhx, lhy, r, st.arm, st.hand, 0.95);
    // scabbard tucked at left hip
    ctx.save(); ctx.translate(-r * 0.35, -r * 0.82); ctx.rotate(-0.45);
    ctx.strokeStyle = '#131222'; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(r * 0.35, 0); ctx.stroke();
    ctx.strokeStyle = '#e5bd69'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(r * 0.3, 0, r * 0.15, 0, TAU); ctx.stroke();
    ctx.restore();
  } else if (e.type === 'captain' || e.type === 'boss') {
    const la = 2.45 + Math.sin(t * 2.2 + (e.id || 0)) * 0.08;
    drawArm(ctx, -r * 0.05, -r * 0.68, Math.cos(la) * r * 1.02, Math.sin(la) * r * 1.02, r, st.arm, e.skin || st.hand, 1.1);
  }

  // ---- weapon arm ----
  const weapon = st.weapon;
  let wAng = 0.92 + Math.sin(t * 2.2 + (e.id || 0) * 1.3) * 0.05;
  let reach = r * 1.02;
  const aa = e.attackAnim;
  if (aa) {
    const p = clamp(aa.p, 0, 1);
    if (aa.type === 'fury') {
      wAng = p * TAU * 3.2;
      reach = r * 1.12;
    } else if (aa.type === 'pistol') {
      wAng = 0.04;
      reach = r * 0.95;
    } else {
      const dir = aa.dir || 1;
      const eOut = aa.ease === 'linear' ? p : easeOutCubic(p);
      const back = -1.65 * dir, front = 1.5 * dir;
      wAng = lerp(back, front, eOut);
      reach = r * (1.02 + 0.08 * Math.sin(p * Math.PI));
    }
  } else if (weapon === 'pistol') {
    wAng = 0.12 + Math.sin(t * 2 + (e.id || 0)) * 0.03;
    reach = r * 0.95;
  } else if (e.state === 'windup') {
    // wind back, trembling with effort
    const dir = e.windDir || 1;
    wAng = (-1.35 + Math.sin(t * 34) * 0.04) * dir;
    reach = r * 1.08;
  } else if (e.state === 'recover') {
    wAng = 1.05;
  }
  const shX = r * 0.18, shY = r * 0.68;
  const hx = Math.cos(wAng) * reach, hy = Math.sin(wAng) * reach;
  // arm
  ctx.strokeStyle = 'rgba(6,5,14,0.35)';
  ctx.lineWidth = r * 0.44;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(shX + 1.5, shY + 2); ctx.lineTo(hx + 1.5, hy + 2); ctx.stroke();
  drawArm(ctx, shX, shY, hx, hy, r, st.arm, e.skin || st.hand || '#b17a52', 1.02);
  // weapon
  drawWeapon(ctx, hx, hy, wAng, r, weapon, e);

  // muzzle aim glint for shooters
  if (e.type === 'shooter' && e.state === 'windup') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(hx + r * 1.2, hy, 0, hx + r * 1.2, hy, 12);
    g.addColorStop(0, 'rgba(255,220,140,0.8)'); g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g; ctx.fillRect(hx + r * 1.2 - 14, hy - 14, 28, 28);
    ctx.restore();
  }

  // hit flash overlay
  if (e.flash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.4);
    fg.addColorStop(0, `rgba(255,245,225,${0.85 * e.flash})`);
    fg.addColorStop(0.55, `rgba(255,160,110,${0.4 * e.flash})`);
    fg.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, TAU); ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Cheerful residents who return to the plazas once a district is free. */
export function drawNpc(ctx, n, t) {
  ctx.save();
  if (n.kind === 'guide') {
    const bob = Math.sin(t * 1.8 + 1) * 1.2;
    // shadow
    ctx.fillStyle = 'rgba(5,4,12,0.36)';
    ctx.beginPath(); ctx.ellipse(n.x + 2, n.y + 4, 23, 12, 0, 0, TAU); ctx.fill();
    ctx.translate(n.x, n.y + bob * 0.3);
    ctx.rotate(n.facing || 0.8);
    // long floral skirt
    const g = ctx.createLinearGradient(-24, 0, 14, 0);
    g.addColorStop(0, '#f1d6a4'); g.addColorStop(0.5, '#e8b96a'); g.addColorStop(1, '#b9793c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(-6, 0, 22, 18, 0, 0, TAU); ctx.fill();
    // flower pattern
    for (const [fx, fy, fc] of [[-14, -7, '#d94e43'], [-4, 8, '#2f938c'], [-16, 6, '#d94e43'], [-2, -9, '#f5e1ae']]) {
      ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, TAU); ctx.fill();
    }
    // torso
    ctx.fillStyle = '#f4ead4';
    ctx.beginPath(); ctx.ellipse(2, 0, 11, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c96d4a'; ctx.fillRect(-1, -13, 4, 26);
    // arms
    const wave = Math.sin(t * 2.4) * 0.12;
    ctx.strokeStyle = '#b97d58'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3, 10); ctx.quadraticCurveTo(12, 20, 13 + wave * 20, 22 + wave * 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, -10); ctx.quadraticCurveTo(10, -19, 15, -14); ctx.stroke();
    // head + headwrap
    ctx.fillStyle = '#8a5a3f'; ctx.beginPath(); ctx.ellipse(8, 0, 8.5, 8.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e4a23f'; ctx.beginPath(); ctx.ellipse(3, 0, 10, 10.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2cb67'; ctx.beginPath(); ctx.ellipse(0, -1, 8.5, 9.5, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8563e'; ctx.beginPath(); ctx.arc(-5, 4, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4e8b59'; ctx.beginPath(); ctx.arc(-7, -4, 3, 0, TAU); ctx.fill();
    if (n.glow > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,220,150,${0.3 * n.glow})`;
      ctx.beginPath(); ctx.arc(3, 10 + wave * 10, 16, 0, TAU); ctx.fill();
      ctx.restore();
    }
  } else {
    // samba dancer
    const beat = t * 6.4 * (n.tempo || 1) + (n.phase || 0);
    const bounce = Math.abs(Math.sin(beat)) * 2.6;
    const spin = Math.sin(beat * 0.5) * 0.25;
    ctx.fillStyle = 'rgba(5,4,12,0.34)';
    ctx.beginPath(); ctx.ellipse(n.x + 2, n.y + 4, 17 * (n.scale || 1), 9 * (n.scale || 1), 0, 0, TAU); ctx.fill();
    ctx.translate(n.x, n.y - bounce * 0.5);
    ctx.scale(n.scale || 1, n.scale || 1);
    ctx.rotate((n.facing || 0) + spin);
    const [c1, c2, c3] = n.colors || ['#e8b33f', '#d94b3f', '#2e9992'];
    // spinning skirt
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.ellipse(-2, 0, 18, 16, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c1;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + Math.sin(beat * 0.5) * 0.4;
      ctx.beginPath(); ctx.ellipse(-2 + Math.cos(a) * 10, Math.sin(a) * 9, 6, 4, a, 0, TAU); ctx.fill();
    }
    // torso
    ctx.fillStyle = c3;
    ctx.beginPath(); ctx.ellipse(2, 0, 8, 11, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.24)'; ctx.beginPath(); ctx.ellipse(4, -3, 3, 5, 0, 0, TAU); ctx.fill();
    // dancing arms
    const armUp = Math.sin(beat) * 0.5;
    ctx.strokeStyle = n.skin || '#9b6440'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(11 + armUp * 6, -17 - armUp * 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(9 - armUp * 6, 17 + armUp * 5); ctx.stroke();
    // head
    ctx.fillStyle = n.skin || '#9b6440';
    ctx.beginPath(); ctx.ellipse(4, 0, 7, 7.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = n.hair || '#1d1518';
    ctx.beginPath(); ctx.ellipse(1, 0, 7, 7.6, 0, 0, TAU); ctx.fill();
    // accessory: flower / cap / crown
    if (n.accessory === 'flower') {
      ctx.fillStyle = '#f4ead0'; ctx.beginPath(); ctx.arc(-1, -6, 3.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e24a5f'; ctx.beginPath(); ctx.arc(-1, -6, 1.6, 0, TAU); ctx.fill();
    } else if (n.accessory === 'cap') {
      ctx.fillStyle = '#f2efe4'; ctx.beginPath(); ctx.ellipse(2, 0, 7.2, 7.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(8, 0, 4.5, 5.4, 0, 0, TAU); ctx.fill();
    } else if (n.accessory === 'crown') {
      ctx.fillStyle = '#f3c65b';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(-2 + i * 4 - 2, -2); ctx.lineTo(-2 + i * 4, -10); ctx.lineTo(-2 + i * 4 + 2, -2); ctx.closePath(); ctx.fill();
      }
    }
    // little confetti sparkle
    if (n.tempo > 1.1) {
      ctx.fillStyle = 'rgba(255,230,150,0.7)';
      for (let i = 0; i < 3; i++) {
        const a = beat * 0.7 + i * 2.1;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 22, Math.sin(a) * 20, 1.7, 0, TAU); ctx.fill();
      }
    }
  }
  ctx.restore();
}
