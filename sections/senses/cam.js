// Drag the stage to swing a 3D camera round its subject: { yaw, lift } to add to the camera's own path.
export function orbit(ctx, lim = 1.3) {
  const o = { yaw: 0, lift: 0 };
  let last = null;
  ctx.drag(ctx.stage, {
    start: (p) => { last = p; },
    move: (p) => { o.yaw = Math.max(-lim, Math.min(lim, o.yaw - (p.x - last.x) * 0.008)); o.lift = Math.max(-0.3, Math.min(0.9, o.lift + (p.y - last.y) * 0.005)); last = p; },
  });
  return o;
}

// The cheap path: when frames come slowly (no graphics chip), draw fewer pixels, in two steps.
export function thrift(ctx, renderer) {
  let slow = 0, level = 0;
  if (ctx.reducedMotion) return;                                // a still picture has no need of speed
  ctx.loop((t, dt) => {
    if (!(dt > 0) || dt > 1.5) return;
    slow = dt > 0.07 ? slow + 1 : Math.max(0, slow - 2);
    if (slow >= 6 && level < 2) { level++; slow = 0; renderer.setPixelRatio(level === 1 ? 1 : 0.6); }
  });
}