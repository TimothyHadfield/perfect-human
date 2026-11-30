// Extra senses: one visual per change in data/parts.js (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const { label, panel, swimmer, fish, walker } = await import('./senses/draw.js' + Q);
const views = await import('./senses/views.js' + Q);
const { righting } = await import('./senses/fall.js' + Q);

/* ================= 4. whiskers that track wakes ================= */
// Two pools with the same fish. It darts off when the swimmer comes close and is soon lost in the murk.
// Its tail leaves a street of swirls behind; whiskers feel them, so that swimmer stays on its trail.
function wake(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU, rng } = kit;
  const SIGHT = 0.16, REACH = 0.075, LEN = 0.27, MOTES = 380;       // world units: the view is 1 high
  const aspect = () => Math.max(0.4, (ctx.split ? ctx.w / 2 : ctx.w) / Math.max(1, ctx.h));
  const turnTo = (a, to, max) => a + clamp(((to - a + Math.PI) % TAU + TAU) % TAU - Math.PI, -max, max);
  let aim = null, lastT = -1;

  function world(perfect) {
    const r = rng(11), A = aspect();
    const W = {
      perfect, r, A, time: 0, vort: [], motes: [],
      fish: { x: 0.62 * A, y: 0.42, a: 2.4, v: 0.1, dart: 0, rest: 1.5, flee: 0, laid: 0, flip: 1, wag: 0 },
      sw: { x: 0.24 * A, y: 0.74, a: -0.5, v: 0.1, drift: 0.3, seen: null, feel: 0, kick: 0 },
    };
    for (let i = 0; i < MOTES; i++) W.motes.push({ x: r() * A, y: r(), vx: 0, vy: 0 });
    return W;
  }
  // the water's speed at a point: every swirl turns the water around it, more weakly as it ages and spreads
  const out = [0, 0];
  function flow(W, x, y) {
    let vx = 0, vy = 0;
    for (const v of W.vort) {
      const dx = x - v.x, dy = y - v.y;
      if (dx > 0.17 || dx < -0.17 || dy > 0.17 || dy < -0.17) continue;
      const age = W.time - v.born, rc = 0.012 + 0.0022 * age, k = v.g * Math.exp(-age / 9) / (dx * dx + dy * dy + rc * rc);
      vx -= dy * k; vy += dx * k;
    }
    out[0] = vx; out[1] = vy;
    return out;
  }
  function step(W, dt, motes) {
    const F = W.fish, S = W.sw, T = W.time, A = W.A;
    // the fish
    let tx, ty;
    if (aim) { tx = aim[0] * A; ty = aim[1]; }
    else { tx = A * (0.5 + 0.33 * Math.sin(0.23 * T + 1.3) + 0.08 * Math.sin(0.71 * T)); ty = 0.5 + 0.3 * Math.sin(0.31 * T + 0.4) + 0.07 * Math.sin(0.9 * T); }
    const hx = S.x + Math.cos(S.a) * LEN * 0.3, hy = S.y + Math.sin(S.a) * LEN * 0.3;       // the swimmer's face
    const gap = Math.hypot(F.x - hx, F.y - hy), far = Math.hypot(tx - F.x, ty - F.y);
    F.rest -= dt;
    if (!aim && gap < 0.115 && F.rest <= 0) { F.dart = 0.7; F.rest = 2.4; F.flee = Math.atan2(F.y - hy, F.x - hx) + (W.r() - 0.5) * 1.5; }
    let want = Math.atan2(ty - F.y, tx - F.x), sp = aim ? Math.min(0.42, far * 3.5) : 0.1 * clamp(far * 8, 0.35, 1);
    if (F.dart > 0) { F.dart -= dt; want = F.flee; sp = 0.5; }
    if (F.x < 0.08 || F.x > A - 0.08 || F.y < 0.08 || F.y > 0.92) want = Math.atan2(0.5 - F.y, A / 2 - F.x);
    F.a = turnTo(F.a, want, (F.dart > 0 ? 9 : 3.4) * dt);
    F.v = lerp(F.v, sp, Math.min(1, dt * 6));
    F.x = clamp(F.x + Math.cos(F.a) * F.v * dt, 0.03, A - 0.03); F.y = clamp(F.y + Math.sin(F.a) * F.v * dt, 0.03, 0.97);
    F.wag += dt * (5 + F.v * 70);
    F.laid += F.v * dt;
    if (F.laid > 0.028) {                                      // each tail beat sheds a swirl, turning the other way from the last
      F.laid = 0; F.flip = -F.flip;
      W.vort.push({ x: F.x - Math.cos(F.a) * 0.035 - Math.sin(F.a) * 0.011 * F.flip, y: F.y - Math.sin(F.a) * 0.035 + Math.cos(F.a) * 0.011 * F.flip, g: F.flip * 0.0017 * (0.7 + F.v * 2.4), born: T });
    }
    while (W.vort.length && T - W.vort[0].born > 22) W.vort.shift();
    // the swimmer
    let go = null, sp2 = 0.085;
    S.feel = Math.max(0, S.feel - dt * 1.5);
    if (gap < SIGHT) { go = [F.x, F.y]; S.seen = [F.x, F.y]; sp2 = 0.2 * clamp((gap - 0.05) / 0.05); }
    else if (W.perfect) {
      for (let i = W.vort.length - 1; i >= 0; i--) {             // the newest swirl the whiskers can reach
        const v = W.vort[i];
        if (T - v.born > 19) break;
        if (Math.hypot(v.x - hx, v.y - hy) < REACH) { const n = W.vort[Math.min(W.vort.length - 1, i + 3)]; go = [n.x, n.y]; S.feel = 1; S.seen = null; sp2 = 0.2; break; }
      }
    }
    if (!go && S.seen) { go = S.seen; sp2 = 0.17; if (Math.hypot(S.seen[0] - hx, S.seen[1] - hy) < 0.04) S.seen = null; }
    if (go) S.a = turnTo(S.a, Math.atan2(go[1] - hy, go[0] - hx), 2.6 * dt);
    else {                                                       // nothing to go on: a slow, aimless search
      S.drift = clamp(S.drift + (W.r() - 0.5) * dt * 2.4, -0.8, 0.8);
      S.a += S.drift * dt * 0.8 + (W.perfect ? Math.sin(T * 2.1) * dt * 0.9 : 0);
      if (hx < 0.12 || hx > A - 0.12 || hy < 0.12 || hy > 0.88) S.a = turnTo(S.a, Math.atan2(0.5 - S.y, A / 2 - S.x), 1.8 * dt);
    }
    S.v = lerp(S.v, sp2, Math.min(1, dt * 3));
    S.x = clamp(S.x + Math.cos(S.a) * S.v * dt, 0.06, A - 0.06); S.y = clamp(S.y + Math.sin(S.a) * S.v * dt, 0.06, 0.94);
    S.kick += dt * (3 + S.v * 42);
    // dust in the water, carried by the swirls
    if (motes) for (const m of W.motes) {
      const f = flow(W, m.x, m.y);
      m.vx = lerp(m.vx, f[0], 0.3); m.vy = lerp(m.vy, f[1], 0.3);
      m.x += (m.vx + 0.004 * Math.sin(m.y * 9 + T * 0.3)) * dt; m.y += (m.vy + 0.003 * Math.cos(m.x * 7 + T * 0.23)) * dt;
      if (m.x < 0) m.x += A; else if (m.x > A) m.x -= A;
      if (m.y < 0) m.y += 1; else if (m.y > 1) m.y -= 1;
    }
    W.time = T + dt;
  }
  function fit(W, A) {                                           // the stage changed shape: keep everything in the water
    if (Math.abs(A - W.A) < 0.002) return;
    const k = A / W.A;
    W.fish.x *= k; W.sw.x *= k;
    for (const v of W.vort) v.x *= k;
    for (const m of W.motes) m.x *= k;
    W.A = A;
  }
  const worlds = [world(false), world(true)];
  for (const W of worlds) for (let i = 0; i < 400; i++) step(W, 1 / 30, i > 310);     // start mid-chase, not at the start line

  const at = (p) => { const vw = ctx.split ? p.w / 2 : p.w; aim = [clamp((ctx.split ? p.x % vw : p.x) / vw, 0.06, 0.94), clamp(p.y / p.h, 0.06, 0.94)]; };
  ctx.drag(ctx.stage, { start: at, move: at, end: () => { aim = null; } });
  ctx.legend([{ color: '#cfeee8', label: 'Wake' }, { color: 'rgba(150,215,210,.5)', label: 'Sight' }]);

  ctx.canvas2d((g, v, t, dt) => {
    if (t !== lastT) { lastT = t; if (dt > 0) for (const W of worlds) { fit(W, v.w / v.h); step(W, dt, true); } }
    const W = worlds[v.i], s = v.h, F = W.fish, S = W.sw;
    fit(W, v.w / v.h);
    const bg = ctx.layer('murk' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const r = rng(5), gr = lg.createLinearGradient(0, 0, v.w * 0.4, v.h);
      gr.addColorStop(0, '#11444a'); gr.addColorStop(1, '#061c24');
      lg.fillStyle = gr; lg.fillRect(0, 0, v.w, v.h);
      for (let i = 0; i < 34; i++) {
        const x = r() * v.w, y = r() * v.h, rad = (0.08 + r() * 0.2) * v.h, bl = lg.createRadialGradient(x, y, 0, x, y, rad);
        const dark = r() < 0.5;
        bl.addColorStop(0, dark ? 'rgba(2,12,16,.2)' : 'rgba(120,190,180,.07)'); bl.addColorStop(1, 'rgba(0,0,0,0)');
        lg.fillStyle = bl; lg.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    });
    g.drawImage(bg, 0, 0, v.w, v.h);
    const hx = (S.x + Math.cos(S.a) * LEN * 0.3) * s, hy = (S.y + Math.sin(S.a) * LEN * 0.3) * s;
    // as far as the swimmer can see
    const sight = g.createRadialGradient(hx, hy, 0, hx, hy, SIGHT * s);
    sight.addColorStop(0, 'rgba(150,215,210,.2)'); sight.addColorStop(0.8, 'rgba(150,215,210,.1)'); sight.addColorStop(1, 'rgba(150,215,210,0)');
    g.fillStyle = sight; g.beginPath(); g.arc(hx, hy, SIGHT * s, 0, TAU); g.fill();
    // the swirls of the wake
    g.lineCap = 'round';
    for (const vt of W.vort) {
      const age = W.time - vt.born, str = Math.exp(-age / 9) * clamp((22 - age) / 3), rc = (0.014 + 0.0026 * age) * s, sp = Math.sign(vt.g), a0 = sp * (age * 1.6 + vt.born * 3);
      g.strokeStyle = `rgba(207,238,232,${0.5 * str})`; g.lineWidth = 1.3;
      for (const k of [0, Math.PI]) { g.beginPath(); g.arc(vt.x * s, vt.y * s, rc, a0 + k, a0 + k + sp * 2.1, sp < 0); g.stroke(); }
    }
    // dust: still water shows as dots, moving water as streaks
    g.strokeStyle = 'rgba(215,240,235,.55)'; g.lineWidth = 1.2; g.beginPath();
    g.fillStyle = 'rgba(200,230,225,.26)';
    for (const m of W.motes) {
      const sp = Math.hypot(m.vx, m.vy);
      if (sp < 0.006) g.fillRect(m.x * s - 0.75, m.y * s - 0.75, 1.5, 1.5);
      else { const k = Math.min(0.5, 0.03 / sp) * s; g.moveTo(m.x * s, m.y * s); g.lineTo(m.x * s - m.vx * k, m.y * s - m.vy * k); }
    }
    g.stroke();
    // the fish
    g.save(); g.translate(F.x * s, F.y * s); g.rotate(F.a); fish(g, 0.085 * s, F.wag); g.restore();
    // the swimmer
    const L = LEN * s;
    g.save(); g.translate(S.x * s, S.y * s); g.rotate(S.a);
    swimmer(g, L, S.kick);
    if (v.perfect) {
      // whiskers: a fan each side of the face; the water bends them, and a bent whisker is a felt one
      const ca = Math.cos(S.a), sa = Math.sin(S.a);
      for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) {
        const bx = 0.318 * L, by = sd * (0.012 + 0.004 * i) * L, an = sd * (0.22 + 0.21 * i), len = L * (0.2 - 0.012 * i);
        const lx = bx + Math.cos(an) * len, ly = by + Math.sin(an) * len;
        const f = flow(W, S.x + (lx * ca - ly * sa) / s, S.y + (lx * sa + ly * ca) / s);
        const along = f[0] * ca + f[1] * sa, across = -f[0] * sa + f[1] * ca;                 // the flow in the swimmer's own frame
        const push = clamp((-along * Math.sin(an) + across * Math.cos(an)) * 9, -0.55, 0.55), felt = clamp(Math.hypot(f[0], f[1]) * 22);
        const ex = bx + Math.cos(an + push) * len, ey = by + Math.sin(an + push) * len;
        g.strokeStyle = felt > 0.15 ? kit.rgba(ctx.accent, 0.55 + 0.45 * felt) : 'rgba(236,244,240,.8)'; g.lineWidth = felt > 0.15 ? 1.5 : 1;
        g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.cos(an) * len * 0.55, by + Math.sin(an) * len * 0.55, ex, ey); g.stroke();
        if (felt > 0.15) { g.fillStyle = kit.rgba(ctx.accent, felt); g.beginPath(); g.arc(ex, ey, 1.6 + 1.6 * felt, 0, TAU); g.fill(); }
      }
    }
    g.restore();
    // the murk: everything beyond the swimmer's sight is dim
    const fog = g.createRadialGradient(hx, hy, SIGHT * 0.7 * s, hx, hy, SIGHT * 1.7 * s);
    fog.addColorStop(0, 'rgba(3,14,18,0)'); fog.addColorStop(1, 'rgba(3,14,18,.4)');
    g.fillStyle = fog; g.fillRect(0, 0, v.w, v.h);
  });
  return null;
}

