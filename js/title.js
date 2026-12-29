// Original title-screen illustration, painted live on the game canvas.
// A giant sun sets behind the Cristo do Morro while the Fantasma watches over the favela.
import { TAU, clamp, lerp, mulberry32, shade, rgba } from './utils.js';

function poly(ctx, pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function drawSky(ctx, w, h, t, mobile) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (mobile) {
    g.addColorStop(0, '#0d0a1e');
    g.addColorStop(0.24, '#1c1336');
    g.addColorStop(0.42, '#4d2654');
    g.addColorStop(0.54, '#a23f58');
    g.addColorStop(0.63, '#e87558');
    g.addColorStop(0.74, '#f5ae66');
    g.addColorStop(1, '#f0a05a');
  } else {
    g.addColorStop(0, '#0c0a1d');
    g.addColorStop(0.22, '#1b1334');
    g.addColorStop(0.42, '#472652');
    g.addColorStop(0.58, '#963b59');
    g.addColorStop(0.72, '#dd6a58');
    g.addColorStop(0.86, '#f3a660');
    g.addColorStop(1, '#f2b46f');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Stars in the upper sky.
  const rng = mulberry32(99173);
  for (let i = 0; i < 110; i++) {
    const x = rng() * w;
    const y = rng() * h * (mobile ? 0.42 : 0.46);
    const s = rng() * 1.6 + 0.35;
    const tw = 0.45 + 0.55 * Math.sin(t * (0.6 + rng() * 1.6) + i * 2.1);
    ctx.fillStyle = `rgba(255,238,210,${(0.25 + 0.55 * tw) * (0.4 + rng() * 0.6)})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
}

function drawCloud(ctx, x, y, s, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 150 * s, 17 * s, 0, 0, TAU);
  ctx.ellipse(x + 70 * s, y - 14 * s, 95 * s, 20 * s, 0, 0, TAU);
  ctx.ellipse(x - 95 * s, y + 8 * s, 100 * s, 13 * s, 0, 0, TAU);
  ctx.ellipse(x + 150 * s, y + 10 * s, 120 * s, 11 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSun(ctx, cx, cy, r, t, mobile) {
  ctx.save();
  // Wide ambient glow.
  let g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3.4);
  g.addColorStop(0, 'rgba(255,188,108,0.48)');
  g.addColorStop(0.32, 'rgba(248,124,86,0.25)');
  g.addColorStop(0.68, 'rgba(200,70,96,0.09)');
  g.addColorStop(1, 'rgba(120,40,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r * 3.5, cy - r * 3.5, r * 7, r * 7);

  // Halo rings.
  ctx.strokeStyle = 'rgba(255,205,140,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.24 + Math.sin(t * 0.5) * 3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,140,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.45, 0, TAU); ctx.stroke();

  // Disc.
  g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  g.addColorStop(0, '#fff0c4');
  g.addColorStop(0.35, '#ffd08a');
  g.addColorStop(0.68, '#ff9564');
  g.addColorStop(1, '#f2605e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();

  // Retro sun slats.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, TAU); ctx.clip();
  const slats = mobile ? 6 : 7;
  const start = cy + r * 0.12;
  for (let i = 0; i < slats; i++) {
    const yy = start + (r * 0.95 * i) / slats;
    const hh = lerp(4, r * 0.15, i / slats);
    const grd = ctx.createLinearGradient(0, yy, 0, yy + hh);
    grd.addColorStop(0, 'rgba(214,76,94,0.55)');
    grd.addColorStop(1, 'rgba(245,170,102,0.9)');
    ctx.fillStyle = g === null ? '#e06864' : (mobile ? '#d85b62' : '#c94a5e');
    ctx.globalAlpha = 0.78;
    ctx.fillRect(cx - r, yy, r * 2, hh);
  }
  ctx.restore();
  // Inner warm bloom.
  g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, 0, cx, cy, r);
  g.addColorStop(0, 'rgba(255,248,220,0.5)');
  g.addColorStop(0.5, 'rgba(255,220,160,0.08)');
  g.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.restore();
}

function hillPath(ctx, w, h, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
}

function drawHills(ctx, w, h, hz, kx, ky, mobile) {
  // Back range
  let g = ctx.createLinearGradient(0, hz - 170 * ky, 0, hz + 40 * ky);
  g.addColorStop(0, '#44275b');
  g.addColorStop(1, '#2b1c44');
  hillPath(ctx, w, h, [
    [0, hz + 40 * ky],
    [0, hz - 28 * ky],
    [w * 0.14, hz - 78 * ky, w * 0.3, hz - 72 * ky],
    [w * 0.43, hz - 68 * ky, w * 0.52, hz - 118 * ky],
    [w * 0.6, hz - 162 * ky, w * 0.7, hz - 138 * ky],
    [w * 0.82, hz - 112 * ky, w * 0.92, hz - 48 * ky],
    [w, hz - 16 * ky],
    [w, hz + 60 * ky],
  ]);
  ctx.fillStyle = g;
  ctx.fill();

  // Distant hill lights
  const rng = mulberry32(5541);
  for (let i = 0; i < 36; i++) {
    const x = rng() * w;
    const y = hz - rng() * 75 * ky + 10 * ky;
    ctx.fillStyle = `rgba(255,196,112,${0.25 + rng() * 0.45})`;
    ctx.fillRect(x, y, 1.6 + rng() * 1.4, 1.6 + rng() * 1.4);
  }

  // Closer hill
  g = ctx.createLinearGradient(0, hz - 80 * ky, 0, hz + 50 * ky);
  g.addColorStop(0, '#2c1c45');
  g.addColorStop(1, '#1d1635');
  hillPath(ctx, w, h, [
    [0, hz + 60 * ky],
    [0, hz + 4 * ky],
    [w * 0.2, hz - 22 * ky, w * 0.38, hz - 16 * ky],
    [w * 0.56, hz - 14 * ky, w * 0.7, hz - 36 * ky],
    [w * 0.86, hz - 58 * ky, w, hz - 30 * ky],
    [w, hz + 80 * ky],
  ]);
  ctx.fillStyle = g;
  ctx.fill();
}

function drawCristo(ctx, cx, baseY, s) {
  ctx.save();
  ctx.translate(cx, baseY);
  // Glow behind monument
  let g = ctx.createRadialGradient(0, -70 * s, 4, 0, -70 * s, 110 * s);
  g.addColorStop(0, 'rgba(255,230,190,0.55)');
  g.addColorStop(0.5, 'rgba(255,186,130,0.18)');
  g.addColorStop(1, 'rgba(255,160,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-120 * s, -190 * s, 240 * s, 220 * s);

  // Pedestal
  ctx.fillStyle = '#2a1b3d';
  ctx.fillRect(-23 * s, -6 * s, 46 * s, 12 * s);
  ctx.fillStyle = '#4e3666';
  ctx.fillRect(-17 * s, -22 * s, 34 * s, 18 * s);
  ctx.fillStyle = '#6b4a83';
  ctx.fillRect(-20 * s, -25 * s, 40 * s, 5 * s);
  // little uplights
  ctx.fillStyle = 'rgba(255,208,128,0.9)';
  ctx.fillRect(-14 * s, -8 * s, 5 * s, 2 * s);
  ctx.fillRect(9 * s, -8 * s, 5 * s, 2 * s);

  // Robe / body
  g = ctx.createLinearGradient(-40 * s, 0, 40 * s, 0);
  g.addColorStop(0, '#ffe6c4');
  g.addColorStop(0.45, '#eac2ad');
  g.addColorStop(1, '#a87898');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-11 * s, -126 * s); // left shoulder
  ctx.quadraticCurveTo(-19 * s, -118 * s, -25 * s, -112 * s);
  ctx.lineTo(-33 * s, -23 * s);
  ctx.quadraticCurveTo(-22 * s, -18 * s, -14 * s, -22 * s);
  ctx.lineTo(-9 * s, -100 * s);
  ctx.lineTo(9 * s, -100 * s);
  ctx.lineTo(14 * s, -22 * s);
  ctx.quadraticCurveTo(22 * s, -18 * s, 33 * s, -23 * s);
  ctx.lineTo(25 * s, -112 * s);
  ctx.quadraticCurveTo(19 * s, -118 * s, 11 * s, -126 * s);
  ctx.closePath();
  ctx.fill();

  // Robe folds
  ctx.strokeStyle = 'rgba(120,74,110,0.45)';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(-8 * s, -98 * s); ctx.lineTo(-14 * s, -28 * s);
  ctx.moveTo(8 * s, -98 * s); ctx.lineTo(15 * s, -28 * s);
  ctx.moveTo(0, -96 * s); ctx.lineTo(0, -30 * s);
  ctx.stroke();

  // Outstretched arms
  ctx.fillStyle = '#f3d2b6';
  ctx.beginPath();
  ctx.moveTo(-16 * s, -126 * s);
  ctx.lineTo(-70 * s, -118 * s);
  ctx.quadraticCurveTo(-76 * s, -118 * s, -76 * s, -122 * s);
  ctx.quadraticCurveTo(-76 * s, -128 * s, -66 * s, -129 * s);
  ctx.lineTo(-15 * s, -137 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16 * s, -126 * s);
  ctx.lineTo(70 * s, -118 * s);
  ctx.quadraticCurveTo(76 * s, -118 * s, 76 * s, -122 * s);
  ctx.quadraticCurveTo(76 * s, -128 * s, 66 * s, -129 * s);
  ctx.lineTo(15 * s, -137 * s);
  ctx.closePath();
  ctx.fill();
  // Warm rim on arms
  ctx.strokeStyle = 'rgba(255,216,150,0.85)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(-13 * s, -138 * s); ctx.lineTo(-68 * s, -130 * s);
  ctx.moveTo(-74 * s, -123 * s); ctx.lineTo(-74 * s, -120 * s);
  ctx.stroke();
  // sleeve shade
  ctx.fillStyle = 'rgba(148,96,130,0.4)';
  ctx.beginPath();
  ctx.moveTo(16 * s, -126 * s); ctx.lineTo(70 * s, -118 * s); ctx.lineTo(72 * s, -122 * s); ctx.lineTo(17 * s, -131 * s); ctx.closePath(); ctx.fill();

  // Head
  ctx.fillStyle = '#f0cbb0';
  ctx.beginPath(); ctx.ellipse(0, -146 * s, 8.2 * s, 10.5 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a334f';
  ctx.beginPath(); ctx.arc(0, -148 * s, 8.8 * s, Math.PI, TAU); ctx.fill();
  ctx.fillRect(-8.8 * s, -149 * s, 17.6 * s, 4 * s);
  // hair/beard hint
  ctx.fillStyle = 'rgba(110,64,74,0.55)';
  ctx.beginPath(); ctx.ellipse(2 * s, -140 * s, 5.5 * s, 4.4 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f0cbb0';
  ctx.beginPath(); ctx.ellipse(0, -143 * s, 4.6 * s, 4.4 * s, 0, 0, TAU); ctx.fill();
  // rim light
  ctx.strokeStyle = 'rgba(255,224,170,0.9)';
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath(); ctx.arc(0, -146 * s, 9 * s, Math.PI * 0.72, Math.PI * 1.46); ctx.stroke();
  ctx.restore();
}

function drawFavelaLayer(ctx, w, h, hz, kx, ky, t, spec) {
  const rng = mulberry32(spec.seed);
  const items = [];
  for (let i = 0; i < spec.count; i++) {
    const u = (i + 0.15 + rng() * 0.7) / spec.count;
    const x = lerp(spec.x0, spec.x1, u) * w;
    const bw = lerp(spec.wMin, spec.wMax, rng()) * kx;
    const bh = lerp(spec.hMin, spec.hMax, Math.pow(rng(), 0.8)) * ky;
    const base = hz + lerp(spec.baseMin, spec.baseMax, rng()) * ky + (spec.slope || 0) * (u - 0.5) * ky;
    const color = spec.colors[Math.floor(rng() * spec.colors.length)];
    const litChance = lerp(spec.litMin, spec.litMax, rng());
    const flat = rng() > 0.28;
    const tank = rng() > 0.62;
    const tankColor = spec.tankColors[Math.floor(rng() * spec.tankColors.length)];
    const tankSide = rng() > 0.5;
    const antenna = rng() > 0.72;
    const graffiti = spec.detail && rng() > 0.58;
    const tinySign = spec.detail && rng() > 0.72;
    const signColor = ['#ffb347', '#48d6c9', '#ff6b6b', '#ffe08a'][Math.floor(rng() * 4)];
    const windows = [];
    const cols = Math.max(2, Math.floor(bw / (spec.winW * 3.1)));
    const rows = Math.max(1, Math.floor((bh - spec.roof * ky) / (spec.winH * 2.5)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng() < litChance) {
          windows.push({ c, r, warm: rng() > 0.22, bright: 0.55 + rng() * 0.45, flick: rng() * 10 });
        }
      }
    }
    items.push({ x: x - bw / 2, base, w: bw, h: bh, color, flat, tank, tankColor, tankSide, antenna, windows, graffiti, tinySign, signColor, cols, rows, topShift: (rng() - 0.5) * 6 * kx });
  }
  items.sort((a, b) => a.base - b.base);

  for (const b of items) {
    const top = b.base - b.h;
    // ground shadow
    ctx.fillStyle = 'rgba(8,6,18,0.45)';
    ctx.beginPath();
    ctx.ellipse(b.x + b.w * 0.5 + 5 * kx, b.base + 2 * ky, b.w * 0.56, 7 * ky, 0, 0, TAU);
    ctx.fill();

    // Body with vertical light
    const g = ctx.createLinearGradient(0, top, 0, b.base);
    g.addColorStop(0, shade(b.color, 0.15));
    g.addColorStop(0.55, b.color);
    g.addColorStop(1, shade(b.color, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(b.x + b.topShift, top + 4 * ky);
    ctx.lineTo(b.x + b.w, top);
    ctx.lineTo(b.x + b.w, b.base);
    ctx.lineTo(b.x, b.base);
    ctx.closePath();
    ctx.fill();

    // warm rim on the sun-facing (right) wall
    const rimg = ctx.createLinearGradient(b.x + b.w - 8 * kx, 0, b.x + b.w, 0);
    rimg.addColorStop(0, 'rgba(255,166,104,0)');
    rimg.addColorStop(1, spec.rimAlpha ? `rgba(255,176,108,${spec.rimAlpha})` : 'rgba(255,176,108,0.14)');
    ctx.fillStyle = rimg;
    ctx.fillRect(b.x + b.w - 8 * kx, top, 8 * kx, b.h);

    // roof / parapet
    if (b.flat) {
      ctx.fillStyle = shade(b.color, -0.38);
      ctx.fillRect(b.x + b.topShift, top, b.w, spec.roof * ky);
      ctx.fillStyle = shade(b.color, 0.2);
      ctx.fillRect(b.x + b.topShift, top, b.w, spec.roof * ky * 0.42);
      ctx.fillStyle = 'rgba(255,186,120,0.3)';
      ctx.fillRect(b.x + b.topShift + b.w * 0.6, top, b.w * 0.4, 1.6 * ky);
    } else {
      ctx.fillStyle = '#6e3548';
      ctx.beginPath();
      ctx.moveTo(b.x - 4 * kx + b.topShift, top + spec.roof * 1.15 * ky);
      ctx.lineTo(b.x + b.w * 0.5, top - 8 * ky);
      ctx.lineTo(b.x + b.w + 4 * kx, top + spec.roof * 1.15 * ky);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,170,110,0.38)';
      ctx.lineWidth = 1.4 * kx;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w * 0.5, top - 8 * ky);
      ctx.lineTo(b.x + b.w + 4 * kx, top + spec.roof * 1.15 * ky);
      ctx.stroke();
      // tiles
      ctx.strokeStyle = 'rgba(40,18,38,0.35)';
      ctx.lineWidth = 1 * kx;
      for (let i = 1; i < 5; i++) {
        const f = i / 5;
        ctx.beginPath();
        ctx.moveTo(lerp(b.x + b.w * 0.5, b.x - 4 * kx, f), lerp(top - 8 * ky, top + spec.roof * 1.15 * ky, f));
        ctx.lineTo(lerp(b.x + b.w * 0.5, b.x + b.w + 4 * kx, f), lerp(top - 8 * ky, top + spec.roof * 1.15 * ky, f));
        ctx.stroke();
      }
    }

    // Rooftop water tank
    if (b.tank) {
      const tw = Math.min(20 * kx, b.w * 0.3);
      const th = 14 * ky;
      const tx = b.tankSide ? b.x + b.w - tw - 5 * kx : b.x + 5 * kx;
      const ty = top - th * 0.75;
      ctx.fillStyle = 'rgba(10,8,20,0.4)';
      ctx.fillRect(tx + 2 * kx, ty + 3 * ky, tw, th);
      const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
      tg.addColorStop(0, shade(b.tankColor, 0.2));
      tg.addColorStop(0.55, b.tankColor);
      tg.addColorStop(1, shade(b.tankColor, -0.38));
      ctx.fillStyle = tg;
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = shade(b.tankColor, 0.3);
      ctx.fillRect(tx - 1.5 * kx, ty - 2.5 * ky, tw + 3 * kx, 3 * ky);
      ctx.fillStyle = 'rgba(255,220,170,0.4)';
      ctx.fillRect(tx + tw * 0.72, ty, 2 * kx, th);
      // stilts
      ctx.fillStyle = '#1a1226';
      ctx.fillRect(tx + 2 * kx, ty + th, 2.5 * kx, 5 * ky);
      ctx.fillRect(tx + tw - 4.5 * kx, ty + th, 2.5 * kx, 5 * ky);
    }
    if (b.antenna) {
      const ax = b.x + b.w * (b.tankSide ? 0.22 : 0.78);
      const ay = top + 2 * ky;
      ctx.strokeStyle = '#1a1328';
      ctx.lineWidth = 1.4 * kx;
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 22 * ky);
      ctx.moveTo(ax - 7 * kx, ay - 17 * ky); ctx.lineTo(ax + 7 * kx, ay - 17 * ky);
      ctx.moveTo(ax - 5 * kx, ay - 12 * ky); ctx.lineTo(ax + 5 * kx, ay - 12 * ky);
      ctx.stroke();
    }

    // Windows
    const winW = spec.winW * kx, winH = spec.winH * ky;
    const gapX = (b.w - b.cols * winW) / (b.cols + 1);
    const gapY = (b.h - spec.roof * ky - 6 * ky - b.rows * winH) / Math.max(1, b.rows);
    for (const wd of b.windows) {
      const flick = 0.84 + 0.16 * Math.sin(t * 1.7 + wd.flick);
      const wx = b.x + gapX + wd.c * (winW + gapX);
      const wy = top + spec.roof * ky + 5 * ky + wd.r * (winH + gapY);
      ctx.fillStyle = 'rgba(15,10,28,0.72)';
      ctx.fillRect(wx - 1.4 * kx, wy - 1.4 * ky, winW + 2.8 * kx, winH + 2.8 * ky);
      ctx.fillStyle = wd.warm ? `rgba(255,205,120,${wd.bright * flick})` : `rgba(120,220,220,${wd.bright * 0.8})`;
      ctx.fillRect(wx, wy, winW, winH);
      ctx.fillStyle = 'rgba(255,248,220,0.55)';
      ctx.fillRect(wx, wy, winW * 0.42, winH * 0.45);
      // mullion
      ctx.fillStyle = 'rgba(30,16,34,0.5)';
      ctx.fillRect(wx + winW * 0.5 - 0.5 * kx, wy, 1 * kx, winH);
    }

    // Dark unlit windows add texture
    const rng2 = mulberry32(spec.seed + Math.floor(b.x * 13 + b.base * 7));
    const total = b.cols * b.rows;
    for (let i = 0; i < total; i++) {
      const c = i % b.cols, r = Math.floor(i / b.cols);
      const wx = b.x + gapX + c * (winW + gapX);
      const wy = top + spec.roof * ky + 5 * ky + r * (winH + gapY);
      const lit = b.windows.some((wd) => wd.c === c && wd.r === r);
      if (!lit && rng2() < 0.75) {
        ctx.fillStyle = 'rgba(15,10,28,0.48)';
        ctx.fillRect(wx, wy, winW, winH);
        ctx.fillStyle = 'rgba(120,96,142,0.22)';
        ctx.fillRect(wx, wy, winW * 0.55, winH * 0.36);
      }
    }

    // Near-layer detail
    if (b.graffiti) {
      ctx.strokeStyle = 'rgba(255,232,200,0.36)';
      ctx.lineWidth = 2.2 * kx;
      ctx.lineCap = 'round';
      const gx = b.x + b.w * 0.16;
      const gy = b.base - 16 * ky;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + 8 * kx, gy - 10 * ky, gx + 15 * kx, gy - 1 * ky);
      ctx.quadraticCurveTo(gx + 23 * kx, gy - 12 * ky, gx + 32 * kx, gy - 4 * ky);
      ctx.stroke();
    }
    if (b.tinySign) {
      const sw = 28 * kx, sh = 10 * ky;
      const sx = b.x + b.w * 0.66, sy = top + spec.roof * ky + 8 * ky;
      ctx.fillStyle = 'rgba(20,12,30,0.9)';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = b.signColor;
      ctx.lineWidth = 1.6 * kx;
      ctx.strokeRect(sx, sy, sw, sh);
      ctx.fillStyle = b.signColor;
      ctx.globalAlpha = 0.7 + 0.25 * Math.sin(t * 2 + b.x);
      ctx.fillRect(sx + 4 * kx, sy + sh * 0.42, sw - 8 * kx, 2 * ky);
      ctx.globalAlpha = 1;
    }
  }
}

function drawPowerLines(ctx, w, h, hz, kx, ky, mobile) {
  const poles = mobile
    ? [[0.12, 0.1], [0.52, 0.0], [0.9, -0.05]]
    : [[0.1, 0.15], [0.36, 0.25], [0.62, 0.0], [0.88, 0.06]];
  ctx.strokeStyle = '#17102a';
  ctx.lineCap = 'round';
  for (const [px, po] of poles) {
    const x = px * w;
    const baseY = hz + 70 * ky;
    const topY = hz - 150 * ky - po * 100 * ky;
    ctx.lineWidth = 3.2 * kx;
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, topY); ctx.stroke();
    ctx.lineWidth = 2.4 * kx;
    ctx.beginPath();
    ctx.moveTo(x - 20 * kx, topY + 16 * ky); ctx.lineTo(x + 20 * kx, topY + 16 * ky);
    ctx.moveTo(x - 14 * kx, topY + 28 * ky); ctx.lineTo(x + 14 * kx, topY + 28 * ky);
    ctx.stroke();
  }
  for (let i = 0; i < poles.length - 1; i++) {
    const x1 = poles[i][0] * w, x2 = poles[i + 1][0] * w;
    const y1 = hz - 150 * ky - poles[i][1] * 100 * ky + 16 * ky;
    const y2 = hz - 150 * ky - poles[i + 1][1] * 100 * ky + 16 * ky;
    const sag = 24 * ky + 18 * ky * Math.abs(x2 - x1) / w;
    ctx.strokeStyle = 'rgba(18,11,34,0.92)';
    ctx.lineWidth = 1.6 * kx;
    for (let k = 0; k < 3; k++) {
      const off = (k - 1) * 5 * ky;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + off);
      ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + off + sag, x2, y2 + off);
      ctx.stroke();
    }
  }
}

function drawStringLights(ctx, x1, y1, x2, y2, sag, count, colors, t, k) {
  ctx.strokeStyle = 'rgba(17,11,30,0.9)';
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const ix = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
    const iy = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * ((y1 + y2) / 2 + sag) + u * u * y2;
    const col = colors[i % colors.length];
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.2 + i * 1.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(ix, iy + 4 * k, 0, ix, iy + 4 * k, 15 * k);
    g.addColorStop(0, rgba(col, 0.55 * pulse));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(ix - 16 * k, iy - 12 * k, 32 * k, 32 * k);
    ctx.restore();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ix, iy + 3 * k, 2.4 * k, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(ix - 0.6 * k, iy + 2.3 * k, 0.9 * k, 0, TAU);
    ctx.fill();
  }
}

function drawPalm(ctx, x, baseY, s, t, color = '#150f28') {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate(Math.sin(t * 0.7 + x * 0.01) * 0.025);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  // trunk (curved)
  ctx.lineWidth = 9 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-14 * s, -95 * s, 8 * s, -190 * s);
  ctx.stroke();
  // rings
  ctx.strokeStyle = 'rgba(255,170,120,0.12)';
  ctx.lineWidth = 2 * s;
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    const px = lerp(0, 8 * s, u * u) - 8 * s * Math.sin(u * Math.PI);
    const py = -190 * s * u;
    ctx.beginPath(); ctx.moveTo(px - 5 * s, py); ctx.lineTo(px + 5 * s, py - 2 * s); ctx.stroke();
  }
  // fronds
  const cx = 8 * s, cy = -190 * s;
  const fronds = [
    [-88, -30, -55, -68, -22, -46],
    [-82, 20, -45, 8, -14, -4],
    [-62, 62, -15, 50, 6, 8],
    [88, -38, 58, -72, 24, -50],
    [84, 18, 48, 4, 15, -6],
    [58, 58, 14, 52, -10, 12],
    [-34, -78, 0, -92, 34, -76],
  ];
  for (const f of fronds) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + f[0] * s * 0.55, cy + f[1] * s - 12 * s, cx + f[2] * s, cy + f[3] * s);
    ctx.quadraticCurveTo(cx + f[4] * s, cy + f[5] * s + 6 * s, cx, cy);
    ctx.fill();
    // spine highlight
    ctx.strokeStyle = 'rgba(255,150,110,0.16)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + f[0] * s * 0.55, cy + f[1] * s - 12 * s, cx + f[2] * s, cy + f[3] * s);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(cx, cy + 6 * s, 10 * s, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawHero(ctx, x, baseY, s, t) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  // Soft ground shadow
  ellipse(ctx, -8, 2, 96, 16, 'rgba(6,4,14,0.55)');

  // ---- crimson scarf, flowing to the left in the wind ----
  const flutter = Math.sin(t * 2.1);
  const flutter2 = Math.sin(t * 2.6 + 1.2);
  const scarfPts = [
    [2, -246],
    [-44, -238 + flutter * 8],
    [-96, -252 + flutter2 * 14],
    [-150, -226 - flutter * 18],
    [-208, -238 + flutter2 * 24],
    [-250, -208 + flutter * 20],
  ];
  // back tail
  ctx.fillStyle = '#7e2039';
  ctx.beginPath();
  ctx.moveTo(-4, -246);
  ctx.bezierCurveTo(-70, -262, -150, -250 + flutter * 12, -230, -200 + flutter2 * 20);
  ctx.bezierCurveTo(-170, -216, -110, -198 - flutter * 10, -44, -226);
  ctx.bezierCurveTo(-24, -232, -12, -236, -4, -240);
  ctx.closePath();
  ctx.fill();
  // main ribbon
  const sg = ctx.createLinearGradient(0, -260, -240, -210);
  sg.addColorStop(0, '#ef5a45');
  sg.addColorStop(0.45, '#d23b3d');
  sg.addColorStop(1, '#8a2340');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(6, -256);
  ctx.bezierCurveTo(-42, -268, -88, -260 + flutter * 8, -140, -258 + flutter2 * 15);
  ctx.bezierCurveTo(-170, -254 + flutter2 * 15, -196, -238 + flutter2 * 20, -232, -238 + flutter2 * 22);
  ctx.bezierCurveTo(-190, -222 + flutter2 * 16, -160, -230 + flutter * 12, -130, -232 + flutter * 10);
  ctx.bezierCurveTo(-82, -236 + flutter * 10, -42, -228, 4, -238);
  ctx.closePath();
  ctx.fill();
  // scarf highlight
  ctx.strokeStyle = 'rgba(255,170,124,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, -255);
  ctx.bezierCurveTo(-44, -264, -90, -256 + flutter * 8, -140, -255 + flutter2 * 13);
  ctx.stroke();
  // trailing ribbon ends
  ctx.fillStyle = '#b7333f';
  ctx.beginPath();
  ctx.moveTo(-228, -238 + flutter2 * 22);
  ctx.quadraticCurveTo(-266, -256 + flutter * 18, -298, -240 + flutter * 26);
  ctx.quadraticCurveTo(-266, -246 + flutter * 22, -238, -228 + flutter2 * 20);
  ctx.closePath();
  ctx.fill();

  // ---- legs / hakama ----
  const legG = ctx.createLinearGradient(-40, -150, 40, 0);
  legG.addColorStop(0, '#2a2740');
  legG.addColorStop(0.5, '#151428');
  legG.addColorStop(1, '#0c0c1b');
  ctx.fillStyle = legG;
  // left leg
  ctx.beginPath();
  ctx.moveTo(-42, -152);
  ctx.lineTo(-6, -146);
  ctx.quadraticCurveTo(-10, -76, -26, -8);
  ctx.lineTo(-60, -8);
  ctx.quadraticCurveTo(-50, -72, -42, -152);
  ctx.closePath(); ctx.fill();
  // right leg
  ctx.beginPath();
  ctx.moveTo(6, -146);
  ctx.lineTo(44, -152);
  ctx.quadraticCurveTo(52, -74, 66, -8);
  ctx.lineTo(32, -8);
  ctx.quadraticCurveTo(16, -74, 6, -146);
  ctx.closePath(); ctx.fill();
  // hakama pleat highlights
  ctx.strokeStyle = 'rgba(128,124,190,0.26)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-32, -136); ctx.lineTo(-44, -18);
  ctx.moveTo(34, -136); ctx.lineTo(48, -18);
  ctx.moveTo(18, -132); ctx.lineTo(32, -22);
  ctx.stroke();
  // warm rim light on left leg
  ctx.strokeStyle = 'rgba(255,142,102,0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-41, -144); ctx.quadraticCurveTo(-48, -72, -58, -12);
  ctx.stroke();
  // sandals
  ctx.fillStyle = '#090812';
  ctx.beginPath(); ctx.ellipse(-48, -4, 21, 8, -0.08, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(50, -4, 21, 8, 0.08, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,134,96,0.55)';
  ctx.fillRect(-66, -8, 30, 2.4);

  // ---- coat tails (left side sweeps with wind) ----
  const windSway = Math.sin(t * 1.8) * 8;
  ctx.fillStyle = '#121126';
  ctx.beginPath();
  ctx.moveTo(-40, -156);
  ctx.lineTo(-22, -86);
  ctx.quadraticCurveTo(-72, -72 + windSway, -102, -50 + windSway * 1.5);
  ctx.quadraticCurveTo(-78, -112, -52, -172);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,100,0.36)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-47, -166); ctx.quadraticCurveTo(-74, -106 + windSway * 0.5, -100, -56 + windSway * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#17162e';
  ctx.beginPath();
  ctx.moveTo(40, -156);
  ctx.lineTo(22, -86);
  ctx.quadraticCurveTo(64, -72, 86, -54 + windSway * 0.6);
  ctx.quadraticCurveTo(70, -112, 52, -172);
  ctx.closePath(); ctx.fill();

  // ---- torso / haori ----
  const coatG = ctx.createLinearGradient(-70, -270, 70, -150);
  coatG.addColorStop(0, '#2d2c4b');
  coatG.addColorStop(0.45, '#181830');
  coatG.addColorStop(1, '#0d0c1d');
  ctx.fillStyle = coatG;
  ctx.beginPath();
  ctx.moveTo(-64, -258);
  ctx.quadraticCurveTo(-44, -280, -10, -274);
  ctx.lineTo(14, -274);
  ctx.quadraticCurveTo(50, -280, 66, -254);
  ctx.quadraticCurveTo(58, -208, 46, -160);
  ctx.lineTo(12, -144);
  ctx.lineTo(-16, -144);
  ctx.lineTo(-50, -164);
  ctx.quadraticCurveTo(-62, -212, -64, -258);
  ctx.closePath();
  ctx.fill();

  // Coat red lining flash at left hip
  ctx.fillStyle = '#b9303a';
  ctx.beginPath();
  ctx.moveTo(-48, -172);
  ctx.quadraticCurveTo(-62, -132, -74, -104);
  ctx.quadraticCurveTo(-54, -122, -38, -150);
  ctx.closePath(); ctx.fill();

  // Back crest: cream disc with crimson slash
  ctx.fillStyle = 'rgba(247,232,206,0.92)';
  ctx.beginPath(); ctx.arc(0, -214, 21, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b52e35';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, -198);
  ctx.quadraticCurveTo(-2, -214, 26, -230);
  ctx.stroke();
  ctx.fillStyle = '#b52e35';
  ctx.beginPath(); ctx.arc(6, -220, 5, 0, TAU); ctx.fill();

  // coat pleats & rim light
  ctx.strokeStyle = 'rgba(124,122,186,0.25)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-30, -170); ctx.lineTo(-36, -238);
  ctx.moveTo(30, -170); ctx.lineTo(36, -238);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,150,106,0.72)';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-62, -254); ctx.quadraticCurveTo(-66, -212, -50, -165);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,170,120,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-44, -270); ctx.quadraticCurveTo(-56, -260, -58, -246);
  ctx.stroke();

  // ---- left arm resting on scabbard ----
  ctx.strokeStyle = '#15142a';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-56, -248);
  ctx.quadraticCurveTo(-86, -212, -74, -176);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,142,102,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-67, -242); ctx.quadraticCurveTo(-92, -208, -80, -178);
  ctx.stroke();
  // scabbard
  ctx.strokeStyle = '#0a0914';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-90, -166);
  ctx.quadraticCurveTo(-128, -122, -172, -116);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,160,110,0.45)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-92, -169); ctx.quadraticCurveTo(-132, -129, -172, -121);
  ctx.stroke();
  // hand
  ctx.fillStyle = '#c68a62';
  ctx.beginPath(); ctx.arc(-75, -172, 9.5, 0, TAU); ctx.fill();

  // ---- right arm + katana ----
  // upper arm
  ctx.strokeStyle = '#17162e';
  ctx.lineWidth = 27;
  ctx.beginPath();
  ctx.moveTo(58, -246);
  ctx.quadraticCurveTo(92, -224, 96, -186);
  ctx.stroke();
  // sleeve highlight
  ctx.strokeStyle = 'rgba(110,108,178,0.36)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(67, -252); ctx.quadraticCurveTo(94, -230, 102, -196);
  ctx.stroke();
  // hand
  ctx.fillStyle = '#d19469';
  ctx.beginPath(); ctx.arc(98, -178, 10.5, 0, TAU); ctx.fill();

  // katana (from hand down-right, catching the last light)
  const swordG = ctx.createLinearGradient(96, -180, 236, -118);
  swordG.addColorStop(0, '#f8fbff');
  swordG.addColorStop(0.45, '#bfe8ff');
  swordG.addColorStop(0.8, '#ffffff');
  swordG.addColorStop(1, '#ffe6c4');
  // glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(160,220,255,0.32)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(112, -168);
  ctx.quadraticCurveTo(172, -150, 240, -112);
  ctx.stroke();
  ctx.restore();
  // blade
  ctx.strokeStyle = swordG;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(112, -170);
  ctx.quadraticCurveTo(176, -152, 242, -112);
  ctx.stroke();
  // blade highlight edge
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(114, -172);
  ctx.quadraticCurveTo(176, -155, 240, -115);
  ctx.stroke();
  // glint
  const glint = (t * 0.55) % 1;
  const gx = lerp(128, 230, glint), gy = lerp(-164, -119, glint);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 18);
  gg.addColorStop(0, 'rgba(255,255,255,0.95)');
  gg.addColorStop(0.3, 'rgba(170,230,255,0.5)');
  gg.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(gx - 20, gy - 20, 40, 40);
  ctx.restore();
  // guard + hilt
  ctx.fillStyle = '#d9b25e';
  ctx.beginPath(); ctx.arc(108, -173, 8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8b2430';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#8b2430';
  ctx.beginPath(); ctx.moveTo(102, -177); ctx.lineTo(82, -187); ctx.stroke();
  ctx.strokeStyle = '#e7bd69';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const k = i / 4;
    ctx.beginPath();
    ctx.moveTo(lerp(100, 84, k), lerp(-178, -186, k));
    ctx.lineTo(lerp(102, 86, k), lerp(-172, -180, k));
    ctx.stroke();
  }

  // ---- head + kasa (straw hat) ----
  // neck
  ctx.fillStyle = '#b77d5a';
  ctx.fillRect(-9, -282, 18, 16);
  // kasa shadow under brim
  ctx.fillStyle = '#35251f';
  ctx.beginPath();
  ctx.ellipse(0, -286, 92, 25, -0.03, 0, TAU);
  ctx.fill();
  // hat body (conical from behind)
  const hatG = ctx.createLinearGradient(-86, -282, 86, -344);
  hatG.addColorStop(0, '#f4c37b');
  hatG.addColorStop(0.35, '#dea35e');
  hatG.addColorStop(0.72, '#b27442');
  hatG.addColorStop(1, '#7f4e35');
  ctx.fillStyle = hatG;
  ctx.beginPath();
  ctx.moveTo(-94, -286);
  ctx.quadraticCurveTo(-52, -308, -4, -346);
  ctx.quadraticCurveTo(52, -306, 94, -288);
  ctx.quadraticCurveTo(48, -266, 0, -263);
  ctx.quadraticCurveTo(-50, -264, -94, -286);
  ctx.closePath();
  ctx.fill();
  // woven rings
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-94, -286);
  ctx.quadraticCurveTo(-52, -308, -4, -346);
  ctx.quadraticCurveTo(52, -306, 94, -288);
  ctx.quadraticCurveTo(48, -266, 0, -263);
  ctx.quadraticCurveTo(-50, -264, -94, -286);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(84,46,30,0.42)';
  ctx.lineWidth = 1.8;
  for (let i = 1; i <= 6; i++) {
    const u = i / 7;
    ctx.beginPath();
    ctx.ellipse(0, -346 + u * 84, 22 + u * 84, 6 + u * 26, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
  }
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-4 + i * 2.5, -344);
    ctx.quadraticCurveTo(i * 13, -306, i * 18, -262);
    ctx.stroke();
  }
  ctx.restore();
  // red cord band
  ctx.strokeStyle = '#b63238';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-86, -290);
  ctx.quadraticCurveTo(-42, -304, -4, -320);
  ctx.quadraticCurveTo(42, -302, 86, -291);
  ctx.stroke();
  // rim light on hat
  ctx.strokeStyle = 'rgba(255,232,176,0.95)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-92, -287);
  ctx.quadraticCurveTo(-52, -310, -5, -345);
  ctx.stroke();
  // rim edge
  ctx.strokeStyle = 'rgba(255,170,112,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-92, -285);
  ctx.quadraticCurveTo(-50, -263, 0, -262);
  ctx.stroke();
  // hat ties trailing in wind
  ctx.strokeStyle = '#d63b3c';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-66, -276);
  ctx.quadraticCurveTo(-110, -258 + flutter * 10, -150, -266 + flutter2 * 16);
  ctx.stroke();

  ctx.restore();
}

/** Foreground particles: drifting leaves, petals and embers. */
function drawTitleParticles(ctx, w, h, t, mobile) {
  const rng = mulberry32(88012);
  for (let i = 0; i < 36; i++) {
    const speed = 0.035 + rng() * 0.11;
    const size = (1.6 + rng() * 4.2) * (mobile ? 0.8 : 1);
    const phase = rng() * 100;
    const x = w + 60 - ((t * speed * w + rng() * w * 1.25) % (w + 140));
    const yBase = rng() * h;
    const y = yBase + Math.sin(t * (0.4 + rng() * 0.7) + phase) * (18 + rng() * 34);
    const kind = rng();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (0.5 + rng()) + phase);
    if (kind < 0.55) {
      // leaf / petal
      ctx.fillStyle = kind < 0.25 ? 'rgba(255,196,140,0.55)' : kind < 0.4 ? 'rgba(240,110,96,0.5)' : 'rgba(90,190,160,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 1.7, size * 0.62, 0, 0, TAU);
      ctx.fill();
    } else {
      // ember
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,200,120,${0.35 + 0.35 * Math.sin(t * 3 + phase)})`;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.55, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // fireflies near the houses
  for (let i = 0; i < 16; i++) {
    const bx = (0.28 + rng() * 0.7) * w;
    const by = h * (0.58 + rng() * 0.3);
    const fx = bx + Math.sin(t * (0.3 + rng() * 0.4) + i) * 40;
    const fy = by + Math.cos(t * (0.4 + rng() * 0.3) + i * 2) * 22;
    const a = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1.2 + rng()) + i));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 9);
    g.addColorStop(0, `rgba(255,230,150,${a})`);
    g.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 10, fy - 10, 20, 20);
    ctx.restore();
  }
}

