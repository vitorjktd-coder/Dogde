// Procedural favela houses, baked into individual sprites so the streets feel dense and hand-painted.
import { clamp, lerp, mulberry32, rr, shade } from './utils.js';
import { makeSprite } from './sprites.js';

const SIGN_HUES = ['#ffd27a', '#7fe3d4', '#ff8d6b', '#ffe6a3'];

function drawWindow(c, x, y, w, h, lit, rng, pal, warm = true) {
  // frame
  c.fillStyle = pal.trim;
  c.fillRect(x - 2.5, y - 2.5, w + 5, h + 5);
  c.fillStyle = 'rgba(20,14,30,0.55)';
  c.fillRect(x - 3.5, y - 3.5, w + 7, h + 7);
  c.fillStyle = pal.trim;
  c.fillRect(x - 2.5, y - 2.5, w + 5, h + 5);
  if (lit) {
    const g = c.createLinearGradient(x, y, x, y + h);
    if (warm) {
      g.addColorStop(0, '#ffe9a8');
      g.addColorStop(0.5, '#ffc66e');
      g.addColorStop(1, '#e5924e');
    } else {
      g.addColorStop(0, '#d8f7ff');
      g.addColorStop(0.5, '#8bd0dc');
      g.addColorStop(1, '#5588a8');
    }
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    // curtain / silhouette
    if (rng() > 0.55) {
      c.fillStyle = 'rgba(70,35,45,0.38)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w * (0.3 + rng() * 0.2), y);
      c.lineTo(x, y + h * 0.55);
      c.closePath();
      c.fill();
    }
    // warm halo on wall
    const halo = c.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, w * 2.1);
    halo.addColorStop(0, warm ? 'rgba(255,196,110,0.24)' : 'rgba(130,210,230,0.2)');
    halo.addColorStop(1, 'rgba(255,196,110,0)');
    c.fillStyle = halo;
    c.fillRect(x - w * 2.2, y - h * 1.5, w * 4.4, h * 4);
  } else {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#2a2d4c');
    g.addColorStop(0.55, '#1b2038');
    g.addColorStop(1, '#101324');
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(160,190,230,0.16)';
    c.beginPath();
    c.moveTo(x, y + h * 0.35);
    c.lineTo(x + w * 0.6, y);
    c.lineTo(x + w, y);
    c.lineTo(x, y + h * 0.75);
    c.closePath();
    c.fill();
  }
  // mullions
  c.fillStyle = 'rgba(24,16,28,0.68)';
  c.fillRect(x + w * 0.5 - 0.8, y, 1.6, h);
  c.fillRect(x, y + h * 0.45 - 0.8, w, 1.6);
  // shutters (one side, slightly open)
  if (rng() > 0.45) {
    c.fillStyle = pal.accent;
    c.fillRect(x - 8, y - 1, 5, h + 2);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    for (let i = 2; i < h; i += 4) c.fillRect(x - 7.5, y + i, 4, 1);
  }
  // sill
  c.fillStyle = shade(pal.trim, -0.2);
  c.fillRect(x - 4, y + h + 2.5, w + 8, 2.5);
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.fillRect(x - 4, y + h + 2.5, w + 8, 1);
}

function drawBrickPatch(c, rng, x, y, w, h) {
  c.save();
  rr(c, x, y, w, h, 4);
  c.clip();
  c.fillStyle = '#9a5842';
  c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(48,26,26,0.42)';
  c.lineWidth = 1;
  for (let row = 0; row < h / 6 + 1; row++) {
    const yy = y + row * 6;
    c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke();
    const off = row % 2 ? 0 : 7;
    for (let xx = x + off; xx < x + w; xx += 14) {
      c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + 6); c.stroke();
    }
  }
  // broken plaster edge
  c.fillStyle = 'rgba(255,230,190,0.14)';
  for (let i = 0; i < 5; i++) c.fillRect(x + rng() * w, y, 2 + rng() * 4, 1 + rng() * 2);
  c.restore();
}

