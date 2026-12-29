// Movement helpers shared by the player, enemies and projectiles.
// Characters stay inside the union of paved walk rects and are pushed out of solid props.

export function pointInWalk(x, y, world) {
  const rects = world.walkRects;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  }
  return false;
}

export function gateBand(game) {
  const g = game.world.gateRect;
  return { x: g.x - 8, y: g.y - 20, w: g.w + 16, h: g.h + 40 };
}

/** True when a circle at (x,y) with visual radius r fits on the pavement. */
export function canStand(x, y, r, world, game) {
  const k = r * 0.68;
  if (!pointInWalk(x, y, world)) return false;
  if (!pointInWalk(x + k, y, world)) return false;
  if (!pointInWalk(x - k, y, world)) return false;
  if (!pointInWalk(x, y + k, world)) return false;
  if (!pointInWalk(x, y - k, world)) return false;
  // diagonal probes keep corners from cutting through curbs
  const d = k * 0.72;
  if (!pointInWalk(x + d, y + d, world)) return false;
  if (!pointInWalk(x - d, y + d, world)) return false;
  if (!pointInWalk(x + d, y - d, world)) return false;
  if (!pointInWalk(x - d, y - d, world)) return false;
  if (game && (game.gateOpen || 0) < 0.55) {
    const g = gateBand(game);
    if (x + k > g.x && x - k < g.x + g.w && y + k > g.y && y - k < g.y + g.h) return false;
  }
  return true;
}

export function isBlockedAt(x, y, r, world, game) {
  if (!pointInWalk(x, y, world)) return true;
  if (!canStand(x, y, r, world, game)) return true;
  const bl = world.blockers;
  for (const c of bl.circles) {
    const dx = x - c.x, dy = y - c.y;
    if (dx * dx + dy * dy < (c.r + r * 0.7) * (c.r + r * 0.7)) return true;
  }
  for (const rc of bl.rects) {
    const cx = Math.max(rc.x, Math.min(x, rc.x + rc.w));
    const cy = Math.max(rc.y, Math.min(y, rc.y + rc.h));
    const dx = x - cx, dy = y - cy;
    if (dx * dx + dy * dy < (r * 0.7) * (r * 0.7)) return true;
  }
  if ((game.gateOpen || 0) < 0.55) {
    const g = gateBand(game);
    if (x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) return true;
  }
  return false;
}

export function resolveBlockers(ent, world, game) {
  const r = ent.r * 0.82;
  const bl = world.blockers;
  // circles: push out
  for (const c of bl.circles) {
    const dx = ent.x - c.x, dy = ent.y - c.y;
    const min = c.r + r * 0.72;
    const d2 = dx * dx + dy * dy;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 0.001;
      const push = min - d;
      ent.x += (dx / d) * push;
      ent.y += (dy / d) * push;
    }
  }
  // rects: push out along the smallest penetration
  for (const rc of bl.rects) {
    const cx = Math.max(rc.x, Math.min(ent.x, rc.x + rc.w));
    const cy = Math.max(rc.y, Math.min(ent.y, rc.y + rc.h));
    let dx = ent.x - cx, dy = ent.y - cy;
    let d2 = dx * dx + dy * dy;
    const rr = r * 0.72;
    if (d2 < rr * rr) {
      let nx, ny, push;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        nx = dx / d; ny = dy / d; push = rr - d;
      } else {
        // centre is inside the rect: exit via nearest face
        const left = ent.x - rc.x, right = rc.x + rc.w - ent.x;
        const top = ent.y - rc.y, bottom = rc.y + rc.h - ent.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) { nx = -1; ny = 0; push = left + rr; }
        else if (m === right) { nx = 1; ny = 0; push = right + rr; }
        else if (m === top) { nx = 0; ny = -1; push = top + rr; }
        else { nx = 0; ny = 1; push = bottom + rr; }
      }
      ent.x += nx * push;
      ent.y += ny * push;
    }
  }
  // gate band
  if ((game.gateOpen || 0) < 0.55) {
    const g = gateBand(game);
    const cx = Math.max(g.x, Math.min(ent.x, g.x + g.w));
    const cy = Math.max(g.y, Math.min(ent.y, g.y + g.h));
    const dx = ent.x - cx, dy = ent.y - cy;
    const d2 = dx * dx + dy * dy;
    const rr = r * 0.72;
    if (d2 < rr * rr) {
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        ent.x += (dx / d) * (rr - d);
        ent.y += (dy / d) * (rr - d);
      } else {
        // inside the gate band: push toward the nearest vertical exit
        const up = ent.y - g.y, down = g.y + g.h - ent.y;
        if (up < down) ent.y = g.y - rr - 0.5;
        else ent.y = g.y + g.h + rr + 0.5;
      }
    }
  }
}

/**
 * Move an entity by (dx, dy), sliding along curbs and solid props.
 * Returns true when the entity actually moved.
 */
export function moveCircle(ent, dx, dy, world, game) {
  if (!dx && !dy) return false;
  const r = ent.r;
  const ox = ent.x, oy = ent.y;
  let nx = ent.x + dx;
  if (canStand(nx, ent.y, r, world, game)) ent.x = nx;
  else if (canStand(ent.x + dx * 0.35, ent.y, r, world, game)) ent.x += dx * 0.35;
  let ny = ent.y + dy;
  if (canStand(ent.x, ny, r, world, game)) ent.y = ny;
  else if (canStand(ent.x, ent.y + dy * 0.35, r, world, game)) ent.y += dy * 0.35;
  resolveBlockers(ent, world, game);
  // never end up outside the pavement after a push-out
  if (!canStand(ent.x, ent.y, r * 0.8, world, game)) {
    if (canStand(ox, oy, r * 0.8, world, game)) { ent.x = ox; ent.y = oy; }
  }
  return Math.abs(ent.x - ox) + Math.abs(ent.y - oy) > 0.2;
}
