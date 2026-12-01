// Brain: the story at the scale of single cells (neuron density). Myelin and channel noise are in nerve.js.
// How each mechanism runs is from the sources in docs/visual-sources.md; the wording is Tim's.
// The picture is a function of the story time alone (docs/story-plan.md).

const Q = new URL(import.meta.url).search;
const A = await import('./anat.js' + Q);
const M = await import('./model.js' + Q);
const { text, spark } = A;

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
