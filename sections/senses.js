// Extra senses: one animated story per change in data/parts.js (docs/story-plan.md and docs/sections-plan.md).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.
// Each story is the same event for both bodies on one clock, and every drawing is a pure function of that clock.

const Q = new URL(import.meta.url).search;
const { label, swimmer, fish, walker } = await import('./senses/draw.js' + Q);
const { look } = await import('./senses/cam.js' + Q);
const views = await import('./senses/views.js' + Q);
const { righting } = await import('./senses/fall.js' + Q);
const straight = (x) => x;

/* ================= 4. whiskers that track wakes ================= */
// A fish passes and is lost in the murk. Its tail has left a street of swirls behind it; whiskers feel
// them, so that swimmer follows the trail to the fish while the other searches the wrong water.
function wake(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU, rng, track, splinePoints, ease } = kit;
  const st = ctx.story([{ label: 'Fish', s: 3.2 }, { label: 'Lost', s: 2.6, turn: true }, { label: 'Trail', s: 5 }, { label: 'Found', s: 2.4 }], { hold: 1.4, still: 8.6 });
  const SIGHT = 0.17, FEEL = 0.1, LEN = 0.27, GAP = 0.03, SWIM = 9.5, POW = 2.2, MOTES = 300;       // world units: the pool is 1 high
  let made = null;

  // The paths, laid out for a pool A wide. x is given from the middle, in pool heights (narrower on a phone).
  function make(A) {
    const W = Math.min(A, 1.15), at = (pts) => pts.map(([x, y]) => [A / 2 + x * W, y]);
    const fishPts = [[-0.62, 0.5], [-0.3, 0.47], [-0.05, 0.44], [0.22, 0.5], [0.34, 0.68], [0.16, 0.86], [-0.14, 0.84], [-0.3, 0.7], [-0.26, 0.6]];
    const START = [-0.2, 0.26], MID = [-0.14, 0.34];
    const fishTr = track(splinePoints(at(fishPts), false, 10));
    // both swimmers go to where the fish was last seen; one then has a trail to follow
    const ways = [
      track(splinePoints(at([START, MID, fishPts[2], [0.2, 0.47], [0.37, 0.36], [0.31, 0.2], [0.08, 0.13], [-0.14, 0.2]]), false, 10)),
      track(splinePoints(at([START, MID, ...fishPts.slice(2, 7), [-0.23, 0.77]]), false, 10)),
    ];
    const seen = at([fishPts[2]])[0];
    const joins = ways.map((w) => { let best = 9, d = 0; for (let s = 0; s < w.len * 0.6; s += 0.004) { const p = w.at(s), q = Math.hypot(p[0] - seen[0], p[1] - seen[1]); if (q < best) { best = q; d = s; } } return d; });
    const vort = [];
    for (let d = GAP, i = 0; d < fishTr.len; d += GAP, i++) {
      const p = fishTr.at(d).slice(), q = fishTr.at(d + 0.01), a = Math.atan2(q[1] - p[1], q[0] - p[0]), flip = i % 2 ? 1 : -1;
      vort.push({ x: p[0] - Math.sin(a) * 0.011 * flip, y: p[1] + Math.cos(a) * 0.011 * flip, g: flip * 0.0019, born: SWIM * (1 - Math.pow(1 - d / fishTr.len, 1 / POW)) });
    }
    const r = rng(11), motes = [];
    for (let i = 0; i < MOTES; i++) motes.push([r() * A, r(), r() * TAU]);
    return { A, fishTr, ways, joins, vort, motes };
  }
  // the water's speed at a point: every swirl turns the water around it, more weakly as it ages and spreads
  const out = [0, 0];
  function flow(M, x, y, T) {
    let vx = 0, vy = 0;
    for (const v of M.vort) {
      if (v.born > T) break;
      const dx = x - v.x, dy = y - v.y;
      if (dx > 0.17 || dx < -0.17 || dy > 0.17 || dy < -0.17) continue;
      const age = T - v.born, rc = 0.012 + 0.0022 * age, k = v.g * Math.exp(-age / 14) / (dx * dx + dy * dy + rc * rc);
      vx -= dy * k; vy += dx * k;
    }
    out[0] = vx; out[1] = vy;
    return out;
  }
  ctx.legend([{ color: '#cfeee8', label: 'Wake' }, { color: 'rgba(150,215,210,.5)', label: 'Sight' }]);

  ctx.canvas2d((g, v, t) => {
    const T = st.t, s = v.h, A = v.w / v.h;
    if (!made || Math.abs(made.A - A) > 0.002) made = make(A);
    const M = made, way = M.ways[v.i], join = M.joins[v.i];
    // where everything is at this moment
    const fd = M.fishTr.len * (1 - Math.pow(1 - Math.min(1, T / SWIM), POW)), F = M.fishTr.at(fd).slice(), F2 = M.fishTr.at(Math.min(M.fishTr.len, fd + 0.01));
    const fa = fd < M.fishTr.len - 0.011 ? Math.atan2(F2[1] - F[1], F2[0] - F[0]) : -1.2;
    const sd = join * ease.inOut(clamp((T - 1.7) / 3.6)) + (way.len - join) * ease.inOut(clamp((T - 5.9) / 6.6));
    const S = way.at(sd).slice(), S2 = way.at(Math.min(way.len, sd + 0.02)).slice(), S0 = way.at(Math.max(0, sd - 0.02));
    const sa = Math.atan2(S2[1] - S0[1], S2[0] - S0[0]);
    const hx = (S[0] + Math.cos(sa) * LEN * 0.3) * s, hy = (S[1] + Math.sin(sa) * LEN * 0.3) * s;      // the swimmer's face
    const gap = Math.hypot(F[0] * s - hx, F[1] * s - hy) / s;

    g.save();
    const close = st.span(4.6, 5.8) - st.span(7.4, 9.2);      // in close as the face meets the trail
    look(g, v, lerp(v.w / 2, hx, Math.min(1, close * 1.3)), lerp(v.h / 2, hy, Math.min(1, close * 1.3)), 1 + 0.8 * close);
    const bg = ctx.layer('murk' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const r = rng(5), gr = lg.createLinearGradient(0, 0, v.w * 0.4, v.h);
      gr.addColorStop(0, '#1a5a5e'); gr.addColorStop(0.55, '#0e3940'); gr.addColorStop(1, '#08232c');
      lg.fillStyle = gr; lg.fillRect(0, 0, v.w, v.h);
      for (let i = 0; i < 34; i++) {
        const x = r() * v.w, y = r() * v.h, rad = (0.08 + r() * 0.2) * v.h, bl = lg.createRadialGradient(x, y, 0, x, y, rad);
        const dark = r() < 0.5;
        bl.addColorStop(0, dark ? 'rgba(2,12,16,.2)' : 'rgba(120,190,180,.07)'); bl.addColorStop(1, 'rgba(0,0,0,0)');
        lg.fillStyle = bl; lg.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    });
    g.drawImage(bg, 0, 0, v.w, v.h);
    // as far as the swimmer can see
    const sight = g.createRadialGradient(hx, hy, 0, hx, hy, SIGHT * s);
    sight.addColorStop(0, 'rgba(150,215,210,.22)'); sight.addColorStop(0.8, 'rgba(150,215,210,.11)'); sight.addColorStop(1, 'rgba(150,215,210,0)');
    g.fillStyle = sight; g.beginPath(); g.arc(hx, hy, SIGHT * s, 0, TAU); g.fill();
    // the swirls of the wake: the water keeps them long after the fish has gone
    g.lineCap = 'round';
    for (const vt of M.vort) {
      if (vt.born > T) break;
      const age = T - vt.born, str = Math.exp(-age / 14) * clamp(age * 4), rc = (0.013 + 0.0022 * age) * s, sp = Math.sign(vt.g), a0 = sp * (age * 1.6 + vt.born * 3);
      const felt = v.perfect ? clamp(1.6 - Math.hypot(vt.x * s - hx, vt.y * s - hy) / (FEEL * s)) : 0;
      // each swirl: a patch of stirred, paler water, and two arms winding round its middle
      const vx = vt.x * s, vy = vt.y * s, stir = g.createRadialGradient(vx, vy, 0, vx, vy, rc * 2.1);
      stir.addColorStop(0, felt > 0 ? kit.rgba(ctx.accent, 0.1 + 0.3 * felt) : `rgba(170,228,218,${0.15 * str})`); stir.addColorStop(1, 'rgba(170,228,218,0)');
      g.fillStyle = stir; g.beginPath(); g.arc(vx, vy, rc * 2.1, 0, TAU); g.fill();
      for (const k of [0, Math.PI]) for (let j = 0; j < 3; j++) {
        g.strokeStyle = felt > 0 ? kit.rgba(ctx.accent, (0.35 + 0.65 * felt) * (1 - j * 0.3)) : `rgba(215,242,236,${0.4 * str * (1 - j * 0.3)})`; g.lineWidth = (1.5 + felt) * (1 - j * 0.25);
        g.beginPath(); g.arc(vx, vy, rc * (0.42 + 0.29 * j), a0 + k - sp * j * 0.75, a0 + k - sp * (j * 0.75 - 0.8), sp < 0); g.stroke();
      }
    }
    // dust: still water shows as dots, moving water as streaks
    g.strokeStyle = 'rgba(215,240,235,.55)'; g.lineWidth = 1.2; g.beginPath();
    g.fillStyle = 'rgba(200,230,225,.26)';
    for (const m of M.motes) {
      const x = m[0] + 0.012 * Math.sin(0.3 * T + m[2]), y = (m[1] + 0.004 * T) % 1, f = flow(M, x, y, T), sp = Math.hypot(f[0], f[1]);
      if (sp < 0.006) g.fillRect(x * s - 0.75, y * s - 0.75, 1.5, 1.5);
      else { const k = Math.min(0.5, 0.03 / sp) * s; g.moveTo(x * s + f[0] * k * 0.5, y * s + f[1] * k * 0.5); g.lineTo(x * s - f[0] * k * 0.5, y * s - f[1] * k * 0.5); }
    }
    g.stroke();
    // the fish: clear inside the swimmer's sight, a shadow outside it
    g.save(); g.translate(F[0] * s, F[1] * s); g.rotate(fa); fish(g, 0.09 * s, T * (5 + 30 * (1 - Math.min(1, T / SWIM))), lerp(0.36, 1, clamp(1 - (gap - SIGHT) / 0.05))); g.restore();
    // the swimmer
    const L = LEN * s;
    g.save(); g.translate(S[0] * s, S[1] * s); g.rotate(sa);
    swimmer(g, L, sd * 46 + T * 1.6);
    if (v.perfect) {
      // whiskers: a fan each side of the face; the water bends them, and a bent whisker is a felt one
      const ca = Math.cos(sa), sn = Math.sin(sa);
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
        const bx = 0.318 * L, by = side * (0.012 + 0.004 * i) * L, an = side * (0.22 + 0.21 * i), len = L * (0.2 - 0.012 * i);
        const lx = bx + Math.cos(an) * len, ly = by + Math.sin(an) * len;
        const f = flow(M, S[0] + (lx * ca - ly * sn) / s, S[1] + (lx * sn + ly * ca) / s, T);
        const along = f[0] * ca + f[1] * sn, across = -f[0] * sn + f[1] * ca;                 // the flow in the swimmer's own frame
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
    fog.addColorStop(0, 'rgba(3,14,18,0)'); fog.addColorStop(1, 'rgba(3,14,18,.42)');
    g.fillStyle = fog; g.fillRect(0, 0, v.w, v.h);
    g.restore();
  });
  return null;
}

