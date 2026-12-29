// Hand-built sprite art for plaza props: samba stage, paredões, market stalls, bikes and crates.
import { TAU, clamp, lerp, mulberry32, rr, shade } from './utils.js';
import { makeSprite } from './sprites.js';

function shadowEllipse(c, x, y, rx, ry, a = 0.4) {
  c.fillStyle = `rgba(5,4,12,${a})`;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
}

function speakerBox(c, x, y, w, h, opts = {}) {
  const { coneColor = '#2e303c', ring = '#c9ccd6', accent = '#ff8f5c', leds = true } = opts;
  // box
  c.fillStyle = 'rgba(5,4,12,0.35)';
  rr(c, x + 3, y + 3, w, h, 4); c.fill();
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#34323f');
  g.addColorStop(0.45, '#1e1d28');
  g.addColorStop(1, '#101018');
  c.fillStyle = g;
  rr(c, x, y, w, h, 4); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.13)';
  c.lineWidth = 1.2;
  rr(c, x + 1.5, y + 1.5, w - 3, h - 3, 3.5); c.stroke();
  // big woofer
  const cx = x + w / 2, cy = y + h * 0.58, R = Math.min(w, h) * 0.34;
  c.fillStyle = '#0b0b12';
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  const ringG = c.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
  ringG.addColorStop(0, shade(ring, -0.15));
  ringG.addColorStop(0.32, coneColor);
  ringG.addColorStop(0.62, '#0e0f17');
  ringG.addColorStop(0.82, ring);
  ringG.addColorStop(0.92, '#282a36');
  ringG.addColorStop(1, '#08080e');
  c.fillStyle = ringG;
  c.beginPath(); c.arc(cx, cy, R * 0.94, 0, TAU); c.fill();
  c.fillStyle = '#0e0f18';
  c.beginPath(); c.arc(cx, cy, R * 0.34, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.32)';
  c.beginPath(); c.ellipse(cx - R * 0.24, cy - R * 0.28, R * 0.24, R * 0.12, -0.6, 0, TAU); c.fill();
  // horn tweeter
  const ty = y + h * 0.19;
  c.fillStyle = '#0d0d16';
  rr(c, x + w * 0.22, ty - 5, w * 0.56, 10, 3); c.fill();
  c.fillStyle = accent;
  rr(c, x + w * 0.26, ty - 3, w * 0.2, 6, 2); c.fill();
  c.fillStyle = '#f2f0e6';
  rr(c, x + w * 0.56, ty - 3, w * 0.18, 6, 2); c.fill();
  // vent lines
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(x + 5, y + 5); c.lineTo(x + 5, y + 12); c.moveTo(x + w - 5, y + 5); c.lineTo(x + w - 5, y + 12); c.stroke();
  if (leds) {
    const cols = ['#ffb347', '#55e0cf', '#ff6b6b'];
    for (let i = 0; i < 3; i++) {
      c.fillStyle = cols[i];
      c.beginPath(); c.arc(x + w - 8 - i * 6, y + h - 7, 1.8, 0, TAU); c.fill();
    }
  }
}

