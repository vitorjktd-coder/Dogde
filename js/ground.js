// Bakes the entire favela ground into one big painterly canvas: cobbles, mosaics, puddles, light pools.
import { TAU, clamp, lerp, mulberry32, rr, rgba } from './utils.js';
import { W, H, WALK_RECTS, PLAZAS, ROAD_RECTS } from './world-data.js';

export const GROUND_SCALE = 1.25;

function addRR(c, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

function unionPath(c, rects, pad, radius) {
  c.beginPath();
  for (const r of rects) addRR(c, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, radius + pad);
}

function inRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function drawPuddle(c, x, y, rx, ry, rot = -0.08) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const g = c.createRadialGradient(-rx * 0.2, -ry * 0.25, 1, 0, 0, rx);
  g.addColorStop(0, 'rgba(160,225,225,0.32)');
  g.addColorStop(0.48, 'rgba(82,145,160,0.27)');
  g.addColorStop(1, 'rgba(28,54,72,0.32)');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
  // sunset reflection streak
  const rg = c.createLinearGradient(-rx * 0.7, 0, rx * 0.6, 0);
  rg.addColorStop(0, 'rgba(255,150,105,0)');
  rg.addColorStop(0.5, 'rgba(255,176,110,0.34)');
  rg.addColorStop(1, 'rgba(255,150,105,0)');
  c.fillStyle = rg;
  c.beginPath(); c.ellipse(0, -ry * 0.22, rx * 0.62, ry * 0.2, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(235,250,250,0.2)';
  c.lineWidth = 1.3;
  c.beginPath(); c.ellipse(0, 0, rx - 1.5, ry - 1.5, 0, 0.15, Math.PI * 0.95); c.stroke();
  // ripple
  c.strokeStyle = 'rgba(235,250,250,0.16)';
  c.lineWidth = 1;
  c.beginPath(); c.ellipse(rx * 0.15, ry * 0.1, rx * 0.3, ry * 0.34, 0, 0, TAU); c.stroke();
  c.restore();
}

function drawLeaf(c, x, y, size, rot, color) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(0, 0, size * 1.8, size * 0.7, 0, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(20,14,20,0.25)';
  c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(-size * 1.4, 0); c.lineTo(size * 1.4, 0); c.stroke();
  c.restore();
}

function waveBand(c, x0, x1, y, amp, wavelength, phase) {
  c.beginPath();
  for (let x = x0; x <= x1; x += 9) {
    const yy = y + Math.sin((x - phase) / wavelength * TAU) * amp;
    if (x === x0) c.moveTo(x, yy); else c.lineTo(x, yy);
  }
}

function floorStart(c, p, rng) {
  const g = c.createLinearGradient(0, p.y, 0, p.y + p.h);
  g.addColorStop(0, '#76604f');
  g.addColorStop(0.55, '#6a5548');
  g.addColorStop(1, '#59473f');
  c.fillStyle = g;
  c.fillRect(p.x, p.y, p.w, p.h);
  // terracotta checker
  const ts = 68;
  for (let row = 0; row * ts < p.h; row++) {
    for (let col = 0; col * ts < p.w + ts; col++) {
      const tx = p.x + col * ts - (row % 2) * ts * 0.5, ty = p.y + row * ts;
      c.fillStyle = (row + col) % 2 ? 'rgba(255,214,160,0.055)' : 'rgba(20,12,20,0.075)';
      rr(c, tx + 2, ty + 2, ts - 4, ts - 4, 5); c.fill();
      c.strokeStyle = 'rgba(20,14,20,0.13)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + ts, ty); c.stroke();
    }
  }
  // welcome ring at the spawn
  const cx = 502, cy = 1812;
  c.strokeStyle = 'rgba(242,176,90,0.34)'; c.lineWidth = 4;
  c.beginPath(); c.arc(cx, cy, 98, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(244,226,190,0.22)'; c.lineWidth = 2;
  c.setLineDash([10, 10]);
  c.beginPath(); c.arc(cx, cy, 112, 0, TAU); c.stroke();
  c.setLineDash([]);
  // sun compass inside the ring
  c.strokeStyle = 'rgba(244,226,190,0.14)'; c.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50); c.lineTo(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94); c.stroke();
  }
  c.fillStyle = 'rgba(242,176,90,0.12)';
  c.beginPath(); c.arc(cx, cy, 46, 0, TAU); c.fill();

  // wind arrow pointing to the road
  const ax = 520, ay = 1676;
  c.save();
  c.translate(ax, ay);
  c.fillStyle = 'rgba(242,176,90,0.5)';
  c.strokeStyle = 'rgba(255,232,190,0.3)'; c.lineWidth = 1.5;
  for (let k = 0; k < 2; k++) {
    c.beginPath();
    c.moveTo(0, -30 - k * 15);
    c.lineTo(20, -6 - k * 15);
    c.lineTo(7, -6 - k * 15);
    c.lineTo(7, 14 - k * 15);
    c.lineTo(-7, 14 - k * 15);
    c.lineTo(-7, -6 - k * 15);
    c.lineTo(-20, -6 - k * 15);
    c.closePath();
    c.globalAlpha = k === 0 ? 0.7 : 0.34;
    c.fill(); c.stroke();
  }
  c.restore();
  // floor lettering
  c.save();
  c.translate(520, 1706);
  c.rotate(-0.015);
  c.font = '17px "Permanent Marker", cursive';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(255,230,184,0.46)';
  c.fillText('SIGA O VENTO', 0, 0);
  c.restore();
  c.save();
  c.translate(520, 1902);
  c.font = '31px "Permanent Marker", cursive';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(255,227,184,0.36)';
  c.fillText('MORRO DA ESPERANÇA', 0, 0);
  c.fillStyle = 'rgba(20,12,22,0.35)';
  c.fillText('MORRO DA ESPERANÇA', 1.5, 1.5);
  c.restore();
}