/* ================= 5. desert ant navigation ================= */
// A long wandering walk from the tent, then the way back: one keeps a running sum of every step and turn
// and walks the straight line home; the other can only search.
// World units: the shorter side of the view is 1, the origin is its middle, y points down the screen.
function ant(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU, rng, track, splinePoints } = kit;
  const OUT = 6, TURN = 1.6, BACK = 6.2, PACE = 0.2, HOME = [-0.3, 0.27];
  const st = ctx.story([{ label: 'Wander', s: OUT }, { label: 'Turn', s: TURN, turn: true }, { label: 'Way home', s: BACK }], { hold: 1.6, still: 10.6 });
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
  const outPts = splinePoints([HOME, [-0.13, 0.06], [-0.31, -0.19], [-0.07, -0.33], [0.11, -0.13], [0.01, 0.1], [0.25, 0.17], [0.36, -0.07], [0.29, -0.31]], false, 10);
  const out = track(outPts), END = outPts[outPts.length - 1];
  const back = [lostPath(END, 3), track([END.slice(), HOME.slice()])];

  // footprints along a path, from distance d0 to d1
  function prints(g, tr, d0, d1, u, col) {
    g.fillStyle = col;
    const a = [0, 0], b = [0, 0];
    for (let d = Math.max(0.012, Math.ceil(d0 / 0.024) * 0.024), i = Math.round(d / 0.024); d <= d1; d += 0.024, i++) {
      tr.at(d, a); tr.at(d - 0.012, b);
      const an = Math.atan2(a[1] - b[1], a[0] - b[0]), side = i % 2 ? 1 : -1;
      g.beginPath(); g.ellipse((a[0] - Math.sin(an) * 0.008 * side) * u, (a[1] + Math.cos(an) * 0.008 * side) * u, 0.0085 * u, 0.0042 * u, an, 0, TAU); g.fill();
    }
  }

  ctx.canvas2d((g, v, t) => {
    const T = st.t, u = Math.min(v.w, v.h);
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

    // where the walk stands
    const ko = clamp((T - 0.3) / (OUT - 0.5)), outLen = out.len * lerp(ko, smooth(0, 1, ko), 0.4);
    const way = T > OUT + TURN ? back[v.i] : null, since = T - OUT - TURN;
    const backLen = way ? Math.min(way.len, since * (v.i ? way.len / (BACK - 0.9) : PACE)) : 0;
    const pos = (way ? way.at(backLen) : out.at(outLen)).slice(), prev = way ? way.at(Math.max(0, backLen - 0.012)) : out.at(Math.max(0, outLen - 0.012));
    const moving = way ? (backLen < way.len ? 1 : 0) : (ko > 0 && ko < 1 ? 1 : 0);
    const home = Math.hypot(HOME[0] - pos[0], HOME[1] - pos[1]), toHome = Math.atan2(HOME[1] - pos[1], HOME[0] - pos[0]);
    const turning = st.at(1);                                   // the turning point: which way is home?
    let heading = Math.hypot(pos[0] - prev[0], pos[1] - prev[1]) > 1e-5 ? Math.atan2(pos[1] - prev[1], pos[0] - prev[0]) : -0.9;
    if (!way && ko >= 1) {
      const d = ((toHome - heading + Math.PI) % TAU + TAU) % TAU - Math.PI;
      heading += v.i ? d * turning : 1.1 * Math.sin(turning * 7.5) * (1 - 0.5 * turning);       // one turns straight for home, the other looks about
    }

    g.save();
    // the camera: out from the tent, in on the walker at the turning point, out again for the walk back
    const first = 1 - st.span(0.4, 2.6), second = st.span(OUT - 0.5, OUT + 0.5) - st.span(OUT + TURN - 0.1, OUT + TURN + 1.6);
    look(g, v, v.w / 2 + (HOME[0] * first + pos[0] * second) * u, v.h / 2 + (HOME[1] * first + pos[1] * second) * u, 1 + 1.1 * first + 0.9 * second);
    g.drawImage(sand, 0, 0, v.w, v.h);
    label(g, kit, 'Home', v.w / 2 + HOME[0] * u, v.h / 2 + (HOME[1] + 0.105) * u, { size: v.w > 560 ? 14 : 12, color: '#4a3620', align: 'center', weight: 700 });
    g.translate(v.w / 2, v.h / 2);
    if (v.perfect && home > 0.05) {
      // the running sum of every step and turn: one straight line home, always known
      const x0 = pos[0] * u, y0 = pos[1] * u, x1 = HOME[0] * u, y1 = HOME[1] * u, sure = Math.max(turning, way ? 1 : 0);
      g.lineCap = 'round';
      g.strokeStyle = kit.rgba(ctx.accent, 0.16 + 0.2 * sure); g.lineWidth = (0.008 + 0.014 * sure) * u; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = kit.rgba('#0c5a4c', 0.35 + 0.55 * sure); g.lineWidth = 1.2 + sure; g.setLineDash([7, 6]); g.lineDashOffset = -T * 22;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
    }
    prints(g, out, 0, outLen, u, inked);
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
  });
  return null;
}