export function makeStageSprite(w, h) {
  return makeSprite(w, h, 12, 1.5, (c) => {
    const rng = mulberry32(9001);
    shadowEllipse(c, w / 2 + 4, h - 5, w * 0.5, 9, 0.5);
    // back wall / curtain
    const cg = c.createLinearGradient(0, 10, 0, 70);
    cg.addColorStop(0, '#3c1f3f');
    cg.addColorStop(0.5, '#27182f');
    cg.addColorStop(1, '#180f22');
    c.fillStyle = cg;
    rr(c, 6, 8, w - 12, 62, 5); c.fill();
    // curtain folds
    for (let i = 0; i < 16; i++) {
      const x = 10 + i * ((w - 20) / 15);
      c.fillStyle = i % 2 ? 'rgba(255,150,110,0.06)' : 'rgba(0,0,0,0.18)';
      c.fillRect(x, 11, 6, 56);
    }
    // poles
    c.fillStyle = '#1a1422';
    c.fillRect(4, 6, 5, 86); c.fillRect(w - 9, 6, 5, 86);
    c.fillStyle = 'rgba(255,190,120,0.35)';
    c.fillRect(4, 6, 1.5, 86); c.fillRect(w - 9, 6, 1.5, 86);
    // sign board
    const sx = w / 2 - 88, sy = 12, sw = 176, sh = 26;
    c.fillStyle = '#14101f';
    rr(c, sx, sy, sw, sh, 5); c.fill();
    c.strokeStyle = '#f2b05a'; c.lineWidth = 2;
    rr(c, sx + 2, sy + 2, sw - 4, sh - 4, 4); c.stroke();
    c.fillStyle = '#ffe9c4';
    c.font = '19px "Permanent Marker", cursive';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BECO DO SAMBA', w / 2, sy + sh / 2 + 1.5);
    // little lights around sign
    for (let i = 0; i < 11; i++) {
      const lx = sx + 8 + i * ((sw - 16) / 10);
      c.fillStyle = ['#ffd27a', '#ff8d6b', '#7fe3d4'][i % 3];
      c.beginPath(); c.arc(lx, sy + 1, 2, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,210,140,0.25)';
      c.beginPath(); c.arc(lx, sy + 1, 6, 0, TAU); c.fill();
    }
    // speakers
    speakerBox(c, 12, 44, 34, 27, { accent: '#ff8f5c', leds: false });
    speakerBox(c, w - 46, 44, 34, 27, { accent: '#ff8f5c', leds: false });
    // drum kit: surdo
    const surdo = (x, y, r, body, head) => {
      c.fillStyle = 'rgba(5,4,12,0.4)';
      c.beginPath(); c.ellipse(x + 3, y + r * 0.6, r * 0.9, r * 0.5, 0, 0, TAU); c.fill();
      c.fillStyle = body;
      rr(c, x - r * 0.92, y - r * 0.6, r * 1.84, r * 1.55, r * 0.3); c.fill();
      c.fillStyle = shade(body, -0.3);
      c.fillRect(x - r * 0.92, y + r * 0.62, r * 1.84, r * 0.16);
      c.fillStyle = head;
      c.beginPath(); c.ellipse(x, y - r * 0.6, r * 0.92, r * 0.42, 0, 0, TAU); c.fill();
      c.strokeStyle = body; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(x, y - r * 0.6, r * 0.92, r * 0.42, 0, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(60,40,30,0.35)'; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(x, y - r * 0.6, r * 0.55, r * 0.25, 0, 0, TAU); c.stroke();
    };
    surdo(76, 74, 22, '#d7563f', '#f7e6c2');
    surdo(114, 76, 16, '#2e8d8a', '#f7e6c2');
    // pandeiro
    c.fillStyle = '#221a2a'; c.beginPath(); c.arc(148, 78, 13, 0, TAU); c.fill();
    c.fillStyle = '#f1dab2'; c.beginPath(); c.arc(148, 78, 9, 0, TAU); c.fill();
    c.strokeStyle = '#e2b458'; c.lineWidth = 1.6; c.beginPath(); c.arc(148, 78, 11, 0, TAU); c.stroke();
    // mic stand
    c.strokeStyle = '#17131e'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(196, 84); c.lineTo(196, 52); c.lineTo(188, 44); c.stroke();
    c.fillStyle = '#d9d4c8'; c.beginPath(); c.arc(186, 42, 3.5, 0, TAU); c.fill();
    c.fillStyle = '#f5c26a'; c.fillRect(92, 45, 12, 2); // drumstick
    c.save(); c.translate(96, 44); c.rotate(-0.6); c.fillStyle = '#f5c26a'; c.fillRect(-1, 0, 2, 16); c.restore();
    // stage floor
    const fg = c.createLinearGradient(0, 70, 0, h);
    fg.addColorStop(0, '#7a4d35');
    fg.addColorStop(0.4, '#5e3829');
    fg.addColorStop(1, '#3c241f');
    c.fillStyle = fg;
    rr(c, 0, 72, w, h - 72, 4); c.fill();
    for (let i = 1; i < 9; i++) {
      c.strokeStyle = 'rgba(18,10,18,0.35)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(i * (w / 9), 73); c.lineTo(i * (w / 9), h - 2); c.stroke();
      c.strokeStyle = 'rgba(255,205,150,0.12)';
      c.beginPath(); c.moveTo(i * (w / 9) + 1.5, 74); c.lineTo(i * (w / 9) + 1.5, h - 4); c.stroke();
    }
    // top lip of floor
    c.fillStyle = 'rgba(255,205,150,0.35)'; c.fillRect(2, 72, w - 4, 2);
    // front trim
    c.fillStyle = '#1b1424'; c.fillRect(0, h - 11, w, 11);
    for (let i = 0; i < 18; i++) {
      c.fillStyle = i % 2 ? '#e3563f' : '#f2b05a';
      c.beginPath();
      c.moveTo(4 + i * ((w - 8) / 18), h - 10);
      c.lineTo(4 + (i + 0.5) * ((w - 8) / 18), h - 3);
      c.lineTo(4 + (i + 1) * ((w - 8) / 18), h - 10);
      c.closePath(); c.fill();
    }
    // side wings
    c.fillStyle = '#261b30';
    rr(c, 0, 30, 9, 58, 3); c.fill(); rr(c, w - 9, 30, 9, 58, 3); c.fill();
    c.fillStyle = 'rgba(255,180,110,0.3)'; c.fillRect(w - 3, 32, 1.6, 54);
  });
}

export function makeParedaoSprite(w, h, opts = {}) {
  return makeSprite(w, h, 10, 1.6, (c) => {
    shadowEllipse(c, w / 2 + 4, h - 4, w * 0.52, 7, 0.5);
    const cols = w > 70 ? 2 : 1;
    const rows = 2;
    const pad = 3;
    const bw = (w - pad * (cols + 1)) / cols;
    const bh = (h - 24 - pad * (rows + 1)) / rows;
    // banner
    c.fillStyle = '#17131f';
    rr(c, 1, 1, w - 2, 20, 4); c.fill();
    c.strokeStyle = opts.theme === 'feira' ? '#59c9bd' : '#f2b05a';
    c.lineWidth = 1.6; rr(c, 2.5, 2.5, w - 5, 17, 3); c.stroke();
    c.fillStyle = '#ffe9c4';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const size = w > 70 ? 12 : 10;
    c.font = `${size}px "Bebas Neue", sans-serif`;
    c.fillText(opts.banner || 'SOM', w / 2, 11.5);
    // speaker cabinets
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = pad + col * (bw + pad);
        const y = 24 + pad + r * (bh + pad);
        speakerBox(c, x, y, bw, bh, {
          accent: opts.theme === 'feira' ? '#59c9bd' : '#f2b05a',
          ring: r === 0 ? '#d5d9e2' : '#f2a85a',
        });
      }
    }
    // decorative wing stripes
    c.fillStyle = 'rgba(255,170,100,0.4)';
    c.fillRect(w - 2, 26, 1.6, h - 32);
  });
}