function floorSamba(c, p, rng) {
  const g = c.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
  g.addColorStop(0, '#6d564c');
  g.addColorStop(0.5, '#735b4e');
  g.addColorStop(1, '#5d4a44');
  c.fillStyle = g;
  c.fillRect(p.x, p.y, p.w, p.h);
  // paving grid
  const ts = 56;
  for (let row = 0; row * ts < p.h + ts; row++) {
    for (let col = 0; col * ts < p.w + ts; col++) {
      const tx = p.x + col * ts, ty = p.y + row * ts;
      c.fillStyle = (row + col) % 2 ? 'rgba(255,220,170,0.04)' : 'rgba(18,12,20,0.06)';
      c.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
      c.strokeStyle = 'rgba(20,14,22,0.12)'; c.lineWidth = 1;
      c.strokeRect(tx + 0.5, ty + 0.5, ts, ts);
    }
  }

  // big painted dance floor (roda de samba)
  const cx = 482, cy = 1042;
  c.save();
  c.translate(cx, cy);
  // outer drop shadow
  c.fillStyle = 'rgba(8,6,14,0.35)';
  c.beginPath(); c.arc(2, 4, 132, 0, TAU); c.fill();
  // concentric mosaic rings
  const rings = [
    [132, '#c84b3e'], [124, '#f0d8ae'], [114, '#2a8184'], [106, '#246a71'],
  ];
  for (const [r, col] of rings) {
    c.fillStyle = col;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  }
  // radial wedges in outer blue ring
  c.save();
  c.beginPath(); c.arc(0, 0, 104, 0, TAU); c.clip();
  for (let i = 0; i < 24; i++) {
    c.fillStyle = i % 2 ? 'rgba(242,176,90,0.62)' : 'rgba(16,28,42,0.34)';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 104, (i / 24) * TAU, ((i + 1) / 24) * TAU);
    c.closePath();
    c.fill();
  }
  c.restore();
  // inner medallion
  c.fillStyle = '#e9cf9f';
  c.beginPath(); c.arc(0, 0, 58, 0, TAU); c.fill();
  c.fillStyle = '#c84b3e';
  c.beginPath(); c.arc(0, 0, 52, 0, TAU); c.fill();
  c.fillStyle = '#2a8184';
  c.beginPath(); c.arc(0, 0, 36, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(242,176,90,0.9)'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, 61, 0, TAU); c.stroke();
  // sun rays in medallion
  c.strokeStyle = 'rgba(255,224,166,0.55)'; c.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    c.beginPath(); c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * 33, Math.sin(a) * 33); c.stroke();
  }
  c.fillStyle = '#f2b05a';
  c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill();
  // tile studs around cream ring
  for (let i = 0; i < 28; i++) {
    const a = i * TAU / 28;
    c.fillStyle = i % 2 ? '#2a8184' : '#c84b3e';
    c.beginPath(); c.arc(Math.cos(a) * 119, Math.sin(a) * 119, 3.1, 0, TAU); c.fill();
  }
  // worn patches
  c.fillStyle = 'rgba(20,14,18,0.18)';
  c.beginPath(); c.ellipse(-60, 50, 55, 22, 0.5, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,225,180,0.08)';
  c.beginPath(); c.ellipse(40, -64, 44, 18, -0.4, 0, TAU); c.fill();
  c.restore();

  // small painted musical notes around
  c.save();
  c.translate(698, 1092); c.rotate(0.15);
  c.fillStyle = 'rgba(242,176,90,0.34)'; c.font = '34px "Permanent Marker", cursive';
  c.fillText('♪', 0, 0);
  c.translate(-530, 24); c.rotate(-0.35);
  c.fillStyle = 'rgba(240,216,174,0.3)'; c.font = '28px "Permanent Marker", cursive';
  c.fillText('♫', 0, 0);
  c.restore();

  c.save();
  c.translate(p.x + p.w / 2, p.y + p.h - 32);
  c.font = '33px "Permanent Marker", cursive';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(255,229,188,0.36)';
  c.fillText('BECO DO SAMBA', 0, 0);
  c.restore();
}

