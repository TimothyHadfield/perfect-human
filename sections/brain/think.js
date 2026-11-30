// Brain: processing power (the same search run by both brains) and the wiring trade-off.
// The values that drive the pictures are listed in docs/visual-sources.md; the wording is Tim's.

const Q = new URL(import.meta.url).search;
const { backdrop, text, spark } = await import('./anat.js' + Q);

/* ================= roughly 2-3x processing power ================= */
const RATE = [58, 145];   // maze squares searched per second: original, perfect (2.5x, inside Tim's 2-3x)

function makeMaze(cols, rows, r) {
  // walls[i] bit 0 = open to the right, bit 1 = open downward
  const n = cols * rows, open = new Uint8Array(n), seen = new Uint8Array(n), stack = [0];
  seen[0] = 1;
  const link = (a, b) => { if (b === a + 1) open[a] |= 1; else if (b === a - 1) open[b] |= 1; else if (b === a + cols) open[a] |= 2; else open[b] |= 2; };
  while (stack.length) {
    const c = stack[stack.length - 1], x = c % cols, y = (c / cols) | 0, nb = [];
    if (x + 1 < cols && !seen[c + 1]) nb.push(c + 1);
    if (x > 0 && !seen[c - 1]) nb.push(c - 1);
    if (y + 1 < rows && !seen[c + cols]) nb.push(c + cols);
    if (y > 0 && !seen[c - cols]) nb.push(c - cols);
    if (!nb.length) { stack.pop(); continue; }
    const d = nb[(r() * nb.length) | 0];
    link(c, d); seen[d] = 1; stack.push(d);
  }
  for (let i = 0; i < n * 0.07; i++) {                                // a few extra doors: more than one way through
    const c = (r() * n) | 0, x = c % cols, y = (c / cols) | 0;
    if (r() < 0.5 && x + 1 < cols) open[c] |= 1; else if (y + 1 < rows) open[c] |= 2;
  }
  const next = (c) => {
    const x = c % cols, y = (c / cols) | 0, out = [];
    if (x + 1 < cols && (open[c] & 1)) out.push(c + 1);
    if (x > 0 && (open[c - 1] & 1)) out.push(c - 1);
    if (y + 1 < rows && (open[c] & 2)) out.push(c + cols);
    if (y > 0 && (open[c - cols] & 2)) out.push(c - cols);
    return out;
  };
  return { cols, rows, n, open, next };
}