/* ================= 7. also echolocation and flow sensing ================= */
// One dark pool, seen from above. A click comes back off the rocks and paints them; then a fish goes by,
// and the skin feels the water it pushes. The other swimmer is simply in the dark.
function also(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU, rng, spline, splinePoints, track } = kit;
  const st = ctx.story([{ label: 'Dark', s: 1.4 }, { label: 'Echolocation', s: 5.2, turn: true }, { label: 'Flow sensing', s: 5.2 }], { hold: 1.4, still: 4.9 });
  const SOUND = 0.5, FADE = 3.2, CLICKS = [1.5, 3.8], HY = 0.7, LEN = 0.46;      // how fast a click spreads (pool heights a second), how long an echo stays in mind
  const r0 = rng(21);
  const rocks = [[0.2, 0.26, 0.13], [0.72, 0.17, 0.11], [0.86, 0.5, 0.1], [0.12, 0.6, 0.085], [0.5, 0.36, 0.06]].map(([x, y, rad]) => {
    const n = 9, ctrl = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, k = rad * (0.72 + 0.5 * r0()); ctrl.push([Math.cos(a) * k, Math.sin(a) * k * (0.8 + 0.3 * r0())]); }
    return { x, y, rad, ctrl, pts: splinePoints(ctrl, true, 5) };
  });
  const lastClick = (T, d) => { let best = -99; for (const tc of CLICKS) { const pass = tc + d / SOUND; if (pass <= T && pass > best) best = pass; } return best; };   // when the newest click got this far
  const r1 = rng(31), motes = [];
  for (let i = 0; i < 150; i++) motes.push([r1(), r1(), r1() * TAU]);
  const SPOTS = [];
  for (const side of [-1, 1]) {                                // where the skin's sensors sit, in the swimmer's own frame (x forward, in body lengths)
    for (let i = 0; i < 9; i++) SPOTS.push([0.2 - i * 0.045, side * (0.108 - Math.abs(i - 2.5) * 0.006 + (i > 5 ? 0.012 : 0))]);
    for (let i = 0; i < 6; i++) SPOTS.push([-0.24 - i * 0.06, side * (0.088 - i * 0.006)]);
    SPOTS.push([0.3, side * 0.05]);
  }
  let made = null;

  ctx.canvas2d((g, v, t) => {
    const T = st.t, A = v.w / v.h, s = v.h, hx = 0.5 * A, L = LEN * s;
    if (!made || Math.abs(made.A - A) > 0.002) made = { A, pass: track(splinePoints([[hx + 0.42, HY - 0.74], [hx + 0.24, HY - 0.4], [hx + 0.125, HY - 0.1], [hx + 0.12, HY + 0.12], [hx + 0.3, HY + 0.42]], false, 10)) };
    const fd = made.pass.len * st.span(6.9, 11.5, straight), F = made.pass.at(fd).slice(), F2 = made.pass.at(Math.min(made.pass.len, fd + 0.01));
    g.save();
    const close = st.span(6.5, 8.2);                           // in close on the body for the fish going by
    look(g, v, (hx + 0.05 * close) * s, lerp(v.h / 2, (HY - 0.02) * s, close), 1 + 0.4 * close);
    const bg = ctx.layer('cave' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const gr = lg.createRadialGradient(hx * s, HY * s, 0, hx * s, HY * s, 0.9 * s);
      gr.addColorStop(0, '#1d4a58'); gr.addColorStop(0.3, '#123440'); gr.addColorStop(0.62, '#0a1f28'); gr.addColorStop(1, '#050f14');
      lg.fillStyle = gr; lg.fillRect(0, 0, v.w, v.h);
    });
    g.drawImage(bg, 0, 0, v.w, v.h);
    g.fillStyle = 'rgba(190,225,225,.3)';
    for (const m of motes) g.fillRect((m[0] * A + 0.01 * Math.sin(0.4 * T + m[2])) * s, ((m[1] + 0.012 * T) % 1) * s, 1.4, 1.4);
    // the rocks: masses in the murk that the eye cannot tell from the dark
    for (const rk of rocks) { g.save(); g.translate(rk.x * A * s, rk.y * s); g.scale(s, s); g.fillStyle = 'rgba(3,9,13,.5)'; g.fill(spline(rk.ctrl, true)); g.restore(); }
    if (v.perfect) {
      g.lineJoin = 'round'; g.lineCap = 'round';
      for (const rk of rocks) {
        const cx = rk.x * A, cy = rk.y, d0 = Math.hypot(cx - hx, cy - HY) - rk.rad * 0.8, seen = lastClick(T, d0);
        const b = seen < 0 ? 0 : Math.exp(-(T - seen) / FADE);
        // the echo paints the side that faces the clicker; the far side stays unknown
        const toMe = Math.atan2(HY - cy, hx - cx);
        g.save(); g.translate(cx * s, cy * s); g.scale(s, s);
        const face = g.createLinearGradient(Math.cos(toMe) * rk.rad, Math.sin(toMe) * rk.rad, -Math.cos(toMe) * rk.rad, -Math.sin(toMe) * rk.rad);
        face.addColorStop(0, kit.rgba('#bff3e6', 0.8 * b)); face.addColorStop(0.55, kit.rgba(ctx.accent, 0.34 * b)); face.addColorStop(1, kit.rgba(ctx.accent, 0));
        g.fillStyle = face; g.fill(spline(rk.ctrl, true));
        g.restore();
        for (let i = 0; i < rk.pts.length; i++) {
          const p = rk.pts[i], q = rk.pts[(i + 1) % rk.pts.length], px = cx + p[0], py = cy + p[1];
          const facing = clamp((p[0] * (hx - px) + p[1] * (HY - py)) / (Math.hypot(p[0], p[1]) * Math.hypot(hx - px, HY - py) + 1e-6) * 1.6 + 0.25);
          const pass = lastClick(T, Math.hypot(px - hx, py - HY)), lit = pass < 0 ? 0 : Math.exp(-(T - pass) / FADE) * facing;
          if (lit < 0.02) continue;
          g.strokeStyle = kit.rgba('#d9fff5', lit); g.lineWidth = 1 + 1.6 * lit;
          g.beginPath(); g.moveTo(px * s, py * s); g.lineTo((cx + q[0]) * s, (cy + q[1]) * s); g.stroke();
        }
        // the echo on its way back
        const since = T - seen;
        if (seen > 0 && since * SOUND < d0 + 0.05) {
          const fx = cx + Math.cos(toMe) * rk.rad * 0.8, fy = cy + Math.sin(toMe) * rk.rad * 0.8;
          g.strokeStyle = kit.rgba(ctx.accent, 0.55 * (1 - since * SOUND / (d0 + 0.05))); g.lineWidth = 1.5;
          g.beginPath(); g.arc(fx * s, fy * s, since * SOUND * s, toMe - 0.5, toMe + 0.5); g.stroke();
        }
      }
      for (const tc of CLICKS) {                                // the clicks going out
        const rad = (T - tc) * SOUND;
        if (rad <= 0 || rad > 1.6) continue;
        const a = clamp(1 - rad / 1.5);
        g.strokeStyle = `rgba(160,235,225,${0.16 * a})`; g.lineWidth = 0.035 * s; g.beginPath(); g.arc(hx * s, (HY - 0.3 * LEN) * s, rad * s, 0, TAU); g.stroke();
        g.strokeStyle = `rgba(232,246,255,${0.7 * a})`; g.lineWidth = 2; g.beginPath(); g.arc(hx * s, (HY - 0.3 * LEN) * s, rad * s, 0, TAU); g.stroke();
      }
    }
    // the fish going by, a shadow in the dark
    g.save(); g.translate(F[0] * s, F[1] * s); g.rotate(Math.atan2(F2[1] - F[1], F2[0] - F[0])); fish(g, 0.14 * s, T * 9, v.perfect ? 0.5 + 0.5 * st.span(7, 8.2) * (1 - st.span(10.6, 11.6)) : 0.38); g.restore();
    // the swimmer, and on the perfect one the skin's sensors answering the water the fish pushes
    g.save(); g.translate(hx * s, HY * s); g.rotate(-Math.PI / 2);
    g.save(); g.globalAlpha = 0.92; swimmer(g, L, T * 2.2); g.restore();
    if (v.perfect) {
      const shown = st.span(6.2, 7.2);
      for (const [lx, ly] of SPOTS) {
        const wx = hx + ly * LEN, wy = HY - lx * LEN, d = Math.hypot(wx - F[0], wy - F[1]);
        const felt = shown / (1 + Math.pow(d / 0.1, 3)) * (0.85 + 0.15 * Math.sin(T * 9));
        if (felt > 0.08) { const rad = (0.02 + 0.05 * felt) * L, gl = g.createRadialGradient(lx * L, ly * L, 0, lx * L, ly * L, rad); gl.addColorStop(0, kit.rgba(ctx.accent, 0.8 * felt)); gl.addColorStop(1, kit.rgba(ctx.accent, 0)); g.fillStyle = gl; g.beginPath(); g.arc(lx * L, ly * L, rad, 0, TAU); g.fill(); }
        g.fillStyle = felt > 0.08 ? kit.rgba('#d9fff5', 0.5 + 0.5 * felt) : `rgba(150,190,185,${0.55 * shown})`;
        g.beginPath(); g.arc(lx * L, ly * L, Math.max(1.2, 0.0075 * L), 0, TAU); g.fill();
      }
    }
    g.restore();
    g.restore();
  });
  return null;
}