export function drawTitleScene(ctx, w, h, t) {
  const mobile = w < 760;
  const k = mobile ? w / 430 : h / 900;
  const kx = mobile ? w / 430 : h / 900;
  const hz = mobile ? h * 0.585 : h * 0.705;
  const ky = mobile ? clamp((h - hz) / 265, 0.9, 1.55) : h / 900;

  const sunX = mobile ? w * 0.55 : w * 0.705;
  const sunY = mobile ? h * 0.43 : h * 0.455;
  const sunR = mobile ? w * 0.345 : Math.min(w * 0.19, h * 0.245);

  ctx.save();
  drawSky(ctx, w, h, t, mobile);

  // Thin painted clouds
  const c1 = mobile ? 0.12 : 0.25;
  drawCloud(ctx, w * (mobile ? 0.2 : 0.3) + Math.sin(t * 0.05) * 12, h * (mobile ? 0.3 : 0.27), (mobile ? 0.55 : 0.85), '#6b3a70', 0.45);
  drawCloud(ctx, w * 0.64 + Math.cos(t * 0.04) * 18, h * (mobile ? 0.36 : 0.33), mobile ? 0.5 : 0.7, '#b15472', 0.42);
  drawCloud(ctx, w * 0.84, h * 0.545, mobile ? 0.55 : 0.95, '#ffb07a', 0.5);
  drawCloud(ctx, w * 0.36, h * 0.565, mobile ? 0.5 : 0.8, '#ec8068', 0.45);
  drawCloud(ctx, w * 0.52, h * (mobile ? 0.57 : 0.61), mobile ? 0.7 : 1.05, '#ffc48c', 0.35);

  drawSun(ctx, sunX, sunY, sunR, t, mobile);

  // Birds
  ctx.strokeStyle = 'rgba(22,13,36,0.75)';
  ctx.lineWidth = mobile ? 1.4 : 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = w * (mobile ? 0.14 : 0.4) + i * 25 * k + Math.sin(t * 0.2 + i) * 8;
    const by = h * (mobile ? 0.48 : 0.29) - (i % 3) * 14 * k + Math.cos(t * 0.3 + i * 2) * 4;
    const s = (5 + (i % 2) * 2.5) * k;
    const flap = Math.sin(t * 4.2 + i * 1.7) * 2.4 * k;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - flap * 0.3);
    ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.55 - flap, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.55 - flap, bx + s, by - flap * 0.3);
    ctx.stroke();
  }

  drawHills(ctx, w, h, hz, kx, ky, mobile);

  // Cristo on the peak
  const cristoX = mobile ? w * 0.19 : w * 0.595;
  const cristoBase = hz - 106 * ky;
  drawCristo(ctx, cristoX, cristoBase, (mobile ? 0.62 : 0.98) * k);

  // Power lines behind the favela
  drawPowerLines(ctx, w, h, hz, kx, ky, mobile);

  // FAR favela
  drawFavelaLayer(ctx, w, h, hz, kx, ky, t, {
    seed: 1107,
    count: mobile ? 10 : 13,
    x0: mobile ? 0.0 : 0.16, x1: 1.04,
    baseMin: 14, baseMax: 58, slope: 20,
    wMin: 30, wMax: 62, hMin: 22, hMax: 64,
    winW: 3.2, winH: 4.4, roof: 4,
    colors: ['#76406a', '#86486a', '#6a3b6a', '#96526b', '#5f3c72', '#8a4a60'],
    tankColors: ['#4d4a7c', '#6a558e', '#3b4c76'],
    litMin: 0.28, litMax: 0.5, rimAlpha: 0.2, detail: false,
  });

  // MID favela
  drawFavelaLayer(ctx, w, h, hz, kx, ky, t, {
    seed: 2207,
    count: mobile ? 9 : 11,
    x0: mobile ? -0.04 : 0.04, x1: 1.06,
    baseMin: 52, baseMax: 130, slope: -16,
    wMin: 46, wMax: 96, hMin: 44, hMax: 104,
    winW: 4.4, winH: 5.6, roof: 5,
    colors: ['#a44d52', '#bd6248', '#8a4652', '#3f5a78', '#437172', '#b57a50', '#8e526f'],
    tankColors: ['#3a6e9c', '#c7b28e', '#3b3f58', '#7a4f45'],
    litMin: 0.34, litMax: 0.56, rimAlpha: 0.28, detail: false,
  });

  // Wires + festive lights between mid houses
  ctx.strokeStyle = 'rgba(15,9,28,0.8)';
  ctx.lineWidth = 1.8 * kx;
  ctx.beginPath();
  ctx.moveTo(0, hz + 76 * ky);
  ctx.quadraticCurveTo(w * 0.3, hz + 110 * ky, w * 0.56, hz + 72 * ky);
  ctx.quadraticCurveTo(w * 0.8, hz + 40 * ky, w, hz + 86 * ky);
  ctx.stroke();
  drawStringLights(ctx, 0.02 * w, hz + 74 * ky, w * 0.55, hz + 78 * ky, 34 * ky, 12, ['#ffd27a', '#ff8d6b', '#7fe3d4'], t, kx);

  // NEAR favela
  drawFavelaLayer(ctx, w, h, hz, kx, ky, t, {
    seed: 3307,
    count: mobile ? 8 : 9,
    x0: mobile ? -0.08 : -0.05, x1: 1.08,
    baseMin: 150, baseMax: 236, slope: 8,
    wMin: 74, wMax: 148, hMin: 62, hMax: 142,
    winW: 6.2, winH: 7.8, roof: 6,
    colors: ['#59304a', '#7a3c40', '#403a60', '#2f5960', '#8a553f', '#643552', '#4b3a68', '#3f4c66'],
    tankColors: ['#2e5f80', '#8d7c69', '#33344c'],
    litMin: 0.38, litMax: 0.62, rimAlpha: 0.36, detail: true,
  });

  // Foreground rooftop ledge + silhouettes.
  const ledgeY = mobile ? h * 0.925 : h * 0.918;
  const roofG = ctx.createLinearGradient(0, ledgeY, 0, h);
  roofG.addColorStop(0, '#231931');
  roofG.addColorStop(0.25, '#130f22');
  roofG.addColorStop(1, '#090812');
  ctx.fillStyle = roofG;
  ctx.beginPath();
  ctx.moveTo(0, ledgeY + 14 * ky);
  ctx.lineTo(w * 0.5, ledgeY + 4 * ky);
  ctx.lineTo(w, ledgeY - 10 * ky);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // warm rim on ledge
  const ledgeGrad = ctx.createLinearGradient(w * 0.45, 0, w, 0);
  ledgeGrad.addColorStop(0, 'rgba(255,150,104,0)');
  ledgeGrad.addColorStop(0.5, 'rgba(255,160,110,0.55)');
  ledgeGrad.addColorStop(1, 'rgba(255,190,130,0.75)');
  ctx.strokeStyle = ledgeGrad;
  ctx.lineWidth = 2.6 * kx;
  ctx.beginPath();
  ctx.moveTo(w * 0.38, ledgeY + 6 * ky);
  ctx.lineTo(w * 0.5, ledgeY + 4 * ky);
  ctx.lineTo(w, ledgeY - 10 * ky);
  ctx.stroke();
  // ledge brick seams
  ctx.strokeStyle = 'rgba(255,150,110,0.08)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const yy = ledgeY + 22 * ky + i * 16 * ky;
    ctx.beginPath(); ctx.moveTo(w * 0.08, yy + 6); ctx.lineTo(w * 0.92, yy - 4); ctx.stroke();
  }
  // antenna silhouette on the left foreground
  ctx.strokeStyle = '#0c0918';
  ctx.lineWidth = 3 * kx;
  ctx.beginPath();
  ctx.moveTo(w * 0.115, ledgeY + 20 * ky);
  ctx.lineTo(w * 0.115, ledgeY - 120 * ky);
  ctx.moveTo(w * 0.07, ledgeY - 94 * ky); ctx.lineTo(w * 0.16, ledgeY - 100 * ky);
  ctx.moveTo(w * 0.08, ledgeY - 76 * ky); ctx.lineTo(w * 0.15, ledgeY - 81 * ky);
  ctx.moveTo(w * 0.09, ledgeY - 58 * ky); ctx.lineTo(w * 0.14, ledgeY - 62 * ky);
  ctx.stroke();

  // Palms framing the scene
  drawPalm(ctx, mobile ? w * 0.06 : w * 0.605, ledgeY + 26 * ky, (mobile ? 0.62 : 0.95) * kx, t);
  if (!mobile) drawPalm(ctx, w * 0.965, ledgeY + 18 * ky, 1.08 * kx, t + 0.6);

  // The Fantasma
  const heroS = mobile ? 0.7 * clamp(kx, 0.8, 1.15) : 0.96 * clamp(k, 0.8, 1.25);
  const heroX = mobile ? w * 0.69 : w * 0.745;
  const heroBase = mobile ? h * 0.955 : h * 0.936;
  drawHero(ctx, heroX, heroBase, heroS, t);

  drawTitleParticles(ctx, w, h, t, mobile);

  // Bottom and side cinematic shade to seat the UI.
  const shadeG = ctx.createLinearGradient(0, h * 0.72, 0, h);
  shadeG.addColorStop(0, 'rgba(8,6,18,0)');
  shadeG.addColorStop(1, 'rgba(8,6,18,0.55)');
  ctx.fillStyle = shadeG;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  ctx.restore();
}
