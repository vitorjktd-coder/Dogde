// World rendering + HUD for Fantasma do Morro.
import { TAU, clamp, lerp, rr, rgba, formatTime } from './utils.js';
import { W, H, PLAZAS, ROAD_RECTS, GATE_RECT, CRISTO, DISTRICTS } from './world.js';
import { drawSprite } from './sprites.js';
import { drawProp, drawOverheads } from './props.js';
import { drawFighter, drawNpc } from './characters.js';

const CREAM = '#f7e9cc';
const GOLD = '#f2b95a';
const GOLD_HI = '#ffe09a';
const RED = '#ff6b5b';
const TEAL = '#7fe3d4';

// ---------------------------------------------------------------- small helpers
function txt(ctx, text, x, y, opts = {}) {
  const { font = '600 16px "Barlow Condensed", sans-serif', color = CREAM, align = 'left', baseline = 'alphabetic', alpha = 1, spacing = '0px', shadow = null } = opts;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.globalAlpha *= alpha;
  if (spacing !== '0px') ctx.letterSpacing = spacing;
  if (shadow) { ctx.shadowColor = shadow.color; ctx.shadowBlur = shadow.blur; ctx.shadowOffsetY = shadow.y || 0; }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function panel(ctx, x, y, w, h, r = 12, fill = 'rgba(9, 9, 20, 0.72)', stroke = 'rgba(247, 233, 204, 0.14)') {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function barFill(ctx, x, y, w, h, frac, grad) {
  if (frac <= 0) return;
  const fw = Math.max(0, w * clamp(frac, 0, 1));
  ctx.save();
  rr(ctx, x, y, w, h, h / 2); ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, fw, h);
  // top gloss
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x, y + 1, fw, Math.max(1.5, h * 0.28));
  ctx.restore();
}

function wedgePath(ctx, x, y, ang, halfArc, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, radius, ang - halfArc, ang + halfArc);
  ctx.closePath();
}

function laneGradient(ctx, x, y, ex, ey, color, width, alpha) {
  const nx = -(ey - y), ny = (ex - x);
  const len = Math.hypot(nx, ny) || 1;
  const ox = (nx / len) * width / 2, oy = (ny / len) * width / 2;
  const g = ctx.createLinearGradient(x, y, ex, ey);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, alpha * 0.15));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + ox, y + oy); ctx.lineTo(ex + ox, ey + oy);
  ctx.lineTo(ex - ox, ey - oy); ctx.lineTo(x - ox, y - oy);
  ctx.closePath();
  ctx.fill();
}