/* ================= 5. desert ant navigation ================= */
// World units: the shorter side of the view is 1, the origin is its middle, y points down the screen.
function ant(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU, rng, track, splinePoints } = kit;
  const HOME = [-0.3, 0.27], OUT = 6.2, WAIT = 0.5, BACK = 6.4, HOLD = 1.5, CYCLE = OUT + WAIT + BACK + HOLD, PACE = 0.2;
  const inked = 'rgba(96,66,36,.6)';

  // The way back without the sense: a rough guess at the direction, then drifting round in loops.
  function lostPath(from, seed) {
    for (let tries = 0; tries < 10; tries++) {
      const r = rng(seed + tries * 7), pts = [from.slice()];
      let x = from[0], y = from[1], a = Math.atan2(HOME[1] - y, HOME[0] - x) + (r() < 0.5 ? -1 : 1) * (0.55 + 0.4 * r()), curve = (r() < 0.5 ? -1 : 1) * 5, ok = true;
      for (let i = 0; i < BACK * PACE / 0.012; i++) {
        curve = clamp(curve + (r() - 0.5) * 2.6, -11, 11);
        if (Math.abs(curve) < 2.5) curve = 2.5 * Math.sign(curve || 1);
        if (Math.abs(x) > 0.4 || Math.abs(y) > 0.4) a += 0.14 * Math.sign(Math.sin(Math.atan2(-y, -x) - a));     // turn back from the edge
        a += curve * 0.012;
        x += Math.cos(a) * 0.012; y += Math.sin(a) * 0.012;
        if (Math.hypot(x - HOME[0], y - HOME[1]) < 0.11) { ok = false; break; }
        pts.push([x, y]);
      }
      if (ok) return track(pts);
    }
    return track([from.slice(), [from[0] + 0.01, from[1]]]);
  }
  const trip = (out, seed) => {
    const o = track(out), end = out[out.length - 1];
    return { out: o, back: [lostPath(end, seed), track([end.slice(), HOME.slice()])] };
  };
  const tour = trip(splinePoints([HOME, [-0.13, 0.06], [-0.31, -0.19], [-0.07, -0.33], [0.11, -0.13], [0.01, 0.1], [0.25, 0.17], [0.36, -0.07], [0.29, -0.31]], false, 10), 3);
  let own = null, lastT = -1, now = 0, finger = null;       // own: the visitor's walk { pts, held, t1, trip }

  const where = (p) => {
    const vw = ctx.split ? p.w / 2 : p.w, u = Math.min(vw, p.h);
    return [clamp(((ctx.split ? p.x % vw : p.x) - vw / 2) / u, -0.47, 0.47), clamp((p.y - p.h / 2) / u, -0.47, 0.47)];
  };
  ctx.drag(ctx.stage, {
    start: (p) => { own = { pts: [HOME.slice()], held: true, t1: 0, trip: null }; finger = where(p); },
    move: (p) => { finger = where(p); },
    end: () => { if (!own) return; if (own.pts.length < 2) { own = null; return; } own.held = false; own.t1 = now; own.trip = trip(own.pts, 17 + own.pts.length); },
  });

  // footprints along a path, from distance d0 to d1
  function prints(g, tr, d0, d1, u, col) {
    g.fillStyle = col;
    const a = [0, 0], b = [0, 0];
    for (let d = Math.max(0.012, Math.ceil(d0 / 0.024) * 0.024), i = Math.round(d / 0.024); d <= d1; d += 0.024, i++) {
      tr.at(d, a); tr.at(d - 0.012, b);
      const an = Math.atan2(a[1] - b[1], a[0] - b[0]), sd = i % 2 ? 1 : -1;
      g.beginPath(); g.ellipse((a[0] - Math.sin(an) * 0.008 * sd) * u, (a[1] + Math.cos(an) * 0.008 * sd) * u, 0.0085 * u, 0.0042 * u, an, 0, TAU); g.fill();
    }
  }

  ctx.canvas2d((g, v, t, dt) => {
    now = t;
    if (t !== lastT) {
      lastT = t;
      if (own && own.held && finger && dt > 0) {                 // the walker follows the finger at a walking pace
        const p = own.pts[own.pts.length - 1], d = Math.hypot(finger[0] - p[0], finger[1] - p[1]), stepLen = Math.min(d, 0.5 * dt);
        if (d > 0.012) own.pts.push([p[0] + (finger[0] - p[0]) / d * stepLen, p[1] + (finger[1] - p[1]) / d * stepLen]);
      }
      if (own && !own.held && t - own.t1 > BACK + HOLD + 1) own = null;
    }
    const u = Math.min(v.w, v.h);
    // the sand: painted once
    const sand = ctx.layer('sand' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const r = rng(9), base = lg.createLinearGradient(0, 0, v.w * 0.5, v.h);
      base.addColorStop(0, '#e3c189'); base.addColorStop(1, '#cfa468');
      lg.fillStyle = base; lg.fillRect(0, 0, v.w, v.h);
      lg.lineCap = 'round';
      // dune crests: a sunlit side and a shaded side, built from soft overlapping strokes
      for (let i = 0; i < 7; i++) {
        const y0 = (-0.1 + i * 0.19 + r() * 0.06) * v.h, amp = (0.03 + r() * 0.04) * v.h, ph = r() * TAU, fr = 1.3 + r() * 1.6;
        const crest = (x) => y0 + amp * Math.sin(x / v.w * fr * TAU + ph) + x * 0.12;
        for (const [off, col] of [[-1, '255,238,196'], [1, '128,88,44']]) for (let k = 0; k < 6; k++) {
          lg.strokeStyle = `rgba(${col},.045)`; lg.lineWidth = u * (0.075 - k * 0.011);
          lg.beginPath();
          for (let x = -20; x <= v.w + 20; x += 12) { const y = crest(x) + off * u * (0.03 - k * 0.002); if (x === -20) lg.moveTo(x, y); else lg.lineTo(x, y); }
          lg.stroke();
        }
      }
      // wind ripples
      lg.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const x = r() * v.w, y = r() * v.h, len = (0.04 + r() * 0.1) * u, ph = r() * TAU;
        lg.strokeStyle = r() < 0.5 ? 'rgba(120,84,44,.13)' : 'rgba(255,240,205,.16)';
        lg.beginPath();
        for (let k = 0; k <= 8; k++) { const xx = x + len * k / 8, yy = y + xx * 0.12 - x * 0.12 + Math.sin(k * 0.9 + ph) * 1.6; if (k) lg.lineTo(xx, yy); else lg.moveTo(xx, yy); }
        lg.stroke();
      }
      for (let i = 0; i < 1500; i++) { lg.fillStyle = r() < 0.5 ? 'rgba(110,76,40,.16)' : 'rgba(255,244,214,.2)'; lg.fillRect(r() * v.w, r() * v.h, 1.2, 1.2); }
      for (let i = 0; i < 9; i++) {                             // a few stones
        const x = r() * v.w, y = r() * v.h, rr = (0.004 + r() * 0.006) * u;
        lg.fillStyle = 'rgba(70,46,24,.32)'; lg.beginPath(); lg.ellipse(x + rr * 0.8, y + rr * 0.8, rr * 1.4, rr * 0.8, 0.6, 0, TAU); lg.fill();
        lg.fillStyle = '#9c8468'; lg.beginPath(); lg.ellipse(x, y, rr * 1.2, rr * 0.9, r() * 3, 0, TAU); lg.fill();
      }
      // home: a tent, lit from the upper left
      const hx = v.w / 2 + HOME[0] * u, hy = v.h / 2 + HOME[1] * u, ts = 0.062 * u;
      lg.save(); lg.translate(hx, hy);
      lg.fillStyle = 'rgba(64,40,18,.34)'; lg.beginPath(); lg.moveTo(-ts, ts * 0.2); lg.lineTo(ts * 1.9, ts * 1.5); lg.lineTo(ts * 0.6, ts * 1.9); lg.lineTo(-ts * 0.6, ts); lg.fill();
      lg.rotate(0.35);
      const faces = [[[-1, -1], [1, -1], '#f6f0e2'], [[1, -1], [1, 1], '#b9ae98'], [[1, 1], [-1, 1], '#8f8572'], [[-1, 1], [-1, -1], '#ddd4c0']];
      for (const [a, b, col] of faces) { lg.fillStyle = col; lg.beginPath(); lg.moveTo(0, 0); lg.lineTo(a[0] * ts, a[1] * ts); lg.lineTo(b[0] * ts, b[1] * ts); lg.fill(); }
      lg.strokeStyle = 'rgba(70,56,40,.55)'; lg.lineWidth = 1; lg.strokeRect(-ts, -ts, ts * 2, ts * 2);
      lg.beginPath(); lg.moveTo(-ts, -ts); lg.lineTo(ts, ts); lg.moveTo(ts, -ts); lg.lineTo(-ts, ts); lg.stroke();
      lg.restore();
    });
    g.drawImage(sand, 0, 0, v.w, v.h);
    label(g, kit, 'Home', v.w / 2 + HOME[0] * u, v.h / 2 + (HOME[1] + 0.105) * u, { size: v.w > 560 ? 14 : 12, color: '#4a3620', align: 'center', weight: 700 });

    // where the walk stands
    let tr, outLen, back = -1, fade = 1;
    if (own) {
      tr = own.trip || { out: track(own.pts), back: null };
      outLen = tr.out.len;
      if (!own.held) { back = t - own.t1; fade = 1 - smooth(BACK + HOLD + 0.4, BACK + HOLD + 1, back); }
    } else {
      const tt = ctx.reducedMotion ? t : t % CYCLE;
      tr = tour; outLen = tr.out.len * clamp(tt / OUT);
      if (tt > OUT + WAIT) back = tt - OUT - WAIT;
      fade = Math.min(smooth(0, 0.4, tt), 1 - smooth(CYCLE - 0.4, CYCLE, tt));
    }
    const way = back >= 0 && tr.back ? tr.back[v.i] : null, backLen = way ? Math.min(way.len, back * PACE) : 0;
    const pos = way ? way.at(backLen) : tr.out.at(outLen), prev = way ? way.at(backLen - 0.012) : tr.out.at(outLen - 0.012);
    const moving = way ? (backLen < way.len ? 1 : 0) : (own ? (own.held ? 1 : 0) : (outLen < tr.out.len ? 1 : 0));
    const heading = Math.hypot(pos[0] - prev[0], pos[1] - prev[1]) > 1e-5 ? Math.atan2(pos[1] - prev[1], pos[0] - prev[0]) : 0;
    const home = Math.hypot(HOME[0] - pos[0], HOME[1] - pos[1]), toHome = Math.atan2(HOME[1] - pos[1], HOME[0] - pos[0]);

    g.save(); g.translate(v.w / 2, v.h / 2); g.globalAlpha = fade;
    if (v.perfect && home > 0.05) {
      // the running sum of every step and turn: one straight line home, always known
      const x0 = pos[0] * u, y0 = pos[1] * u, x1 = HOME[0] * u, y1 = HOME[1] * u;
      g.lineCap = 'round';
      g.strokeStyle = kit.rgba(ctx.accent, 0.3); g.lineWidth = 0.02 * u; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = kit.rgba('#0c5a4c', 0.9); g.lineWidth = 2; g.setLineDash([7, 6]); g.lineDashOffset = -t * 22;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
    }
    prints(g, tr.out, 0, outLen, u, inked);
    if (way) prints(g, way, 0, backLen, u, inked);
    // the walker and their shadow
    g.save(); g.translate(pos[0] * u, pos[1] * u);
    g.fillStyle = 'rgba(64,40,18,.3)'; g.beginPath(); g.ellipse(0.02 * u, 0.02 * u, 0.034 * u, 0.017 * u, 0.6, 0, TAU); g.fill();
    g.rotate(heading);
    walker(g, 0.062 * u, (way ? backLen : outLen) * 130, moving);
    g.restore();
    if (v.perfect && home > 0.05) {                             // the arrow the walker carries in their head
      const ax = (pos[0] + Math.cos(toHome) * 0.07) * u, ay = (pos[1] + Math.sin(toHome) * 0.07) * u;
      g.save(); g.translate(ax, ay); g.rotate(toHome);
      g.fillStyle = '#0c5a4c'; g.beginPath(); g.moveTo(0.03 * u, 0); g.lineTo(-0.006 * u, -0.018 * u); g.lineTo(0.002 * u, 0); g.lineTo(-0.006 * u, 0.018 * u); g.fill();
      g.restore();
    }
    g.restore();
  }, { stillAt: OUT + WAIT + 2.8 });
  return null;
}

