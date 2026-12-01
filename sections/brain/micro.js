// Brain: the three stories at the scale of single cells (neuron density, myelin, ion channel noise).
// How each mechanism runs is from the sources in docs/visual-sources.md; the wording is Tim's.
// Each picture is a function of the story time alone (docs/story-plan.md).

const Q = new URL(import.meta.url).search;
const A = await import('./anat.js' + Q);
const M = await import('./model.js' + Q);
const { backdrop, text, spark } = A;

const HUES = ['112,255,208', '120,196,255', '255,220,128', '255,148,204', '176,255,140'];

/* ================= crow-density neurons ================= */
// One pyramidal neuron, drawn the way a fluorescence microscope shows it: the cell body, the long
// dendrite to the surface with its tuft, the dendrites at its base with their spines, and the axon down.
function neuron(r, R) {
  const segs = [], spines = [];
  const grow = (x, y, a, len, w, depth, wig) => {
    const n = Math.max(2, Math.round(len / (R * 0.9)));
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * wig;
      const x2 = x + Math.cos(a) * len / n, y2 = y + Math.sin(a) * len / n;
      segs.push([x, y, x2, y2, w * (1 - 0.5 * i / n)]);
      if (r() < 0.75) spines.push([(x + x2) / 2 + (r() - 0.5) * R * 0.34, (y + y2) / 2 + (r() - 0.5) * R * 0.34]);
      x = x2; y = y2;
      if (depth > 0 && i > 0 && i < n - 1 && r() < 0.45) grow(x, y, a + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.5), len * (0.28 + r() * 0.25), w * 0.55, depth - 1, wig);
    }
    if (depth > 0) { grow(x, y, a - 0.35 - r() * 0.3, len * 0.4, w * 0.6, depth - 1, wig); grow(x, y, a + 0.35 + r() * 0.3, len * 0.4, w * 0.6, depth - 1, wig); }
  };
  const tilt = (r() - 0.5) * 0.3;
  grow(0, -R * 0.9, -Math.PI / 2 + tilt, R * (5 + r() * 2.5), R * 0.36, 2, 0.22);
  const nb = 3 + ((r() * 2) | 0);
  for (let k = 0; k < nb; k++) grow((k / (nb - 1) - 0.5) * R * 1.3, R * 0.55, Math.PI / 2 + (k / (nb - 1) - 0.5) * 2.5 + (r() - 0.5) * 0.3, R * (2.6 + r() * 1.6), R * 0.24, 1, 0.5);
  const axon = [[0, R * 0.8]];
  let ax = 0, ay = R * 0.8, aa = Math.PI / 2 + tilt;
  for (let i = 0; i < 10; i++) { aa += (r() - 0.5) * 0.3; ax += Math.cos(aa) * R * 1.3; ay += Math.sin(aa) * R * 1.3; axon.push([ax, ay]); }
  return { segs, spines, axon };
}
function paintCell(g, c) {
  const R = c.R, TAU = 6.2832;
  g.save(); g.translate(c.x, c.y);
  g.strokeStyle = `rgba(${c.rgb},.5)`; g.lineWidth = Math.max(0.5, R * 0.08);
  g.beginPath(); g.moveTo(c.axon[0][0], c.axon[0][1]); for (const p of c.axon) g.lineTo(p[0], p[1]); g.stroke();
  g.strokeStyle = `rgba(${c.rgb},.82)`;
  for (const s of c.segs) { g.lineWidth = Math.max(0.55, s[4]); g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); }
  g.fillStyle = `rgba(${c.rgb},.8)`;
  for (const p of c.spines) { g.beginPath(); g.arc(p[0], p[1], Math.max(0.45, R * 0.075), 0, TAU); g.fill(); }
  const halo = g.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 2.8);
  halo.addColorStop(0, `rgba(${c.rgb},.3)`); halo.addColorStop(1, `rgba(${c.rgb},0)`);
  g.fillStyle = halo; g.fillRect(-R * 2.8, -R * 2.8, R * 5.6, R * 5.6);
  const body = new Path2D();
  body.moveTo(0, -R * 1.35); body.bezierCurveTo(R * 0.5, -R * 0.5, R * 1.05, R * 0.3, R * 0.9, R * 0.7);
  body.bezierCurveTo(R * 0.5, R, -R * 0.5, R, -R * 0.9, R * 0.7); body.bezierCurveTo(-R * 1.05, R * 0.3, -R * 0.5, -R * 0.5, 0, -R * 1.35);
  const sg = g.createRadialGradient(-R * 0.2, -R * 0.1, 0, 0, 0, R * 1.3);
  sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(0.4, `rgba(${c.rgb},.95)`); sg.addColorStop(1, `rgba(${c.rgb},.5)`);
  g.fillStyle = sg; g.fill(body);
  g.restore();
}

