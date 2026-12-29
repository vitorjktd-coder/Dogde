// Tiny helper to bake detailed 2D art into crisp offscreen sprites.
export function makeSprite(w, h, pad, ss, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil((w + pad * 2) * ss));
  canvas.height = Math.max(1, Math.ceil((h + pad * 2) * ss));
  const c = canvas.getContext('2d');
  c.scale(ss, ss);
  c.translate(pad, pad);
  draw(c, w, h);
  return { canvas, w: w + pad * 2, h: h + pad * 2, pad, ss, vw: w, vh: h };
}

/** Draws a sprite whose artwork occupies (x, y, vw, vh) in world space. */
export function drawSprite(ctx, spr, x, y) {
  ctx.drawImage(spr.canvas, x - spr.pad, y - spr.pad, spr.w, spr.h);
}