/* ================= 7. also echolocation and flow sensing ================= */
function also(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU, rng, spline, splinePoints } = kit;
  const SOUND = 0.5, EVERY = 3.1, FADE = 2.6;                  // how fast a click spreads (view heights a second), how often, how long an echo stays in mind
  let mode = 0, now = 0, lastT = -1, lead = null;
  const taps = [];
  ctx.stepper({ label: 'Sense', options: ['Echolocation', 'Flow sensing'], value: 0, onChange: (i) => { mode = i; } });
  const at = (p) => { const vw = ctx.split ? p.w / 2 : p.w; return [clamp((ctx.split ? p.x % vw : p.x) / vw), clamp(p.y / p.h)]; };
  ctx.drag(ctx.stage, {
    start: (p) => { if (mode === 0) { taps.push(now); if (taps.length > 6) taps.shift(); } else lead = at(p); },
    move: (p) => { if (mode === 1) lead = at(p); },
  });

  // --- echolocation: a dark cave pool from above; each click comes back off whatever is there ---
  const r0 = rng(21);
  const rocks = [[0.2, 0.3, 0.13], [0.7, 0.2, 0.11], [0.84, 0.58, 0.1], [0.14, 0.66, 0.085], [0.5, 0.42, 0.06]].map(([x, y, rad]) => {
    const n = 9, ctrl = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, k = rad * (0.72 + 0.5 * r0()); ctrl.push([Math.cos(a) * k, Math.sin(a) * k * (0.8 + 0.3 * r0())]); }
    return { x, y, rad, ctrl, pts: splinePoints(ctrl, true, 5) };
  });
  const lastClick = (t, d) => {                                 // when the newest click that has got this far went past
    let best = -99;
    const n = Math.floor((t - 0.25) / EVERY);
    for (let k = n; k >= Math.max(0, n - 1); k--) { const pass = 0.25 + k * EVERY + d / SOUND; if (pass <= t) { best = pass; break; } }
    for (const tc of taps) { const pass = tc + d / SOUND; if (pass <= t && pass > best) best = pass; }
    return best;
  };
  function echo(g, v, t) {
    const A = v.w / v.h, s = v.h, hx = 0.5 * A, hy = 0.86, L = 0.25 * s;
    const bg = ctx.layer('cave' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const gr = lg.createRadialGradient(hx * s, hy * s, 0, hx * s, hy * s, 0.9 * s);
      gr.addColorStop(0, '#0d2029'); gr.addColorStop(0.35, '#07131a'); gr.addColorStop(1, '#02060a');
      lg.fillStyle = gr; lg.fillRect(0, 0, v.w, v.h);
    });
    g.drawImage(bg, 0, 0, v.w, v.h);
    if (v.perfect) {
      g.lineJoin = 'round'; g.lineCap = 'round';
      for (const rk of rocks) {
        const cx = rk.x * A, cy = rk.y, d0 = Math.hypot(cx - hx, cy - hy) - rk.rad * 0.8, seen = lastClick(t, d0);
        const b = seen < 0 ? 0 : Math.exp(-(t - seen) / FADE);
        g.save(); g.translate(cx * s, cy * s); g.scale(s, s);
        const shape = spline(rk.ctrl, true);
        // the echo paints the side that faces the clicker; the far side stays unknown
        const toMe = Math.atan2(hy - cy, hx - cx);
        const face = g.createLinearGradient(Math.cos(toMe) * rk.rad, Math.sin(toMe) * rk.rad, -Math.cos(toMe) * rk.rad, -Math.sin(toMe) * rk.rad);
        face.addColorStop(0, kit.rgba('#bff3e6', 0.6 * b)); face.addColorStop(0.55, kit.rgba(ctx.accent, 0.2 * b)); face.addColorStop(1, kit.rgba(ctx.accent, 0));
        g.fillStyle = face; g.fill(shape);
        g.restore();
        for (let i = 0; i < rk.pts.length; i++) {
          const p = rk.pts[i], q = rk.pts[(i + 1) % rk.pts.length], px = cx + p[0], py = cy + p[1];
          const facing = clamp((p[0] * (hx - px) + p[1] * (hy - py)) / (Math.hypot(p[0], p[1]) * Math.hypot(hx - px, hy - py) + 1e-6) * 1.6 + 0.25);
          const pass = lastClick(t, Math.hypot(px - hx, py - hy)), lit = pass < 0 ? 0 : Math.exp(-(t - pass) / FADE) * facing;
          if (lit < 0.02) continue;
          g.strokeStyle = kit.rgba('#d9fff5', lit); g.lineWidth = 1 + 1.6 * lit;
          g.beginPath(); g.moveTo(px * s, py * s); g.lineTo((cx + q[0]) * s, (cy + q[1]) * s); g.stroke();
        }
        // the echo on its way back
        const since = t - seen;
        if (seen > 0 && since * SOUND < d0 + 0.05) {
          const fx = cx + Math.cos(toMe) * rk.rad * 0.8, fy = cy + Math.sin(toMe) * rk.rad * 0.8;
          g.strokeStyle = kit.rgba(ctx.accent, 0.5 * (1 - since * SOUND / (d0 + 0.05))); g.lineWidth = 1.4;
          g.beginPath(); g.arc(fx * s, fy * s, since * SOUND * s, toMe - 0.5, toMe + 0.5); g.stroke();
        }
      }
      // the clicks going out
      const rings = taps.slice();
      for (let k = Math.floor((t - 0.25) / EVERY); k >= 0 && k > Math.floor((t - 0.25) / EVERY) - 2; k--) rings.push(0.25 + k * EVERY);
      for (const tc of rings) {
        const rad = (t - tc) * SOUND;
        if (rad <= 0 || rad > 1.6) continue;
        g.strokeStyle = `rgba(232,246,255,${0.55 * clamp(1 - rad / 1.5)})`; g.lineWidth = 2;
        g.beginPath(); g.arc(hx * s, (hy - 0.07) * s, rad * s, 0, TAU); g.stroke();
      }
    }
    g.save(); g.translate(hx * s, hy * s); g.rotate(-Math.PI / 2); g.globalAlpha = 0.6; swimmer(g, L, t * 2.4); g.restore();
  }

  // --- flow sensing: a fish goes by in the dark; the skin feels the water it pushes ---
  const motes = [];
  const r1 = rng(31);
  for (let i = 0; i < 170; i++) motes.push([r1(), r1(), 0, 0]);
  const fishAt = [0.5, 0.5, 0], SPOTS = [];
  for (const sd of [-1, 1]) {                                  // where the skin's sensors sit, in the swimmer's own frame (x forward, in body lengths)
    for (let i = 0; i < 9; i++) SPOTS.push([0.2 - i * 0.045, sd * (0.108 - Math.abs(i - 2.5) * 0.006 + (i > 5 ? 0.012 : 0))]);
    for (let i = 0; i < 6; i++) SPOTS.push([-0.24 - i * 0.06, sd * (0.088 - i * 0.006)]);
    SPOTS.push([0.3, sd * 0.05]);
  }
  function flowing(g, v, t, dt, fresh) {
    const A = v.w / v.h, s = v.h, cx = 0.5 * A, cy = 0.52, L = 0.36 * s;
    if (fresh) {
      const a = t * 0.55 + 0.4, rr = 0.25 + 0.06 * Math.sin(t * 0.37);
      const tx = lead ? lead[0] * A : cx + Math.cos(a) * rr * Math.min(1.25, A * 1.2), ty = lead ? lead[1] : cy + Math.sin(a) * rr * 1.25;
      const k = dt > 0 ? Math.min(1, dt * 5) : 1, px = fishAt[0], py = fishAt[1];
      fishAt[0] = lerp(px, tx / A, k); fishAt[1] = lerp(py, ty, k);
      if (Math.hypot(fishAt[0] - px, fishAt[1] - py) > 1e-5) fishAt[2] = Math.atan2(fishAt[1] - py, (fishAt[0] - px) * A);
      else if (!lead) fishAt[2] = a + Math.PI / 2;
      for (const m of motes) {                                  // dust drifting past, pushed aside by the fish
        const dx = m[0] * A - fishAt[0] * A, dy = m[1] - fishAt[1], d2 = dx * dx + dy * dy + 0.002;
        m[2] = lerp(m[2], dx / d2 * 0.0011, 0.2); m[3] = lerp(m[3], 0.035 + dy / d2 * 0.0011, 0.2);
        m[0] += m[2] * dt / A; m[1] += m[3] * dt;
        if (m[1] > 1) { m[1] -= 1; m[0] = r1(); }
      }
    }
    const bg = ctx.layer('deep' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const gr = lg.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, 0.8 * s);
      gr.addColorStop(0, '#0c2630'); gr.addColorStop(0.5, '#071820'); gr.addColorStop(1, '#030a0e');
      lg.fillStyle = gr; lg.fillRect(0, 0, v.w, v.h);
    });
    g.drawImage(bg, 0, 0, v.w, v.h);
    g.strokeStyle = 'rgba(190,225,225,.4)'; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath();
    for (const m of motes) { g.moveTo(m[0] * A * s, m[1] * s); g.lineTo((m[0] * A - m[2] * 0.3) * s, (m[1] - m[3] * 0.3) * s); }
    g.stroke();
    const fx = fishAt[0] * A, fy = fishAt[1];
    g.save(); g.translate(fx * s, fy * s); g.rotate(fishAt[2]); fish(g, 0.1 * s, t * 9, 0.75); g.restore();
    g.save(); g.translate(cx * s, cy * s); g.rotate(-Math.PI / 2);
    g.save(); g.globalAlpha = 0.72; swimmer(g, L, t * 2.2); g.restore();
    if (v.perfect) {
      for (const [lx, ly] of SPOTS) {
        const wx = cx + ly * L / s, wy = cy - lx * L / s, d = Math.hypot(wx - fx, wy - fy);
        const felt = 1 / (1 + Math.pow(d / 0.13, 3)) * (0.8 + 0.2 * Math.sin(t * 9));
        if (felt > 0.08) { const gl = g.createRadialGradient(lx * L, ly * L, 0, lx * L, ly * L, (0.02 + 0.05 * felt) * L); gl.addColorStop(0, kit.rgba(ctx.accent, 0.75 * felt)); gl.addColorStop(1, kit.rgba(ctx.accent, 0)); g.fillStyle = gl; g.beginPath(); g.arc(lx * L, ly * L, (0.02 + 0.05 * felt) * L, 0, TAU); g.fill(); }
        g.fillStyle = felt > 0.08 ? kit.rgba('#d9fff5', 0.5 + 0.5 * felt) : 'rgba(150,190,185,.55)';
        g.beginPath(); g.arc(lx * L, ly * L, Math.max(1.3, 0.0075 * L), 0, TAU); g.fill();
      }
    }
    g.restore();
  }

  ctx.canvas2d((g, v, t, dt) => {
    now = t;
    const fresh = t !== lastT || v.i === 0;
    if (t !== lastT) lastT = t;
    if (mode === 0) echo(g, v, t); else flowing(g, v, t, dt, fresh && (v.i === 0 || !ctx.split));
  }, { stillAt: 1.9 });
  return null;
}