// The camera flies from the real brain into one cube of its cortex. The cube is the same size in both
// bodies; the Perfect one holds twice the cells, each a little smaller (as in a crow's brain).
const V = 400, CUBE = 0.012, SPOT = [0.066, 1.662, -0.014], DEPTH = [1, 0.87, 0.75], ROW = 15;
export async function density(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const st = A.story(ctx, [{ label: 'Brain', s: 2.4 }, { label: 'One cube', s: 3.4 }, { label: 'Count', s: 3.8, turn: true }, { label: 'Firing', s: 3.6 }], { hold: 1.4, still: 9.4 });
  const S = await M.stage(ctx, ['brain.cortex', 'brain.cerebellum', 'brain.stem']);
  if (!S) return null;
  const H = M.head(S, { skin: false, skull: false, eyes: false, organs: false });
  const fields = [0, 1].map((i) => {
    const r = kit.rng(i ? 77 : 33), n = i ? 10 : 5, R0 = i ? 9.5 : 13, layers = [], all = [];
    for (let z = 0; z < 3; z++) {
      const cells = [], dmin = 0.62 * V / Math.sqrt(n);
      for (let tries = 0; cells.length < n && tries < n * 200; tries++) {
        const x = (0.08 + 0.84 * r()) * V, y = (0.24 + 0.62 * r()) * V;
        if (cells.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < dmin * dmin)) continue;
        const c = { x, y, z, R: R0, rgb: HUES[(r() * HUES.length) | 0], ph: r(), per: 1.6 + r() * 2.6, ...neuron(r, R0) };
        cells.push(c); all.push(c);
      }
      layers.push(cells);
    }
    all.sort((a, b) => (a.x - V / 2) * DEPTH[a.z] - (b.x - V / 2) * DEPTH[b.z]);
    return { layers, all };
  });
  const pt = [0, 0], pt2 = [0, 0], p3 = [0, 0, 0], BRAIN = [0, 1.636, -0.022];
  // One depth layer of one cube, painted once. Further back it is out of focus (the same cells, halved
  // and stretched back). Painted here, before the first frame, so that frame is as quick as the rest.
  const tile = (i, z, dpr) => {
    const stamp = `${dpr}`;
    let soft = ctx.layer(`c${i}${z}`, stamp, V, V, dpr, (lg) => { lg.globalCompositeOperation = 'lighter'; lg.lineCap = 'round'; for (const c of fields[i].layers[z]) paintCell(lg, c); });
    for (let d = 2; d <= (z === 2 ? 8 : z === 1 ? 2 : 1); d *= 2) { const from = soft; soft = ctx.layer(`s${d}${i}${z}`, stamp, V / d, V / d, dpr, (lg) => lg.drawImage(from, 0, 0, V / d, V / d)); }
    return soft;
  };
  for (const i of [0, 1]) for (let z = 0; z < 3; z++) tile(i, z, S.over.dpr);

  await S.run((mix, i, box) => {
    const T = st.t, zoom = st.span(1.3, 5.6), big = i ? 1.04 : 1, F = fields[i];
    M.each(H, (u) => { u.uGrow.value = big; u.uTime.value = T; });
    const cu = H.cortex.material.uniforms;
    cu.uFold.value = i ? 0.0022 : 0; cu.uDeep.value = i ? 0.3 : 0; cu.uSpark.value = (i ? 0.5 : 0.25) * (1 - smooth(0.2, 0.55, zoom));   // single cells are the cube's job once we are close
    M.dark(H.cortex.material);
    const spot = M.grown(SPOT, big, p3), k = smooth(0, 0.4, zoom), sz = Math.exp(lerp(Math.log(0.2), Math.log(CUBE * 1.3), zoom));
    S.look(box, { yaw: lerp(-0.3, 0, st.span(0, 3.4)), pitch: lerp(0.1, 0.02, zoom), target: [lerp(BRAIN[0], spot[0], k), lerp(BRAIN[1], spot[1], k), lerp(BRAIN[2], spot[2], k)], size: [sz, sz * 0.95], shift: [0, -0.085 * zoom], margin: 1.02 });
    S.at(spot, box, pt); S.at([spot[0], spot[1] + CUBE, spot[2]], box, pt2);
    const g = S.over.g, P = Math.abs(pt[1] - pt2[1]), cx = pt[0], cy = pt[1], f = smooth(0.5, 0.96, zoom), dpr = S.over.dpr;
    const sway = [0.014 * Math.sin(T * 0.5), 0.01 * Math.cos(T * 0.41)];
    const face = (z) => { const s = DEPTH[z] * P; return [cx - s / 2 + sway[0] * z * P + z * 0.035 * P, cy - s / 2 + sway[1] * z * P - z * 0.045 * P, s]; };
    const where = (c) => { const q = face(c.z); return [q[0] + c.x / V * q[2], q[1] + c.y / V * q[2], q[2] / V]; };

    // the cube: a window cut into the cortex
    if (f > 0.01) {
      g.fillStyle = `rgba(4,7,12,${0.74 * f})`; g.fillRect(box.x, 0, box.w, box.h);
      const a = face(0), b = face(2);
      g.fillStyle = `rgba(3,6,10,${0.94 * f})`; g.fillRect(a[0], a[1], a[2], a[2]);
      g.save(); g.beginPath(); g.rect(a[0], a[1], a[2], a[2]); g.clip();
      g.strokeStyle = `rgba(150,190,255,${0.35 * f})`; g.lineWidth = 1; g.strokeRect(b[0], b[1], b[2], b[2]);
      g.beginPath(); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.moveTo(a[0] + u * a[2], a[1] + v * a[2]); g.lineTo(b[0] + u * b[2], b[1] + v * b[2]); } g.stroke();
      for (let z = 2; z >= 0; z--) {
        const q = face(z);
        g.globalAlpha = f * [1, 0.85, 0.7][z]; g.drawImage(tile(i, z, dpr), q[0], q[1], q[2], q[2]);
      }
      g.globalAlpha = 1;
      // counting: a plane sweeps the cube and every cell body it meets is marked
      const sweep = lerp(-0.04, 1.04, st.span(5.9, 9.3)), X = a[0] + sweep * a[2];
      g.globalCompositeOperation = 'lighter';
      let count = 0;
      for (const c of F.all) {
        const w = where(c), ux = (w[0] - a[0]) / a[2];
        if (ux < sweep) {
          count++;
          const hit = 1 - clamp((sweep - ux) / 0.14);
          g.strokeStyle = `rgba(255,255,255,${0.35 + 0.65 * hit})`; g.lineWidth = 1.2; g.beginPath(); g.arc(w[0], w[1], c.R * w[2] * (1.5 + hit), 0, TAU); g.stroke();
          if (hit > 0.02) spark(g, w[0], w[1], c.R * w[2] * 1.3, '255,255,255', hit);
        }
        if (T > 9.5) {                                                // then they fire: a flash, and a pulse down the axon
          const q = ((T / c.per + c.ph) % 1) * c.per / 0.7, on = smooth(9.5, 10.1, T);
          if (q < 1) {
            spark(g, w[0], w[1], c.R * w[2] * 1.2, '255,255,255', Math.sin(Math.PI * q) * on * DEPTH[c.z]);
            const j = q * (c.axon.length - 1), j0 = Math.floor(j), p0 = c.axon[j0], p1 = c.axon[Math.min(c.axon.length - 1, j0 + 1)];
            spark(g, w[0] + lerp(p0[0], p1[0], j - j0) * w[2], w[1] + lerp(p0[1], p1[1], j - j0) * w[2], c.R * w[2] * 0.4, '255,255,255', on);
          }
        }
      }
      if (sweep > 0 && sweep < 1) { const sg = g.createLinearGradient(X - P * 0.08, 0, X, 0); sg.addColorStop(0, 'rgba(120,200,255,0)'); sg.addColorStop(1, 'rgba(160,220,255,.5)'); g.fillStyle = sg; g.fillRect(X - P * 0.08, a[1], P * 0.08, a[2]); g.fillStyle = 'rgba(220,240,255,.9)'; g.fillRect(X - 1, a[1], 1.5, a[2]); }
      g.globalCompositeOperation = 'source-over';
      g.restore();
      g.strokeStyle = `rgba(255,255,255,${0.85 * f})`; g.lineWidth = 1.5; g.strokeRect(a[0], a[1], a[2], a[2]);
      // the tally: one dot per cell found in the cube
      const dot = Math.min(P / (ROW * 1.5), 9), gap = dot * 1.5, tx = cx - gap * (ROW - 1) / 2, ty = a[1] + a[2] + dot * 1.9, size = clamp(P * 0.065, 13, 18);
      for (let n = 0; n < ROW * 2; n++) {
        const x = tx + (n % ROW) * gap, y = ty + ((n / ROW) | 0) * gap, on = n < count;
        g.fillStyle = on ? `rgba(255,255,255,${f})` : `rgba(255,255,255,${0.13 * f})`; g.beginPath(); g.arc(x, y, dot * (on ? 0.42 : 0.3), 0, TAU); g.fill();
      }
      text(g, kit, i ? '~2x' : '86 billion', cx, ty + gap * 2 + size * 0.5, { size, align: 'center', color: `rgba(232,235,242,${smooth(9.2, 9.9, T)})`, weight: 600 });
    } else {
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.strokeRect(cx - P / 2, cy - P / 2, P, P);
      g.strokeStyle = 'rgba(160,220,255,.35)'; g.lineWidth = 4; g.strokeRect(cx - P / 2 - 2, cy - P / 2 - 2, P + 4, P + 4);
    }
  }, { stillAt: 0 });
  return null;
}