function floorDende(c, p, rng) {
  const g = c.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
  g.addColorStop(0, '#8b6f58');
  g.addColorStop(0.5, '#997b61');
  g.addColorStop(1, '#7c6352');
  c.fillStyle = g;
  c.fillRect(p.x, p.y, p.w, p.h);
  // Copacabana-style wave mosaic
  c.save();
  for (let i = -1; i < 18; i++) {
    const y = p.y + 8 + i * 31;
    const amp = 11;
    const wl = 190;
    const ph = (i % 2) * 60;
    // dark band
    c.strokeStyle = 'rgba(35,37,52,0.66)';
    c.lineWidth = 12;
    c.lineCap = 'round';
    waveBand(c, p.x - 20, p.x + p.w + 20, y, amp, wl, ph + p.x * 0.15);
    c.stroke();
    // thin light edge
    c.strokeStyle = 'rgba(247,230,200,0.46)';
    c.lineWidth = 3.5;
    waveBand(c, p.x - 20, p.x + p.w + 20, y + 9.5, amp, wl, ph + p.x * 0.15 + 10);
    c.stroke();
    // accent terracotta dotted band
    c.strokeStyle = 'rgba(196,104,72,0.36)';
    c.lineWidth = 4;
    waveBand(c, p.x - 20, p.x + p.w + 20, y + 22, amp * 0.8, wl, ph + p.x * 0.15 + 120);
    c.stroke();
  }
  c.restore();
  // promote the mosaic tiles: tiny 1px speckle
  for (let i = 0; i < 280; i++) {
    c.fillStyle = rng() > 0.5 ? 'rgba(255,235,200,0.1)' : 'rgba(18,18,28,0.12)';
    c.fillRect(p.x + rng() * p.w, p.y + rng() * p.h, 2.2, 2.2);
  }
  // dance ring of capoeira
  const cx = 1368, cy = 952;
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = 'rgba(247,230,200,0.34)'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, 148, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(44,145,140,0.56)'; c.lineWidth = 7; c.setLineDash([22, 12]);
  c.beginPath(); c.arc(0, 0, 138, 0, TAU); c.stroke();
  c.setLineDash([]);
  c.fillStyle = 'rgba(44,145,140,0.2)';
  c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
  c.restore();

  c.save();
  c.translate(p.x + p.w / 2, p.y + p.h - 30);
  c.font = '33px "Permanent Marker", cursive';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(255,232,196,0.4)';
  c.fillText('LADEIRA DO DENDÊ', 0, 0);
  c.restore();
}

