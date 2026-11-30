// A 2D camera for the flat scenes of this section: the world point (x, y), in pixels, goes to the middle
// of the view, magnified z times. The point is held back so that the picture's edges never come into view
// (the kit's ctx.cam2d does not hold back, and these scenes are painted exactly as large as the stage).
export function look(g, v, x, y, z) {
  const mx = v.w / 2 * (1 - 1 / z), my = v.h / 2 * (1 - 1 / z);
  const cx = Math.max(v.w / 2 - mx, Math.min(v.w / 2 + mx, x)), cy = Math.max(v.h / 2 - my, Math.min(v.h / 2 + my, y));
  g.translate(v.w / 2, v.h / 2); g.scale(z, z); g.translate(-cx, -cy);
}
