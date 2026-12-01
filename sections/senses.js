// Extra senses: one animated story per change in data/parts.js (docs/story-plan.md and docs/sections-plan.md).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.
// Each story is the same event for both bodies on one clock, and every drawing is a pure function of that clock.

const Q = new URL(import.meta.url).search;
const { label, walker } = await import('./senses/draw.js' + Q);
const { look } = await import('./senses/cam.js' + Q);
const views = await import('./senses/views.js' + Q);
const { righting } = await import('./senses/fall.js' + Q);
const { cortex } = await import('./senses/mind.js' + Q);
const { wake, also } = await import('./senses/dive.js' + Q);
const straight = (x) => x;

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
    help: 'Drag to look from another side.',
    labels: ['Fish', 'Lost', 'Trail', 'Found'],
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
    help: 'Drag to look from another side.',
    labels: ['Dark', 'Echolocation', 'Flow sensing'],
    mount: also,
  },
  {
    id: 'cortex', title: 'Adding major senses means ~30–50% more cortex.',
    caption: 'Bottleneck: brain processing.', sides: false,
    help: 'Drag to look from another side.',
    labels: ['Today', 'New senses', 'No room'],
    mount: cortex,
  },
];
