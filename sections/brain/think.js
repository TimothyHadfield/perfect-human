// Brain: processing power (two brains, one jigsaw) and the wiring trade-off.
// Each picture is a function of the story time alone (docs/story-plan.md).

const Q = new URL(import.meta.url).search;
const A = await import('./anat.js' + Q);
const M = await import('./model.js' + Q);
const { backdrop, text, spark } = A;

/* ================= roughly 2-3x processing power =================
   The same jigsaw in front of both brains. Each piece is looked at (the back of the cortex lights up),
   turned and compared (the top and side), decided on (the front) and placed (the strip that moves the
   hand). The Perfect brain goes through that loop 2.5 times as often: a value inside Tim's "2-3x". */
const COLS = 6, ROWS = 4, NP = COLS * ROWS, T0 = 1, RATE = [1.13, 2.82];
const LOOP = [['vision', 0.06], ['space', 0.3], ['memory', 0.44], ['plan', 0.62], ['move', 0.86]];

function scenery(g, w, h) {
  const hz = h * 0.6, sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#1b2a63'); sky.addColorStop(0.45, '#75508f'); sky.addColorStop(0.8, '#ee8a5e'); sky.addColorStop(1, '#ffd585');
  g.fillStyle = sky; g.fillRect(0, 0, w, hz);
  const sun = g.createRadialGradient(w * 0.66, hz * 0.86, 0, w * 0.66, hz * 0.86, h * 0.42);
  sun.addColorStop(0, 'rgba(255,250,224,1)'); sun.addColorStop(0.16, 'rgba(255,226,150,.95)'); sun.addColorStop(0.2, 'rgba(255,200,120,.5)'); sun.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, hz);
  const lake = g.createLinearGradient(0, hz, 0, h);
  lake.addColorStop(0, '#f4b06c'); lake.addColorStop(0.3, '#8a5b8c'); lake.addColorStop(1, '#141f4c');
  g.fillStyle = lake; g.fillRect(0, hz, w, h - hz);
  const r = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  [['#5a4a82', 0.3, 0.09, 3], ['#33305f', 0.2, 0.13, 5], ['#161a3c', 0.1, 0.1, 8]].forEach(([col, base, amp, n], k) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, hz);
    for (let i = 0; i <= 40; i++) { const x = i / 40; g.lineTo(x * w, hz - h * (base + amp * (Math.sin(x * n + k * 2.1) * 0.6 + Math.sin(x * n * 2.7 + k) * 0.3 + r(i + k * 50) * 0.12))); }
    g.lineTo(w, hz); g.fill();
    g.globalAlpha = 0.35; g.save(); g.translate(0, 2 * hz); g.scale(1, -1); g.fill(); g.restore(); g.globalAlpha = 1;   // its reflection
  });
  for (let i = 0; i < 16; i++) { const y = hz + (h - hz) * (0.06 + 0.9 * r(i + 9)), ww = w * (0.05 + 0.2 * r(i)) * (1 - (y - hz) / (h - hz) * 0.5); g.fillStyle = `rgba(255,232,170,${0.5 - 0.3 * r(i + 3)})`; g.fillRect(w * 0.66 - ww / 2 + (r(i + 20) - 0.5) * w * 0.1, y, ww, Math.max(1, h * 0.008)); }
}

function knob(p, x0, y0, x1, y1, sgn) {
  if (!sgn) { p.lineTo(x1, y1); return; }
  const dx = x1 - x0, dy = y1 - y0, nx = -dy * sgn, ny = dx * sgn;
  const X = (u, v) => x0 + dx * u + nx * v, Y = (u, v) => y0 + dy * u + ny * v;
  const b = (a, c, d, e, f, h) => p.bezierCurveTo(X(a, c), Y(a, c), X(d, e), Y(d, e), X(f, h), Y(f, h));
  p.lineTo(X(0.4, 0), Y(0.4, 0)); b(0.44, 0.06, 0.36, 0.1, 0.37, 0.17); b(0.38, 0.27, 0.62, 0.27, 0.63, 0.17); b(0.64, 0.1, 0.56, 0.06, 0.6, 0); p.lineTo(x1, y1);
}