function floorFeira(c, p, rng) {
  const g = c.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
  g.addColorStop(0, '#7d5a49'); g.addColorStop(0.5, '#8a634e'); g.addColorStop(1, '#6f5145');
  c.fillStyle = g;
  c.fillRect(p.x, p.y, p.w, p.h);
  // lively checkered tiles
  const ts = 62;
  const cols = ['rgba(228,186,134,0.42)', 'rgba(196,96,72,0.34)', 'rgba(242,214,172,0.34)', 'rgba(46,135,132,0.26)'];
  for (let row = 0; row * ts < p.h + ts; row++) {
    for (let col = 0; col * ts < p.w + ts; col++) {
      const tx = p.x + col * ts, ty = p.y + row * ts;
      // mostly cream/terracotta with occasional teal accent
      const pickN = (row * 7 + col * 3 + (row * col) % 5) % 9;
      const colIdx = pickN === 2 || pickN === 6 ? 3 : pickN % 2 === 0 ? 0 : pickN % 3 === 0 ? 1 : 2;
      c.fillStyle = cols[colIdx];
      rr(c, tx + 2, ty + 2, ts - 4, ts - 4, 6); c.fill();
      c.strokeStyle = 'rgba(22,14,20,0.22)'; c.lineWidth = 1.2;
      c.strokeRect(tx + 0.5, ty + 0.5, ts, ts);
      // small diamond inlay
      c.fillStyle = 'rgba(255,225,180,0.1)';
      c.beginPath();
      c.moveTo(tx + ts / 2, ty + ts * 0.36); c.lineTo(tx + ts * 0.64, ty + ts / 2);
      c.lineTo(tx + ts / 2, ty + ts * 0.64); c.lineTo(tx + ts * 0.36, ty + ts / 2); c.closePath(); c.fill();
    }
  }
  // painted compass star in the center
  const cx = 2312, cy = 1004;
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(20,20,34,0.22)';
  c.beginPath(); c.arc(0, 4, 128, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(242,176,90,0.48)'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, 0, 124, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(247,230,200,0.32)'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 112, 0, TAU); c.stroke();
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    const long = i % 2 === 0;
    const r0 = 26, r1 = long ? 108 : 66;
    c.fillStyle = i % 4 === 0 ? 'rgba(242,176,90,0.5)' : 'rgba(247,230,200,0.3)';
    c.beginPath();
    c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    c.lineTo(Math.cos(a + 0.2) * r0, Math.sin(a + 0.2) * r0);
    c.lineTo(Math.cos(a - 0.2) * r0, Math.sin(a - 0.2) * r0);
    c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(196,84,64,0.72)';
  c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,225,170,0.66)';
  c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill();
  c.restore();

  c.save();
  c.translate(p.x + p.w / 2, p.y + p.h - 28);
  c.font = '32px "Permanent Marker", cursive';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(255,232,198,0.38)';
  c.fillText('FEIRA DA RESISTÊNCIA', 0, 0);
  c.restore();
}

