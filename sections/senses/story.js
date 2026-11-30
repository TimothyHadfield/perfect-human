// The story clock of a screen (docs/story-plan.md). The kit's ctx.story does this job once it is merged
// (branch frame2); until then this stands in for it, with the same fields, so the drawings do not change.
// Every drawing in this section is a pure function of st.t, the story's own seconds.

export function plan(beats) {
  const starts = [];
  let total = 0;
  for (const b of beats) { starts.push(total); total += b.s; }
  return { starts, total };
}

export function story(ctx, beats, o = {}) {
  const { starts, total } = plan(beats);
  if (typeof document !== 'undefined') globalThis.__storyInfo = { starts, total, lengths: beats.map((b) => b.s) };   // read by the film-strip script
  if (typeof ctx.story === 'function') return ctx.story(beats, o);
  const { clamp, ease } = ctx.kit, hold = o.hold === undefined ? 1.2 : o.hold, still = o.still === undefined ? total * 0.6 : o.still;
  const st = {
    t: still, beat: 0, k: 0, seed: 0, playing: true,
    at: (i) => ease.inOut(clamp((st.t - starts[i]) / beats[i].s)),
    span: (a, b, e) => (e || ease.inOut)(clamp((st.t - a) / (b - a))),
    seek() {}, pause() {}, play() {}, hold() {},
    // the stand-in is driven by the drawing's own clock
    own(t) {
      const forced = globalThis.__storyAt, cycle = total + hold;
      st.t = typeof forced === 'number' ? forced : ctx.reducedMotion ? still : Math.min(total, t % cycle);
      st.seed = Math.floor(t / cycle);
      let i = beats.length - 1;
      while (i > 0 && st.t < starts[i]) i--;
      st.beat = i; st.k = clamp((st.t - starts[i]) / beats[i].s);
    },
  };
  return st;
}

// Call once at the top of each draw: it moves the stand-in clock on, and does nothing for the kit's own.
export function tick(st, t) { if (st.own) st.own(t); }

// A 2D camera: world point (x, y) in pixels goes to the middle of the view, magnified z times.
// The point is held back so that the picture's edges never come into view.
export function look(g, v, x, y, z) {
  const mx = v.w / 2 * (1 - 1 / z), my = v.h / 2 * (1 - 1 / z);
  const cx = Math.max(v.w / 2 - mx, Math.min(v.w / 2 + mx, x)), cy = Math.max(v.h / 2 - my, Math.min(v.h / 2 + my, y));
  g.translate(v.w / 2, v.h / 2); g.scale(z, z); g.translate(-cx, -cy);
}