export async function power(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, ease } = kit;
  const st = A.story(ctx, [{ label: 'Puzzle', s: 2.5 }, { label: 'Search', s: 7 }, { label: 'Solved', s: 4, turn: true }], { hold: 1.4, still: 6.4 });
  const S = await M.stage(ctx, ['brain.cortex', 'brain.cerebellum', 'brain.stem']);
  if (!S) return null;
  const H = M.head(S, { skin: false, skull: false, eyes: false, organs: false });

  const r = kit.rng(31);
  const tabH = Array.from({ length: COLS * (ROWS + 1) }, () => (r() < 0.5 ? 1 : -1)), tabV = Array.from({ length: (COLS + 1) * ROWS }, () => (r() < 0.5 ? 1 : -1));
  const edgeFirst = Array.from({ length: NP }, (_, i) => i).map((i) => [(i % COLS === 0 || i % COLS === COLS - 1 || i < COLS || i >= NP - COLS ? 0 : 1) + r() * 0.9, i]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const turnAt = Array.from({ length: NP }, () => (r() - 0.5) * 1.5), lie = Array.from({ length: NP }, (_, i) => [((i * 7) % NP % 4 + 0.5 + (r() - 0.5) * 0.5) / 4, ((((i * 7) % NP) / 4 | 0) + 0.5 + (r() - 0.5) * 0.5) / 6]);
  let cut = null;
  function pieces(s) {
    if (cut && cut.s === s) return cut.paths;
    const paths = [];
    for (let i = 0; i < NP; i++) {
      const c = i % COLS, rw = (i / COLS) | 0, x = c * s, y = rw * s, p = new Path2D();
      p.moveTo(x, y);
      knob(p, x, y, x + s, y, rw ? tabH[rw * COLS + c] : 0);
      knob(p, x + s, y, x + s, y + s, c < COLS - 1 ? -tabV[rw * (COLS + 1) + c + 1] : 0);
      knob(p, x + s, y + s, x, y + s, rw < ROWS - 1 ? -tabH[(rw + 1) * COLS + c] : 0);
      knob(p, x, y + s, x, y, c ? tabV[rw * (COLS + 1) + c] : 0);
      p.closePath(); paths.push(p);
    }
    cut = { s, paths };
    return paths;
  }
  const bell = (x) => Math.exp(-x * x), GOLD = [1, 0.76, 0.34];

  await S.run((mix, i, box) => {
    const T = st.t, R = RATE[i], prog = Math.max(0, (T - T0) * R), done = T0 + NP / R, over = T >= done;
    const band = Math.round(box.h * (box.h > box.w ? 0.4 : 0.42)), g = S.over.g;

    /* the brain: a slow walk round it, from the back (seeing) to the front (deciding) */
    const yaw = lerp(-0.62, 0.3, st.span(0, 9.5)) - 0.12 * st.span(9.5, 13.5), calm = i && over ? 1 - smooth(done, done + 1.1, T) : 1;
    const ph = prog % 1, start = smooth(0.2, 1.4, T);
    M.each(H, (u) => { u.uGrow.value = i ? 1.04 : 1; u.uTime.value = T; });
    const cu = H.cortex.material.uniforms;
    cu.uFold.value = i ? 0.0022 : 0; cu.uDeep.value = i ? 0.3 : 0; cu.uSpark.value = (i ? 0.5 : 0.25) * (0.5 + 0.5 * calm);
    LOOP.forEach(([name, c], k) => {
      let d = Math.abs(ph - c); d = Math.min(d, 1 - d);
      const amp = T < T0 ? (k ? 0.1 : 0.75) * start : (0.2 + 0.85 * bell(d / 0.17)) * calm + 0.07;
      M.glow(H.cortex.material, k, M.AREA[name], k ? 0.042 : 0.05, GOLD, amp);
      if (k === 0 || k === 3) { const p = M.AREA[name]; M.glow(H.cortex.material, 5 + (k ? 1 : 0), [-p[0], p[1], p[2]], 0.045, GOLD, amp); }
    });
    S.look(box, { yaw, pitch: 0.12, target: [0, 1.632, -0.022], size: [0.186, 0.168 * box.h / (box.h - band)], shift: [0, -band / (2 * box.h)], margin: 1 });

    /* the jigsaw on the table underneath */
    const x0 = box.x, w = box.w, top = box.h - band, s = Math.floor(Math.min((band - 22) / ROWS, w * 0.5 / COLS)), bw = s * COLS, bh = s * ROWS;
    const bx = x0 + Math.round(w * 0.045), by = top + Math.round((band - bh) / 2) + 2, px = bx + bw + s * 0.9, pw = x0 + w - px - s * 0.5;
    const table = g.createLinearGradient(0, top - 14, 0, box.h);
    table.addColorStop(0, 'rgba(34,40,58,0)'); table.addColorStop(0.16, 'rgba(34,40,58,.92)'); table.addColorStop(1, 'rgba(18,22,34,.96)');
    g.fillStyle = table; g.fillRect(x0, top - 14, w, band + 14);
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.roundRect(bx - 4, by - 4, bw + 8, bh + 8, 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.stroke();
    const dpr = S.over.dpr, pic = ctx.layer('pic', `${bw}x${bh}@${dpr}`, bw, bh, dpr, (lg) => scenery(lg, bw, bh)), paths = pieces(s);
    const home = (n) => [(n % COLS + 0.5) * s, ((n / COLS | 0) + 0.5) * s];
    const piece = (n, cx, cy, rot, sc, lift, flash) => {
      const hm = home(n);
      g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(sc, sc); g.translate(-hm[0], -hm[1]);
      if (lift > 0.02) { g.save(); g.translate(lift * 4, lift * 7); g.fillStyle = `rgba(0,0,0,${0.4 * lift})`; g.fill(paths[n]); g.restore(); }
      g.save(); g.clip(paths[n]); g.drawImage(pic, 0, 0, bw, bh);
      if (flash > 0.02) { g.fillStyle = `rgba(255,240,200,${0.55 * flash})`; g.fillRect(0, 0, bw, bh); }
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.7 / sc; g.stroke(paths[n]);
      g.restore();
    };
    let moving = -1;
    for (let k = 0; k < NP; k++) {
      const n = edgeFirst[k], q = prog - k;
      if (q >= 1) { const hm = home(n); piece(n, bx + hm[0], by + hm[1], 0, 1, 0, 1 - clamp((q - 1) / 0.5)); } else if (q > 0) moving = k;
    }
    for (let k = NP - 1; k >= 0; k--) {
      const n = edgeFirst[k]; if (prog - k > 0) continue;
      piece(n, px + lie[k][0] * pw, by + lie[k][1] * bh, turnAt[k], 0.74, 0.25, 0);
    }
    if (moving >= 0) {
      // picked up, held over a place that turns out wrong, turned, and set down where it belongs
      const n = edgeFirst[moving], q = prog - moving, hm = home(n), wrong = home(edgeFirst[Math.min(NP - 1, moving + 3)]);
      const a = ease.inOut(clamp(q / 0.42)), b = ease.inOut(clamp((q - 0.56) / 0.38));
      const sx = px + lie[moving][0] * pw, sy = by + lie[moving][1] * bh;
      const cx = lerp(lerp(sx, bx + wrong[0], a), bx + hm[0], b), cy = lerp(lerp(sy, by + wrong[1], a), by + hm[1], b);
      const lift = Math.sin(Math.PI * clamp(q)) * 0.9 + 0.25 * (1 - b);
      piece(n, cx, cy - lift * s * 0.12, lerp(lerp(turnAt[moving], turnAt[moving] * 0.4, a), 0, b), lerp(0.74, 1, a) + 0.07 * lift, lift, 0);
    }
    if (over) {
      const k = clamp((T - done) / 1.6), a = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.9 + 0.35 * k;
      g.save(); g.shadowColor = 'rgba(255,214,110,.9)'; g.shadowBlur = 18 * a; g.strokeStyle = `rgba(255,214,110,${Math.min(1, a)})`; g.lineWidth = 2;
      g.beginPath(); g.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 4); g.stroke(); g.restore();
    }
  }, { stillAt: 0 });
  return null;
}