function floorLargo(c, p, rng) {
  const g = c.createLinearGradient(0, p.y, 0, p.y + p.h);
  g.addColorStop(0, '#b8a78e');
  g.addColorStop(0.55, '#a79780');
  g.addColorStop(1, '#8e8170');
  c.fillStyle = g;
  c.fillRect(p.x, p.y, p.w, p.h);
  // grand Copacabana wave pavement
  c.save();
  for (let i = -1; i < 12; i++) {
    const y = p.y + 4 + i * 39;
    const wl = 230;
    const amp = 14;
    const ph = (i % 2) * 75;
    c.strokeStyle = 'rgba(47,47,64,0.72)';
    c.lineWidth = 15;
    c.lineCap = 'round';
    waveBand(c, p.x - 30, p.x + p.w + 30, y, amp, wl, ph + p.x * 0.1);
    c.stroke();
    c.strokeStyle = 'rgba(252,240,216,0.62)';
    c.lineWidth = 4;
    waveBand(c, p.x - 30, p.x + p.w + 30, y + 12, amp, wl, ph + p.x * 0.1 + 14);
    c.stroke();
  }
  c.restore();

  // boss arena emblem
  const cx = 1420, cy = 424;
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(28,26,42,0.24)';
  c.beginPath(); c.arc(3, 5, 164, 0, TAU); c.fill();
  c.fillStyle = 'rgba(28,26,42,0.46)';
  c.beginPath(); c.arc(0, 0, 162, 0, TAU); c.fill();
  c.fillStyle = 'rgba(196,176,144,0.5)';
  c.beginPath(); c.arc(0, 0, 154, 0, TAU); c.fill();
  c.strokeStyle = '#edc37a'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, 0, 158, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(243,224,190,0.55)'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 146, 0, TAU); c.stroke();
  // 12-point sun/compass
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    const long = i % 2 === 0;
    const r1 = long ? 140 : 86;
    const col = i % 4 === 0 ? 'rgba(229,88,68,0.85)' : 'rgba(42,130,128,0.8)';
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    c.lineTo(Math.cos(a + 0.11) * 52, Math.sin(a + 0.11) * 52);
    c.lineTo(Math.cos(a - 0.11) * 52, Math.sin(a - 0.11) * 52);
    c.closePath(); c.fill();
  }
  c.fillStyle = '#e3b968';
  c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.fill();
  c.fillStyle = '#1f1d2e';
  c.beginPath(); c.arc(0, 0, 47, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(243,210,150,0.8)'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, 33, 0, TAU); c.stroke();
  c.fillStyle = '#e3b968';
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    c.beginPath(); c.arc(Math.cos(a) * 33, Math.sin(a) * 33, 5, 0, TAU); c.fill();
  }
  c.fillStyle = '#c8493c';
  c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill();
  c.restore();

  c.save();
  c.translate(p.x + p.w / 2, p.y + p.h - 22);
  c.font = '27px "Permanent Marker", cursive';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(34,28,42,0.5)';
  c.fillText('LARGO DO CRISTO', 0, 0);
  c.restore();
}

function drawPalmLeafPlant(c, x, y, s, rng) {
  const cols = ['#2f6e50', '#3d875d', '#255c4a', '#4a9560'];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.42 + (rng() - 0.5) * 0.2;
    const len = (22 + rng() * 20) * s;
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    const nx = -Math.sin(a) * (5 + rng() * 4) * s, ny = Math.cos(a) * (5 + rng() * 4) * s;
    c.fillStyle = cols[Math.floor(rng() * cols.length)];
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + nx, y + Math.sin(a) * len * 0.5 + ny, ex, ey);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 - nx, y + Math.sin(a) * len * 0.5 - ny, x, y);
    c.fill();
    c.strokeStyle = 'rgba(160,220,170,0.2)'; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
  }
}

