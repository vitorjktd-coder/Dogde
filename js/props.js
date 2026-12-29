// Bakes static prop sprites and draws all y-sorted world props + overhead decorations.
import { TAU, clamp, lerp, mulberry32, rr, shade } from './utils.js';
import { drawSprite } from './sprites.js';
import { makeStageSprite, makeParedaoSprite, makeStallSprite, makeBikeSprite, makeBarrelsSprite } from './prop-sprites.js';

export function buildPropSprites(world) {
  const cache = {};
  for (const p of world.props) {
    switch (p.kind) {
      case 'stage':
        p.sprite = makeStageSprite(p.w, p.h);
        break;
      case 'paredao':
        p.sprite = makeParedaoSprite(p.w, p.h, p.opts);
        break;
      case 'stall':
        p.sprite = makeStallSprite(p.w, p.h, p.opts);
        break;
      case 'bike':
        p.sprite = makeBikeSprite(p.w, p.h);
        break;
      case 'barrels': {
        const theme = (p.opts && p.opts.theme) || 'start';
        if (!cache[theme]) cache[theme] = makeBarrelsSprite(p.w, p.h, p.opts);
        p.sprite = cache[theme];
        break;
      }
      default:
        break;
    }
  }
}

function drawFlagProp(ctx, p, t, game) {
  const x = p.x, y = p.y;
  let free = false;
  if (p.owner === 'start') free = true;
  else if (p.owner === 'district') free = !!(game.districts && game.districts[p.ref] && game.districts[p.ref].liberated);
  else if (p.owner === 'boss') free = !!(game && game.bossDefeated);
  const liberatedRecently = free && game && game.flagFlash && game.flagFlash[p.owner === 'district' ? p.ref : 0] > 0;

  // shadow
  ctx.fillStyle = 'rgba(5,4,12,0.35)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 1, 14, 5, 0, 0, TAU); ctx.fill();
  // pole
  const poleH = 98;
  ctx.strokeStyle = '#211b2a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - poleH); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,120,0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(x + 1.3, y - 4); ctx.lineTo(x + 1.3, y - poleH + 4); ctx.stroke();
  ctx.fillStyle = '#f2c36a';
  ctx.beginPath(); ctx.arc(x, y - poleH - 3, 4.2, 0, TAU); ctx.fill();

  // cloth
  const fw = 62, fh = 38;
  const topY = y - poleH + 8;
  const wave = (u) => Math.sin(u * 3.1 - t * 5.4 + p.seed * 0.01) * 6 * u + Math.sin(t * 2.2 + u * 5) * 1.6 * u;
  ctx.beginPath();
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const px = x + 2 + u * fw, py = topY + wave(u) - u * 3;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const px = x + 2 + u * fw, py = topY + fh + wave(u) - u * 3;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (free) {
    const g = ctx.createLinearGradient(x, topY, x + fw, topY + fh);
    g.addColorStop(0, '#f6e8c8');
    g.addColorStop(0.55, '#ecd6a8');
    g.addColorStop(1, '#cfae7c');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(x, topY, x + fw, topY + fh);
    g.addColorStop(0, '#b62f35');
    g.addColorStop(0.55, '#8e1f2c');
    g.addColorStop(1, '#5c1424');
    ctx.fillStyle = g;
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,10,22,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // clip emblem drawing to cloth
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const px = x + 2 + u * fw, py = topY + wave(u) - u * 3;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const px = x + 2 + u * fw, py = topY + fh + wave(u) - u * 3;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.clip();
  const cx = x + 34, cy = topY + 19 + wave(0.52);
  if (free) {
    // teal wave band + crimson sun
    ctx.fillStyle = 'rgba(38,140,136,0.9)';
    ctx.beginPath();
    ctx.moveTo(x, topY + 27);
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      ctx.lineTo(x + 2 + u * fw, topY + 25 + Math.sin(u * 9 + 1) * 3 + wave(u) - u * 3);
    }
    ctx.lineTo(x + fw + 4, topY + fh + 10);
    ctx.lineTo(x, topY + fh + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8463a';
    ctx.beginPath(); ctx.arc(cx, cy - 1, 9, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1c1a2b';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy + 4); ctx.quadraticCurveTo(cx, cy - 3, cx + 9, cy - 7); ctx.stroke();
  } else {
    // gang black sash and jaguar eye
    ctx.fillStyle = 'rgba(20,14,28,0.9)';
    ctx.beginPath();
    ctx.moveTo(x, topY + 25 + wave(0.1));
    ctx.lineTo(x + fw + 4, topY + 9 + wave(0.95));
    ctx.lineTo(x + fw + 4, topY + 20 + wave(0.95));
    ctx.lineTo(x, topY + 36 + wave(0.1));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c35b';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy); ctx.lineTo(cx, cy - 8); ctx.lineTo(cx + 11, cy); ctx.lineTo(cx, cy + 8); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#231526';
    ctx.beginPath(); ctx.ellipse(cx, cy, 2.2, 6, 0, 0, TAU); ctx.fill();
  }
  // cloth fold shading
  const fold = ctx.createLinearGradient(x, 0, x + fw, 0);
  fold.addColorStop(0, 'rgba(0,0,0,0.12)');
  fold.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  fold.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = fold;
  ctx.fillRect(x, topY - 10, fw + 10, fh + 30);
  ctx.restore();

  if (liberatedRecently) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a = clamp(game.flagFlash[p.owner === 'district' ? p.ref : 0], 0, 1);
    const gg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 55);
    gg.addColorStop(0, `rgba(255,225,150,${0.65 * a})`);
    gg.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(cx - 60, cy - 60, 120, 120);
    ctx.restore();
  }
}