/* ================= wiring grows faster than neurons =================
   Every neuron keeps the same few links (its nearest neighbours and one far away). As neurons are added
   the brain gets wider, so the links get longer: a message between the same two ends takes longer, and
   the part of the brain one neuron reaches in two steps shrinks. */
const MIN = 24, MAX = 420, K = 2, SEND = [0.7, 9.1];
export function wiring(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const st = A.story(ctx, [{ label: 'Small brain', s: 3.6 }, { label: 'More neurons', s: 4.8 }, { label: 'Late', s: 5.6, turn: true }], { hold: 1.4, still: 11.4 });
  ctx.legend([{ color: ctx.accent, label: 'Two steps away' }]);
  const r = kit.rng(8);
  const pts = Array.from({ length: MAX }, (_, i) => { const a = r() * TAU, d = i ? Math.sqrt(r()) * 0.96 : 0; return [Math.cos(a) * d, Math.sin(a) * d, r()]; });
  pts[1] = [-0.93, 0.06, 1]; pts[2] = [0.93, -0.05, 1];     // the two ends of the message
  const far = Array.from({ length: MAX }, () => r());
  const nets = new Map();
  function build(N) {
    if (nets.has(N)) return nets.get(N);
    const links = [], nb = Array.from({ length: N }, () => []);
    const add = (a, b) => { if (a === b || nb[a].includes(b)) return; nb[a].push(b); nb[b].push(a); links.push([a, b]); };
    for (let i = 0; i < N; i++) {
      const near = [];
      for (let j = 0; j < N; j++) if (j !== i) near.push([(pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2, j]);
      near.sort((p, q) => p[0] - q[0]);
      for (let k = 0; k < K; k++) add(i, near[k][1]);
      add(i, (far[i] * N) | 0);
    }
    const reach = new Uint8Array(N); reach[0] = 1;                    // what the neuron in the middle reaches in two steps
    for (const a of nb[0]) if (!reach[a]) reach[a] = 2;
    for (const a of nb[0]) for (const b of nb[a]) if (!reach[b]) reach[b] = 3;
    // the message: the fewest hops from one end to the other
    const prev = new Int32Array(N).fill(-1), line = [1]; prev[1] = 1;
    for (let h = 0; h < line.length && prev[2] < 0; h++) for (const b of nb[line[h]]) if (prev[b] < 0) { prev[b] = line[h]; line.push(b); }
    const path = [];
    if (prev[2] >= 0) for (let c = 2; ; c = prev[c]) { path.unshift(c); if (c === 1) break; }
    const net = { N, links, reach, path };
    nets.set(N, net);
    return net;
  }
  const sizes = Array.from({ length: 30 }, (_, i) => Math.round(MIN * Math.pow(MAX / MIN, i / 29)));
  const GOLD = '255,226,150';

  ctx.canvas2d((g, v, t) => {
    const T = st.t, w = v.w, h = v.h, u = Math.min(w, h) / 367, size = clamp(12 * u, 11, 14);
    const k = st.span(3.6, 8.4), N = sizes[Math.round(k * 29)], net = build(N), grow = Math.sqrt(N / MIN);
    const barsH = size * 1.55 * 2 + 34 * u, R = Math.min(w * 0.45, (h - barsH) * 0.47), cx = w / 2, cy = (h - barsH) * 0.5 + 2;
    const dot = clamp(R * 0.052 / grow, 1.2, 6.5);
    const X = (p) => cx + p[0] * R, Y = (p) => cy + p[1] * R * 0.94;
    // The network itself changes only when a neuron is added, so it is painted once per size and copied.
    const still = ctx.layer('net', `${N}|${w}|${h}|${v.dpr}`, w, h, v.dpr, (g) => {
    backdrop(g, w, h);
    // the brain as a lit ball: it is `grow` times wider now, and the picture has stepped back to fit it
    const ball = g.createRadialGradient(cx - R * 0.3, cy - R * 0.36, R * 0.05, cx, cy, R * 1.1);
    ball.addColorStop(0, 'rgba(150,172,236,.24)'); ball.addColorStop(0.6, 'rgba(96,116,190,.1)'); ball.addColorStop(1, 'rgba(60,76,140,.02)');
    g.fillStyle = ball; g.beginPath(); g.arc(cx, cy, R * 1.07, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(190,205,240,.3)'; g.lineWidth = 1.2; g.stroke();

    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    g.strokeStyle = `rgba(150,176,235,${clamp(0.5 / Math.sqrt(grow), 0.15, 0.5)})`; g.lineWidth = clamp(1.3 / Math.sqrt(grow), 0.5, 1.3);
    g.beginPath();
    for (const [a, b] of net.links) { g.moveTo(X(pts[a]), Y(pts[a])); g.lineTo(X(pts[b]), Y(pts[b])); }
    g.stroke();
    g.strokeStyle = 'rgba(86,199,176,.85)'; g.lineWidth = clamp(2.2 / Math.sqrt(grow), 1, 2.2);
    g.beginPath();
    for (const [a, b] of net.links) { const p = net.reach[a], q = net.reach[b]; if (p && q && Math.abs(p - q) === 1) { g.moveTo(X(pts[a]), Y(pts[a])); g.lineTo(X(pts[b]), Y(pts[b])); } }
    g.stroke();
    for (let i = 0; i < N; i++) {
      const p = pts[i], born = i < MIN ? 1 : clamp((N - i) / 6 + 0.3);
      spark(g, X(p), Y(p), dot * (0.75 + 0.5 * p[2]) * (net.reach[i] === 1 ? 1.7 : 1) * born, net.reach[i] ? '86,199,176' : '176,196,240', net.reach[i] ? 1 : 0.55 + 0.35 * p[2]);
    }
    g.restore();
    });
    g.drawImage(still, 0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    // the message: the same speed along every fibre, so longer fibres take longer
    const which = T >= SEND[1] ? 1 : 0, since = T - SEND[which], path = net.path, legs = [];
    let total = 0;
    for (let j = 1; j < path.length; j++) { const a = pts[path[j - 1]], b = pts[path[j]], d = Math.hypot(a[0] - b[0], a[1] - b[1]) * grow * 0.3 + 0.07; legs.push(d); total += d; }
    const sent = since >= 0 && T < (which ? 99 : 3.5);
    if (sent && path.length > 1) {
      let left = since, j = 0;
      g.strokeStyle = `rgba(${GOLD},.9)`; g.lineWidth = clamp(2.6 / Math.sqrt(grow), 1.3, 2.6); g.beginPath();
      for (; j < legs.length && left > legs[j]; j++) { g.moveTo(X(pts[path[j]]), Y(pts[path[j]])); g.lineTo(X(pts[path[j + 1]]), Y(pts[path[j + 1]])); left -= legs[j]; }
      if (j < legs.length) {
        const a = pts[path[j]], b = pts[path[j + 1]], q = clamp((left - 0.07) / (legs[j] - 0.07)), x = lerp(X(a), X(b), q), y = lerp(Y(a), Y(b), q);
        g.moveTo(X(a), Y(a)); g.lineTo(x, y); g.stroke();
        spark(g, x, y, Math.max(3, dot * 1.5), GOLD, 1);
      } else g.stroke();
      for (let m = 0; m <= Math.min(j, path.length - 1); m++) spark(g, X(pts[path[m]]), Y(pts[path[m]]), Math.max(2.4, dot * 1.5), GOLD, 0.9);
      const late = since - total;
      if (late > 0) { const q = clamp(late / 0.9); spark(g, X(pts[2]), Y(pts[2]), Math.max(4, dot * 2) * (1 + 2.6 * q), GOLD, 1 - q * 0.75); }
    }
    for (const e of [1, 2]) { const p = pts[e]; g.strokeStyle = `rgba(${GOLD},.85)`; g.lineWidth = 1.4; g.beginPath(); g.arc(X(p), Y(p), Math.max(5, dot * 2.3), 0, TAU); g.stroke(); }
    g.restore();

    // how long the message took: the small brain's time stays as a mark
    const x0 = Math.max(14, w * 0.06), bx = x0 + size * 5.4, bw = w - bx - x0, top = h - barsH + 2 * u;
    const small = build(MIN), smallTime = small.path.slice(1).reduce((s, c, j) => s + Math.hypot(pts[small.path[j]][0] - pts[c][0], pts[small.path[j]][1] - pts[c][1]) * 0.3 + 0.07, 0), span = 3.4;
    const ty = top + 6 * u, tx = (s) => bx + bw * clamp(s / span);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect(bx, ty - 2 * u, bw, 4 * u, 2 * u); g.fill();
    if (sent) { g.fillStyle = `rgba(${GOLD},.9)`; g.beginPath(); g.roundRect(bx, ty - 2 * u, Math.max(4, tx(Math.min(since, total)) - bx), 4 * u, 2 * u); g.fill(); spark(g, tx(Math.min(since, total)), ty, 3.2 * u, GOLD, 1); }
    if (T > SEND[0] + smallTime) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tx(smallTime), ty - 7 * u); g.lineTo(tx(smallTime), ty + 7 * u); g.stroke(); }
    const full = Math.pow(MAX / MIN, 4 / 3);
    [['Neurons', N / MIN, '#b0c4f0'], ['Wiring', Math.pow(N / MIN, 4 / 3), '#ffb072']].forEach(([name, val, col], i) => {
      const y = top + 22 * u + size * 1.55 * i + size * 0.7;
      text(g, kit, name, x0, y, { size, color: '#c9d1e0' });
      g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect(bx, y - 4 * u, bw, 8 * u, 4 * u); g.fill();
      g.fillStyle = col; g.beginPath(); g.roundRect(bx, y - 4 * u, Math.max(8 * u, bw * val / full), 8 * u, 4 * u); g.fill();
    });
  }, { stillAt: 0 });
  return null;
}