export function power(ctx) {
  const kit = ctx.kit, { clamp, TAU } = kit;
  let M = null, goals = [], sims = [], lastT = -1, clock = 0;
  const lay = { x0: 0, y0: 0, cs: 1 };

  function setup(v) {
    const u = Math.min(v.w, v.h) / 367, cs = Math.round(15.5 * u), top = Math.round(46 * u);
    const cols = Math.max(8, Math.floor((v.w - 14) / cs)), rows = Math.max(8, Math.floor((v.h - top - 8) / cs));
    if (M && M.cols === cols && M.rows === rows) return;
    const r = kit.rng(2026);
    M = makeMaze(cols, rows, r);
    M.cs = cs; M.top = top; M.u = u;
    const far = (a, b) => Math.abs((a % cols) - (b % cols)) + Math.abs(((a / cols) | 0) - ((b / cols) | 0));
    goals = [((rows / 2) | 0) * cols];
    while (goals.length < 60) { const c = (r() * M.n) | 0; if (far(c, goals[goals.length - 1]) > (cols + rows) * 0.42) goals.push(c); }
    sims = [0, 1].map((i) => {
      const s = { i, solved: 0, k: 0, at: goals[0], goal: goals[1], stamp: new Float32Array(M.n), from: new Int32Array(M.n), queue: [], head: 0, budget: 0, path: null, foundAt: 0 };
      s.start = (from, goal) => { s.at = from; s.goal = goal; s.stamp.fill(-1); s.from.fill(-1); s.queue = [from]; s.head = 0; s.stamp[from] = clock; s.path = null; s.budget = 0; };
      s.step = (dt) => {
        if (s.path) { if (clock - s.foundAt > 0.9) { s.solved++; s.k++; s.start(s.goal, goals[(s.k + 1) % goals.length]); } return; }
        s.budget += RATE[i] * dt;
        while (s.budget >= 1 && s.head < s.queue.length && !s.path) {
          s.budget--;
          const c = s.queue[s.head++];
          for (const d of M.next(c)) {
            if (s.stamp[d] >= 0) continue;
            s.stamp[d] = clock; s.from[d] = c; s.queue.push(d);
            if (d === s.goal) { s.path = [d]; let p = c; while (p >= 0) { s.path.push(p); p = s.from[p]; } s.foundAt = clock; break; }
          }
        }
      };
      s.start(goals[0], goals[1]);
      return s;
    });
    clock = 0;
    for (let n = 0; n < 78; n++) { clock += 1 / 30; sims[0].step(1 / 30); sims[1].step(1 / 30); }   // both already at work when the visitor arrives
  }

  // a tap sets the same new goal for both brains
  ctx.on(ctx.stage, 'pointerdown', (e) => {
    if (!M) return;
    const r = ctx.stage.getBoundingClientRect();
    let x = e.clientX - r.left; const y = e.clientY - r.top;
    if (ctx.split) x %= r.width / 2;
    const cx = Math.floor((x - lay.x0) / M.cs), cy = Math.floor((y - lay.y0) / M.cs);
    if (cx < 0 || cy < 0 || cx >= M.cols || cy >= M.rows) return;
    const goal = cy * M.cols + cx;
    for (const s of sims) if (goal !== s.at) s.start(s.at, goal);
    ctx.invalidate();
  });

  ctx.canvas2d((g, v, t, dt) => {
    setup(v);
    if (t !== lastT) { lastT = t; clock += dt; if (dt > 0) { sims[0].step(dt); sims[1].step(dt); } }
    backdrop(g, v.w, v.h);
    const { cols, rows, cs, top, u } = M, x0 = Math.round((v.w - cols * cs) / 2), y0 = top + Math.round((v.h - top - rows * cs) / 2);
    lay.x0 = x0; lay.y0 = y0;
    const s = sims[v.i], C = (c) => [x0 + (c % cols + 0.5) * cs, y0 + (((c / cols) | 0) + 0.5) * cs];

    // the search spreading: fresh squares glow, older ones fade to a dim trail
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    const rgb = v.perfect ? '86,199,176' : '120,170,255';
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (let j = 1; j < s.queue.length; j++) {
        const c = s.queue[j], fresh = clock - s.stamp[c] < 0.35;
        if (fresh !== (pass === 1)) continue;
        const a = C(s.from[c]), b = C(c);
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
      }
      g.strokeStyle = pass ? 'rgba(255,255,255,.95)' : `rgba(${rgb},.5)`; g.lineWidth = cs * (pass ? 0.42 : 0.34); g.stroke();
    }
    if (s.path) {
      const k = clamp((clock - s.foundAt) / 0.35);
      g.beginPath();
      const upto = Math.max(2, Math.round(s.path.length * k));
      for (let j = 0; j < upto; j++) { const p = C(s.path[s.path.length - 1 - j]); if (j) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
      g.strokeStyle = 'rgba(255,214,110,.4)'; g.lineWidth = cs * 0.8; g.stroke();
      g.strokeStyle = 'rgba(255,226,140,1)'; g.lineWidth = cs * 0.36; g.stroke();
    }
    g.restore();

    // the walls, painted once
    const stamp = `${Math.round(v.w)}x${Math.round(v.h)}@${v.dpr}`;
    g.drawImage(ctx.layer('walls' + v.i, stamp, v.w, v.h, v.dpr, (lg) => {
      lg.strokeStyle = 'rgba(176,192,226,.6)'; lg.lineWidth = Math.max(1, 1.3 * u); lg.lineCap = 'square';
      lg.beginPath();
      for (let c = 0; c < M.n; c++) {
        const x = x0 + (c % cols) * cs, y = y0 + ((c / cols) | 0) * cs;
        if (!(M.open[c] & 1) && (c % cols) < cols - 1) { lg.moveTo(x + cs, y); lg.lineTo(x + cs, y + cs); }
        if (!(M.open[c] & 2) && c < M.n - cols) { lg.moveTo(x, y + cs); lg.lineTo(x + cs, y + cs); }
      }
      lg.rect(x0, y0, cols * cs, rows * cs);
      lg.stroke();
    }), 0, 0, v.w, v.h);

    const a = C(s.at), b = C(s.goal), pulse = 0.5 + 0.5 * Math.sin(t * 6);
    g.fillStyle = '#e8ebf2'; g.beginPath(); g.arc(a[0], a[1], cs * 0.3, 0, TAU); g.fill();
    g.strokeStyle = '#ffd66e'; g.lineWidth = 2; g.beginPath(); g.arc(b[0], b[1], cs * (0.34 + 0.16 * pulse), 0, TAU); g.stroke();
    g.fillStyle = '#ffd66e'; g.beginPath(); g.arc(b[0], b[1], cs * 0.16, 0, TAU); g.fill();

    // solved so far, by each brain
    const size = clamp(12 * u, 11, 14), rowH = size * 1.45, lx = x0, dx = lx + size * 5.2, dot = size * 0.3, room = Math.max(4, Math.floor((v.w - dx - x0) / (dot * 3)));
    const most = Math.max(sims[0].solved, sims[1].solved), cut = Math.floor(most / room) * room;
    ['Original', 'Perfect'].forEach((name, i) => {
      const y = (top - rowH * 2) / 2 + rowH * (i + 0.5) + 2, mine = i === v.i, n = clamp(sims[i].solved - cut, 0, room);
      text(g, kit, name, lx, y, { size, color: mine ? '#e8ebf2' : '#7f899c', weight: mine ? 600 : 500 });
      for (let k = 0; k < room; k++) {
        g.fillStyle = k < n ? (i ? ctx.accent : '#78aaff') : 'rgba(255,255,255,.09)';
        g.globalAlpha = k < n && !mine ? 0.6 : 1;
        g.beginPath(); g.arc(dx + k * dot * 3 + dot, y, dot, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    });
  }, { stillAt: 0 });
  return null;
}

/* ================= wiring grows faster than neurons ================= */
export function wiring(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU } = kit;
  const MIN = 24, MAX = 420, K = 2;
  let amount = 0.3;
  ctx.slider({ label: 'Neurons', ends: ['Few', 'Many'], value: amount, onInput: (v) => { amount = v; } });
  ctx.legend([{ color: ctx.accent, label: 'Two steps away' }]);
  const r = kit.rng(8);
  const pts = Array.from({ length: MAX }, (_, i) => { const a = r() * TAU, d = i ? Math.sqrt(r()) * 0.96 : 0; return [Math.cos(a) * d, Math.sin(a) * d]; });
  const far = Array.from({ length: MAX }, () => r());
  let net = null;
  function build(N) {
    // every neuron keeps the same few links: its nearest neighbours, and one to somewhere far away
    const links = [], nb = Array.from({ length: N }, () => []);
    const add = (a, b) => { if (a === b || nb[a].includes(b)) return; nb[a].push(b); nb[b].push(a); links.push([a, b, Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1])]); };
    for (let i = 0; i < N; i++) {
      const near = [];
      for (let j = 0; j < N; j++) if (j !== i) near.push([(pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2, j]);
      near.sort((p, q) => p[0] - q[0]);
      for (let k = 0; k < K; k++) add(i, near[k][1]);
      add(i, (far[i] * N) | 0);
    }
    const reach = new Uint8Array(N); reach[0] = 1;                    // what neuron 0 reaches in two steps
    for (const a of nb[0]) { if (!reach[a]) reach[a] = 2; for (const b of nb[a]) if (!reach[b]) reach[b] = 3; }
    return { N, links, reach };
  }

  ctx.canvas2d((g, v, t) => {
    backdrop(g, v.w, v.h);
    const N = Math.round(lerp(MIN, MAX, Math.pow(amount, 1.7)));
    if (!net || net.N !== N) net = build(N);
    const w = v.w, h = v.h, u = Math.min(w, h) / 367, size = clamp(12 * u, 11, 14);
    const barsH = size * 1.55 * 2 + 30 * u, R = Math.min(w * 0.44, (h - barsH) * 0.47), cx = w / 2, cy = (h - barsH) * 0.5;
    const grow = Math.sqrt(N / MIN), dot = clamp(R * 0.075 / grow, 1.3, 9);   // the brain is `grow` times wider; the picture zooms out to fit it
    const X = (p) => cx + p[0] * R, Y = (p) => cy + p[1] * R;
    const halo = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.08);
    halo.addColorStop(0, 'rgba(120,150,220,.12)'); halo.addColorStop(1, 'rgba(120,150,220,.03)');
    g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, R * 1.06, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(190,205,240,.35)'; g.lineWidth = 1.2; g.stroke();

    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    g.strokeStyle = `rgba(150,176,235,${clamp(0.5 / Math.sqrt(grow), 0.14, 0.5)})`; g.lineWidth = clamp(1.4 / Math.sqrt(grow), 0.5, 1.4);
    g.beginPath();
    for (const [a, b] of net.links) { g.moveTo(X(pts[a]), Y(pts[a])); g.lineTo(X(pts[b]), Y(pts[b])); }
    g.stroke();
    g.strokeStyle = 'rgba(86,199,176,.85)'; g.lineWidth = clamp(2.2 / Math.sqrt(grow), 1, 2.2);
    g.beginPath();
    for (const [a, b] of net.links) if (Math.min(net.reach[a], net.reach[b]) > 0 && Math.max(net.reach[a], net.reach[b]) - Math.min(net.reach[a], net.reach[b]) === 1) { g.moveTo(X(pts[a]), Y(pts[a])); g.lineTo(X(pts[b]), Y(pts[b])); }
    g.stroke();
    // a signal crossing the whole brain: the same speed in the tissue, so a wider brain takes longer
    const cross = 0.55 * grow, k = (t % (cross + 0.5)) / cross, sx = cx - R + 2 * R * k;
    for (let i = 0; i < N; i++) {
      const p = pts[i], x = X(p), y = Y(p), hit = k <= 1 ? Math.max(0, 1 - Math.abs(x - sx) / (R * 0.16)) * Math.max(0, 1 - Math.abs(p[1]) / 0.3) : 0;
      spark(g, x, y, dot * (net.reach[i] === 1 ? 1.5 : 1), net.reach[i] ? '86,199,176' : '176,196,240', net.reach[i] ? 1 : 0.75);
      if (hit > 0.05) spark(g, x, y, dot * 1.3, '255,236,170', hit);
    }
    if (k <= 1) {
      const band = g.createLinearGradient(sx - R * 0.2, 0, sx + R * 0.04, 0);
      band.addColorStop(0, 'rgba(255,236,170,0)'); band.addColorStop(0.85, 'rgba(255,236,170,.5)'); band.addColorStop(1, 'rgba(255,236,170,0)');
      g.fillStyle = band; g.fillRect(sx - R * 0.2, cy - R * 0.07, R * 0.24, R * 0.14);
    }
    g.restore();

    // how much of each there is, against the smallest brain on the slider
    const x0 = Math.max(14, w * 0.06), bx = x0 + size * 5.4, bw = w - bx - x0, top = h - barsH + 8 * u, full = Math.pow(MAX / MIN, 4 / 3);
    [['Neurons', N / MIN, '#b0c4f0'], ['Wiring', Math.pow(N / MIN, 4 / 3), '#ffb072']].forEach(([name, val, col], i) => {
      const y = top + size * 1.55 * i + size * 0.7;
      text(g, kit, name, x0, y, { size, color: '#c9d1e0' });
      g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect(bx, y - 4 * u, bw, 8 * u, 4 * u); g.fill();
      g.fillStyle = col; g.beginPath(); g.roundRect(bx, y - 4 * u, Math.max(8 * u, bw * val / full), 8 * u, 4 * u); g.fill();
    });
  }, { stillAt: 0.3 });
  return null;
}