export function makeStallSprite(w, h, opts = {}) {
  return makeSprite(w, h, 10, 1.5, (c) => {
    const rng = mulberry32((opts.name || 'x').length * 977 + w * 3);
    const [c1, c2] = opts.colors || ['#d9563e', '#f3e2bd'];
    shadowEllipse(c, w / 2 + 4, h - 4, w * 0.5, 7, 0.48);
    // dark interior back
    c.fillStyle = 'rgba(22,14,26,0.85)';
    c.fillRect(10, 26, w - 20, 28);
    // posts
    c.fillStyle = '#2b1b20';
    c.fillRect(7, 24, 5, h - 26); c.fillRect(w - 12, 24, 5, h - 26);
    c.fillStyle = 'rgba(255,195,130,0.3)';
    c.fillRect(w - 8.5, 26, 1.5, h - 30);
    // counter body
    const cg = c.createLinearGradient(0, 46, 0, h);
    cg.addColorStop(0, '#a66b3f');
    cg.addColorStop(0.35, '#7f4d33');
    cg.addColorStop(1, '#45281f');
    c.fillStyle = cg;
    rr(c, 4, 46, w - 8, h - 48, 3); c.fill();
    // slats
    for (let i = 1; i < 6; i++) {
      c.strokeStyle = 'rgba(20,10,16,0.32)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(4 + i * (w - 8) / 6, 48); c.lineTo(4 + i * (w - 8) / 6, h - 4); c.stroke();
      c.strokeStyle = 'rgba(255,210,150,0.1)';
      c.beginPath(); c.moveTo(5.2 + i * (w - 8) / 6, 48); c.lineTo(5.2 + i * (w - 8) / 6, h - 5); c.stroke();
    }
    // counter top
    c.fillStyle = '#d9a25e';
    c.fillRect(0, 42, w, 7);
    c.fillStyle = 'rgba(255,235,190,0.35)';
    c.fillRect(0, 42, w, 1.8);
    c.fillStyle = 'rgba(16,9,18,0.45)';
    c.fillRect(0, 49, w, 2.5);

    // ---- goods (behind the canopy valance) ----
    const name = opts.name || '';
    const goods = opts.goods || 'food';
    if (goods === 'food') {
      for (let i = 0; i < 7; i++) {
        const x = 22 + i * ((w - 44) / 6), y = 38 + (i % 2) * 2;
        c.fillStyle = '#f2c05a';
        c.beginPath(); c.ellipse(x, y, 7, 4.5, -0.2, 0, TAU); c.fill();
        c.strokeStyle = '#b77a36'; c.lineWidth = 1;
        c.beginPath(); c.arc(x, y - 1, 5, Math.PI, TAU); c.stroke();
        c.fillStyle = 'rgba(255,245,210,0.6)';
        c.beginPath(); c.ellipse(x - 2, y - 1.5, 2.4, 1.2, -0.3, 0, TAU); c.fill();
      }
      c.fillStyle = '#3d6e4c';
      c.beginPath(); c.ellipse(w * 0.5, 41, w * 0.36, 4, 0, 0, TAU); c.fill();
    } else if (goods === 'acai') {
      for (let i = 0; i < 4; i++) {
        const x = 26 + i * ((w - 52) / 3);
        c.fillStyle = '#5a2f80';
        c.beginPath(); c.ellipse(x, 39, 9, 5, 0, 0, TAU); c.fill();
        c.fillStyle = '#e6c15c';
        c.beginPath(); c.ellipse(x - 2, 37, 4, 2, 0, 0, TAU); c.fill();
        c.fillStyle = '#8f56b8';
        c.beginPath(); c.ellipse(x + 2, 37.5, 3.4, 1.7, 0.2, 0, TAU); c.fill();
      }
    } else if (goods === 'corn') {
      for (let i = 0; i < 6; i++) {
        const x = 24 + i * ((w - 48) / 5);
        c.save(); c.translate(x, 37); c.rotate(-0.25 + (i % 3) * 0.2);
        c.fillStyle = '#f4c542'; rr(c, -4, -9, 8, 17, 4); c.fill();
        c.strokeStyle = 'rgba(150,100,24,0.5)'; c.lineWidth = 1;
        for (let k = -6; k < 7; k += 3) { c.beginPath(); c.moveTo(-3.5, k); c.lineTo(3.5, k); c.stroke(); }
        c.fillStyle = '#5c9a4e'; c.beginPath(); c.ellipse(-4.5, 5, 2.6, 6, 0.5, 0, TAU); c.fill();
        c.restore();
      }
    } else if (goods === 'candy') {
      const cols = ['#e4553f', '#f2b05a', '#59c9bd', '#e889b0', '#f6e0a8'];
      for (let i = 0; i < 8; i++) {
        const x = 20 + i * ((w - 40) / 7);
        c.fillStyle = cols[i % cols.length];
        c.beginPath(); c.arc(x, 36 + (i % 2) * 3, 5, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.45)';
        c.beginPath(); c.arc(x - 1.5, 34.5 + (i % 2) * 3, 1.7, 0, TAU); c.fill();
      }
    }

    // ---- striped canopy ----
    const cy = 5, ch = 25;
    c.fillStyle = 'rgba(8,6,16,0.35)';
    rr(c, 3, cy + 5, w - 6, ch + 4, 4); c.fill();
    const panels = 8;
    for (let i = 0; i < panels; i++) {
      const px = 2 + i * ((w - 4) / panels);
      const pw = (w - 4) / panels;
      c.fillStyle = i % 2 ? c2 : c1;
      c.beginPath();
      c.moveTo(px + 6, cy);
      c.lineTo(px + pw + 6, cy);
      c.lineTo(px + pw, cy + ch);
      c.lineTo(px, cy + ch);
      c.closePath();
      c.fill();
      // fold shading
      c.fillStyle = 'rgba(10,8,20,0.14)';
      c.fillRect(px + pw * 0.62, cy + 1, pw * 0.3, ch - 1);
    }
    // canopy top rod
    c.fillStyle = '#2b1b20';
    c.fillRect(2, cy - 2.5, w - 4, 4);
    c.fillStyle = 'rgba(255,220,170,0.4)';
    c.fillRect(2, cy - 2.5, w - 4, 1.2);
    // scalloped valance
    const sc = (w - 4) / panels;
    for (let i = 0; i < panels; i++) {
      c.fillStyle = i % 2 ? c2 : c1;
      c.beginPath(); c.arc(2 + i * sc + sc / 2, cy + ch, sc / 2, 0, Math.PI); c.fill();
      c.strokeStyle = 'rgba(15,10,22,0.3)'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(2 + i * sc + sc / 2, cy + ch, sc / 2, 0, Math.PI); c.stroke();
    }
    c.fillStyle = 'rgba(10,8,20,0.28)';
    c.fillRect(2, cy + ch - 2.5, w - 4, 3);

    // ---- sign on the counter ----
    c.fillStyle = 'rgba(18,12,24,0.88)';
    rr(c, 16, h - 29, w - 32, 19, 4); c.fill();
    c.strokeStyle = c1; c.lineWidth = 1.6;
    rr(c, 18, h - 27, w - 36, 15, 3); c.stroke();
    c.fillStyle = '#ffedc9';
    let fs = 15;
    c.font = `${fs}px "Permanent Marker", cursive`;
    while (c.measureText(name).width > w - 52 && fs > 9) { fs -= 1; c.font = `${fs}px "Permanent Marker", cursive`; }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(name, w / 2, h - 18.5);
    // price tags / little hanging lights
    for (let i = 0; i < 5; i++) {
      const lx = 14 + i * ((w - 28) / 4);
      c.fillStyle = ['#ffd27a', '#ff8d6b', '#7fe3d4'][i % 3];
      c.beginPath(); c.arc(lx, cy + ch + 8, 2.2, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,210,140,0.22)';
      c.beginPath(); c.arc(lx, cy + ch + 8, 6, 0, TAU); c.fill();
    }
    // counter warm rim
    c.fillStyle = 'rgba(255,180,110,0.32)';
    c.fillRect(w - 4, 52, 1.8, h - 58);
  });
}