function drawLampProp(ctx, p, t) {
  const x = p.x, y = p.y;
  const dir = p.seed % 1 > 0.5 ? 1 : -1;
  ctx.fillStyle = 'rgba(5,4,12,0.4)';
  ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 15, 5, 0, 0, TAU); ctx.fill();
  // base
  ctx.fillStyle = '#1b1623';
  rr(ctx, x - 6, y - 8, 12, 9, 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,120,0.35)';
  ctx.fillRect(x + 3, y - 7, 1.6, 6);
  // pole
  const topY = y - 84;
  const g = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
  g.addColorStop(0, '#393247'); g.addColorStop(0.5, '#1a1624'); g.addColorStop(1, '#2e283b');
  ctx.strokeStyle = g; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, topY); ctx.stroke();
  // curved arm
  const lx = x + dir * 16, ly = topY + 7;
  ctx.strokeStyle = '#211b2c'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(x, topY + 2); ctx.quadraticCurveTo(x + dir * 2, topY - 8, lx, topY - 3); ctx.lineTo(lx, ly - 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,120,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + dir * 2, topY - 2); ctx.quadraticCurveTo(x + dir * 7, topY - 5, lx, topY - 3); ctx.stroke();
  // lantern cap
  ctx.fillStyle = '#2a2233';
  ctx.beginPath(); ctx.moveTo(lx - 9, ly - 3); ctx.lineTo(lx + 9, ly - 3); ctx.lineTo(lx + 5, ly - 9); ctx.lineTo(lx - 5, ly - 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,120,0.5)'; ctx.fillRect(lx - 8, ly - 3, 16, 1.4);
  // glass
  const flick = 0.88 + 0.12 * Math.sin(t * 9 + p.seed * 3.1) * Math.sin(t * 3.3 + p.seed);
  const lg = ctx.createLinearGradient(lx, ly - 3, lx, ly + 12);
  lg.addColorStop(0, '#fff3c4'); lg.addColorStop(0.5, `rgba(255,196,96,${0.95 * flick})`); lg.addColorStop(1, '#d56b3c');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.moveTo(lx - 7.5, ly - 2); ctx.lineTo(lx + 7.5, ly - 2); ctx.lineTo(lx + 5.5, ly + 12); ctx.lineTo(lx - 5.5, ly + 12); ctx.closePath(); ctx.fill();
  // glass frame
  ctx.strokeStyle = '#2a2233'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(lx, ly - 2); ctx.lineTo(lx, ly + 12); ctx.moveTo(lx - 7, ly - 2); ctx.lineTo(lx - 5, ly + 12); ctx.moveTo(lx + 7, ly - 2); ctx.lineTo(lx + 5, ly + 12); ctx.stroke();
  ctx.fillStyle = '#2a2233'; ctx.fillRect(lx - 6, ly + 12, 12, 2.5);
  // glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(lx, ly + 4, 1, lx, ly + 4, 58);
  gg.addColorStop(0, `rgba(255,202,112,${0.42 * flick})`);
  gg.addColorStop(0.4, `rgba(255,160,80,${0.16 * flick})`);
  gg.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(lx - 60, ly - 56, 120, 120);
  ctx.restore();
}