function drawBush(c, x, y, s, rng) {
  const greens = ['#1e463b', '#28584a', '#316552', '#1a3d37', '#3b7253'];
  for (let i = 0; i < 7; i++) {
    c.fillStyle = greens[Math.floor(rng() * greens.length)];
    c.beginPath();
    c.ellipse(x + (rng() - 0.5) * 26 * s, y + (rng() - 0.5) * 16 * s, (7 + rng() * 9) * s, (5 + rng() * 7) * s, rng() * 3, 0, TAU);
    c.fill();
  }
  // rim light
  c.fillStyle = 'rgba(255,170,110,0.16)';
  c.beginPath(); c.ellipse(x + 8 * s, y - 6 * s, 6 * s, 3 * s, 0, 0, TAU); c.fill();
}

export function bakeGround(world) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * GROUND_SCALE);
  cv.height = Math.ceil(H * GROUND_SCALE);
  const c = cv.getContext('2d');
  c.scale(GROUND_SCALE, GROUND_SCALE);
  const rng = mulberry32(56789);

  // ---------------- dark earth base ----------------
  c.fillStyle = '#131b20';
  c.fillRect(0, 0, W, H);
  const blotches = ['#182729', '#1c2a24', '#191f2b', '#24202a', '#182d2c', '#25211d', '#12171d'];
  for (let i = 0; i < 90; i++) {
    c.globalAlpha = 0.45 + rng() * 0.3;
    c.fillStyle = blotches[Math.floor(rng() * blotches.length)];
    c.beginPath();
    c.ellipse(rng() * W, rng() * H, 110 + rng() * 240, 70 + rng() * 160, rng() * 3, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  // fine earth speckle
  for (let i = 0; i < 5200; i++) {
    const x = rng() * W, y = rng() * H;
    c.fillStyle = rng() > 0.5 ? 'rgba(255,225,190,0.035)' : 'rgba(0,0,0,0.12)';
    c.fillRect(x, y, 1 + rng() * 2.4, 1 + rng() * 2);
  }

  // ---------------- street slabs ----------------
  // soft outer shadow / curb wall
  unionPath(c, WALK_RECTS, 13, 34);
  c.fillStyle = 'rgba(6,6,11,0.75)';
  c.fill();
  // curb top (light sandstone)
  unionPath(c, WALK_RECTS, 7, 32);
  const curbG = c.createLinearGradient(0, 0, 0, H);
  curbG.addColorStop(0, '#b79a7c');
  curbG.addColorStop(0.5, '#a2866c');
  curbG.addColorStop(1, '#8e745f');
  c.fillStyle = curbG;
  c.fill();
  // curb joints
  c.save();
  unionPath(c, WALK_RECTS, 7, 32);
  c.clip();
  c.strokeStyle = 'rgba(40,28,26,0.3)';
  c.lineWidth = 2;
  for (let x = 0; x < W; x += 58) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 20, H); c.stroke();
  }
  c.restore();
  // inner dark gutter line
  unionPath(c, WALK_RECTS, 2, 28);
  c.fillStyle = '#3c322d';
  c.fill();
  // actual floor base
  unionPath(c, WALK_RECTS, 0, 26);
  const baseG = c.createLinearGradient(0, 0, 0, H);
  baseG.addColorStop(0, '#726155');
  baseG.addColorStop(0.5, '#65564c');
  baseG.addColorStop(1, '#594b44');
  c.fillStyle = baseG;
  c.fill();

  // ---------------- everything from here on stays on the floor ----------------
  c.save();
  unionPath(c, WALK_RECTS, 0, 26);
  c.clip();

  // cobble pattern
  const tileW = 58, tileH = 32;
  const tileTones = [
    [116, 100, 88], [104, 89, 78], [124, 106, 91], [95, 82, 74], [110, 94, 82], [130, 110, 92], [98, 86, 79],
  ];
  let row = 0;
  for (let y = -tileH; y < H + tileH; y += tileH, row++) {
    const off = row % 2 ? tileW / 2 : 0;
    for (let x = -tileW; x < W + tileW; x += tileW) {
      const r = rng();
      const tone = tileTones[Math.floor(rng() * tileTones.length)];
      const bright = (r - 0.5) * 16;
      c.fillStyle = `rgb(${tone[0] + bright},${tone[1] + bright * 0.9},${tone[2] + bright * 0.8})`;
      rr(c, x + off + 1.4, y + 1.4, tileW - 2.8, tileH - 2.8, 5);
      c.fill();
      // stone speckle
      if (rng() > 0.4) {
        c.fillStyle = rng() > 0.5 ? 'rgba(255,228,190,0.07)' : 'rgba(18,12,22,0.1)';
        for (let k = 0; k < 3; k++) c.fillRect(x + off + 5 + rng() * (tileW - 12), y + 4 + rng() * (tileH - 10), 2 + rng() * 5, 1 + rng() * 2);
      }
    }
  }
  // large soft shadows and dappled sun patches on the street
  for (let i = 0; i < 46; i++) {
    c.fillStyle = rng() > 0.5 ? 'rgba(8,8,16,0.1)' : 'rgba(255,190,120,0.045)';
    c.beginPath();
    c.ellipse(rng() * W, rng() * H, 40 + rng() * 90, 22 + rng() * 46, rng() * 3, 0, TAU);
    c.fill();
  }

  // ---------------- plazas ----------------
  for (const p of PLAZAS) {
    c.save();
    c.beginPath(); c.rect(p.x, p.y, p.w, p.h); c.clip();
    if (p.id === 'start') floorStart(c, p, rng);
    else if (p.id === 'samba') floorSamba(c, p, rng);
    else if (p.id === 'dende') floorDende(c, p, rng);
    else if (p.id === 'feira') floorFeira(c, p, rng);
    else if (p.id === 'largo') floorLargo(c, p, rng);
    c.restore();
  }

  // ---------------- road markings, puddles, cracks ----------------
  // puddles
  drawPuddle(c, 530, 1548, 48, 15, -0.06);
  drawPuddle(c, 594, 1362, 25, 9, 0.1);
  drawPuddle(c, 902, 1002, 44, 13, -0.05);
  drawPuddle(c, 1826, 980, 48, 14, 0.04);
  drawPuddle(c, 1372, 626, 26, 9, -0.04);
  drawPuddle(c, 690, 1872, 34, 11, -0.1);
  drawPuddle(c, 1150, 1112, 30, 10, 0.1);
  // manholes
  for (const [mx, my] of [[488, 1442], [1010, 1052], [1940, 1040], [1530, 666]]) {
    c.fillStyle = '#302b2f'; c.beginPath(); c.arc(mx, my, 17, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(196,172,140,0.32)'; c.lineWidth = 2; c.beginPath(); c.arc(mx, my, 15, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(10,8,14,0.5)'; c.lineWidth = 1.4;
    for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(mx - 10, my + k * 5); c.lineTo(mx + 10, my + k * 5); c.stroke(); }
    c.beginPath(); c.arc(mx, my, 8, 0, TAU); c.stroke();
  }
  // cracks
  c.strokeStyle = 'rgba(16,12,20,0.32)'; c.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    let x = 80 + rng() * (W - 160), y = 80 + rng() * (H - 160);
    if (!inAnyWalk(x, y)) continue;
    c.lineWidth = 1 + rng() * 1.2;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (rng() - 0.5) * 34; y += (rng() - 0.3) * 22;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  // fallen leaves & petals
  const leafCols = ['rgba(232,118,72,0.5)', 'rgba(244,180,92,0.46)', 'rgba(82,164,118,0.4)', 'rgba(206,86,90,0.4)', 'rgba(246,220,168,0.35)'];
  for (let i = 0; i < 230; i++) {
    const x = rng() * W, y = rng() * H;
    if (!inAnyWalk(x, y)) continue;
    drawLeaf(c, x, y, 2 + rng() * 3.2, rng() * TAU, leafCols[Math.floor(rng() * leafCols.length)]);
  }

  // ---------------- baked light pools ----------------
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const l of world.lights) {
    const r = l.r * 0.92;
    const g = c.createRadialGradient(l.x, l.y + 6, 2, l.x, l.y + 6, r);
    g.addColorStop(0, hexA(l.color, 0.26 * l.intensity));
    g.addColorStop(0.45, hexA(l.color, 0.1 * l.intensity));
    g.addColorStop(1, hexA(l.color, 0));
    c.fillStyle = g;
    c.fillRect(l.x - r, l.y + 6 - r, r * 2, r * 2);
  }
  // Cristo's warm pool
  let g = c.createRadialGradient(1420, 300, 10, 1420, 300, 250);
  g.addColorStop(0, 'rgba(255,214,160,0.24)');
  g.addColorStop(0.5, 'rgba(255,190,130,0.09)');
  g.addColorStop(1, 'rgba(255,180,120,0)');
  c.fillStyle = g; c.fillRect(1150, 40, 540, 520);
  // boss arena embers glow
  g = c.createRadialGradient(1420, 430, 20, 1420, 430, 220);
  g.addColorStop(0, 'rgba(255,100,70,0.08)'); g.addColorStop(1, 'rgba(255,100,70,0)');
  c.fillStyle = g; c.fillRect(1180, 200, 480, 440);
  c.restore();

  c.restore(); // end floor clip

  // ---------------- vegetation in the gaps outside the streets ----------------
  const walkP = 16;
  const busy = (x, y) => {
    for (const r of WALK_RECTS) if (inRect(x, y, r, walkP)) return true;
    for (const b of world.buildings) if (x > b.x - 12 && x < b.x + b.w + 12 && y > b.y - 12 && y < b.y + b.depth + b.elev + 10) return true;
    return false;
  };
  // bushes
  let placed = 0, tries = 0;
  while (placed < 120 && tries < 2400) {
    tries++;
    const x = 30 + rng() * (W - 60), y = 30 + rng() * (H - 60);
    if (busy(x, y)) continue;
    drawBush(c, x, y, 0.65 + rng() * 0.95, rng);
    placed++;
  }
  // banana / palm-like plants
  placed = 0; tries = 0;
  while (placed < 42 && tries < 900) {
    tries++;
    const x = 30 + rng() * (W - 60), y = 30 + rng() * (H - 60);
    if (busy(x, y)) continue;
    drawPalmLeafPlant(c, x, y, 0.72 + rng() * 0.6, rng);
    placed++;
  }
  // grass tufts
  for (let i = 0; i < 420; i++) {
    const x = 14 + rng() * (W - 28), y = 14 + rng() * (H - 28);
    if (busy(x, y)) continue;
    c.strokeStyle = rng() > 0.5 ? 'rgba(62,110,78,0.65)' : 'rgba(42,84,70,0.7)';
    c.lineWidth = 1.3;
    const n = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      c.beginPath();
      c.moveTo(x + k * 2 - n, y);
      c.quadraticCurveTo(x + k * 2 - n + (rng() - 0.5) * 5, y - 5, x + k * 2 - n + (rng() - 0.5) * 8, y - 9 - rng() * 5);
      c.stroke();
    }
  }
  // little flowers
  for (let i = 0; i < 90; i++) {
    const x = 20 + rng() * (W - 40), y = 20 + rng() * (H - 40);
    if (busy(x, y)) continue;
    c.fillStyle = ['rgba(242,164,96,0.75)', 'rgba(228,96,110,0.72)', 'rgba(245,214,130,0.72)', 'rgba(170,150,228,0.62)'][Math.floor(rng() * 4)];
    c.beginPath(); c.arc(x, y, 1.6 + rng() * 1.8, 0, TAU); c.fill();
  }

  return cv;
}

function inAnyWalk(x, y) {
  for (const r of WALK_RECTS) if (inRect(x, y, r, 0)) return true;
  return false;
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