export function makeBikeSprite(w, h) {
  return makeSprite(w, h, 12, 1.6, (c) => {
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(-0.24);
    shadowEllipse(c, 3, 22, 21, 12, 0.42);
    // wheels
    const wheel = (x, y) => {
      c.fillStyle = '#0d0c14'; c.beginPath(); c.ellipse(x, y, 8, 12, 0, 0, TAU); c.fill();
      c.strokeStyle = '#6d6a7c'; c.lineWidth = 2.2; c.beginPath(); c.ellipse(x, y, 5, 8.4, 0, 0, TAU); c.stroke();
      c.fillStyle = '#c9c6d4'; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill();
    };
    wheel(-2, -17); wheel(2, 18);
    // frame & engine
    c.strokeStyle = '#8f2531'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-2, -12); c.lineTo(2, 14); c.stroke();
    c.fillStyle = '#3a3948'; rr(c, -8, -4, 16, 15, 4); c.fill();
    c.fillStyle = '#79788a'; c.fillRect(-7, 0, 14, 2); c.fillRect(-7, 4, 14, 2);
    // exhaust
    c.strokeStyle = '#b6b7c4'; c.lineWidth = 3; c.beginPath(); c.moveTo(7, 8); c.lineTo(12, 20); c.stroke();
    // tank
    const tg = c.createLinearGradient(-8, -12, 8, -2);
    tg.addColorStop(0, '#f06a52'); tg.addColorStop(0.6, '#c8353d'); tg.addColorStop(1, '#7e1e2c');
    c.fillStyle = tg; c.beginPath(); c.ellipse(0, -8, 9, 8, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(-3, -11, 4, 2, -0.3, 0, TAU); c.fill();
    // seat
    c.fillStyle = '#15121c'; rr(c, -7, -25, 14, 13, 5); c.fill();
    c.fillStyle = 'rgba(255,190,130,0.25)'; c.fillRect(-5, -23, 2, 9);
    // handlebars
    c.strokeStyle = '#25222f'; c.lineWidth = 3; c.beginPath(); c.moveTo(-10, 15); c.lineTo(10, 15); c.stroke();
    c.fillStyle = '#22202c'; c.beginPath(); c.arc(-11, 15, 3, 0, TAU); c.fill(); c.beginPath(); c.arc(11, 15, 3, 0, TAU); c.fill();
    // headlight
    c.fillStyle = '#ffe7aa'; c.beginPath(); c.arc(0, 20, 4, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,220,150,0.3)'; c.beginPath(); c.arc(0, 20, 8, 0, TAU); c.fill();
    // plate
    c.fillStyle = '#e8e2d2'; c.fillRect(-4, 25, 8, 5);
    c.restore();
  });
}