/* ================= trade-off: more senses, more cortex ================= */
// The brain from the left side. Units: a box about 1 wide; x to the right (the face is to the left), y down.
function cortex(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU, rng, spline, splinePoints, inPolygon } = kit;
  const GROW = 0.4;                                             // extra cortex with every new sense switched on (the notes say ~30-50%)
  const RIM = [[0.06, 0.47], [0.1, 0.29], [0.24, 0.14], [0.43, 0.065], [0.62, 0.08], [0.79, 0.165], [0.9, 0.3], [0.95, 0.46], [0.9, 0.58], [0.76, 0.635], [0.61, 0.66], [0.47, 0.75], [0.33, 0.775], [0.225, 0.7], [0.245, 0.6], [0.14, 0.585]];
  const SYLVIAN = [[0.245, 0.6], [0.4, 0.535], [0.56, 0.46], [0.69, 0.4]], CENTRAL = [[0.51, 0.075], [0.485, 0.2], [0.45, 0.33], [0.425, 0.45]];
  const PIVOT = [0.58, 0.69];                                   // the brain grows away from where the stem holds it
  const TODAY = [[0.87, 0.44, 0.13, 0.15, 0], [0.5, 0.57, 0.11, 0.045, -0.4], [0.535, 0.27, 0.05, 0.2, 0.16], [0.21, 0.56, 0.05, 0.035, 0]];   // sight, hearing, touch, smell
  const NEW = [[0.72, 0.21, 0.1], [0.3, 0.27, 0.105], [0.37, 0.67, 0.085], [0.19, 0.42, 0.085], [0.66, 0.53, 0.08]];
  let added = 0.62;
  ctx.slider({ label: 'New senses', min: 0, max: 1, value: added, ends: ['None', 'All'], onInput: (x) => { added = x; } });
  ctx.legend([{ color: '#7f9bd6', label: 'Today' }, { color: ctx.accent, label: 'New senses' }]);
  const rim = splinePoints(RIM, true, 8);

  ctx.canvas2d((g, v) => {
    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, v.w, v.h);
    const u = Math.min(v.w / 1.16, v.h / 1.1), ox = (v.w - 1.0 * u) / 2 + 0.01 * u, oy = (v.h - 0.94 * u) / 2 + 0.04 * u;
    const k = Math.sqrt(1 + GROW * added);                      // as wide and as tall as that much more area needs
    const paint = (lg) => {
      const r = rng(4), shape = spline(RIM, true);
      lg.save(); lg.scale(u, u); lg.translate(0.1, 0.1);
      const base = lg.createRadialGradient(0.36, 0.26, 0.05, 0.5, 0.42, 0.62);
      base.addColorStop(0, '#edc2b6'); base.addColorStop(0.6, '#d49f97'); base.addColorStop(1, '#a8706e');
      lg.fillStyle = base; lg.fill(shape);
      lg.save(); lg.clip(shape);
      // folds: short winding grooves that follow the lie of each lobe
      const syl = (x) => 0.6 - (x - 0.245) * 0.45, cen = (y) => 0.51 - (y - 0.075) * 0.23;
      lg.lineCap = 'round'; lg.lineJoin = 'round';
      for (let i = 0; i < 150; i++) {
        let x = 0.04 + r() * 0.92, y = 0.05 + r() * 0.74;
        if (!inPolygon(x, y, rim)) continue;
        let dir;
        if (y > syl(x) + 0.02 && x < 0.74) dir = -0.42;                                    // temporal lobe: along the big fissure
        else if (Math.abs(x - cen(y)) < 0.085 && y < 0.5) dir = 1.8;                       // either side of the central groove
        else if (x < cen(y)) dir = Math.atan2(y - 0.62, x - 0.42) + Math.PI / 2;           // frontal lobe: front to back, arching
        else dir = Math.atan2(y - 0.52, x - 0.66) + Math.PI / 2;                           // parietal and occipital
        const pts = [[x, y]], n = 4 + Math.floor(r() * 5), wob = r() * TAU;
        for (let j = 0; j < n; j++) { const a = dir + Math.sin(j * 1.5 + wob) * 0.75; x += Math.cos(a) * 0.026; y += Math.sin(a) * 0.026; pts.push([x, y]); }
        const path = spline(pts, false);
        lg.save(); lg.translate(-0.004, -0.005); lg.strokeStyle = 'rgba(255,232,224,.3)'; lg.lineWidth = 0.011; lg.stroke(path); lg.restore();
        lg.strokeStyle = 'rgba(92,44,50,.55)'; lg.lineWidth = 0.008; lg.stroke(path);
      }
      for (const [line, wd] of [[SYLVIAN, 0.014], [CENTRAL, 0.011]]) { lg.strokeStyle = 'rgba(70,30,38,.8)'; lg.lineWidth = wd; lg.stroke(spline(line, false)); }
      // what today's senses already use
      for (const [x, y, rx, ry, rot] of TODAY) {
        lg.save(); lg.translate(x, y); lg.rotate(rot); lg.scale(rx, ry);
        const tg = lg.createRadialGradient(0, 0, 0, 0, 0, 1);
        tg.addColorStop(0, 'rgba(96,130,214,.78)'); tg.addColorStop(0.7, 'rgba(96,130,214,.5)'); tg.addColorStop(1, 'rgba(96,130,214,0)');
        lg.fillStyle = tg; lg.beginPath(); lg.arc(0, 0, 1, 0, TAU); lg.fill(); lg.restore();
      }
      const shadeG = lg.createLinearGradient(0, 0.1, 0, 0.8);
      shadeG.addColorStop(0, 'rgba(255,255,255,.07)'); shadeG.addColorStop(0.55, 'rgba(0,0,0,0)'); shadeG.addColorStop(1, 'rgba(30,8,14,.42)');
      lg.fillStyle = shadeG; lg.fillRect(0, 0, 1, 1);
      lg.restore();
      lg.strokeStyle = 'rgba(70,30,38,.9)'; lg.lineWidth = 0.006; lg.stroke(shape);
      lg.restore();
    };
    const stamp = `${Math.round(u)}@${v.dpr}`;
    const brain = ctx.layer('brain', stamp, 1.2 * u, 1.0 * u, v.dpr, paint);
    const under = ctx.layer('under', stamp, 1.2 * u, 1.25 * u, v.dpr, (lg) => {
      lg.save(); lg.scale(u, u); lg.translate(0.1, 0.1);
      // the stem
      const st = lg.createLinearGradient(0.52, 0, 0.66, 0);
      st.addColorStop(0, '#a9807a'); st.addColorStop(0.5, '#dbb8ae'); st.addColorStop(1, '#94696a');
      lg.fillStyle = st; lg.beginPath(); lg.moveTo(0.5, 0.6); lg.bezierCurveTo(0.53, 0.78, 0.55, 0.9, 0.585, 1.02); lg.lineTo(0.655, 1.0); lg.bezierCurveTo(0.63, 0.88, 0.63, 0.76, 0.66, 0.62); lg.fill();
      // the cerebellum: fine leaves
      const cb = new Path2D(); cb.ellipse(0.75, 0.735, 0.155, 0.105, -0.12, 0, TAU);
      const cg = lg.createRadialGradient(0.71, 0.69, 0.02, 0.75, 0.74, 0.17);
      cg.addColorStop(0, '#e1b3a6'); cg.addColorStop(1, '#9d6a66');
      lg.fillStyle = cg; lg.fill(cb);
      lg.save(); lg.clip(cb); lg.strokeStyle = 'rgba(84,40,46,.6)'; lg.lineWidth = 0.004;
      for (let i = 0; i < 16; i++) { lg.beginPath(); lg.ellipse(0.66, 0.62 + i * 0.002, 0.03 + i * 0.016, 0.02 + i * 0.012, 0.3, 0.2, 2.6); lg.stroke(); }
      lg.restore();
      lg.strokeStyle = 'rgba(70,30,38,.85)'; lg.lineWidth = 0.005; lg.stroke(cb);
      lg.restore();
    });
    const place = (x, y) => [ox + (PIVOT[0] + (x - PIVOT[0]) * k) * u, oy + (PIVOT[1] + (y - PIVOT[1]) * k) * u];
    g.drawImage(under, ox - 0.1 * u, oy - 0.1 * u, 1.2 * u, 1.25 * u);
    const tl = place(-0.1, -0.1);
    g.drawImage(brain, tl[0], tl[1], 1.2 * u * k, 1.0 * u * k);
    // the new senses: each takes its own stretch of cortex
    g.save();
    g.translate(ox + PIVOT[0] * u, oy + PIVOT[1] * u); g.scale(u * k, u * k); g.translate(-PIVOT[0], -PIVOT[1]);
    g.clip(spline(RIM, true));
    NEW.forEach(([x, y, rad], i) => {
      const on = smooth(i / NEW.length, (i + 0.8) / NEW.length, added);
      if (on <= 0) return;
      const ng = g.createRadialGradient(x, y, 0, x, y, rad * (0.5 + 0.5 * on));
      ng.addColorStop(0, kit.rgba(ctx.accent, 0.92 * on)); ng.addColorStop(0.7, kit.rgba(ctx.accent, 0.62 * on)); ng.addColorStop(1, kit.rgba(ctx.accent, 0));
      g.fillStyle = ng; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    });
    g.restore();
    // the skull as it is today: the grown brain no longer fits inside it
    const hull = [[0.035, 0.47], [0.075, 0.27], [0.225, 0.115], [0.43, 0.035], [0.63, 0.05], [0.81, 0.14], [0.925, 0.285], [0.975, 0.46], [0.94, 0.63], [0.9, 0.78], [0.79, 0.865], [0.66, 0.87]];
    g.save(); g.translate(ox, oy); g.scale(u, u);
    g.strokeStyle = 'rgba(232,235,242,.85)'; g.lineWidth = 2.2 / u; g.setLineDash([7 / u, 6 / u]); g.lineCap = 'round';
    g.stroke(spline(hull, false));
    g.restore();
    const big = v.w > 700;
    label(g, kit, 'Skull today', ox + 0.93 * u, oy + 0.9 * u, { size: big ? 14 : 12, color: '#e8ebf2', align: 'center', weight: 600 });
  }, { still: true });
  return null;
}