function chevrons(ctx, x, y, ang, len, width, color, alpha, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const n = 5;
  for (let i = 0; i < n; i++) {
    const u = ((i / n) + (t * 0.55) % (1 / n) * 2) % 1;
    const px = len * (0.12 + u * 0.86);
    const s = width * 0.36;
    ctx.globalAlpha = Math.sin(u * Math.PI) * alpha;
    ctx.beginPath();
    ctx.moveTo(px - s, -s); ctx.lineTo(px, 0); ctx.lineTo(px - s, s);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- ground layer FX
function drawGroundFx(ctx, game, t, rt, vx0, vy0, vx1, vy1) {
  // objective beacon
  if (!game.bossDefeated || game.objectiveInfo) {
    const obj = game.objectiveInfo();
    if (obj.x > vx0 - 120 && obj.x < vx1 + 120 && obj.y > vy0 - 120 && obj.y < vy1 + 120) {
      const col = obj.color || GOLD;
      const pulse = 0.5 + 0.5 * Math.sin(rt * 3.2);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(obj.x, obj.y, 2, obj.x, obj.y, 54 + pulse * 12);
      g.addColorStop(0, rgba(col, 0.34));
      g.addColorStop(0.5, rgba(col, 0.12));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(obj.x - 80, obj.y - 80, 160, 160);
      ctx.restore();
      // rotating diamond marker
      ctx.save();
      ctx.translate(obj.x, obj.y);
      ctx.rotate(rt * 0.9);
      const s = 11 + pulse * 2;
      ctx.strokeStyle = rgba(col, 0.9);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0); ctx.closePath();
      ctx.stroke();
      ctx.restore();
      // expanding ground ring
      const ringP = (rt * 0.7) % 1;
      ctx.strokeStyle = rgba(col, (1 - ringP) * 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(obj.x, obj.y + 4, 14 + ringP * 36, (14 + ringP * 36) * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(col, 0.95);
      ctx.beginPath();
      ctx.moveTo(obj.x, obj.y - 5); ctx.lineTo(obj.x + 4.5, obj.y); ctx.lineTo(obj.x, obj.y + 5); ctx.lineTo(obj.x - 4.5, obj.y); ctx.closePath();
      ctx.fill();
    }
  }

  // pickups: ground glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pk of game.pickups) {
    if (pk.x < vx0 - 40 || pk.x > vx1 + 40 || pk.y < vy0 - 40 || pk.y > vy1 + 40) continue;
    const col = pk.kind === 'feast' ? '#ffd27a' : '#8df0b0';
    const pulse = 0.7 + 0.3 * Math.sin(pk.t * 4 + pk.bob);
    const fading = pk.life < 4 ? (Math.sin(pk.life * 12) > 0 ? 0.35 : 1) : 1;
    const g = ctx.createRadialGradient(pk.x, pk.y, 1, pk.x, pk.y, 36 * pulse);
    g.addColorStop(0, rgba(col, 0.42 * fading));
    g.addColorStop(0.5, rgba(col, 0.14 * fading));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(pk.x - 42, pk.y - 42, 84, 84);
  }
  ctx.restore();

  // enemy attack telegraphs
  for (const e of game.enemies) {
    if (e.dead) continue;
    if (e.x < vx0 - 260 || e.x > vx1 + 260 || e.y < vy0 - 260 || e.y > vy1 + 260) continue;
    drawEnemyTelegraph(ctx, e, game, t, rt);
  }

  // expanding shockwaves
  for (const wv of game.waves) {
    if (wv.dead || wv.delay > 0) continue;
    const progress = clamp(wv.radius / wv.maxR, 0, 1);
    const alpha = (1 - progress) * 0.85;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // soft band
    ctx.strokeStyle = rgba(wv.color, alpha * 0.3);
    ctx.lineWidth = 40 * (1 - progress * 0.4);
    ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.radius, 0, TAU); ctx.stroke();
    // crisp edge
    ctx.strokeStyle = rgba(wv.color, alpha);
    ctx.lineWidth = 7 * (1 - progress * 0.3);
    ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.radius, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba('#fff4da', alpha * 0.8);
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.radius, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // delayed wave warning rings
  for (const wv of game.waves) {
    if (wv.dead || wv.delay <= 0) continue;
    ctx.save();
    ctx.strokeStyle = rgba(wv.color, 0.45);
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.maxR, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

function drawEnemyTelegraph(ctx, e, game, t, rt) {
  const pulse = 0.72 + 0.28 * Math.sin(rt * 16);
  if (e.type === 'boss') {
    if (e.state === 'slamWind') {
      const k = clamp(e.stateT / Math.max(0.05, e.stateDur), 0, 1);
      const r1 = 295, r2 = e.enraged ? 380 : 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(e.x, e.y, 10, e.x, e.y, r1);
      g.addColorStop(0, rgba('#ff6a4a', 0.05 + 0.1 * k));
      g.addColorStop(0.8, rgba('#ff6a4a', 0.12 + 0.16 * k));
      g.addColorStop(1, rgba('#ff8a52', 0.3 * k));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(e.x, e.y, r1 * (0.35 + 0.65 * k), 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffb07a', 0.5 + 0.4 * k); ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -rt * 30;
      ctx.beginPath(); ctx.arc(e.x, e.y, r1, 0, TAU); ctx.stroke();
      if (r2) { ctx.strokeStyle = rgba('#ffc46a', 0.4 + 0.35 * k); ctx.beginPath(); ctx.arc(e.x, e.y, r2, 0, TAU); ctx.stroke(); }
      ctx.restore();
    } else if (e.state === 'chargeWind') {
      const k = clamp(e.stateT / Math.max(0.05, e.stateDur), 0, 1);
      const len = 560;
      const ex = e.x + Math.cos(e.aimDir) * len, ey = e.y + Math.sin(e.aimDir) * len;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      laneGradient(ctx, e.x, e.y, ex, ey, '#ff5a46', 76, (0.1 + 0.24 * k) * pulse);
      laneGradient(ctx, e.x, e.y, ex, ey, '#ffd0a0', 14, (0.12 + 0.2 * k) * pulse);
      ctx.strokeStyle = rgba('#ffb07a', 0.55 + 0.3 * k);
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 12]); ctx.lineDashOffset = -rt * 60;
      const nx = Math.cos(e.aimDir + Math.PI / 2) * 38, ny = Math.sin(e.aimDir + Math.PI / 2) * 38;
      ctx.beginPath(); ctx.moveTo(e.x + nx, e.y + ny); ctx.lineTo(ex + nx, ey + ny);
      ctx.moveTo(e.x - nx, e.y - ny); ctx.lineTo(ex - nx, ey - ny); ctx.stroke();
      ctx.restore();
      chevrons(ctx, e.x, e.y, e.aimDir, len * 0.72, 30, '#ffd9b0', 0.5 + 0.4 * k, rt);
    } else if (e.state === 'fanWind') {
      const k = clamp(e.stateT / Math.max(0.05, e.stateDur), 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = -2; i <= 2; i++) {
        const a = e.aimDir + i * 0.2;
        const ex = e.x + Math.cos(a) * 540, ey = e.y + Math.sin(a) * 540;
        laneGradient(ctx, e.x, e.y, ex, ey, '#ff9a52', 17, (0.14 + 0.3 * k) * pulse);
      }
      ctx.restore();
    } else if (e.state === 'windup') {
      const k = clamp(e.stateT / Math.max(0.05, e.windupDur), 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      wedgePath(ctx, e.x, e.y, e.aimDir, 1.2, e.reach + 36);
      ctx.fillStyle = rgba('#ff7a52', (0.08 + 0.2 * k) * pulse);
      ctx.fill();
      ctx.strokeStyle = rgba('#ffb27a', 0.35 + 0.4 * k);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // inner progress fill
      wedgePath(ctx, e.x, e.y, e.aimDir, 1.2, (e.reach + 36) * k);
      ctx.fillStyle = rgba('#ff9a66', 0.16 + 0.14 * k);
      ctx.fill();
      ctx.restore();
    } else if (e.state === 'roar' || e.state === 'intro') {
      const maxR = e.state === 'roar' ? 210 : 150;
      const k = clamp(e.stateT / Math.max(0.05, e.stateDur), 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ff7a52', (1 - k) * 0.6);
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(e.x, e.y, 30 + k * maxR, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    return;
  }

  if (e.state === 'windup' && e.aggro) {
    const k = clamp(e.stateT / Math.max(0.05, e.windupDur), 0, 1);
    if (e.type === 'shooter') {
      const len = 560;
      const ex = e.x + Math.cos(e.aimDir) * (e.r + 14), ey = e.y + Math.sin(e.aimDir) * (e.r + 14);
      const fx = e.x + Math.cos(e.aimDir) * len, fy = e.y + Math.sin(e.aimDir) * len;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // dots along the aim line
      const g = ctx.createLinearGradient(ex, ey, fx, fy);
      g.addColorStop(0, rgba('#ff7a66', 0.12 + 0.35 * k));
      g.addColorStop(1, rgba('#ff7a66', 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -rt * 90;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.setLineDash([]);
      // muzzle charge glow at the enemy
      const cg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 14 + 8 * k);
      cg.addColorStop(0, rgba('#ffe1a8', 0.9 * k));
      cg.addColorStop(0.5, rgba('#ff8a52', 0.45 * k));
      cg.addColorStop(1, rgba('#ff8a52', 0));
      ctx.fillStyle = cg;
      ctx.fillRect(ex - 26, ey - 26, 52, 52);
      ctx.restore();
    } else {
      const reach = e.reach + 34;
      const half = 1.05;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      wedgePath(ctx, e.x, e.y, e.aimDir, half, reach);
      ctx.fillStyle = rgba('#ff6a52', (0.1 + 0.2 * k) * (0.7 + 0.3 * pulse));
      ctx.fill();
      ctx.strokeStyle = rgba('#ffb096', 0.4 + 0.45 * k);
      ctx.lineWidth = 2;
      ctx.stroke();
      wedgePath(ctx, e.x, e.y, e.aimDir, half, reach * (0.4 + 0.6 * k));
      ctx.fillStyle = rgba('#ff8a62', 0.12 + 0.14 * k);
      ctx.fill();
      ctx.restore();
    }
  } else if (e.state === 'chargeWind' && e.aggro) {
    const k = clamp(e.stateT / Math.max(0.05, e.windupDur), 0, 1);
    const len = e.enraged ? 360 : 330;
    const ex = e.x + Math.cos(e.aimDir) * len, ey = e.y + Math.sin(e.aimDir) * len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    laneGradient(ctx, e.x, e.y, ex, ey, '#ff5a46', 44, (0.1 + 0.22 * k) * pulse);
    ctx.restore();
    chevrons(ctx, e.x, e.y, e.aimDir, len * 0.85, 20, '#ffd9b0', 0.45 + 0.4 * k, rt);
  }
}

// ---------------------------------------------------------------- dynamic entities
function drawEnemyEntity(ctx, e, t, game) {
  if (e.dead && e.deadT >= 0.9) return;
  drawFighter(ctx, e, t);
  if (e.dead) return;
  // health bar for wounded non-boss enemies
  const wounded = e.hp < e.maxHp - 0.01;
  if (wounded && e.type !== 'boss') {
    const cap = e.type === 'captain';
    const bw = cap ? 66 : 32, bh = cap ? 6 : 4;
    const bx = e.x - bw / 2, by = e.y - e.r - (cap ? 34 : 24);
    rr(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 3);
    ctx.fillStyle = 'rgba(7,7,14,0.78)'; ctx.fill();
    const frac = clamp(e.hp / e.maxHp, 0, 1);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    if (cap) { g.addColorStop(0, '#ffb04a'); g.addColorStop(1, '#e2463c'); }
    else { g.addColorStop(0, '#ff6b5b'); g.addColorStop(1, '#d8423b'); }
    rr(ctx, bx, by, bw * frac, bh, 2); ctx.fillStyle = g; ctx.fill();
    if (cap) {
      txt(ctx, e.name, e.x, by - 7, { font: '600 11px "Barlow Condensed", sans-serif', color: e.enraged ? '#ffcf8a' : CREAM, align: 'center', spacing: '1.4px', shadow: { color: 'rgba(0,0,0,0.9)', blur: 4 } });
    }
  }
  // alert / stagger popup
  if (e.alertT > 0 && e.type !== 'boss') {
    const k = 1 - Math.abs(e.alertT % 1 - 0.5) * 2;
    const y = e.y - e.r - (e.type === 'captain' ? 48 : 34) - k * 5;
    ctx.save();
    ctx.translate(e.x, y);
    ctx.rotate(e.alertT > 0.5 ? Math.sin(e.alertT * 40) * 0.15 : 0);
    txt(ctx, '!', 0, 0, { font: `${e.type === 'captain' ? 28 : 24}px "Bebas Neue", sans-serif`, color: '#ffd166', align: 'center', baseline: 'middle', shadow: { color: 'rgba(0,0,0,0.9)', blur: 6 } });
    ctx.restore();
  } else if (e.state === 'stagger') {
    txt(ctx, '✦', e.x, e.y - e.r - 22, { font: '16px "DM Sans", sans-serif', color: '#ffe6a6', align: 'center', baseline: 'middle', alpha: 0.9 });
  }
  if (e.type === 'boss' && e.enraged && !e.dead) {
    // fiery aura embers around the Jaguar
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(e.x, e.y, e.r * 0.5, e.x, e.y, e.r * 2.3);
    g.addColorStop(0, 'rgba(255,110,70,0.16)');
    g.addColorStop(0.6, 'rgba(255,90,60,0.08)');
    g.addColorStop(1, 'rgba(255,90,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(e.x - 80, e.y - 80, 160, 160);
    ctx.restore();
  }
}

function drawPickupEntity(ctx, pk, t) {
  const bob = Math.sin(pk.t * 3.4 + pk.bob) * 3.2;
  const isFeast = pk.kind === 'feast';
  const col = isFeast ? '#ffd27a' : '#8df0b0';
  const fade = pk.life < 4 ? 0.4 + 0.6 * Math.abs(Math.sin(pk.life * 9)) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  // shadow
  ctx.fillStyle = 'rgba(5,4,12,0.4)';
  ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 7, isFeast ? 14 : 9, isFeast ? 5 : 3.5, 0, 0, TAU); ctx.fill();
  ctx.translate(pk.x, pk.y - 12 + bob);
  if (isFeast) {
    // little feijoada bowl
    ctx.fillStyle = '#f1e3c4';
    ctx.beginPath(); ctx.ellipse(0, 2, 15, 8, 0, 0, Math.PI); ctx.fill();
    ctx.fillRect(-15, -2, 30, 5);
    ctx.fillStyle = '#7b3f22';
    ctx.beginPath(); ctx.ellipse(0, -2, 13, 4.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e6a34a';
    for (const [sx, sy] of [[-6, -3], [2, -2], [7, -3], [-2, 0]]) { ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#bfe6c8'; ctx.lineWidth = 1.6;
    for (const sx of [-4, 4]) { ctx.beginPath(); ctx.moveTo(sx, -6); ctx.quadraticCurveTo(sx + 3, -11, sx, -15); ctx.stroke(); }
  } else {
    // glowing leaf-orbe
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
    g.addColorStop(0, 'rgba(180,255,205,0.85)');
    g.addColorStop(0.45, 'rgba(120,235,170,0.35)');
    g.addColorStop(1, 'rgba(120,235,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(8, -3, 0, 9); ctx.quadraticCurveTo(-8, -3, 0, -9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
  }
  // heal cross sparkle
  if (isFeast) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const s = 4 + Math.sin(pk.t * 6) * 1.2;
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.fillRect(-s, -20 - s * 0.3, s * 2, s * 0.6); ctx.fillRect(-s * 0.3, -20 - s, s * 0.6, s * 2);
    ctx.restore();
  }
  ctx.restore();
}

function drawAfterimage(ctx, a) {
  const p = clamp(a.t / a.life, 0, 1);
  const alpha = (1 - p) * 0.36 * (a.strength || 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(a.x, a.y);
  ctx.rotate(a.facing);
  // body smear
  ctx.fillStyle = `rgba(160, 225, 235, ${alpha * 0.65})`;
  ctx.beginPath(); ctx.ellipse(-6, 0, 22, 13, 0, 0, TAU); ctx.fill();
  // hat smear
  ctx.fillStyle = `rgba(255, 226, 170, ${alpha})`;
  ctx.beginPath(); ctx.ellipse(4, 0, 14, 15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(255, 245, 220, ${alpha * 0.8})`;
  ctx.beginPath(); ctx.ellipse(9, 0, 7, 8, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSlashFx(ctx, s) {
  const p = clamp(s.t / s.dur, 0, 1);
  const ease = 1 - Math.pow(1 - p, 2.2);
  const fade = Math.pow(1 - p, 0.85);
  const R = s.radius;
  let color = '#bfeee6', core = '#ffffff', width = 15, glow = 0.6;
  if (s.kind === 'heavy') { color = '#ffd98a'; core = '#fff8e2'; width = 24; glow = 0.75; }
  else if (s.kind === 'enemy') { color = '#ff7d6a'; core = '#ffe0cc'; width = 13; glow = 0.55; }
  else if (s.kind === 'boss') { color = '#ff9352'; core = '#ffe8b8'; width = 28; glow = 0.75; }
  else if (s.kind === 'bossHeavy') { color = '#ffbe6a'; core = '#fff3d4'; width = 30; glow = 0.8; }
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const a0 = -s.arc / 2;
  const head = a0 + s.arc * Math.min(1, ease * 1.12);
  const span = s.arc * Math.min(1, 0.3 + ease * 0.62);
  const tail = Math.max(a0, head - span);
  // wide soft crescent
  ctx.globalAlpha = fade * glow * 0.55;
  ctx.strokeStyle = color;
  ctx.lineWidth = width * (0.72 + 0.34 * ease);
  ctx.beginPath(); ctx.arc(0, 0, R - width * 0.22, tail, head); ctx.stroke();
  // bright core near the edge
  ctx.globalAlpha = fade * 0.95;
  ctx.strokeStyle = core;
  ctx.lineWidth = width * 0.32;
  ctx.beginPath(); ctx.arc(0, 0, R - width * 0.08, tail + (head - tail) * 0.18, head); ctx.stroke();
  // leading light streak
  ctx.globalAlpha = fade * 0.6;
  ctx.strokeStyle = core;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, R + width * 0.24, Math.max(a0, head - s.arc * 0.34), head); ctx.stroke();
  ctx.restore();
}

function drawFuryFx(ctx, p, t) {
  if (p.state !== 'fury' || p.dead) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const a = p.furyAngle + (k * TAU) / 3;
    const r = 82 + Math.sin(t * 24 + k) * 4;
    ctx.strokeStyle = k === 1 ? 'rgba(255,240,200,0.72)' : 'rgba(255,196,92,0.62)';
    ctx.lineWidth = k === 1 ? 12 : 16;
    ctx.beginPath(); ctx.arc(0, 0, r, a - 0.9, a + 0.9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, r + 2, a - 0.2, a + 0.75); ctx.stroke();
  }
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
  g.addColorStop(0, 'rgba(255,190,90,0.0)');
  g.addColorStop(0.72, 'rgba(255,170,80,0.14)');
  g.addColorStop(0.9, 'rgba(255,210,120,0.2)');
  g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 112, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const q of game.particles) {
    const lifeF = clamp(q.life / q.maxLife, 0, 1);
    if (q.type === 'spark') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = lifeF;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.4, q.size * (0.4 + 0.6 * lifeF)), 0, TAU); ctx.fill();
      ctx.restore();
    } else if (q.type === 'dust') {
      ctx.save();
      ctx.globalAlpha = lifeF * (q.alpha || 0.5) * 0.55;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.6 - 0.6 * lifeF), 0, TAU); ctx.fill();
      ctx.restore();
    } else if (q.type === 'ring') {
      const p = 1 - lifeF;
      const r = lerp(q.size, q.size1, 1 - Math.pow(1 - p, 2.4));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.pow(lifeF, 1.2) * 0.8;
      ctx.strokeStyle = q.color;
      ctx.lineWidth = Math.max(1.5, 7 * lifeF);
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.stroke();
      ctx.restore();
    } else if (q.type === 'confetti') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, lifeF * 2.2);
      ctx.translate(q.x, q.y);
      ctx.rotate(q.rot);
      ctx.fillStyle = q.color;
      const squash = 0.35 + 0.65 * Math.abs(Math.sin(q.rot * 1.7 + q.x));
      ctx.fillRect(-q.size / 2, -q.size * squash / 2, q.size, q.size * squash);
      ctx.restore();
    } else if (q.type === 'ember') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = lifeF;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.size * lifeF, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
}

function drawTexts(ctx, game, t) {
  for (const f of game.texts) {
    const p = 1 - f.life / f.maxLife;
    const appear = Math.min(1, p / 0.14);
    const fade = f.life < f.maxLife * 0.38 ? f.life / (f.maxLife * 0.38) : 1;
    const scale = 0.7 + 0.3 * (1 - Math.pow(1 - appear, 3)) + (p < 0.2 ? 0.18 * (1 - p / 0.2) : 0);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = fade;
    ctx.font = `400 ${f.size}px "Bebas Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(8, 7, 16, 0.82)';
    ctx.lineJoin = 'round';
    ctx.strokeText(f.text, 0, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, 0, 0);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- HUD
function drawCrest(ctx, cx, cy, r, game) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  g.addColorStop(0, '#2b2546'); g.addColorStop(1, '#141123');
  ctx.fillStyle = g; ctx.fill();
  ctx.save();
  ctx.clip();
  // little rising sun backdrop
  ctx.fillStyle = 'rgba(216,66,59,0.55)';
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.5, r * 0.72, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(GOLD, 0.9); ctx.stroke();
  // straw hat
  const s = r / 26;
  ctx.translate(cx, cy + 1 * s);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(5,4,12,0.4)';
  ctx.beginPath(); ctx.ellipse(1, 10, 21, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d5bc8f';
  ctx.beginPath(); ctx.ellipse(0, 7, 21, 6.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f1e1c0';
  ctx.beginPath(); ctx.ellipse(0, 5.4, 21, 5.8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e6d0a8';
  ctx.beginPath(); ctx.moveTo(-11, 5); ctx.quadraticCurveTo(-9, -9, 0, -11); ctx.quadraticCurveTo(9, -9, 11, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath(); ctx.ellipse(-2, -4, 6, 4, -0.5, 0, TAU); ctx.fill();
  // red band
  ctx.strokeStyle = '#cc3d37'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(-10.2, 1.6); ctx.quadraticCurveTo(0, 4.6, 10.2, 1.6); ctx.stroke();
  ctx.restore();
}

function drawStatusCard(ctx, game, w, h, compact) {
  const p = game.player;
  const x = compact ? 10 : 18, y = compact ? 10 : 16;
  const cw = compact ? 204 : 324, ch = compact ? 62 : 88;
  panel(ctx, x, y, cw, ch, compact ? 12 : 14, 'rgba(9, 9, 20, 0.74)', 'rgba(247, 233, 204, 0.16)');
  const ar = compact ? 19 : 26;
  const acx = x + (compact ? 27 : 36), acy = y + ch / 2;
  drawCrest(ctx, acx, acy, ar, game);

  const bx = x + (compact ? 55 : 76);
  const bw = cw - (compact ? 66 : 92);
  const nameY = y + (compact ? 23 : 30);
  txt(ctx, 'A FANTASMA', bx, nameY, { font: `400 ${compact ? 18 : 23}px "Bebas Neue", sans-serif`, color: CREAM, spacing: '1.2px' });
  const hpTxt = `${Math.ceil(p.hp)}`;
  txt(ctx, hpTxt, x + cw - 12, nameY, { font: `${compact ? 17 : 21}px "Bebas Neue", sans-serif`, color: p.hp / p.maxHp < 0.3 ? '#ff8a76' : CREAM, align: 'right', spacing: '0.6px' });

  // HP bar
  const hBy = y + (compact ? 29 : 37);
  const hBh = compact ? 10 : 13;
  rr(ctx, bx - 1.5, hBy - 1.5, bw + 3, hBh + 3, hBh / 2 + 2);
  ctx.fillStyle = 'rgba(4, 4, 10, 0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(247, 233, 204, 0.18)'; ctx.lineWidth = 1; ctx.stroke();
  // ghost damage chunk
  const ghost = Math.max(p.hp, game.hpGhost ?? p.hp);
  if (ghost > p.hp + 0.5) {
    rr(ctx, bx, hBy, bw * clamp(ghost / p.maxHp, 0, 1), hBh, hBh / 2); ctx.fillStyle = 'rgba(255, 232, 190, 0.72)'; ctx.fill();
  }
  const hpGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  if (p.hp / p.maxHp < 0.3) { hpGrad.addColorStop(0, '#ff5d4d'); hpGrad.addColorStop(1, '#ff9a6a'); }
  else { hpGrad.addColorStop(0, '#e0453b'); hpGrad.addColorStop(1, '#ff8a5c'); }
  barFill(ctx, bx, hBy, bw, hBh, p.hp / p.maxHp, hpGrad);
  // segment ticks
  ctx.save();
  ctx.strokeStyle = 'rgba(8, 7, 16, 0.35)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const sx = bx + (bw * i) / 4;
    ctx.beginPath(); ctx.moveTo(sx, hBy + 1); ctx.lineTo(sx, hBy + hBh - 1); ctx.stroke();
  }
  ctx.restore();

  // Fury bar
  const fBy = y + (compact ? 45 : 59);
  const fBh = compact ? 6 : 8;
  const fBw = compact ? bw * 0.78 : bw * 0.74;
  rr(ctx, bx - 1.5, fBy - 1.5, fBw + 3, fBh + 3, 4); ctx.fillStyle = 'rgba(4, 4, 10, 0.72)'; ctx.fill();
  const full = p.fury >= p.furyMax - 0.01;
  const furyGrad = ctx.createLinearGradient(bx, 0, bx + fBw, 0);
  furyGrad.addColorStop(0, '#e9963a'); furyGrad.addColorStop(1, full ? '#fff0b0' : '#ffd27a');
  barFill(ctx, bx, fBy, fBw, fBh, p.fury / p.furyMax, furyGrad);
  if (p.state === 'fury') {
    barFill(ctx, bx, fBy, fBw, fBh, 1 - p.stateT / p.furyDur, furyGrad);
  }
  const fLabel = p.state === 'fury' ? 'FÚRIA ATIVA' : full ? 'FÚRIA PRONTA · Q' : 'FÚRIA';
  const pulse = full ? 0.65 + 0.35 * Math.sin(game.realTime * 6) : 1;
  txt(ctx, fLabel, bx + fBw + (compact ? 7 : 10), fBy + fBh - 0.5, {
    font: `700 ${compact ? 9.5 : 11.5}px "Barlow Condensed", sans-serif`,
    color: full || p.state === 'fury' ? `rgba(255, 226, 150, ${pulse})` : 'rgba(247, 233, 204, 0.55)',
    baseline: 'middle', spacing: '0.9px',
    shadow: full ? { color: 'rgba(255,190,90,0.8)', blur: 8 } : null,
  });
}

function drawMinimap(ctx, game, w, compact) {
  const mw = compact ? 98 : 182, mh = compact ? 74 : 130;
  const x = w - (compact ? 10 : 18) - mw, y = compact ? 10 : 16;
  panel(ctx, x, y, mw, mh, compact ? 10 : 12, 'rgba(9, 9, 20, 0.74)', 'rgba(247, 233, 204, 0.18)');
  const pad = compact ? 6 : 7;
  const sc = Math.min((mw - pad * 2) / W, (mh - pad * 2) / H);
  const ox = x + (mw - W * sc) / 2, oy = y + (mh - H * sc) / 2;
  const mx = (wx) => ox + wx * sc;
  const my = (wy) => oy + wy * sc;

  ctx.save();
  rr(ctx, x + 1, y + 1, mw - 2, mh - 2, compact ? 9 : 11);
  ctx.clip();
  ctx.fillStyle = 'rgba(18, 20, 34, 0.6)';
  ctx.fillRect(x, y, mw, mh);
  // roads
  ctx.fillStyle = 'rgba(226, 208, 180, 0.2)';
  for (const r of ROAD_RECTS) ctx.fillRect(mx(r.x), my(r.y), r.w * sc, r.h * sc);
  // plazas
  for (const p of PLAZAS) {
    let fill = 'rgba(160, 150, 190, 0.35)';
    if (p.id === 'start') fill = 'rgba(242, 185, 90, 0.42)';
    else if (p.boss) fill = game.bossDefeated ? 'rgba(242, 185, 90, 0.5)' : game.bossActive ? 'rgba(255, 107, 91, 0.62)' : 'rgba(255, 107, 91, 0.3)';
    else {
      const d = game.districts.find((dd) => dd.key === p.id);
      if (d) fill = d.liberated ? rgba(d.color, 0.72) : d.alerted ? 'rgba(255, 107, 91, 0.58)' : rgba(d.color, 0.32);
    }
    ctx.fillStyle = fill;
    ctx.fillRect(mx(p.x), my(p.y), p.w * sc, p.h * sc);
    if (!compact) {
      ctx.strokeStyle = 'rgba(247, 233, 204, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx(p.x) + 0.5, my(p.y) + 0.5, p.w * sc - 1, p.h * sc - 1);
    }
  }
  // gate
  const gx = mx(GATE_RECT.x), gy = my(GATE_RECT.y + GATE_RECT.h / 2);
  ctx.strokeStyle = game.gateOpen > 0.5 ? 'rgba(127,227,212,0.9)' : 'rgba(255,170,110,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + GATE_RECT.w * sc, gy); ctx.stroke();

  // enemies
  for (const e of game.enemies) {
    if (e.dead) continue;
    const show = (e.district >= 0 && game.districts[e.district]?.alerted) || (e.type === 'boss' && game.bossActive);
    if (!show) continue;
    const ex = mx(e.x), ey = my(e.y);
    if (e.type === 'boss' || e.type === 'captain') {
      ctx.fillStyle = e.type === 'boss' ? '#ffd166' : '#ff8a6a';
      ctx.beginPath(); ctx.arc(ex, ey, compact ? 2.6 : 3.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 90, 70, 0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(ex, ey, compact ? 3.8 : 4.8, 0, TAU); ctx.stroke();
    } else {
      ctx.fillStyle = e.type === 'shooter' ? '#ffb04a' : '#ff6b5b';
      ctx.beginPath(); ctx.arc(ex, ey, compact ? 1.3 : 1.8, 0, TAU); ctx.fill();
    }
  }
  // pickups
  ctx.fillStyle = '#8df0b0';
  for (const pk of game.pickups) { ctx.beginPath(); ctx.arc(mx(pk.x), my(pk.y), 1.3, 0, TAU); ctx.fill(); }
  // objective ring
  const obj = game.objectiveInfo();
  const px0 = mx(obj.x), py0 = my(obj.y);
  const pr = 4 + 3 * (0.5 + 0.5 * Math.sin(game.realTime * 4));
  ctx.strokeStyle = rgba(obj.color || GOLD, 0.95); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(px0, py0, pr, 0, TAU); ctx.stroke();
  // player arrow
  const p = game.player;
  const px = mx(p.x), py = my(p.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(p.facing);
  ctx.fillStyle = '#fff3dc';
  ctx.strokeStyle = 'rgba(9, 9, 20, 0.9)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(5.5, 0); ctx.lineTo(-3.5, -3.4); ctx.lineTo(-1.8, 0); ctx.lineTo(-3.5, 3.4); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();

  if (!compact) {
    // time + sound hint under the map
    txt(ctx, formatTime(game.time), x + 4, y + mh + 19, { font: '400 18px "Bebas Neue", sans-serif', color: CREAM, spacing: '1px' });
    txt(ctx, 'M · SOM', x + mw - 4, y + mh + 18, { font: '600 11px "Barlow Condensed", sans-serif', color: 'rgba(247,233,204,0.55)', align: 'right', spacing: '1.2px' });
    return { x, y, w: mw, h: mh };
  }
  return { x, y, w: mw, h: mh };
}

function drawObjectiveHud(ctx, game, w, h, compact, mapRect) {
  const obj = game.objectiveInfo();
  const p = game.player;
  const inactive = obj.text.startsWith('O morro é livre');
  const col = obj.color || GOLD;
  if (compact) {
    // compact objective pill under the top row
    ctx.font = '600 15px "Barlow Condensed", sans-serif';
    let tw = ctx.measureText(obj.text).width;
    const maxW = w - 20;
    const pw = Math.min(maxW, Math.max(190, tw + 36));
    const ph = 30;
    const px = (w - pw) / 2, py = 84;
    panel(ctx, px, py, pw, ph, 15, 'rgba(9, 9, 20, 0.78)', rgba(col, 0.42));
    // dot
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(px + 15, py + ph / 2, 3.4, 0, TAU); ctx.fill();
    let fs = 15;
    ctx.font = `600 ${fs}px "Barlow Condensed", sans-serif`;
    while (ctx.measureText(obj.text).width > pw - 34 && fs > 11) { fs -= 0.5; ctx.font = `600 ${fs}px "Barlow Condensed", sans-serif`; }
    txt(ctx, obj.text, px + pw / 2 + 5, py + ph / 2 + 1, { font: `600 ${fs}px "Barlow Condensed", sans-serif`, color: inactive ? '#d9c9ab' : CREAM, align: 'center', baseline: 'middle' });
    return;
  }

  // desktop: objective pill + district chips below
  ctx.font = '600 20px "Barlow Condensed", sans-serif';
  const tw = ctx.measureText(obj.text).width;
  const pw = Math.min(w - 520, Math.max(330, tw + 64));
  const px = (w - pw) / 2, py = 16, ph = 44;
  panel(ctx, px, py, pw, ph, 22, 'rgba(9, 9, 20, 0.78)', rgba(col, 0.45));
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(px + 22, py + ph / 2, 4, 0, TAU); ctx.fill();
  const kicker = `${obj.kicker || 'OBJETIVO'}`;
  ctx.font = '700 11px "Barlow Condensed", sans-serif';
  ctx.letterSpacing = '1.8px';
  const kw = ctx.measureText(kicker).width;
  ctx.letterSpacing = '0px';
  txt(ctx, kicker, px + 34, py + 14, { font: '700 11px "Barlow Condensed", sans-serif', color: rgba(col, 0.95), spacing: '1.8px' });
  txt(ctx, obj.text, px + 34, py + 33, { font: '600 19.5px "Barlow Condensed", sans-serif', color: inactive ? '#d9c9ab' : CREAM, spacing: '0.4px' });
  // little right ornament
  ctx.strokeStyle = rgba(col, 0.55); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + pw - 32, py + ph / 2 - 6); ctx.lineTo(px + pw - 22, py + ph / 2); ctx.lineTo(px + pw - 32, py + ph / 2 + 6); ctx.stroke();

  // district tracker (hidden while the boss bar takes over the top-center HUD)
  const bossBarOn = game.boss && !game.boss.dead && game.bossActive;
  if (bossBarOn) return;
  const chipH = 28;
  const cy = py + ph + 9;
  const gap = 8;
  const chipW = 164;
  const totalW = chipW * 3 + gap * 2;
  let cx = (w - totalW) / 2;
  for (const d of game.districts) {
    const active = !d.liberated && game.objectiveInfo().kicker === d.label;
    const fill = d.liberated ? rgba(d.color, 0.22) : d.alerted ? 'rgba(120, 36, 36, 0.55)' : 'rgba(9, 9, 20, 0.66)';
    const stroke = d.liberated ? rgba(d.color, 0.75) : active ? rgba(d.color, 0.7) : 'rgba(247, 233, 204, 0.13)';
    panel(ctx, cx, cy, chipW, chipH, 14, fill, stroke);
    // pip
    ctx.fillStyle = d.liberated ? d.color : d.alerted ? '#ff6b5b' : 'rgba(247,233,204,0.32)';
    if (d.liberated) {
      // check mark
      ctx.strokeStyle = d.color; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx + 13, cy + 14); ctx.lineTo(cx + 18, cy + 19); ctx.lineTo(cx + 26, cy + 9); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(cx + 18, cy + chipH / 2, 4, 0, TAU); ctx.fill();
    }
    txt(ctx, d.name, cx + 34, cy + chipH / 2 + 1, { font: '600 13.5px "Barlow Condensed", sans-serif', color: d.liberated ? CREAM : d.alerted ? '#ffd7cf' : 'rgba(247, 233, 204, 0.72)', baseline: 'middle', spacing: '0.4px' });
    // right status glyph
    const right = cx + chipW - 14;
    if (d.liberated) {
      ctx.fillStyle = rgba(d.color, 0.9);
      ctx.beginPath(); ctx.moveTo(right, cy + 8); ctx.lineTo(right + 4.5, cy + 14); ctx.lineTo(right, cy + 20); ctx.lineTo(right - 4.5, cy + 14); ctx.closePath(); ctx.fill();
    } else if (d.alerted) {
      ctx.fillStyle = '#ff8a76';
      ctx.beginPath(); ctx.moveTo(right + 3, cy + 7); ctx.lineTo(right - 3, cy + 15); ctx.lineTo(right + 1, cy + 15); ctx.lineTo(right - 2, cy + 21); ctx.lineTo(right + 4, cy + 13); ctx.lineTo(right, cy + 13); ctx.closePath(); ctx.fill();
    }
    cx += chipW + gap;
  }
}

function drawBossBar(ctx, game, w, h, compact) {
  const boss = game.boss;
  if (!boss || boss.dead || !game.bossActive) return;
  const bw = compact ? w - 28 : Math.min(620, w - 120);
  const bh = compact ? 12 : 16;
  const bx = (w - bw) / 2;
  const by = compact ? 146 : 108;
  // name
  const nameSize = compact ? 21 : 28;
  txt(ctx, 'CORONEL JAGUAR', w / 2, by - 8, { font: `400 ${nameSize}px "Bebas Neue", sans-serif`, color: CREAM, align: 'center', spacing: compact ? '1.5px' : '2.5px', shadow: { color: 'rgba(255,90,60,0.75)', blur: 14 } });
  if (!compact) {
    txt(ctx, 'O DONO DO MORRO', bx, by - 9, { font: '700 11px "Barlow Condensed", sans-serif', color: 'rgba(255, 170, 130, 0.85)', spacing: '2px' });
    txt(ctx, boss.enraged ? 'FASE 2 · FÚRIA' : 'FASE 1', bx + bw, by - 9, { font: '700 11px "Barlow Condensed", sans-serif', color: boss.enraged ? '#ffb04a' : 'rgba(247, 233, 204, 0.65)', align: 'right', spacing: '2px' });
  }
  // bar frame
  rr(ctx, bx - 3, by - 3, bw + 6, bh + 6, bh / 2 + 4);
  ctx.fillStyle = 'rgba(7, 7, 14, 0.82)'; ctx.fill();
  ctx.strokeStyle = boss.enraged ? 'rgba(255, 170, 96, 0.75)' : 'rgba(242, 185, 90, 0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  // ghost bar
  const ghost = Math.max(boss.hp, game.bossGhost ?? boss.hp);
  if (ghost > boss.hp + 0.5) {
    rr(ctx, bx, by, bw * clamp(ghost / boss.maxHp, 0, 1), bh, bh / 2);
    ctx.fillStyle = 'rgba(255, 236, 196, 0.8)'; ctx.fill();
  }
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  if (boss.enraged) { g.addColorStop(0, '#ff8a3c'); g.addColorStop(0.5, '#ff5a3c'); g.addColorStop(1, '#ffc266'); }
  else { g.addColorStop(0, '#d3302f'); g.addColorStop(0.55, '#ff6b4a'); g.addColorStop(1, '#ffb05a'); }
  barFill(ctx, bx, by, bw, bh, boss.hp / boss.maxHp, g);
  // phase notch
  const nx = bx + bw * 0.55;
  ctx.strokeStyle = 'rgba(9, 8, 18, 0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(nx, by); ctx.lineTo(nx, by + bh); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 238, 200, 0.75)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(nx + 2, by + 1); ctx.lineTo(nx + 2, by + bh - 1); ctx.stroke();
  // emblem diamonds
  for (const side of [-1, 1]) {
    const ex = w / 2 + side * (compact ? 104 : 128) + side * 0;
    ctx.fillStyle = rgba(boss.enraged ? '#ffb04a' : GOLD, 0.85);
    ctx.beginPath();
    ctx.moveTo(ex, by - 16); ctx.lineTo(ex + 5, by - 10); ctx.lineTo(ex, by - 4); ctx.lineTo(ex - 5, by - 10); ctx.closePath(); ctx.fill();
  }
  if (boss.enraged) {
    const pulse = 0.5 + 0.5 * Math.sin(game.realTime * 7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    pg.addColorStop(0, `rgba(255,120,60,${0.25 * pulse})`);
    pg.addColorStop(0.5, `rgba(255,180,90,${0.35 * pulse})`);
    pg.addColorStop(1, `rgba(255,120,60,${0.25 * pulse})`);
    ctx.fillStyle = pg;
    ctx.fillRect(bx, by + bh + 5, bw, 2.5);
    ctx.restore();
  }
}

function drawBanner(ctx, game, w, h, compact) {
  const b = game.banner;
  if (!b) return;
  const t = b.t;
  const inP = clamp(t / 0.38, 0, 1);
  const outP = clamp((b.dur - t) / 0.5, 0, 1);
  const a = Math.min(inP, outP);
  if (a <= 0) return;
  const ease = 1 - Math.pow(1 - inP, 3);
  // drop the banner below the boss bar so the two never overlap
  const bossBarOn = game.boss && !game.boss.dead && game.bossActive;
  const cy = (compact ? h * 0.255 : h * 0.235) + (bossBarOn ? (compact ? 44 : 58) : 0);
  const slide = (1 - ease) * 36;
  const titleSize = compact ? Math.min(36, (w - 36) / Math.max(1, b.title.length * 0.5)) : Math.min(62, (w - 120) / Math.max(1, b.title.length * 0.5));
  const col = b.color || GOLD;

  ctx.save();
  ctx.globalAlpha = a;
  // backdrop band
  const bandH = compact ? 112 : 146;
  const bg = ctx.createLinearGradient(0, cy - bandH / 2, 0, cy + bandH / 2);
  bg.addColorStop(0, 'rgba(6, 5, 14, 0)');
  bg.addColorStop(0.28, 'rgba(6, 5, 14, 0.72)');
  bg.addColorStop(0.72, 'rgba(6, 5, 14, 0.72)');
  bg.addColorStop(1, 'rgba(6, 5, 14, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, cy - bandH / 2, w, bandH);
  // top & bottom accent lines
  const lineW = Math.min(w * 0.42, 420);
  const lg = ctx.createLinearGradient(w / 2 - lineW, 0, w / 2 + lineW, 0);
  lg.addColorStop(0, rgba(col, 0));
  lg.addColorStop(0.5, rgba(col, 0.85));
  lg.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = lg;
  ctx.fillRect(w / 2 - lineW, cy - bandH * 0.34, lineW * 2, 1.5);
  ctx.fillRect(w / 2 - lineW, cy + bandH * 0.34, lineW * 2, 1.5);

  let y = cy - (compact ? 30 : 38);
  if (b.kicker) {
    txt(ctx, b.kicker, w / 2 + slide * 0.5, y, {
      font: `700 ${compact ? 11 : 13.5}px "Barlow Condensed", sans-serif`, color: col,
      align: 'center', spacing: compact ? '2.8px' : '4px',
      shadow: { color: rgba(col, 0.8), blur: 12 },
    });
  }
  y += compact ? 30 : 40;
  txt(ctx, b.title, w / 2 + slide, y, {
    font: `400 ${titleSize}px "Bebas Neue", sans-serif`, color: CREAM, align: 'center',
    spacing: compact ? '1.4px' : '2.6px',
    shadow: { color: rgba(col, 0.65), blur: 20, y: 3 },
  });
  if (b.sub) {
    y += compact ? 26 : 32;
    ctx.font = `500 ${compact ? 13.5 : 17.5}px "DM Sans", sans-serif`;
    let fs = compact ? 13.5 : 17.5;
    while (ctx.measureText(b.sub).width > w - 44 && fs > 10) { fs -= 0.5; ctx.font = `500 ${fs}px "DM Sans", sans-serif`; }
    txt(ctx, b.sub, w / 2 + slide * 0.3, y, { font: `500 ${fs}px "DM Sans", sans-serif`, color: 'rgba(247, 233, 204, 0.88)', align: 'center' });
  }
  ctx.restore();
}

function drawWorldPromptAndDialog(ctx, game, w, h, compact) {
  const p = game.player;
  // dialogue box
  if (game.dialog) {
    const d = game.dialog;
    const dw = Math.min(640, w - 28);
    const dh = compact ? 84 : 88;
    const dx = (w - dw) / 2, dy = h - (compact ? 214 : 128);
    const a = Math.min(1, d.t / 0.18, (d.dur - d.t) / 0.3);
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    panel(ctx, dx, dy, dw, dh, 14, 'rgba(10, 9, 22, 0.88)', 'rgba(242, 185, 90, 0.4)');
    ctx.fillStyle = GOLD;
    rr(ctx, dx, dy + 14, 4, dh - 28, 2); ctx.fill();
    txt(ctx, d.speaker, dx + 22, dy + 27, { font: '400 20px "Bebas Neue", sans-serif', color: GOLD_HI, spacing: '1.8px' });
    const shown = d.text.slice(0, Math.floor(d.t * 62));
    // wrap to two lines
    ctx.font = '500 15px "DM Sans", sans-serif';
    const maxW = dw - 44;
    const words = shown.split(' ');
    let line = '', lines = [];
    for (const wd of words) {
      const test = line ? line + ' ' + wd : wd;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = wd; } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((ln, i) => {
      txt(ctx, ln, dx + 22, dy + 50 + i * 21, { font: '500 15px "DM Sans", sans-serif', color: CREAM });
    });
    // continue caret
    const blink = 0.5 + 0.5 * Math.sin(d.t * 8);
    txt(ctx, 'E ▸', dx + dw - 20, dy + dh - 14, { font: '700 12px "Barlow Condensed", sans-serif', color: `rgba(255, 224, 154, ${0.5 + 0.5 * blink})`, align: 'right', spacing: '1px' });
    ctx.restore();
    return;
  }
  if (game.nearGuide && !compact) {
    const text = 'E · FALAR COM DONA CIDA';
    ctx.font = '700 13.5px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '1.6px';
    const tw = ctx.measureText(text).width;
    ctx.letterSpacing = '0px';
    const pw = tw + 44, ph = 34;
    const px = (w - pw) / 2, py = h - 86;
    panel(ctx, px, py, pw, ph, 17, 'rgba(9, 9, 20, 0.82)', 'rgba(242, 185, 90, 0.55)');
    const pulse = 0.75 + 0.25 * Math.sin(game.realTime * 5);
    txt(ctx, text, w / 2, py + ph / 2 + 1, { font: '700 13.5px "Barlow Condensed", sans-serif', color: `rgba(255, 230, 176, ${pulse})`, align: 'center', baseline: 'middle', spacing: '1.6px' });
  }
}

function drawControlsStrip(ctx, game, w, h) {
  const items = [
    ['WASD', 'mover'], ['MOUSE', 'mirar'], ['CLIQUE/J', 'golpe'], ['ESPAÇO', 'esquiva'], ['Q', 'fúria'], ['E', 'interagir'], ['ESC', 'pausa'],
  ];
  ctx.save();
  let total = 0;
  ctx.font = '600 12px "Barlow Condensed", sans-serif';
  const parts = items.map(([k, v]) => {
    ctx.font = '700 12px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '1px';
    const kw = ctx.measureText(k).width;
    ctx.font = '500 12px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '0.6px';
    const vw = ctx.measureText(v).width;
    ctx.letterSpacing = '0px';
    const width = kw + vw + 18;
    total += width;
    return { k, v, kw, vw, width };
  });
  let x = 20;
  const y = h - 22;
  panel(ctx, 12, y - 19, total + 8, 28, 14, 'rgba(9, 9, 20, 0.55)', 'rgba(247, 233, 204, 0.08)');
  ctx.textBaseline = 'middle';
  for (const part of parts) {
    ctx.font = '700 12px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '1px';
    ctx.fillStyle = 'rgba(255, 224, 154, 0.92)';
    ctx.fillText(part.k, x, y - 5);
    ctx.font = '500 12px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '0.6px';
    ctx.fillStyle = 'rgba(247, 233, 204, 0.6)';
    ctx.fillText(part.v, x + part.kw + 6, y - 5);
    x += part.width;
    ctx.letterSpacing = '0px';
  }
  ctx.restore();
}

function drawCombo(ctx, game, w, mapRect, compact) {
  if (game.comboCount < 2 || game.comboTimer <= 0) return;
  const x = compact ? 18 : w - 24;
  const y = compact ? 108 : mapRect.y + mapRect.h + 52;
  const alpha = clamp(game.comboTimer / 0.5, 0, 1);
  const pulse = 1 + 0.08 * Math.sin(game.realTime * 16);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (!compact) ctx.textAlign = 'right';
  ctx.font = `400 ${compact ? 30 : 44}px "Bebas Neue", sans-serif`;
  ctx.textAlign = compact ? 'left' : 'right';
  ctx.fillStyle = GOLD_HI;
  ctx.shadowColor = 'rgba(255, 160, 70, 0.9)'; ctx.shadowBlur = 14;
  ctx.fillText(`x${game.comboCount}`, 0, 0);
  ctx.shadowBlur = 0;
  ctx.font = '700 11.5px "Barlow Condensed", sans-serif';
  ctx.letterSpacing = '1.6px';
  ctx.fillStyle = 'rgba(247, 233, 204, 0.75)';
  ctx.fillText('GOLPES SEGUIDOS', 0, 15);
  ctx.restore();
}

function drawOffscreenArrow(ctx, game, w, h, compact) {
  const obj = game.objectiveInfo();
  const cam = game.cam;
  const sx = (obj.x - cam.x) * cam.zoom + w / 2;
  const sy = (obj.y - cam.y) * cam.zoom + h / 2;
  const m = compact ? 34 : 44;
  if (sx > m && sx < w - m && sy > m && sy < h - m) return;
  const cx = w / 2, cy = h / 2;
  const dx = sx - cx, dy = sy - cy;
  const ang = Math.atan2(dy, dx);
  const insetX = w / 2 - (compact ? 30 : 46), insetY = h / 2 - (compact ? (game.bossActive ? 170 : 110) : 116);
  // scale along ray to the edge rectangle
  const tx = Math.abs(Math.cos(ang)) > 1e-4 ? insetX / Math.abs(Math.cos(ang)) : 1e9;
  const ty = Math.abs(Math.sin(ang)) > 1e-4 ? insetY / Math.abs(Math.sin(ang)) : 1e9;
  const k = Math.min(tx, ty);
  const ax = cx + Math.cos(ang) * k, ay = cy + Math.sin(ang) * k;
  const col = obj.color || GOLD;
  const dist = Math.hypot(obj.x - game.player.x, obj.y - game.player.y);
  const pulse = 0.7 + 0.3 * Math.sin(game.realTime * 5);
  ctx.save();
  ctx.translate(ax, ay);
  // disc
  ctx.fillStyle = 'rgba(9, 9, 20, 0.82)';
  ctx.beginPath(); ctx.arc(0, 0, compact ? 17 : 20, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 2; ctx.stroke();
  // arrow
  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = rgba(col, pulse);
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-4, -6); ctx.lineTo(-1, 0); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  // distance label below
  const label = `${Math.round(dist / 10)}m`;
  ctx.font = `700 ${compact ? 11 : 12.5}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width + 12;
  rr(ctx, -tw / 2, 22, tw, 16, 8); ctx.fillStyle = 'rgba(9, 9, 20, 0.82)'; ctx.fill();
  ctx.fillStyle = rgba(col, 0.95);
  ctx.fillText(label, 0, 30.5);
  ctx.restore();
}

function drawCursor(ctx, game, w, h) {
  const p = game.player;
  if (p.dead) return;
  const mx = game.cursorScreen ? game.cursorScreen.x : null;
  if (mx === null || mx === undefined) return;
  const x = mx, y = game.cursorScreen.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255, 232, 190, 0.88)';
  ctx.lineWidth = 1.8;
  const s = 9, gap = 4.5;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.beginPath(); ctx.moveTo(dx * gap, dy * gap); ctx.lineTo(dx * (gap + s), dy * (gap + s)); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 232, 190, 0.95)';
  ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, game, w, h) {
  const compact = w < 760;
  const rt = game.realTime;

  drawStatusCard(ctx, game, w, h, compact);
  const mapRect = drawMinimap(ctx, game, w, compact);
  drawObjectiveHud(ctx, game, w, h, compact, mapRect);
  drawBossBar(ctx, game, w, h, compact);
  drawCombo(ctx, game, w, mapRect, compact);
  drawBanner(ctx, game, w, h, compact);

  // toast pill
  if (game.toast) {
    const tt = game.toast;
    const a = Math.min(1, tt.t / 0.2, (tt.dur - tt.t) / 0.35);
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = '600 15px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '0.6px';
    const tw = ctx.measureText(tt.text).width;
    ctx.letterSpacing = '0px';
    const pw = tw + 46, ph = 32;
    const px = (w - pw) / 2, py = h - (compact ? 236 : 116);
    panel(ctx, px, py, pw, ph, 16, 'rgba(9, 9, 20, 0.82)', rgba(tt.color, 0.5));
    ctx.fillStyle = tt.color;
    ctx.beginPath(); ctx.arc(px + 17, py + ph / 2, 3.4, 0, TAU); ctx.fill();
    txt(ctx, tt.text, px + 27, py + ph / 2 + 1, { font: '600 15px "Barlow Condensed", sans-serif', color: CREAM, baseline: 'middle', spacing: '0.6px' });
    ctx.restore();
  }

  drawWorldPromptAndDialog(ctx, game, w, h, compact);
  if (!compact) drawControlsStrip(ctx, game, w, h);
  drawOffscreenArrow(ctx, game, w, h, compact);
  drawCursor(ctx, game, w, h);
}

// ---------------------------------------------------------------- main world render
export function renderGame(ctx, game, w, h) {
  const t = game.worldTime;
  const rt = game.realTime;
  const cam = game.cam;
  const zoom = cam.zoom;
  const world = game.world;
  const p = game.player;

  ctx.save();
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, w, h);

  // camera + shake
  const shx = (Math.random() * 2 - 1) * game.shake;
  const shy = (Math.random() * 2 - 1) * game.shake;
  ctx.save();
  ctx.translate(w / 2 + shx, h / 2 + shy);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);

  const halfW = w / (2 * zoom), halfH = h / (2 * zoom);
  const vx0 = cam.x - halfW, vx1 = cam.x + halfW, vy0 = cam.y - halfH, vy1 = cam.y + halfH;

  // ---- baked ground (cropped) ----
  const gs = world.ground;
  const gsx = gs.width / W, gsy = gs.height / H;
  const cx0 = clamp(vx0, 0, W), cy0 = clamp(vy0, 0, H), cx1 = clamp(vx1, 0, W), cy1 = clamp(vy1, 0, H);
  if (cx1 > cx0 && cy1 > cy0) {
    ctx.drawImage(gs, cx0 * gsx, cy0 * gsy, (cx1 - cx0) * gsx, (cy1 - cy0) * gsy, cx0, cy0, cx1 - cx0, cy1 - cy0);
  }

  // warm golden-hour grade + soft directional light
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createLinearGradient(vx0, vy0, vx1, vy0 + (vy1 - vy0) * 0.3);
  warm.addColorStop(0, 'rgba(255, 120, 70, 0.055)');
  warm.addColorStop(0.55, 'rgba(255, 160, 90, 0.02)');
  warm.addColorStop(1, 'rgba(90, 150, 190, 0.05)');
  ctx.fillStyle = warm;
  ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  ctx.restore();

  // ---- ground-level FX ----
  drawGroundFx(ctx, game, t, rt, vx0, vy0, vx1, vy1);

  // ---- y-sorted renderables ----
  if (!game._staticItems || game._staticScratch !== game.world) {
    const items = [];
    for (const b of world.buildings) items.push({ y: b.y + b.depth + b.elev, kind: 'building', ref: b });
    for (const pr of world.props) items.push({ y: pr.sortY, kind: 'prop', ref: pr });
    items.sort((a, b) => a.y - b.y);
    game._staticItems = items;
    game._staticScratch = game.world;
  }
  const items = [];
  for (const it of game._staticItems) {
    if (it.kind === 'building') {
      const b = it.ref;
      if (b.x + b.w < vx0 - 30 || b.x > vx1 + 30 || b.y + b.depth + b.elev < vy0 - 30 || b.y > vy1 + 30) continue;
    } else {
      const pr = it.ref;
      if (pr.x < vx0 - 160 || pr.x > vx1 + 160 || pr.y < vy0 - 240 || pr.y > vy1 + 160) continue;
    }
    items.push(it);
  }
  // dynamic: NPCs
  for (const n of world.npcs) {
    if (n.x < vx0 - 60 || n.x > vx1 + 60 || n.y < vy0 - 60 || n.y > vy1 + 60) continue;
    items.push({ y: n.y, kind: 'npc', ref: n });
  }
  // dynamic: pickups
  for (const pk of game.pickups) {
    if (pk.x < vx0 - 40 || pk.x > vx1 + 40 || pk.y < vy0 - 40 || pk.y > vy1 + 40) continue;
    items.push({ y: pk.y, kind: 'pickup', ref: pk });
  }
  // dynamic: enemies
  for (const e of game.enemies) {
    if (e.x < vx0 - 80 || e.x > vx1 + 80 || e.y < vy0 - 100 || e.y > vy1 + 80) continue;
    if (e.dead && e.deadT >= 0.9) continue;
    items.push({ y: e.y, kind: 'enemy', ref: e });
  }
  // dynamic: afterimages
  for (const a of game.afterimages) {
    items.push({ y: a.y - 1, kind: 'afterimage', ref: a });
  }
  // dynamic: player
  items.push({ y: p.y, kind: 'player', ref: p });

  items.sort((a, b) => a.y - b.y);

  for (const it of items) {
    switch (it.kind) {
      case 'building': drawSprite(ctx, it.ref.sprite, it.ref.x, it.ref.y); break;
      case 'prop': drawProp(ctx, it.ref, t, game); break;
      case 'npc': {
        const n = it.ref;
        if (n.kind === 'guide') n.glow = game.dialog && game.dialog.speaker === 'DONA CIDA' ? 1 : Math.max(0.35, n.glow || 0);
        if (n.name && n.x > vx0 && n.x < vx1 && n.y > vy0 && n.y < vy1) {
          txt(ctx, n.name, n.x, n.y - 30, { font: '700 12px "Barlow Condensed", sans-serif', color: 'rgba(255, 233, 190, 0.92)', align: 'center', spacing: '1.6px', shadow: { color: 'rgba(0,0,0,0.9)', blur: 5 } });
        }
        drawNpc(ctx, n, t);
        break;
      }
      case 'pickup': drawPickupEntity(ctx, it.ref, t); break;
      case 'enemy': drawEnemyEntity(ctx, it.ref, t, game); break;
      case 'afterimage': drawAfterimage(ctx, it.ref); break;
      case 'player': {
        if (p.healGlow > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 42);
          g.addColorStop(0, `rgba(141, 240, 176, ${0.35 * p.healGlow})`);
          g.addColorStop(1, 'rgba(141, 240, 176, 0)');
          ctx.fillStyle = g; ctx.fillRect(p.x - 46, p.y - 46, 92, 92);
          ctx.restore();
        }
        drawFighter(ctx, p, t);
        if (!p.dead && p.fury >= p.furyMax - 0.01 && p.state !== 'fury') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pulse = 0.5 + 0.5 * Math.sin(rt * 6);
          ctx.strokeStyle = `rgba(255, 214, 120, ${0.35 + 0.35 * pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 27 + pulse * 3, 0, TAU); ctx.stroke();
          ctx.restore();
        }
        break;
      }
      default: break;
    }
  }

  // ---- overhead decorations ----
  drawOverheads(ctx, world, t);

  // ---- lights & atmosphere above ground ----
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of world.lights) {
    if (l.x < vx0 - l.r || l.x > vx1 + l.r || l.y < vy0 - l.r || l.y > vy1 + l.r) continue;
    const flicker = 0.82 + 0.12 * Math.sin(rt * 5.2 + l.x * 0.07) + 0.06 * Math.sin(rt * 13.7 + l.y * 0.11);
    const r = l.r * 0.78;
    const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, r);
    g.addColorStop(0, rgba(l.color, 0.14 * l.intensity * flicker));
    g.addColorStop(0.5, rgba(l.color, 0.05 * l.intensity * flicker));
    g.addColorStop(1, rgba(l.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
  }
  // drifting ambient motes
  for (const m of game.ambient) {
    if (m.x < vx0 - 20 || m.x > vx1 + 20 || m.y < vy0 - 20 || m.y > vy1 + 20) continue;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + m.phase));
    if (m.kind === 'petal') {
      ctx.save();
      ctx.globalAlpha = tw * 0.55;
      ctx.fillStyle = m.color;
      ctx.translate(m.x, m.y);
      ctx.rotate(t * 0.8 + m.phase);
      ctx.beginPath(); ctx.ellipse(0, 0, m.size * 1.7, m.size * 0.8, 0, 0, TAU); ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = tw * 0.7;
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.size * 0.85, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // ---- slashes, fury swirl, particles, floating text ----
  drawFuryFx(ctx, p, t);
  for (const s of game.slashes) drawSlashFx(ctx, s);
  drawParticles(ctx, game);
  drawTexts(ctx, game, t);

  ctx.restore(); // end camera transform

  // ---- screen-space overlays ----
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.74);
  vg.addColorStop(0, 'rgba(5, 4, 14, 0)');
  vg.addColorStop(0.72, 'rgba(5, 4, 14, 0.22)');
  vg.addColorStop(1, 'rgba(5, 4, 14, 0.62)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  const hpFrac = p.hp / p.maxHp;
  if (game.damageFlash > 0.01) {
    const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.7);
    rg.addColorStop(0, 'rgba(255, 60, 40, 0)');
    rg.addColorStop(1, `rgba(255, 50, 36, ${0.55 * game.damageFlash})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }
  if (!p.dead && hpFrac < 0.32 && game.state === 'playing') {
    const pulse = 0.5 + 0.5 * Math.sin(rt * 6.5);
    const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(180, 20, 20, 0)');
    rg.addColorStop(1, `rgba(180, 20, 20, ${0.2 + 0.16 * pulse})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }
  if (game.perfectDodgeFlash > 0.01) {
    const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(127, 227, 212, 0)');
    rg.addColorStop(1, `rgba(127, 227, 212, ${0.34 * game.perfectDodgeFlash})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }
  if (p.healGlow > 0.01) {
    const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(141, 240, 176, 0)');
    rg.addColorStop(1, `rgba(141, 240, 176, ${0.22 * p.healGlow})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }
  if (p.state === 'fury') {
    const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(255, 180, 80, 0)');
    rg.addColorStop(1, 'rgba(255, 170, 70, 0.22)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }

  if (game.state === 'playing' && p.dead) {
    // fade to dark while dying
    ctx.fillStyle = `rgba(6, 5, 14, ${clamp(p.deadT / 1.4, 0, 0.78)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // ---- HUD ----
  drawHud(ctx, game, w, h);
}