export function makeBarrelsSprite(w, h, opts = {}) {
  return makeSprite(w, h, 8, 1.5, (c) => {
    shadowEllipse(c, w / 2 + 3, h - 4, w * 0.48, 6, 0.45);
    const theme = opts.theme || 'start';
    const barrelCols = { start: '#3c7a8f', dende: '#d08b43', feira: '#b84a45' };
    const bc = barrelCols[theme] || '#3c7a8f';
    // crate
    const cx = 3, cy = h - 36, cw = 34, chh = 32;
    const wg = c.createLinearGradient(cx, cy, cx + cw, cy + chh);
    wg.addColorStop(0, '#b17a48'); wg.addColorStop(1, '#684027');
    c.fillStyle = wg; rr(c, cx, cy, cw, chh, 2); c.fill();
    c.strokeStyle = 'rgba(30,16,18,0.5)'; c.lineWidth = 1.4;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(cx + 2, cy + i * chh / 4); c.lineTo(cx + cw - 2, cy + i * chh / 4); c.stroke(); }
    c.strokeStyle = 'rgba(255,210,150,0.25)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx + 2, cy + 2); c.lineTo(cx + 2, cy + chh - 2); c.stroke();
    c.strokeStyle = '#4a2b20'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx + 2, cy + 2); c.lineTo(cx + cw - 2, cy + chh - 2); c.moveTo(cx + cw - 2, cy + 2); c.lineTo(cx + 2, cy + chh - 2); c.stroke();
    // fruit on crate
    const cols = theme === 'feira' ? ['#f2a03c', '#e56d3e', '#8fbf4e', '#f4cd52'] : theme === 'dende' ? ['#e9c04b', '#8fbf4e', '#e58d3a'] : ['#e06a44', '#f2b448', '#8fbf4e'];
    for (let i = 0; i < 6; i++) {
      c.fillStyle = cols[i % cols.length];
      c.beginPath(); c.arc(cx + 6 + (i % 3) * 11 + (i > 2 ? 4 : 0), cy - 2 + (i > 2 ? 4 : 0), 5.4, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.32)';
      c.beginPath(); c.arc(cx + 4 + (i % 3) * 11 + (i > 2 ? 4 : 0), cy - 4 + (i > 2 ? 4 : 0), 1.8, 0, TAU); c.fill();
    }
    // barrel
    const bx = w - 23, by = 10, bw = 21, bh = h - 15;
    const bg = c.createLinearGradient(bx, 0, bx + bw, 0);
    bg.addColorStop(0, shade(bc, -0.3)); bg.addColorStop(0.3, shade(bc, 0.25)); bg.addColorStop(0.62, bc); bg.addColorStop(1, shade(bc, -0.42));
    c.fillStyle = bg; rr(c, bx, by, bw, bh, 6); c.fill();
    c.fillStyle = shade(bc, 0.3); c.beginPath(); c.ellipse(bx + bw / 2, by + 2, bw / 2, 4.4, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(10,8,18,0.5)'; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(bx + bw / 2, by + 2, bw / 2, 4.4, 0, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(bx + bw / 2, by + 3, bw * 0.3, 2.4, 0, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(18,12,24,0.5)'; c.fillRect(bx, by + bh * 0.28, bw, 3); c.fillRect(bx, by + bh * 0.7, bw, 3);
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(bx + bw * 0.25, by + 8, 2.4, bh - 14);
    c.fillStyle = 'rgba(255,190,120,0.3)'; c.fillRect(bx + bw - 3, by + 8, 1.8, bh - 13);
  });
}