/* ================= shrimp-style myelin =================
   The same thin fiber in both bodies, from a nerve cell to a muscle. Original: ordinary myelin on a thin
   fiber, so the signal makes many short jumps. Perfect: the shrimp's kind, a thin axon in a gel-filled
   space inside one sheath with a few windows, so it makes a few long jumps. One signal, sent at the same
   moment. The crossing times (5.4 s and 1.5 s) are drawing values, not measurements. */
const AXON = ['#5a2c3c', '#e59aa6', '#f9d2d4'];
const MYELIN = ['#6b6250', '#ebe2c8', '#fffdf2'];
const FLESH = [[0, '#5e1f2a'], [0.25, '#d2586a'], [0.45, '#ee8a94'], [0.8, '#a83a4c'], [1, '#4c1620']];
const SENT = 3.3, CROSS = [5.4, 1.5], HOPS = [18, 5];
// The fiber's way across the stage, as fractions of its width and height: from the nerve cell at the top
// left, in an S, to the muscle at the bottom right. Its length is what lets the fiber be drawn thick.
const WAY = [[0.2, 0.2], [0.6, 0.17], [0.84, 0.28], [0.6, 0.4], [0.3, 0.42], [0.14, 0.54], [0.36, 0.66], [0.64, 0.64]];

export function myelin(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const st = A.story(ctx, [{ label: 'Thin fiber', s: 3 }, { label: 'Race', s: 4.4, turn: true }, { label: 'Muscle', s: 4.2 }], { hold: 1.4, still: 6.4 });
  ctx.action({ label: 'Fire', onPress: () => { st.go(SENT - 0.3); st.play(); } });
  const rr = kit.rng(5), twigs = Array.from({ length: 9 }, (_, k) => [k / 9 * 6.28 + rr() * 0.4, 0.8 + rr() * 0.9, (rr() - 0.5) * 0.8]);
  let route = null, stamp = '';
  const build = (w, h) => {                                           // a smooth curve through WAY, measured along its length
    const P = WAY.map(([x, y]) => [x * w, y * h]), pts = [];
    let L = 0;
    for (let k = 0; k < P.length - 1; k++) {
      const a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)];
      for (let m = k ? 1 : 0; m <= 30; m++) {
        const t = m / 30, t2 = t * t, t3 = t2 * t, q = [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3));
        if (pts.length) L += Math.hypot(q[0] - pts[pts.length - 1][0], q[1] - pts[pts.length - 1][1]);
        pts.push([q[0], q[1], L]);
      }
    }
    return { pts, L };
  };
  const at = (s, out) => {                                            // the point at length s along the fiber, and its heading
    const pts = route.pts;
    let lo = 1, hi = pts.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (pts[mid][2] < s) lo = mid + 1; else hi = mid; }
    const a = pts[lo - 1], b = pts[lo], f = clamp((s - a[2]) / Math.max(1e-6, b[2] - a[2]));
    out[0] = lerp(a[0], b[0], f); out[1] = lerp(a[1], b[1], f); out[2] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return out;
  };
  const tmp = [0, 0, 0];
  const trace = (g, s0, s1) => {
    g.beginPath(); at(s0, tmp); g.moveTo(tmp[0], tmp[1]);
    for (const p of route.pts) if (p[2] > s0 && p[2] < s1) g.lineTo(p[0], p[1]);
    at(s1, tmp); g.lineTo(tmp[0], tmp[1]);
  };
  // A round tube lit from above: its shadowed edge, its body, its highlight.
  const tube = (g, s0, s1, r, cols) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    trace(g, s0, s1); g.strokeStyle = cols[0]; g.lineWidth = 2 * r; g.stroke();
    g.save();
    g.translate(0, -r * 0.14); trace(g, s0, s1); g.strokeStyle = cols[1]; g.lineWidth = 1.5 * r; g.stroke();
    g.translate(0, -r * 0.22); trace(g, s0, s1); g.strokeStyle = cols[2]; g.lineWidth = 0.42 * r; g.stroke();
    g.restore();
  };

  ctx.canvas2d((g, v) => {
    const T = st.t, w = v.w, h = v.h, u = Math.min(w, h) / 367, i = v.i, tall = h > w * 1.1;
    backdrop(g, w, h);
    const key = `${w}x${h}`;
    if (stamp !== key) { route = build(w, h); stamp = key; }
    const L = route.L, ro = 8.5 * u, q = [0, 0, 0];
    const since = T - SENT, k = clamp(since / CROSS[i]), arrived = since - CROSS[i];
    const n = HOPS[i], hop = L / n, pos = k * n, node = Math.floor(pos), s = Math.min(L, (node + smooth(0.55, 1, pos - node)) * hop);
    const [xa, ya] = at(0, [0, 0, 0]), [xb, yb] = at(L, [0, 0, 0]), zp = at(L * 0.17, [0, 0, 0]);
    // the camera: the whole nerve, then into the fiber, back out for the race, then toward the muscle
    const into = st.span(0.5, 2.3) - st.span(2.9, 4.1), toMuscle = st.span(7.4, 9), zoom = 1 + 2.5 * into + 0.3 * toMuscle;
    g.save();
    A.cam(g, v, lerp(lerp(w / 2, zp[0], into), xb + w * 0.04, toMuscle * 0.5), lerp(lerp(h * 0.52, zp[1], into), yb, toMuscle * 0.5), zoom);

    // the fiber's shadow on what lies behind it
    g.save(); g.translate(3 * u, 6 * u); trace(g, 0, L); g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.32)'; g.lineWidth = 2 * ro + 3 * u; g.stroke(); g.restore();

    // the nerve cell
    g.lineCap = 'round';
    for (const [a, l, bend] of twigs) {
      if (Math.cos(a) > 0.55) continue;
      g.strokeStyle = 'rgba(230,160,170,.75)'; g.lineWidth = 2.6 * u;
      const ex = xa - 14 * u + Math.cos(a) * 34 * u * l, ey = ya + Math.sin(a) * 34 * u * l;
      g.beginPath(); g.moveTo(xa - 14 * u, ya); g.quadraticCurveTo(xa - 14 * u + Math.cos(a + bend) * 20 * u * l, ya + Math.sin(a + bend) * 20 * u * l, ex, ey); g.stroke();
    }
    const fired = since >= 0 ? Math.max(0, 1 - since / 0.5) : smooth(SENT - 0.5, SENT, T) * 0.6;

    // the fiber
    const lit = (x) => (since >= 0 && s >= x - 1 ? Math.max(0, 1 - (s - x) / (hop * 1.5)) * (arrived > 0.4 ? 0 : 1) : 0);
    if (!i) {
      const gw = 2.6 * u;
      tube(g, 0, L, ro * 0.34, AXON);
      for (let j = 0; j < n; j++) {
        tube(g, j * hop + gw / 2 + ro, (j + 1) * hop - gw / 2 - ro, ro, MYELIN);
        at((j + 0.5) * hop, q);                                       // the cell that wraps this stretch
        g.fillStyle = 'rgba(120,96,150,.55)'; g.beginPath(); g.ellipse(q[0] + Math.sin(q[2]) * ro * 0.8, q[1] - Math.cos(q[2]) * ro * 0.8, hop * 0.15, ro * 0.22, q[2], 0, TAU); g.fill();
      }
    } else {
      g.lineCap = 'butt'; g.lineJoin = 'round';
      trace(g, 0, L); g.strokeStyle = '#5c5340'; g.lineWidth = 2 * ro; g.stroke();                       // the one sheath
      g.save(); g.translate(0, -ro * 0.1); trace(g, 0, L); g.strokeStyle = '#f1e9d0'; g.lineWidth = 1.86 * ro; g.stroke(); g.restore();
      trace(g, 0, L); g.strokeStyle = '#111a30'; g.lineWidth = 1.5 * ro; g.stroke();                     // the gel-filled space inside it
      trace(g, 0, L); g.strokeStyle = 'rgba(96,146,224,.36)'; g.lineWidth = 1.5 * ro; g.stroke();
      tube(g, 0, L, ro * 0.2, AXON);
      g.save(); g.translate(0, -ro * 0.48); trace(g, 0, L); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = ro * 0.16; g.stroke(); g.restore();
    }
    const soma = g.createRadialGradient(xa - 19 * u, ya - 6 * u, 1, xa - 14 * u, ya, 20 * u);
    soma.addColorStop(0, '#ffe3e0'); soma.addColorStop(0.5, '#e7909c'); soma.addColorStop(1, '#6c2c3c');
    g.fillStyle = soma; g.beginPath(); g.ellipse(xa - 14 * u, ya, 19 * u, 17 * u, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(90,40,70,.55)'; g.beginPath(); g.arc(xa - 15 * u, ya + 1 * u, 6.5 * u, 0, TAU); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter';
    if (fired > 0.02) spark(g, xa - 14 * u, ya, 14 * u, '255,236,170', fired);
    for (let j = 1; j <= n; j++) {
      at(j * hop, q);
      const a = lit(j * hop);
      if (i) { g.strokeStyle = `rgba(255,236,170,${0.5 + 0.5 * a})`; g.lineWidth = Math.max(0.7, ro * 0.1); g.beginPath(); g.ellipse(q[0], q[1], ro * 0.26, ro * 0.5, q[2], 0, TAU); g.stroke(); }
      else spark(g, q[0], q[1], ro * 0.16, '255,230,150', 0.4 + 0.6 * a);
      if (a > 0.02) spark(g, q[0], q[1], ro * 0.7, '255,236,170', a);
    }
    if (since >= 0 && arrived < 0) { at(s, q); g.translate(q[0], q[1]); g.rotate(q[2]); g.scale(2.4, 1); spark(g, 0, 0, ro * 0.5, '255,244,200', 0.95); }
    g.restore();

    // the muscle: it shortens and swells when the signal gets there
    const pull = arrived < 0 ? 0 : smooth(0, 0.18, arrived) * (1 - 0.75 * smooth(1.1, 2.6, arrived));
    const mx = xb + 9 * u, ml = w * 0.22 * (1 - 0.2 * pull), mr = 9 * u * (1 + 0.42 * pull);
    g.strokeStyle = '#e9e2d0'; g.lineWidth = 4 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx + ml, yb); g.lineTo(w * 1.3, yb); g.stroke();   // its tendon
    for (let j = -2; j <= 2; j++) {
      const y = yb + j * mr * 1.5;
      g.save(); g.beginPath(); g.ellipse(mx + ml / 2, y, ml / 2, mr * (1 - 0.12 * Math.abs(j)), 0, 0, TAU); g.clip();
      const gr = g.createLinearGradient(0, y - mr, 0, y + mr);
      for (const [kk, c] of FLESH) gr.addColorStop(kk, c);
      g.fillStyle = gr; g.fillRect(mx, y - mr, ml, 2 * mr);
      g.strokeStyle = 'rgba(60,14,24,.5)'; g.lineWidth = Math.max(0.6, 1.2 * u * (1 - 0.3 * pull));
      const bands = 18;
      g.beginPath(); for (let b = 1; b < bands; b++) { const x = mx + ml * b / bands; g.moveTo(x, y - mr); g.lineTo(x, y + mr); } g.stroke();
      g.restore();
    }
    g.strokeStyle = 'rgba(246,193,198,.9)'; g.lineWidth = 1.6 * u;
    for (const j of [-2, 0, 2]) { g.beginPath(); g.moveTo(xb, yb); g.quadraticCurveTo(mx + ml * 0.2, yb + j * mr * 0.6, mx + ml * 0.3, yb + j * mr * 1.5); g.stroke(); }
    if (arrived >= 0 && arrived < 0.6) { g.save(); g.globalCompositeOperation = 'lighter'; spark(g, mx + ml * 0.3, yb, 18 * u * (1 + arrived * 2), '255,236,170', 1 - arrived / 0.6); g.restore(); }

    // what is what, while the camera is close
    if (into > 0.3) {
      const a = smooth(0.3, 0.8, into), size = 5 * u;
      const point = (name, sAt, depth) => {
        at(sAt, q);
        const ly = q[1] + ro + 9 * u;
        g.strokeStyle = `rgba(255,255,255,${0.55 * a})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(q[0], ly - size * 0.75); g.lineTo(q[0], q[1] + depth); g.stroke();
        text(g, kit, name, q[0], ly, { size, align: 'center', color: `rgba(201,209,224,${a})` });
      };
      point('Axon', i ? L * 0.145 : 3 * hop, ro * 0.05); point('Myelin', i ? L * 0.19 : 3.5 * hop, ro * 0.86);
    }
    g.restore();

    // the time it took: the bar grows from the moment the signal is sent until the muscle moves
    const x0 = Math.max(16, w * 0.08), bw = w - 2 * x0, by = h - (tall ? 34 : 22) * u, span = CROSS[0] + 0.4;
    g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.roundRect(x0, by - 3 * u, bw, 6 * u, 3 * u); g.fill();
    if (since > 0) {
      const x = x0 + bw * Math.min(since, CROSS[i]) / span;
      g.fillStyle = i ? ctx.accent : '#f6d868'; g.beginPath(); g.roundRect(x0, by - 3 * u, Math.max(6 * u, x - x0), 6 * u, 3 * u); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, by, 5 * u, 0, TAU); g.fill();
    }
  }, { stillAt: 0 });
  return null;
}

/* ================= ion channel noise =================
   A fiber is thinned through the story. Its ion channels open by chance now and then; in a thick fiber
   one chance opening changes nothing. Below about 0.1 micrometres one is enough to start a spike that
   nobody sent. */
const SIGNAL = '86,199,176', NOISE = '255,110,90';

export function noise(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const MARK = 0.76;                                                  // where ~0.1 µm sits on the way from thick to thin
  const st = A.story(ctx, [{ label: 'Thick fiber', s: 3.4 }, { label: 'Thinner', s: 4 }, { label: 'Fires alone', s: 5.2, turn: true }], { hold: 1.4, still: 10.6 });
  ctx.legend([{ color: `rgb(${SIGNAL})`, label: 'Signal' }, { color: `rgb(${NOISE})`, label: 'Noise' }]);
  const r = kit.rng(13), N = 40, STEP = 0.37, PERIOD = 1.48, CROSS = 0.75, WINDOW = 5;
  // chance openings of single channels, all the time; in a thin enough fiber one of them is a spike
  const EV = Array.from({ length: N }, (_, k) => ({ t: k * STEP + r() * 0.2, u: r(), x: 0.12 + r() * 0.76 }));
  const chans = Array.from({ length: 80 }, () => ({ x: r(), y: r() * 2 - 1, ph: r(), rate: 0.5 + r() }));
  const thinAt = (T) => lerp(0.04, 1, smooth(3, 8.8, T)), P = (T) => smooth(MARK - 0.04, MARK + 0.1, thinAt(T));

  ctx.canvas2d((g, v) => {
    const T = st.t, w = v.w, h = v.h, u = Math.min(w, h) / 367, thin = thinAt(T), p = P(T);
    backdrop(g, w, h);
    const cy = h * 0.3, rad = Math.max(7 * u, h * lerp(0.17, 0.02, Math.pow(thin, 0.7)));
    // the fiber: a tube of membrane, lit from above
    const mem = g.createLinearGradient(0, cy - rad, 0, cy + rad);
    mem.addColorStop(0, 'rgba(196,204,255,.95)'); mem.addColorStop(0.12, 'rgba(112,122,200,.6)'); mem.addColorStop(0.5, 'rgba(70,80,150,.32)'); mem.addColorStop(0.88, 'rgba(90,100,180,.6)'); mem.addColorStop(1, 'rgba(160,170,240,.95)');
    g.fillStyle = mem; g.fillRect(0, cy - rad, w, 2 * rad);
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, cy - rad * 0.7, w, rad * 0.26);
    const shown = Math.round(lerp(80, 9, Math.pow(thin, 0.6))), pr = clamp(rad * 0.1, 1.5 * u, 3.6 * u);
    for (let i = 0; i < shown; i++) {
      const c = chans[i], x = c.x * w, y = cy + c.y * rad * 0.82, open = ((T * c.rate + c.ph) % 1) < 0.08;
      g.fillStyle = open ? '#fff0b0' : 'rgba(18,20,44,.85)'; g.beginPath(); g.arc(x, y, pr, 0, TAU); g.fill();
      g.strokeStyle = open ? '#fff0b0' : 'rgba(214,222,255,.75)'; g.lineWidth = Math.max(0.8, pr * 0.4); g.stroke();
    }
    const one = chans[3], size = clamp(12 * u, 11, 14), lx = clamp(one.x * w, 60, w - 60), ly = cy + rad + 26 * u;
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(one.x * w, cy + one.y * rad * 0.82 + pr + 2); g.lineTo(lx, ly - size * 0.7); g.stroke();
    text(g, kit, 'Ion channels', lx, ly, { size, align: 'center', color: '#c9d1e0' });
    if (p > 0.02) {                                                   // how thin it is by now
      const x = w * 0.84, a = smooth(0.02, 0.5, p);
      g.strokeStyle = `rgba(255,150,130,${a})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 5, cy - rad); g.lineTo(x + 5, cy - rad); g.moveTo(x - 5, cy + rad); g.lineTo(x + 5, cy + rad); g.moveTo(x, cy - rad - 14 * u); g.lineTo(x, cy - rad); g.moveTo(x, cy + rad); g.lineTo(x, cy + rad + 14 * u); g.stroke();
      text(g, kit, '~0.1 µm', x, cy - rad - 22 * u, { size, align: 'center', color: `rgba(255,170,150,${a})`, weight: 600 });
    }

    // spikes on the fiber: the real ones cross from the left; the false ones start anywhere and run both ways
    g.save(); g.beginPath(); g.rect(0, cy - rad * 2.4 - 8, w, rad * 4.8 + 16); g.clip(); g.globalCompositeOperation = 'lighter';
    const glow = (x, rgb, a) => {
      if (x < -40 || x > w + 40 || a <= 0) return;
      const R = Math.max(18 * u, rad * 2.2), gl = g.createRadialGradient(x, cy, 0, x, cy, R);
      gl.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); gl.addColorStop(0.25, `rgba(${rgb},${0.8 * a})`); gl.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gl; g.fillRect(x - R, cy - R, 2 * R, 2 * R);
    };
    const k0 = T % PERIOD;
    if (k0 < CROSS) glow(k0 / CROSS * w, SIGNAL, 1);
    for (const e of EV) {
      const a = T - e.t;
      if (a < 0) continue;
      if (a < 0.22) spark(g, e.x * w, cy, pr * 1.6, '255,240,176', 1 - a / 0.22);                    // the chance opening itself
      if (e.u < P(e.t) && a < CROSS) { glow((e.x + a / CROSS) * w, NOISE, 1); glow((e.x - a / CROSS) * w, NOISE, 1); }
    }
    g.restore();

    // what was sent, and what arrives at the far end
    const x0 = 74 * u, x1 = w - 14, rows = [h * 0.69, h * 0.88], amp = h * 0.1;
    const X = (a) => x1 - (a / WINDOW) * (x1 - x0);
    ['Sent', 'Arrives'].forEach((name, i) => {
      const y = rows[i];
      text(g, kit, name, 12, y - amp * 0.4, { size, color: '#c9d1e0' });
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.beginPath();
      for (let x = x0; x <= x1; x += 3) { const j = i ? Math.sin(x * 0.9 + T * 7) * Math.sin(x * 0.37 - T * 3) * amp * 0.1 * p : 0; if (x === x0) g.moveTo(x, y + j); else g.lineTo(x, y + j); }
      g.stroke();
      const spike = (a, rgb) => {
        if (a < 0 || a > WINDOW) return;
        const x = X(a);
        g.strokeStyle = `rgb(${rgb})`; g.lineWidth = 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x, y - amp); g.lineTo(x + 3.5, y); g.stroke();
      };
      for (let m = 0; m * PERIOD <= T; m++) spike(T - m * PERIOD - (i ? CROSS : 0), SIGNAL);
      if (i) for (const e of EV) if (e.u < P(e.t)) spike(T - e.t - (1 - e.x) * CROSS, NOISE);
    });
  }, { stillAt: 0 });
  return null;
}