function drawPalmProp(ctx, p, t) {
  const x = p.x, y = p.y, s = p.s || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(5,4,12,0.38)';
  ctx.beginPath(); ctx.ellipse(4, 2, 28 * s, 10 * s, 0, 0, TAU); ctx.fill();
  const sway = Math.sin(t * 0.9 + p.v * 2.1 + x * 0.01) * 0.035;
  ctx.rotate(sway);
  // trunk
  const trunkH = 92 * s;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a322d';
  ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-10 * s, -trunkH * 0.5, 5 * s, -trunkH); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,170,110,0.28)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(2 * s, -2); ctx.quadraticCurveTo(-7 * s, -trunkH * 0.5, 7 * s, -trunkH); ctx.stroke();
  // rings
  ctx.strokeStyle = 'rgba(24,14,20,0.45)'; ctx.lineWidth = 1.6 * s;
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    const px = 5 * s * u * u - 9 * s * Math.sin(u * Math.PI), py = -trunkH * u;
    ctx.beginPath(); ctx.moveTo(px - 5 * s, py); ctx.lineTo(px + 5 * s, py - 2 * s); ctx.stroke();
  }
  // fronds
  const cx = 5 * s, cy = -trunkH;
  const fronds = [
    [-86, -30, -54, -66, -20, -44],
    [-82, 16, -48, 10, -16, 0],
    [-64, 58, -20, 52, 2, 12],
    [86, -34, 56, -68, 22, -48],
    [82, 16, 48, 8, 14, -2],
    [58, 56, 18, 52, -8, 14],
    [-30, -74, 0, -88, 30, -72],
  ];
  const greens = ['#2e7350', '#3a8a5c', '#245f48', '#448f5a'];
  for (let i = 0; i < fronds.length; i++) {
    const f = fronds[i];
    ctx.fillStyle = greens[(i + p.v) % greens.length];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + f[0] * s * 0.55, cy + f[1] * s - 12 * s, cx + f[2] * s, cy + f[3] * s);
    ctx.quadraticCurveTo(cx + f[4] * s, cy + f[5] * s + 7 * s, cx, cy);
    ctx.fill();
    // leaflet serration hints
    ctx.strokeStyle = 'rgba(10,30,26,0.3)'; ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + f[0] * s * 0.55, cy + f[1] * s - 12 * s, cx + f[2] * s, cy + f[3] * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,120,0.3)'; ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo(cx + f[0] * s * 0.1, cy + f[1] * s * 0.1 - 2 * s);
    ctx.quadraticCurveTo(cx + f[0] * s * 0.45, cy + f[1] * s * 0.45 - 10 * s, cx + f[0] * s * 0.78, cy + f[1] * s * 0.78 - 9 * s);
    ctx.stroke();
  }
  // crown + coconuts
  ctx.fillStyle = '#2c5a3f';
  ctx.beginPath(); ctx.arc(cx, cy + 5 * s, 9 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6b442d';
  ctx.beginPath(); ctx.arc(cx - 5 * s, cy + 9 * s, 4.2 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4 * s, cy + 10 * s, 4 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,120,0.4)';
  ctx.beginPath(); ctx.arc(cx - 6 * s, cy + 8 * s, 1.3 * s, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawCristoProp(ctx, p, t, game) {
  const x = p.x, base = p.y + 6, s = 1.48;
  ctx.save();
  ctx.translate(x, base);
  // light rays
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rayRot = Math.sin(t * 0.25) * 0.05;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.3 + rayRot;
    const len = 220 + 40 * Math.sin(t * 0.8 + i);
    const rg = ctx.createLinearGradient(Math.cos(a) * 40, -95 * s + Math.sin(a) * 40, Math.cos(a) * len, -95 * s + Math.sin(a) * len);
    rg.addColorStop(0, 'rgba(255,222,160,0.13)');
    rg.addColorStop(1, 'rgba(255,200,130,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.055) * 38, -95 * s + Math.sin(a - 0.055) * 38);
    ctx.lineTo(Math.cos(a - 0.1) * len, -95 * s + Math.sin(a - 0.1) * len);
    ctx.lineTo(Math.cos(a + 0.1) * len, -95 * s + Math.sin(a + 0.1) * len);
    ctx.lineTo(Math.cos(a + 0.055) * 38, -95 * s + Math.sin(a + 0.055) * 38);
    ctx.closePath(); ctx.fill();
  }
  const halo = ctx.createRadialGradient(0, -105 * s, 6, 0, -105 * s, 175);
  halo.addColorStop(0, 'rgba(255,230,180,0.42)');
  halo.addColorStop(0.45, 'rgba(255,190,120,0.15)');
  halo.addColorStop(1, 'rgba(255,170,100,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-190, -280, 380, 360);
  ctx.restore();

  // ground shadow / warm pool
  ctx.fillStyle = 'rgba(5,4,12,0.4)';
  ctx.beginPath(); ctx.ellipse(6, 4, 64, 15, 0, 0, TAU); ctx.fill();

  // pedestal steps
  ctx.fillStyle = '#3a3348';
  rr(ctx, -52, -6, 104, 12, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,140,0.32)'; ctx.fillRect(-50, -6, 98, 1.8);
  ctx.fillStyle = '#4b435e';
  rr(ctx, -42, -22, 84, 18, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,140,0.26)'; ctx.fillRect(-40, -22, 78, 1.6);
  ctx.fillStyle = '#5b5273';
  rr(ctx, -36, -42, 72, 22, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,160,0.4)'; ctx.fillRect(-34, -42, 66, 2.2);
  // pedestal plaque
  ctx.fillStyle = '#2a2338'; rr(ctx, -19, -36, 38, 11, 2); ctx.fill();
  ctx.fillStyle = '#f2c678'; ctx.font = '8px "Bebas Neue", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CRISTO DO MORRO', 0, -30);

  // little uplights
  for (const lx of [-40, 40]) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const ug = ctx.createRadialGradient(lx, -44, 0, lx, -44, 34);
    ug.addColorStop(0, 'rgba(255,214,140,0.6)'); ug.addColorStop(1, 'rgba(255,180,100,0)');
    ctx.fillStyle = ug; ctx.fillRect(lx - 36, -80, 72, 72);
    ctx.restore();
  }

  // ---- statue ----
  ctx.translate(0, -42);
  const sway = Math.sin(t * 0.5) * 0.004;
  ctx.rotate(sway);
  // glow behind figure
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fg = ctx.createRadialGradient(0, -95 * s, 5, 0, -95 * s, 150);
  fg.addColorStop(0, 'rgba(255,235,195,0.28)'); fg.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = fg; ctx.fillRect(-160, -280, 320, 300);
  ctx.restore();
  // robe
  const robeG = ctx.createLinearGradient(-50, 0, 50, 0);
  robeG.addColorStop(0, '#fff0d2'); robeG.addColorStop(0.38, '#f6d9bc'); robeG.addColorStop(0.72, '#c59aa7'); robeG.addColorStop(1, '#8c668a');
  ctx.fillStyle = robeG;
  ctx.beginPath();
  ctx.moveTo(-16 * s, -126 * s);
  ctx.quadraticCurveTo(-26 * s, -118 * s, -34 * s, -110 * s);
  ctx.lineTo(-52 * s, -20 * s);
  ctx.quadraticCurveTo(-36 * s, -13 * s, -22 * s, -18 * s);
  ctx.lineTo(-13 * s, -98 * s);
  ctx.lineTo(13 * s, -98 * s);
  ctx.lineTo(22 * s, -18 * s);
  ctx.quadraticCurveTo(36 * s, -13 * s, 52 * s, -20 * s);
  ctx.lineTo(34 * s, -110 * s);
  ctx.quadraticCurveTo(26 * s, -118 * s, 16 * s, -126 * s);
  ctx.closePath(); ctx.fill();
  // robe folds
  ctx.strokeStyle = 'rgba(110,68,110,0.45)'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11 * s, -96 * s); ctx.quadraticCurveTo(-18 * s, -62 * s, -24 * s, -24 * s);
  ctx.moveTo(11 * s, -96 * s); ctx.quadraticCurveTo(18 * s, -62 * s, 25 * s, -24 * s);
  ctx.moveTo(0, -95 * s); ctx.lineTo(0, -22 * s);
  ctx.stroke();
  // bright rim left side of robe
  ctx.strokeStyle = 'rgba(255,238,196,0.8)'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(-32 * s, -109 * s); ctx.quadraticCurveTo(-44 * s, -66 * s, -52 * s, -24 * s); ctx.stroke();
  // arms outstretched
  const armG = ctx.createLinearGradient(0, -132 * s, 0, -110 * s);
  armG.addColorStop(0, '#ffe9c8'); armG.addColorStop(0.6, '#e8c2ab'); armG.addColorStop(1, '#a17a96');
  ctx.fillStyle = armG;
  ctx.beginPath();
  ctx.moveTo(-20 * s, -127 * s);
  ctx.lineTo(-96 * s, -116 * s);
  ctx.quadraticCurveTo(-106 * s, -116 * s, -106 * s, -121 * s);
  ctx.quadraticCurveTo(-106 * s, -129 * s, -94 * s, -130 * s);
  ctx.lineTo(-18 * s, -140 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(20 * s, -127 * s);
  ctx.lineTo(96 * s, -116 * s);
  ctx.quadraticCurveTo(106 * s, -116 * s, 106 * s, -121 * s);
  ctx.quadraticCurveTo(106 * s, -129 * s, 94 * s, -130 * s);
  ctx.lineTo(18 * s, -140 * s);
  ctx.closePath(); ctx.fill();
  // sleeve shadows
  ctx.fillStyle = 'rgba(120,74,118,0.4)';
  ctx.beginPath(); ctx.moveTo(-70 * s, -123 * s); ctx.lineTo(-20 * s, -133 * s); ctx.lineTo(-20 * s, -127 * s); ctx.lineTo(-70 * s, -119 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(70 * s, -123 * s); ctx.lineTo(20 * s, -133 * s); ctx.lineTo(20 * s, -127 * s); ctx.lineTo(70 * s, -119 * s); ctx.closePath(); ctx.fill();
  // arm rim lights
  ctx.strokeStyle = 'rgba(255,238,196,0.9)'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(-18 * s, -140 * s); ctx.lineTo(-94 * s, -130 * s);
  ctx.moveTo(-104 * s, -125 * s); ctx.lineTo(-104 * s, -119 * s);
  ctx.stroke();
  // hands
  ctx.fillStyle = '#ffe2c0';
  ctx.beginPath(); ctx.arc(-105 * s, -122 * s, 4 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(105 * s, -122 * s, 4 * s, 0, TAU); ctx.fill();
  // head + hair
  ctx.fillStyle = '#f8d8bc';
  ctx.beginPath(); ctx.ellipse(0, -149 * s, 9.5 * s, 12.5 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6b3e58';
  ctx.beginPath(); ctx.arc(0, -151 * s, 10.2 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(-10 * s, -152 * s, 20 * s, 5 * s);
  // beard
  ctx.fillStyle = 'rgba(110,64,84,0.5)';
  ctx.beginPath(); ctx.ellipse(1.5 * s, -142 * s, 7 * s, 6 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f8d8bc';
  ctx.beginPath(); ctx.ellipse(0, -145 * s, 5.5 * s, 5.5 * s, 0, 0, TAU); ctx.fill();
  // face shade right side
  ctx.fillStyle = 'rgba(96,54,94,0.36)';
  ctx.beginPath(); ctx.ellipse(4 * s, -148 * s, 4.6 * s, 10 * s, 0.12, 0, TAU); ctx.fill();
  // halo rim
  ctx.strokeStyle = 'rgba(255,242,205,0.9)'; ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.arc(0, -149 * s, 11.5 * s, Math.PI * 0.72, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
}

function drawBrazierProp(ctx, p, t) {
  const x = p.x, y = p.y;
  const flick = 0.82 + 0.18 * Math.sin(t * 11 + p.x) * Math.sin(t * 5.3 + p.y);
  ctx.fillStyle = 'rgba(5,4,12,0.4)';
  ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 20, 8, 0, 0, TAU); ctx.fill();
  // bowl / drum
  const g = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
  g.addColorStop(0, '#2c2634'); g.addColorStop(0.4, '#4b4356'); g.addColorStop(1, '#1b1723');
  ctx.fillStyle = g;
  rr(ctx, x - 14, y - 24, 28, 24, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,170,90,0.55)';
  // glowing vents
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(x - 8 + i * 8, y - 10, 2.4, 4.2, 0, 0, TAU); ctx.fill();
  }
  // rim
  ctx.fillStyle = '#201a29';
  ctx.beginPath(); ctx.ellipse(x, y - 24, 16, 6, 0, 0, TAU); ctx.fill();
  const emberG = ctx.createRadialGradient(x, y - 24, 1, x, y - 24, 13);
  emberG.addColorStop(0, '#fff2b8'); emberG.addColorStop(0.4, '#ffb048'); emberG.addColorStop(1, '#b43a2a');
  ctx.fillStyle = emberG;
  ctx.beginPath(); ctx.ellipse(x, y - 24, 12, 4.4, 0, 0, TAU); ctx.fill();
  // flames
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flame = (ox, h, w, col, ph) => {
    const sway = Math.sin(t * 9 + ph + p.x) * 3.5;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x + ox - w, y - 23);
    ctx.quadraticCurveTo(x + ox - w * 0.9 + sway * 0.4, y - 23 - h * 0.55, x + ox + sway, y - 23 - h);
    ctx.quadraticCurveTo(x + ox + w * 0.9 + sway * 0.4, y - 23 - h * 0.5, x + ox + w, y - 23);
    ctx.closePath(); ctx.fill();
  };
  flame(0, 34 * flick, 10, 'rgba(255,110,48,0.65)', 0);
  flame(-4, 24 * flick, 6, 'rgba(255,180,72,0.8)', 1.2);
  flame(4, 20 * flick, 5, 'rgba(255,220,128,0.8)', 2.4);
  const gg = ctx.createRadialGradient(x, y - 42, 2, x, y - 42, 105);
  gg.addColorStop(0, `rgba(255,160,80,${0.36 * flick})`);
  gg.addColorStop(0.45, `rgba(255,120,60,${0.12 * flick})`);
  gg.addColorStop(1, 'rgba(255,100,50,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(x - 110, y - 150, 220, 190);
  ctx.restore();
}

function drawGateProp(ctx, p, t, game) {
  const open = game.gateOpen || 0;
  const x = p.x, w = p.w, y = p.y;
  const baseY = y + 24; // ground at the gate threshold
  // shadow
  ctx.fillStyle = 'rgba(5,4,12,0.45)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, baseY + 2, w * 0.5, 12, 0, 0, TAU); ctx.fill();
  // pillars
  for (const side of [0, 1]) {
    const px = side === 0 ? x - 4 : x + w - 14;
    const pw = 18;
    const pg = ctx.createLinearGradient(px, 0, px + pw, 0);
    pg.addColorStop(0, '#3d3548'); pg.addColorStop(0.45, '#262130'); pg.addColorStop(1, '#16131e');
    ctx.fillStyle = pg;
    rr(ctx, px, y - 62, pw, 84, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,140,0.3)';
    ctx.fillRect(px + pw - 3, y - 58, 2, 76);
    // gold cap
    ctx.fillStyle = '#f0bb5a';
    ctx.fillRect(px - 2, y - 66, pw + 4, 5);
    ctx.fillStyle = '#ffe6a8';
    ctx.fillRect(px - 1, y - 66, pw + 2, 1.6);
    ctx.fillStyle = '#c74139';
    ctx.beginPath(); ctx.arc(px + pw / 2, y - 71, 5, 0, TAU); ctx.fill();
    // rivets
    ctx.fillStyle = 'rgba(255,220,170,0.4)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(px + pw / 2, y - 50 + i * 18, 1.6, 0, TAU); ctx.fill(); }
  }
  // overhead lintel
  const lg = ctx.createLinearGradient(0, y - 56, 0, y - 34);
  lg.addColorStop(0, '#3f374c'); lg.addColorStop(1, '#1e1928');
  ctx.fillStyle = lg;
  rr(ctx, x - 10, y - 58, w + 20, 22, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,120,0.42)'; ctx.lineWidth = 1.6;
  rr(ctx, x - 8, y - 56, w + 16, 18, 3); ctx.stroke();
  // plaque text
  ctx.fillStyle = '#ffe5b5';
  ctx.font = '13px "Bebas Neue", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LARGO DO CRISTO', x + w / 2, y - 46.5);
  // little pennants under lintel
  for (let i = 0; i < 9; i++) {
    const fx = x + 14 + i * ((w - 28) / 8);
    ctx.fillStyle = i % 2 ? '#a52a33' : '#f0b85a';
    ctx.beginPath(); ctx.moveTo(fx - 6, y - 35); ctx.lineTo(fx + 6, y - 35); ctx.lineTo(fx, y - 27 + Math.sin(t * 3 + i) * 1.3); ctx.closePath(); ctx.fill();
  }

  // gate leaf panels
  const panelW = (w - 24) / 2;
  const topY = y - 36, botY = baseY - 1;
  const shift = open * (panelW * 0.92 + 6);
  const alpha = clamp(1 - open * 0.72, 0.2, 1);
  for (const side of [0, 1]) {
    const dir = side === 0 ? -1 : 1;
    const px0 = side === 0 ? x + 6 : x + 6 + panelW + 12;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dir * shift, 0);
    // frame
    ctx.fillStyle = '#292334';
    rr(ctx, px0, topY, panelW, botY - topY, 3); ctx.fill();
    // bars
    const barG = ctx.createLinearGradient(0, topY, 0, botY);
    barG.addColorStop(0, '#a9a3b9'); barG.addColorStop(0.35, '#454056'); barG.addColorStop(0.7, '#2a2538'); barG.addColorStop(1, '#716b84');
    ctx.fillStyle = barG;
    const nBars = 8;
    for (let i = 0; i <= nBars; i++) {
      const bx = px0 + 5 + i * ((panelW - 10) / nBars);
      ctx.fillRect(bx - 2, topY + 2, 4, botY - topY - 4);
      // spike
      ctx.beginPath(); ctx.moveTo(bx - 3.5, topY + 2); ctx.lineTo(bx, topY - 9); ctx.lineTo(bx + 3.5, topY + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,140,0.35)';
      ctx.fillRect(bx + 1, topY + 4, 1.1, botY - topY - 10);
      ctx.fillStyle = barG;
    }
    // rails
    ctx.fillStyle = '#221c2d';
    ctx.fillRect(px0, topY + 8, panelW, 5);
    ctx.fillRect(px0, (topY + botY) / 2 - 2, panelW, 5);
    ctx.fillRect(px0, botY - 12, panelW, 6);
    ctx.fillStyle = 'rgba(255,190,120,0.32)';
    ctx.fillRect(px0, (topY + botY) / 2 - 2, panelW, 1.3);
    // red warning ribbon
    ctx.fillStyle = '#9f2832';
    ctx.fillRect(px0 + 2, topY + 18, panelW - 4, 7);
    ctx.fillStyle = 'rgba(255,222,170,0.85)';
    ctx.font = '9px "Bebas Neue", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PROIBIDO PASSAR', px0 + panelW / 2, topY + 22.4);
    ctx.restore();
  }
  // central lock / jaguar seal
  if (open < 0.5) {
    const lx = x + w / 2, ly = (topY + botY) / 2 + 2;
    const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
    gg.addColorStop(0, `rgba(255,90,62,${0.35 * pulse})`); gg.addColorStop(1, 'rgba(255,80,50,0)');
    ctx.fillStyle = gg; ctx.fillRect(lx - 38, ly - 38, 76, 76);
    ctx.restore();
    ctx.fillStyle = '#1a1422'; ctx.beginPath(); ctx.arc(lx, ly, 14, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#f2c35b'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(lx, ly, 13, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#f2c35b';
    ctx.beginPath(); ctx.moveTo(lx - 7, ly); ctx.lineTo(lx, ly - 6); ctx.lineTo(lx + 7, ly); ctx.lineTo(lx, ly + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#221524'; ctx.beginPath(); ctx.ellipse(lx, ly, 1.6, 4.2, 0, 0, TAU); ctx.fill();
    // keyhole glow
    ctx.fillStyle = '#ff7c58'; ctx.beginPath(); ctx.arc(lx, ly + 18, 2.2, 0, TAU); ctx.fill();
  }
}

/** Draw an individual y-sorted prop. */
export function drawProp(ctx, p, t, game) {
  switch (p.kind) {
    case 'lamp': drawLampProp(ctx, p, t); break;
    case 'palm': drawPalmProp(ctx, p, t); break;
    case 'flag': drawFlagProp(ctx, p, t, game); break;
    case 'cristo': drawCristoProp(ctx, p, t, game); break;
    case 'brazier': drawBrazierProp(ctx, p, t); break;
    case 'gate': drawGateProp(ctx, p, t, game); break;
    default:
      if (p.sprite) drawSprite(ctx, p.sprite, p.x, p.y);
      break;
  }
}

/** Overhead string lights + bunting drawn above characters. */
export function drawOverheads(ctx, world, t) {
  for (const s of world.overheads) {
    const mx = (s.ax + s.bx) / 2;
    const my = (s.ay + s.by) / 2 + s.sag;
    ctx.strokeStyle = 'rgba(15,10,24,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.quadraticCurveTo(mx, my, s.bx, s.by);
    ctx.stroke();
    const n = s.count;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const inv = 1 - u;
      const px = inv * inv * s.ax + 2 * inv * u * mx + u * u * s.bx;
      const py = inv * inv * s.ay + 2 * inv * u * my + u * u * s.by;
      if (s.type === 'bulbs') {
        const col = s.colors[i % s.colors.length];
        const flick = 0.78 + 0.22 * Math.sin(t * 2.4 + i * 1.7 + s.ax * 0.1) * Math.sin(t * 1.1 + i);
        // cord
        ctx.strokeStyle = 'rgba(15,10,24,0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 4); ctx.stroke();
        // halo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(px, py + 7, 0, px, py + 7, 23);
        g.addColorStop(0, hexA(col, 0.5 * flick));
        g.addColorStop(0.4, hexA(col, 0.18 * flick));
        g.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = g;
        ctx.fillRect(px - 25, py - 18, 50, 52);
        ctx.restore();
        // bulb
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(px, py + 7.5, 3.6, 4.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(px - 1.1, py + 6, 1.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a2233';
        ctx.fillRect(px - 2.4, py + 3, 4.8, 2.2);
      } else {
        // bunting flag
        const col = s.colors[i % s.colors.length];
        const sway = Math.sin(t * 2.6 + i * 1.3 + s.ax * 0.02) * 4;
        const len = 15;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(px - 8.5, py);
        ctx.lineTo(px + 8.5, py);
        ctx.lineTo(px + sway, py + len);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,10,24,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // shade fold
        ctx.fillStyle = 'rgba(10,8,22,0.18)';
        ctx.beginPath(); ctx.moveTo(px + 1, py); ctx.lineTo(px + 8.5, py); ctx.lineTo(px + sway, py + len); ctx.closePath(); ctx.fill();
      }
    }
  }
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