function drawTank(c, x, y, w, h, color) {
  // shadow on roof
  c.fillStyle = 'rgba(8,6,16,0.35)';
  c.beginPath(); c.ellipse(x + w / 2 + 4, y + h + 5, w * 0.6, 5, 0, 0, Math.PI * 2); c.fill();
  // legs
  c.fillStyle = '#1c1622';
  c.fillRect(x + 3, y + h - 1, 3, 7);
  c.fillRect(x + w - 6, y + h - 1, 3, 7);
  c.fillRect(x + w / 2 - 1.5, y + h - 1, 3, 6);
  // body
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(color, -0.25));
  g.addColorStop(0.28, shade(color, 0.28));
  g.addColorStop(0.6, color);
  g.addColorStop(1, shade(color, -0.42));
  c.fillStyle = g;
  rr(c, x, y, w, h, 4);
  c.fill();
  // bands
  c.strokeStyle = 'rgba(8,8,18,0.32)';
  c.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    c.beginPath(); c.moveTo(x + 1, y + (h * i) / 3); c.lineTo(x + w - 1, y + (h * i) / 3); c.stroke();
  }
  // lid
  c.fillStyle = shade(color, 0.36);
  c.beginPath(); c.ellipse(x + w / 2, y + 2, w / 2, 4.5, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(8,8,18,0.35)';
  c.lineWidth = 1.2;
  c.beginPath(); c.ellipse(x + w / 2, y + 2, w / 2, 4.5, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = shade(color, 0.46);
  c.beginPath(); c.ellipse(x + w * 0.42, y - 0.5, w * 0.16, 2.2, 0, 0, Math.PI * 2); c.fill();
  // highlight
  c.fillStyle = 'rgba(255,255,255,0.2)';
  c.fillRect(x + w * 0.26, y + 5, 2.4, h - 9);
  // warm rim
  c.fillStyle = 'rgba(255,190,120,0.28)';
  c.fillRect(x + w - 2.5, y + 4, 1.8, h - 6);
}

function drawDish(c, x, y, s = 1) {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#1a1524';
  c.fillRect(-1.5 * s, -2 * s, 3 * s, 12 * s);
  c.rotate(-0.5);
  const g = c.createLinearGradient(-12 * s, 0, 12 * s, 0);
  g.addColorStop(0, '#f4e8d6');
  g.addColorStop(0.55, '#bfb8c8');
  g.addColorStop(1, '#75718c');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(0, -7 * s, 12 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(30,24,44,0.5)';
  c.beginPath(); c.ellipse(1 * s, -7.5 * s, 6 * s, 4.5 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e9dcc8';
  c.beginPath(); c.arc(0, -7 * s, 2.2 * s, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function makeBuildingSprite(b) {
  const { w, depth, elev, pal, seed } = b;
  const h = depth + elev;
  return makeSprite(w, h, 16, 1.45, (c) => {
    const rng = mulberry32(seed + 99);

    // cast shadow
    c.save();
    c.shadowColor = 'rgba(5,3,12,0.6)';
    c.shadowBlur = 11;
    c.shadowOffsetX = 7;
    c.shadowOffsetY = 8;
    c.fillStyle = 'rgba(5,3,12,0.5)';
    rr(c, 2, 7, w - 4, h - 9, 6);
    c.fill();
    c.restore();

    // ---------- FRONT WALL ----------
    const wallTop = depth - 2;
    const wallGrad = c.createLinearGradient(0, wallTop, 0, h);
    wallGrad.addColorStop(0, shade(pal.wall, 0.14));
    wallGrad.addColorStop(0.45, pal.wall);
    wallGrad.addColorStop(1, shade(pal.wall, -0.3));
    c.fillStyle = wallGrad;
    c.fillRect(0, wallTop, w, h - wallTop);

    // paint texture: blotches + vertical drips
    c.save();
    c.beginPath(); c.rect(0, wallTop, w, h - wallTop); c.clip();
    for (let i = 0; i < 22; i++) {
      const bx = rng() * w, by = wallTop + 4 + rng() * (elev - 6);
      const bw = 8 + rng() * 34, bh = 4 + rng() * 18;
      c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(20,8,20,0.055)';
      c.beginPath(); c.ellipse(bx, by, bw, bh, rng() * 3, 0, Math.PI * 2); c.fill();
    }
    // subtle masonry courses
    c.strokeStyle = 'rgba(25,12,24,0.09)';
    c.lineWidth = 1;
    for (let yy = wallTop + 12; yy < h; yy += 13) {
      c.beginPath(); c.moveTo(0, yy); c.lineTo(w, yy); c.stroke();
    }
    // exposed brick patches
    if (rng() > 0.4) {
      const onRight = rng() > 0.5;
      drawBrickPatch(c, rng, onRight ? w - 42 - rng() * 20 : 4 + rng() * 16, wallTop + 5 + rng() * 9, 34 + rng() * 16, 20 + rng() * 12);
    }
    // grime at the bottom
    const grime = c.createLinearGradient(0, h - 30, 0, h);
    grime.addColorStop(0, 'rgba(10,8,18,0)');
    grime.addColorStop(1, 'rgba(10,8,18,0.46)');
    c.fillStyle = grime;
    c.fillRect(0, h - 30, w, 30);
    // top shade under the eave
    const eave = c.createLinearGradient(0, wallTop, 0, wallTop + 16);
    eave.addColorStop(0, 'rgba(10,8,22,0.5)');
    eave.addColorStop(1, 'rgba(10,8,22,0)');
    c.fillStyle = eave;
    c.fillRect(0, wallTop, w, 16);
    c.restore();

    // ---------- DOOR ----------
    const dw = 24, dh = clamp(elev - 12, 28, 42);
    const dx = Math.round(8 + b.doorPos * (w - 44));
    const doorTop = h - dh - 2;
    // recess
    c.fillStyle = '#15111e';
    c.fillRect(dx - 3, doorTop - 3, dw + 6, dh + 5);
    // door leaf
    const doorG = c.createLinearGradient(dx, doorTop, dx + dw, h);
    doorG.addColorStop(0, shade(pal.door, 0.16));
    doorG.addColorStop(1, shade(pal.door, -0.34));
    c.fillStyle = doorG;
    c.fillRect(dx, doorTop, dw, dh);
    c.strokeStyle = 'rgba(8,6,16,0.5)';
    c.lineWidth = 1.2;
    c.strokeRect(dx + 4, doorTop + 5, dw - 8, dh * 0.36);
    c.strokeRect(dx + 4, doorTop + 5 + dh * 0.44, dw - 8, dh * 0.42);
    // kick plate & knob
    c.fillStyle = 'rgba(255,220,160,0.2)';
    c.fillRect(dx + 1, h - 9, dw - 2, 2);
    c.fillStyle = '#f2cf7e';
    c.beginPath(); c.arc(dx + dw - 5, doorTop + dh * 0.55, 1.8, 0, Math.PI * 2); c.fill();
    // threshold step
    c.fillStyle = shade(pal.trim, -0.28);
    c.fillRect(dx - 5, h - 4, dw + 10, 4);
    c.fillStyle = 'rgba(255,205,150,0.32)';
    c.fillRect(dx - 5, h - 4, dw + 10, 1.4);
    // door frame
    c.strokeStyle = pal.trim;
    c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(dx - 2.5, h - 3); c.lineTo(dx - 2.5, doorTop - 2.5); c.lineTo(dx + dw + 2.5, doorTop - 2.5); c.lineTo(dx + dw + 2.5, h - 3); c.stroke();

    // little warm lamp above the door
    if (rng() > 0.42) {
      const lx = dx + dw + 8;
      c.fillStyle = 'rgba(255,196,110,0.28)';
      c.beginPath(); c.arc(lx, doorTop - 2, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffe6a8';
      c.beginPath(); c.arc(lx, doorTop - 2, 2.6, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#2a1d24';
      c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(lx, doorTop - 4); c.lineTo(lx, doorTop - 8); c.stroke();
    }

    // awning over the door
    if (b.awning && elev > 54) {
      const ax = dx - 7, aw = dw + 14, ay = doorTop - 12;
      c.fillStyle = 'rgba(8,6,16,0.3)';
      c.fillRect(ax + 2, ay + 10, aw, 5);
      c.save();
      rr(c, ax, ay, aw, 9, 2);
      c.clip();
      const stripe = 6.5;
      for (let i = 0; i * stripe < aw; i++) {
        c.fillStyle = i % 2 ? pal.trim : pal.accent;
        c.fillRect(ax + i * stripe, ay, stripe + 0.5, 9);
      }
      c.restore();
      c.fillStyle = 'rgba(10,8,18,0.25)';
      c.fillRect(ax, ay, aw, 2);
      // scalloped edge
      c.fillStyle = pal.accent;
      for (let i = 0; i < Math.floor(aw / stripe); i++) {
        if (i % 2 === 0) {
          c.beginPath();
          c.arc(ax + i * stripe + stripe / 2, ay + 9, stripe / 2, 0, Math.PI);
          c.fill();
        }
      }
    }

    // ---------- WINDOWS ----------
    const slotCount = Math.max(2, Math.floor((w - 18) / 34));
    const slotW = (w - 16) / slotCount;
    const winW = 16, winH = 18;
    const winY = depth + 9 + rng() * 2;
    let litCount = 0;
    for (let i = 0; i < slotCount; i++) {
      const cx = 8 + slotW * (i + 0.5);
      const wx = Math.round(cx - winW / 2);
      const aboveDoor = wx + winW > dx - 8 && wx < dx + dw + 8;
      if (aboveDoor) continue;
      const lit = rng() < 0.52;
      if (lit) litCount++;
      drawWindow(c, wx, winY, winW, winH, lit, rng, pal, rng() > 0.2);
      // flower box
      if (rng() > 0.72) {
        c.fillStyle = '#5a3a2e';
        c.fillRect(wx - 2, winY + winH + 5, winW + 4, 4);
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k % 2 ? '#4c8d56' : (rng() > 0.5 ? '#e7895e' : '#f2c05a');
          c.beginPath(); c.arc(wx + 1 + k * 4.6, winY + winH + 4, 2.4, 0, Math.PI * 2); c.fill();
        }
      }
    }

    // maybe an air conditioner tucked into the wall or a second transom window above door
    if (b.hasAc) {
      let ax = dx + dw + 9;
      if (ax + 22 > w - 6) ax = dx - 28;
      if (ax > 4) {
        c.fillStyle = '#dfe3e6';
        rr(c, ax, doorTop + 4, 21, 14, 2); c.fill();
        c.fillStyle = '#aeb6bd';
        c.fillRect(ax + 2, doorTop + 6, 17, 2);
        c.strokeStyle = 'rgba(40,44,54,0.5)';
        c.lineWidth = 1;
        for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(ax + 3, doorTop + 10 + k * 2); c.lineTo(ax + 18, doorTop + 10 + k * 2); c.stroke(); }
        c.fillStyle = 'rgba(255,180,110,0.25)';
        c.fillRect(ax - 1, doorTop + 3, 23, 1.4);
      }
    } else if (elev > 72 && rng() > 0.4) {
      // little high window above the door
      drawWindow(c, dx + dw / 2 - 8, winY + winH + 8, 16, 14, rng() < 0.5, rng, pal, true);
    }

    // drainpipe
    const px = rng() > 0.5 ? 4 : w - 7;
    c.fillStyle = 'rgba(12,10,20,0.32)';
    c.fillRect(px + 1.5, wallTop + 3, 3.5, elev - 6);
    c.fillStyle = shade(pal.trim, -0.25);
    c.fillRect(px, wallTop + 3, 3, elev - 6);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fillRect(px + 0.6, wallTop + 3, 1, elev - 8);

    // small posters / stencils near the base
    for (let i = 0; i < 2; i++) {
      if (rng() > 0.45) {
        const qx = 8 + rng() * (w - 34);
        if (qx + 10 > dx - 4 && qx < dx + dw + 4) continue;
        const qy = h - 24 - rng() * 12;
        c.save();
        c.translate(qx, qy);
        c.rotate((rng() - 0.5) * 0.14);
        c.fillStyle = ['#f2d7a6', '#e06a58', '#6bc1b6'][Math.floor(rng() * 3)];
        c.globalAlpha = 0.82;
        c.fillRect(0, 0, 11 + rng() * 5, 13 + rng() * 3);
        c.fillStyle = 'rgba(30,20,34,0.55)';
        c.fillRect(2, 3, 7, 1.6);
        c.fillRect(2, 6, 5, 1.6);
        c.restore();
      }
    }

    // house number plaque beside the door
    if (rng() > 0.35) {
      const nx = dx + dw + 5 < w - 12 ? dx + dw + 5 : dx - 14;
      c.fillStyle = 'rgba(15,12,24,0.82)';
      c.fillRect(nx, doorTop + 2, 11, 8);
      c.fillStyle = 'rgba(245,220,170,0.8)';
      c.font = '7px "Bebas Neue", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(10 + (seed % 87)), nx + 5.5, doorTop + 6.4);
    }

    // ---------- ROOF ----------
    if (b.flat) {
      const rg = c.createLinearGradient(0, 0, w * 0.4, depth);
      rg.addColorStop(0, shade(pal.roof, 0.22));
      rg.addColorStop(0.55, pal.roof);
      rg.addColorStop(1, shade(pal.roof, -0.24));
      c.fillStyle = rg;
      rr(c, 0, 0, w, depth + 2, 4);
      c.fill();
      // parapet
      c.strokeStyle = shade(pal.roof, 0.4);
      c.lineWidth = 2;
      rr(c, 2.5, 2.5, w - 5, depth - 2, 3);
      c.stroke();
      c.strokeStyle = 'rgba(10,8,20,0.42)';
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(0, depth + 1); c.lineTo(w, depth + 1); c.stroke();
      c.fillStyle = 'rgba(255,205,150,0.24)';
      c.fillRect(0, depth - 1, w, 1.4);
      // water stains & cracks
      for (let i = 0; i < 7; i++) {
        c.fillStyle = rng() > 0.4 ? 'rgba(10,8,20,0.14)' : 'rgba(255,225,190,0.055)';
        c.beginPath();
        c.ellipse(rng() * w, rng() * depth, 8 + rng() * 22, 4 + rng() * 9, rng() * 3, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = 'rgba(12,9,20,0.32)';
      c.lineWidth = 1;
      const crackX = rng() * w, crackY = rng() * depth * 0.6;
      c.beginPath();
      c.moveTo(crackX, crackY);
      c.lineTo(crackX + 7, crackY + 8);
      c.lineTo(crackX + 3, crackY + 16);
      c.lineTo(crackX + 11, crackY + 24);
      c.stroke();

      // rooftop room
      let roomLeft = false;
      if (b.hasRoom && depth >= 52) {
        const rw = clamp(w * 0.34, 46, 66), rh = clamp(depth * 0.44, 20, 30);
        const rx = rng() > 0.5 ? 10 + rng() * 6 : w - rw - 10 - rng() * 6;
        const ry = clamp(depth * 0.34, 12, depth - rh - 6);
        roomLeft = rx < w / 2;
        c.fillStyle = 'rgba(6,4,14,0.34)';
        rr(c, rx + 3, ry + 4, rw, rh, 2); c.fill();
        // little house body (front)
        const hg = c.createLinearGradient(rx, ry, rx, ry + rh);
        hg.addColorStop(0, shade(pal.wall, 0.1));
        hg.addColorStop(1, shade(pal.wall, -0.22));
        c.fillStyle = hg;
        c.fillRect(rx, ry, rw, rh);
        // tiny roof cap
        c.fillStyle = shade(pal.wall, -0.44);
        c.fillRect(rx - 3, ry - 4, rw + 6, 5);
        c.fillStyle = 'rgba(255,200,140,0.26)';
        c.fillRect(rx - 3, ry - 4, rw + 6, 1.2);
        // door + tiny lit window
        c.fillStyle = '#191420';
        c.fillRect(rx + 5, ry + rh - 13, 8, 13);
        const lw = 9;
        c.fillStyle = rng() > 0.4 ? '#ffd488' : '#2a3450';
        c.fillRect(rx + rw - lw - 6, ry + 7, lw, 8);
        c.strokeStyle = 'rgba(20,14,28,0.6)';
        c.lineWidth = 1;
        c.strokeRect(rx + rw - lw - 6, ry + 7, lw, 8);
        // room top face
        c.fillStyle = 'rgba(8,6,16,0.32)';
        c.fillRect(rx, ry, rw, 2.5);
      }
      // water tank
      if (b.hasTank) {
        const tw = 28 + rng() * 4, th = 22;
        let tx = roomLeft ? w * 0.56 + rng() * 10 : 12 + rng() * 14;
        tx = clamp(tx, 8, w - tw - 8);
        const ty = clamp(depth * 0.36 + (rng() - 0.5) * 10, 14, depth - th - 12);
        const tankCols = ['#3b7aa4', '#d6c3a1', '#4d5270', '#8a5548', '#3d8a80'];
        drawTank(c, tx, ty, tw, th, tankCols[Math.floor(rng() * tankCols.length)]);
      }
      // satellite dish
      if (b.hasDish) {
        const dxp = roomLeft ? w - 26 - rng() * 12 : w * 0.42 + rng() * 12;
        drawDish(c, dxp, clamp(depth * 0.78, 18, depth - 6), 0.9 + rng() * 0.2);
      }
      // clothesline
      if (b.hasClothes && depth > 40) {
        const cx1 = 14 + rng() * 14, cx2 = w - 14 - rng() * 14;
        const cy = depth * 0.62 + (rng() - 0.5) * 8;
        c.strokeStyle = 'rgba(20,14,28,0.7)';
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(cx1, cy); c.quadraticCurveTo((cx1 + cx2) / 2, cy + 7, cx2, cy + 1); c.stroke();
        const clothes = ['#f2d7a6', '#e05a4a', '#6cbfb4', '#f0b453'];
        for (let i = 0; i < 3; i++) {
          const u = 0.25 + i * 0.24;
          const clx = lerp(cx1, cx2, u);
          const cly = cy + Math.sin(u * Math.PI) * 3.5;
          c.save();
          c.translate(clx, cly);
          c.rotate((rng() - 0.5) * 0.2);
          c.fillStyle = clothes[Math.floor(rng() * clothes.length)];
          c.fillRect(-4, 0, 8, 10 + rng() * 3);
          c.fillRect(-6, 0, 12, 3);
          c.fillStyle = 'rgba(20,14,28,0.22)';
          c.fillRect(-4, 8, 8, 1.2);
          c.restore();
        }
      }
      // antenna
      if (rng() > 0.45) {
        const ax = rng() > 0.5 ? 8 : w - 8, ay = 5 + rng() * 6;
        c.strokeStyle = 'rgba(16,12,26,0.82)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(ax, ay + 16); c.lineTo(ax, ay - 16);
        c.moveTo(ax - 7, ay - 10); c.lineTo(ax + 7, ay - 10);
        c.moveTo(ax - 5, ay - 5); c.lineTo(ax + 5, ay - 5);
        c.stroke();
      }
      // neon sign on roof edge
      if (b.sign) {
        const sw = 54, sh = 15;
        const sx = clamp(w * 0.5 - sw / 2 + (rng() - 0.5) * 25, 6, w - sw - 6);
        const sy = depth - sh - 7;
        const hue = SIGN_HUES[Math.floor(rng() * SIGN_HUES.length)];
        c.fillStyle = 'rgba(10,8,20,0.9)';
        rr(c, sx, sy, sw, sh, 3); c.fill();
        c.save();
        c.shadowColor = hue; c.shadowBlur = 9;
        c.strokeStyle = hue; c.lineWidth = 1.3;
        rr(c, sx + 1.5, sy + 1.5, sw - 3, sh - 3, 2); c.stroke();
        c.restore();
        c.fillStyle = hue;
        c.font = '11px "Bebas Neue", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(b.sign, sx + sw / 2, sy + sh / 2 + 0.8);
        // support struts
        c.strokeStyle = '#161120'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(sx + 8, sy + sh); c.lineTo(sx + 4, sy + sh + 5); c.moveTo(sx + sw - 8, sy + sh); c.lineTo(sx + sw - 4, sy + sh + 5); c.stroke();
      }
    } else {
      // Sloped terracotta roof
      const apexY = 1;
      const eaveY = depth + 4;
      c.fillStyle = 'rgba(8,6,16,0.35)';
      c.beginPath(); c.moveTo(3, eaveY + 1); c.lineTo(w / 2 + 3, apexY + 3); c.lineTo(w + 2, eaveY + 1); c.closePath(); c.fill();
      const rg = c.createLinearGradient(0, apexY, w, eaveY);
      rg.addColorStop(0, shade(pal.roof, 0.3));
      rg.addColorStop(0.45, pal.roof);
      rg.addColorStop(1, shade(pal.roof, -0.32));
      c.fillStyle = rg;
      c.beginPath();
      c.moveTo(-1, eaveY);
      c.lineTo(w * 0.5, apexY);
      c.lineTo(w + 1, eaveY);
      c.closePath();
      c.fill();
      // tile courses
      c.save();
      c.beginPath(); c.moveTo(-1, eaveY); c.lineTo(w * 0.5, apexY); c.lineTo(w + 1, eaveY); c.closePath(); c.clip();
      c.strokeStyle = 'rgba(40,18,28,0.3)';
      c.lineWidth = 1;
      const courses = 5;
      for (let i = 1; i <= courses; i++) {
        const yy = lerp(apexY, eaveY, i / (courses + 0.5));
        c.beginPath(); c.moveTo(0, yy); c.quadraticCurveTo(w / 2, yy + 2.5, w, yy); c.stroke();
      }
      for (let row = 0; row < courses; row++) {
        const y0 = lerp(apexY, eaveY, row / (courses + 0.5));
        if (y0 < apexY + 5) continue;
        const yy = lerp(apexY, eaveY, (row + 0.5) / (courses + 0.5));
        const half = (yy - apexY) / (eaveY - apexY) * (w / 2);
        for (let x = w / 2 - half; x < w / 2 + half; x += 11) {
          c.beginPath(); c.arc(x + (row % 2 ? 5.5 : 0), yy, 5, 0.1, Math.PI - 0.1); c.stroke();
        }
      }
      // mossy patches
      for (let i = 0; i < 4; i++) {
        c.fillStyle = rng() > 0.5 ? 'rgba(40,70,54,0.25)' : 'rgba(255,200,140,0.09)';
        c.beginPath(); c.ellipse(rng() * w, depth * (0.4 + rng() * 0.5), 8 + rng() * 14, 3 + rng() * 5, 0, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      // ridge & eave highlights
      c.strokeStyle = 'rgba(255,205,150,0.42)';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(w * 0.5, apexY + 1); c.lineTo(w + 1, eaveY - 1); c.stroke();
      c.strokeStyle = shade(pal.roof, -0.42);
      c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(0, eaveY); c.lineTo(w, eaveY); c.stroke();
      c.strokeStyle = 'rgba(255,180,120,0.3)';
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(0, eaveY - 1.6); c.lineTo(w, eaveY - 1.6); c.stroke();
      // small gable window
      if (w > 170) {
        const gx = w / 2;
        c.fillStyle = '#1a1524';
        c.fillRect(gx - 7, eaveY * 0.52, 14, 12);
        c.fillStyle = rng() > 0.5 ? '#ffd488' : '#2d3854';
        c.fillRect(gx - 5, eaveY * 0.52 + 2, 10, 8);
        c.fillStyle = '#1a1524';
        c.fillRect(gx - 0.7, eaveY * 0.52 + 2, 1.4, 8);
      }
      if (b.hasDish) drawDish(c, 18 + rng() * (w - 36), eaveY * 0.74, 0.85);
      if (rng() > 0.4) {
        const ax = w * 0.78, ay = eaveY * 0.52;
        c.strokeStyle = '#1b1424'; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(ax, ay + 14); c.lineTo(ax, ay - 10); c.moveTo(ax - 6, ay - 4); c.lineTo(ax + 6, ay - 4); c.moveTo(ax - 4, ay + 1); c.lineTo(ax + 4, ay + 1); c.stroke();
      }
    }

    // right-edge warm rim light
    const rim = c.createLinearGradient(w - 7, 0, w, 0);
    rim.addColorStop(0, 'rgba(255,184,120,0)');
    rim.addColorStop(1, 'rgba(255,184,120,0.4)');
    c.fillStyle = rim;
    c.fillRect(w - 7, 2, 7, h - 5);
  });
}