/* ================= the list ================= */
export const demos = [
  {
    id: 'infrared', title: 'Infrared through the TRPA1 channel.',
    caption: { perfect: 'The brain adapts well to new inputs.' }, borrowed: ['Pit viper'],
    help: 'Drag the mouse around. Bring it closer and more channels open.',
    labels: ['Heat', 'TRPA1 channel'],
    mount: views.infrared,
  },
  {
    id: 'magnetic', title: 'Magnetoreception.',
    borrowed: ['Birds'],
    help: 'Drag to look around. The band stays fixed to the planet.',
    labels: ['North'],
    mount: views.magnetic,
  },
  {
    id: 'electric', title: 'Electroreception.',
    borrowed: ['Sharks and platypus'],
    help: 'Move your hand over the sand. A fish is hiding there.',
    labels: [],
    mount: views.electric,
  },
  {
    id: 'whiskers', title: 'Whiskers that track wakes.',
    borrowed: ['Seals'],
    help: 'Drag to lead the fish. It leaves swirls in the water behind it.',
    labels: ['Wake', 'Sight'],
    mount: wake,
  },
  {
    id: 'ant', title: 'Desert ant navigation.',
    borrowed: ['Desert ant'],
    help: 'Drag from the tent to walk your own path. Then let go.',
    labels: ['Home'],
    mount: ant,
  },
  {
    id: 'righting', title: 'Cat righting reflex.',
    borrowed: ['Cat'],
    help: 'Slide to step through the fall. Drag to look from another side.',
    labels: ['Fall', 'Start', 'Landing', 'Slow motion'],
    mount: righting,
  },
  {
    id: 'also', title: 'Also echolocation (Ears) and flow sensing (Skin).',
    help: 'Tap to click. In the other view, drag the fish past the body.',
    labels: ['Sense', 'Echolocation', 'Flow sensing'],
    mount: also,
  },
  {
    id: 'cortex', title: 'Adding major senses means ~30–50% more cortex.',
    caption: 'Bottleneck: brain processing.', sides: false,
    labels: ['New senses', 'None', 'All', 'Today', 'Skull today'],
    mount: cortex,
  },
];