/* ================= trade-off: more senses, more cortex ================= */
// The brain from the left side. Each new sense takes its own stretch of cortex, the cortex grows to make
// room, and in the end it no longer fits the skull. Units: a box about 1 wide; x to the right (the face is to the left), y down.
function cortex(ctx) {
  const kit = ctx.kit, { TAU, rng, spline, splinePoints, inPolygon, smooth, lerp } = kit;
  const st = ctx.story([{ label: 'Today', s: 2.2 }, { label: 'New senses', s: 6 }, { label: 'No room', s: 3, turn: true }], { hold: 1.6, still: 9.8 });
  const GROW = 0.4;                                             // extra cortex with every new sense switched on (the notes say ~30-50%)
  const RIM = [[0.06, 0.47], [0.1, 0.29], [0.24, 0.14], [0.43, 0.065], [0.62, 0.08], [0.79, 0.165], [0.9, 0.3], [0.95, 0.46], [0.9, 0.58], [0.76, 0.635], [0.61, 0.66], [0.47, 0.75], [0.33, 0.775], [0.225, 0.7], [0.245, 0.6], [0.14, 0.585]];
  const SYLVIAN = [[0.245, 0.6], [0.4, 0.535], [0.56, 0.46], [0.69, 0.4]], CENTRAL = [[0.51, 0.075], [0.485, 0.2], [0.45, 0.33], [0.425, 0.45]];
  const HULL = [[0.035, 0.47], [0.075, 0.27], [0.225, 0.115], [0.43, 0.035], [0.63, 0.05], [0.81, 0.14], [0.925, 0.285], [0.975, 0.46], [0.94, 0.63], [0.9, 0.78], [0.79, 0.865], [0.66, 0.87]];
  const PIVOT = [0.58, 0.69];                                   // the brain grows away from where the stem holds it
  const TODAY = [[0.87, 0.44, 0.13, 0.15, 0], [0.5, 0.57, 0.11, 0.045, -0.4], [0.535, 0.27, 0.05, 0.2, 0.16], [0.21, 0.56, 0.05, 0.035, 0]];   // sight, hearing, touch, smell
  const NEW = [[0.72, 0.21, 0.1], [0.3, 0.27, 0.105], [0.37, 0.67, 0.085], [0.19, 0.42, 0.085], [0.66, 0.53, 0.08]];
  ctx.legend([{ color: '#7f9bd6', label: 'Today' }, { color: ctx.accent, label: 'New senses' }]);
  const rim = splinePoints(RIM, true, 8);

  ctx.canvas2d((g, v, t) => {
    const added = st.span(2.4, 8, straight), tight = st.at(2), T = st.t;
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
      const stem = lg.createLinearGradient(0.52, 0, 0.66, 0);
      stem.addColorStop(0, '#a9807a'); stem.addColorStop(0.5, '#dbb8ae'); stem.addColorStop(1, '#94696a');
      lg.fillStyle = stem; lg.beginPath(); lg.moveTo(0.5, 0.6); lg.bezierCurveTo(0.53, 0.78, 0.55, 0.9, 0.585, 1.02); lg.lineTo(0.655, 1.0); lg.bezierCurveTo(0.63, 0.88, 0.63, 0.76, 0.66, 0.62); lg.fill();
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
    g.save();
    look(g, v, ox + 0.42 * u, oy + lerp(0.47, 0.3, tight) * u, 1 + 0.3 * tight);       // in on the crown, where it runs out of room
    const breathe = 1 + 0.004 * Math.sin(T * 1.9);
    const place = (x, y) => [ox + (PIVOT[0] + (x - PIVOT[0]) * k * breathe) * u, oy + (PIVOT[1] + (y - PIVOT[1]) * k * breathe) * u];
    g.drawImage(under, ox - 0.1 * u, oy - 0.1 * u, 1.2 * u, 1.25 * u);
    const tl = place(-0.1, -0.1);
    g.drawImage(brain, tl[0], tl[1], 1.2 * u * k * breathe, 1.0 * u * k * breathe);
    // the new senses: each takes its own stretch of cortex
    g.save();
    g.translate(ox + PIVOT[0] * u, oy + PIVOT[1] * u); g.scale(u * k * breathe, u * k * breathe); g.translate(-PIVOT[0], -PIVOT[1]);
    g.clip(spline(RIM, true));
    NEW.forEach(([x, y, rad], i) => {
      const on = smooth(i / NEW.length, (i + 0.8) / NEW.length, added);
      if (on <= 0) return;
      const flash = 1 + 0.5 * on * (1 - on) * 4, ng = g.createRadialGradient(x, y, 0, x, y, rad * (0.5 + 0.5 * on) * flash);
      ng.addColorStop(0, kit.rgba(ctx.accent, 0.92 * on)); ng.addColorStop(0.7, kit.rgba(ctx.accent, 0.62 * on)); ng.addColorStop(1, kit.rgba(ctx.accent, 0));
      g.fillStyle = ng; g.beginPath(); g.arc(x, y, rad * flash, 0, TAU); g.fill();
    });
    g.restore();
    // the skull as it is today: the grown brain no longer fits inside it
    const press = tight * (0.6 + 0.4 * Math.sin(T * 5));
    g.save(); g.translate(ox, oy); g.scale(u, u);
    g.lineCap = 'round';
    if (tight > 0) { g.strokeStyle = `rgba(255,122,92,${0.3 * press})`; g.lineWidth = 12 / u; g.stroke(spline(HULL.slice(1, 7), false)); }
    g.strokeStyle = `rgba(${Math.round(lerp(232, 255, tight))},${Math.round(lerp(235, 150, tight))},${Math.round(lerp(242, 120, tight))},.9)`;
    g.lineWidth = (2.2 + tight) / u; g.setLineDash([7 / u, 6 / u]);
    g.stroke(spline(HULL, false));
    g.restore();
    label(g, kit, 'Skull today', ox + 0.93 * u, oy + 0.9 * u, { size: v.w > 700 ? 14 : 12, color: '#e8ebf2', align: 'center', weight: 600 });
    g.restore();
  });
  return null;
}

/* ================= the list ================= */
export const demos = [
  {
    id: 'infrared', title: 'Infrared through the TRPA1 channel.',
    caption: { perfect: 'The brain adapts well to new inputs.' }, borrowed: ['Pit viper'],
    labels: ['Night', 'Dark', 'Strike', 'Caught', 'Heat', 'TRPA1 channel'],
    mount: views.infrared,
  },
  {
    id: 'magnetic', title: 'Magnetoreception.',
    borrowed: ['Birds'],
    labels: ['Set out', 'Fog', 'Blind', 'Clear', 'North'],
    mount: views.magnetic,
  },
  {
    id: 'electric', title: 'Electroreception.',
    borrowed: ['Sharks and platypus'],
    labels: ['Search', 'Found', 'Flushed out'],
    mount: views.electric,
  },
  {
    id: 'whiskers', title: 'Whiskers that track wakes.',
    borrowed: ['Seals'],
    labels: ['Fish', 'Lost', 'Trail', 'Found', 'Wake', 'Sight'],
    mount: wake,
  },
  {
    id: 'ant', title: 'Desert ant navigation.',
    borrowed: ['Desert ant'],
    labels: ['Wander', 'Turn', 'Way home', 'Home'],
    mount: ant,
  },
  {
    id: 'righting', title: 'Cat righting reflex.',
    borrowed: ['Cat'],
    help: 'Drag to look from another side.',
    labels: ['Slip', 'Shoulders', 'Hips', 'Landing', 'Slow motion'],
    mount: righting,
  },
  {
    id: 'also', title: 'Also echolocation (Ears) and flow sensing (Skin).',
    labels: ['Dark', 'Echolocation', 'Flow sensing'],
    mount: also,
  },
  {
    id: 'cortex', title: 'Adding major senses means ~30–50% more cortex.',
    caption: 'Bottleneck: brain processing.', sides: false,
    labels: ['Today', 'New senses', 'No room', 'Skull today'],
    mount: cortex,
  },
];
