// Brain: the three pictures at the scale of single cells (neuron density, myelin, ion channel noise).
// How each mechanism runs is from the sources in docs/visual-sources.md; the wording is Tim's.

const Q = new URL(import.meta.url).search;
const { backdrop, text, spark } = await import('./anat.js' + Q);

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
  grow(0, -R * 0.9, -Math.PI / 2 + tilt, R * (6 + r() * 3), R * 0.36, 2, 0.22);
  const nb = 3 + ((r() * 2) | 0);
  for (let k = 0; k < nb; k++) grow((k / (nb - 1) - 0.5) * R * 1.3, R * 0.55, Math.PI / 2 + (k / (nb - 1) - 0.5) * 2.5 + (r() - 0.5) * 0.3, R * (2.6 + r() * 1.6), R * 0.24, 1, 0.5);
  const axon = [[0, R * 0.8]];
  let ax = 0, ay = R * 0.8, aa = Math.PI / 2 + tilt;
  for (let i = 0; i < 10; i++) { aa += (r() - 0.5) * 0.3; ax += Math.cos(aa) * R * 1.3; ay += Math.sin(aa) * R * 1.3; axon.push([ax, ay]); }
  return { segs, spines, axon };
}

export function density(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  let focus = 0, held = false, lastT = -1;
  const pan = { x: 0, y: 0 }, grab = { x: 0, y: 0 };
  ctx.slider({ label: 'Focus', ends: ['Shallow', 'Deep'], min: 0, max: 2, value: focus, onInput: (v) => { focus = v; } });
  ctx.drag(ctx.stage, {
    start: (p) => { held = true; grab.x = p.x - pan.x; grab.y = p.y - pan.y; },
    move: (p) => { pan.x = p.x - grab.x; pan.y = p.y - grab.y; },
    end: () => { held = false; },
  });
  const fields = new Map();

  function build(v, key) {
    const W = Math.round(v.w), H = Math.round(v.h), u = Math.min(W, H) / 367;
    const base = Math.max(5, Math.round(8 * W * H / (144000 * u * u)));
    const n = v.perfect ? base * 2 : base, R0 = (v.perfect ? 6.5 : 8.4) * u;   // twice the cells, each smaller, in the same slab
    const r = kit.rng(v.perfect ? 77 : 33), layers = [];
    for (let z = 0; z < 3; z++) {
      const R = R0 * [1, 0.86, 0.72][z], cells = [], dmin = 0.6 * Math.sqrt(W * H / n);
      for (let tries = 0; cells.length < n && tries < n * 80; tries++) {
        const x = r() * W, y = r() * H;
        if (cells.some((c) => { let dx = Math.abs(c.x - x), dy = Math.abs(c.y - y); dx = Math.min(dx, W - dx); dy = Math.min(dy, H - dy); return dx * dx + dy * dy < dmin * dmin; })) continue;
        cells.push({ x, y, R, rgb: HUES[(r() * HUES.length) | 0], ph: r(), per: 2.5 + r() * 5, ...neuron(r, R) });
      }
      layers.push({ z, cells });
    }
    return { key, W, H, u, layers };
  }

  function paintCell(g, c, x, y) {
    const R = c.R;
    g.save(); g.translate(x, y);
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
  function paintTile(g, F, L) {
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    if (L.z === 2) {                                                  // the felt of fine fibres between the cells
      const r = kit.rng(404);
      g.lineWidth = 0.6;
      for (let i = 0; i < 520; i++) {
        const x = r() * F.W, y = r() * F.H, a = r() * TAU, l = (4 + r() * 16) * F.u;
        g.strokeStyle = `rgba(150,200,220,${0.04 + r() * 0.06})`;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 6, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    }
    for (const c of L.cells) for (const ox of [-F.W, 0, F.W]) for (const oy of [-F.H, 0, F.H]) {
      const x = c.x + ox, y = c.y + oy;
      if (x < -9 * c.R || x > F.W + 9 * c.R || y < -15 * c.R || y > F.H + 12 * c.R) continue;
      paintCell(g, c, x, y);
    }
  }

  ctx.canvas2d((g, v, t, dt) => {
    const key = `${v.i}:${Math.round(v.w)}x${Math.round(v.h)}`;
    let F = fields.get(v.i);
    if (!F || F.key !== key) { F = build(v, key); fields.set(v.i, F); }
    if (t !== lastT) { lastT = t; if (!held) pan.x -= dt * 5; }      // the slide drifts slowly under the lens
    g.fillStyle = '#03060a'; g.fillRect(0, 0, v.w, v.h);
    const stamp = `${key}@${v.dpr}`;
    for (let z = 2; z >= 0; z--) {
      const L = F.layers[z], sharp = 1 - smooth(0.12, 1, Math.abs(z - focus)), par = [1, 0.8, 0.62][z], depthA = [1, 0.9, 0.8][z];
      const tile = ctx.layer(`t${v.i}${z}`, stamp, F.W, F.H, v.dpr, (lg) => paintTile(lg, F, L));
      let soft = tile;                                                // out of focus: the same cells, halved three times and stretched back
      for (const d of [2, 4, 8]) { const from = soft; soft = ctx.layer(`s${d}${v.i}${z}`, stamp, F.W / d, F.H / d, v.dpr, (lg) => lg.drawImage(from, 0, 0, F.W / d, F.H / d)); }
      const ox = ((pan.x * par) % F.W + F.W) % F.W, oy = ((pan.y * par) % F.H + F.H) % F.H;
      for (const dx of [ox - F.W, ox]) for (const dy of [oy - F.H, oy]) {
        if (sharp < 0.98) { g.globalAlpha = (1 - sharp) * 0.95 * depthA; g.drawImage(soft, dx, dy, F.W, F.H); }
        if (sharp > 0.02) { g.globalAlpha = sharp * depthA; g.drawImage(tile, dx, dy, F.W, F.H); }
      }
      g.globalAlpha = 1;
      if (sharp < 0.25) continue;
      g.save(); g.globalCompositeOperation = 'lighter';              // cells firing: a flash, then a pulse down the axon
      for (const c of L.cells) {
        const k = ((t / c.per + c.ph) % 1) * c.per / 0.7;
        if (k >= 1) continue;
        const x = (c.x + ox) % F.W, y = (c.y + oy) % F.H;
        spark(g, x, y, c.R * 1.15, '255,255,255', Math.sin(Math.PI * k) * sharp * 0.85);
        const j = k * (c.axon.length - 1), j0 = Math.floor(j), p0 = c.axon[j0], p1 = c.axon[Math.min(c.axon.length - 1, j0 + 1)];
        spark(g, x + lerp(p0[0], p1[0], j - j0), y + lerp(p0[1], p1[1], j - j0), c.R * 0.36, '255,255,255', sharp);
      }
      g.restore();
    }
    // the same frame on both sides, to count in
    const size = clamp(13 * F.u, 12, 15), q = Math.min(v.w, v.h) * 0.3, cx = v.w / 2, cy = v.h / 2, arm = q * 0.24;
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.lineCap = 'butt';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + sx * q, cy + sy * (q - arm)); g.lineTo(cx + sx * q, cy + sy * q); g.lineTo(cx + sx * (q - arm), cy + sy * q); g.stroke();
    }
    const tag = v.perfect ? '~2x' : '86 billion', tw = (g.font = kit.font(size, 600), g.measureText(tag).width);
    g.fillStyle = 'rgba(8,12,18,.72)'; g.beginPath(); g.roundRect(cx - tw / 2 - 9, cy + q - size - 12, tw + 18, size + 9, 8); g.fill();
    text(g, kit, tag, cx, cy + q - size / 2 - 7, { size, align: 'center', color: '#e8ebf2', weight: 600 });
  }, { maxDpr: 2, stillAt: 1.2 });
  return null;
}

/* ================= shrimp-style myelin ================= */
function barrel(g, x0, x1, cy, r, stops) {
  const gr = g.createLinearGradient(0, cy - r, 0, cy + r);
  for (const [k, c] of stops) gr.addColorStop(k, c);
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(x0, cy - r, x1 - x0, 2 * r, Math.min(r, (x1 - x0) / 2)); g.fill();
}
const AXON = [[0, '#5a2c3c'], [0.3, '#e59aa6'], [0.5, '#f6c1c6'], [1, '#4a2232']];
const MYELIN = [[0, '#6b6250'], [0.22, '#f6efd9'], [0.42, '#fffdf2'], [0.75, '#cfc4a4'], [1, '#544b3a']];

export function myelin(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU } = kit;
  let thin = 0.8;
  ctx.slider({ label: 'Fiber', ends: ['Thick', 'Thin'], value: thin, onInput: (v) => { thin = v; } });
  const pos = [null, null];
  const rr = kit.rng(5), tw = Array.from({ length: 90 }, () => [rr(), 0.6 + rr() * 1.6]);

  ctx.canvas2d((g, v, t, dt) => {
    backdrop(g, v.w, v.h);
    const w = v.w, h = v.h, u = Math.min(w, h) / 367, cy = h * 0.24;
    const ro = lerp(46, 17, thin) * u;
    // the signal jumps from gap to gap; each jump takes about the same time, so longer jumps are faster
    const Li = 6 * ro, Lw = Math.max(150 * u, w * 0.44);
    const hop = v.perfect ? Lw : Li, dwell = v.perfect ? 0.24 : 0.35, speed = hop / dwell, top = Lw / 0.24;
    const cyc = w + 220 * u;
    if (pos[v.i] === null) pos[v.i] = w * 0.52 + 60 * u;
    pos[v.i] = (pos[v.i] + speed * dt) % cyc;
    const s = pos[v.i] - 60 * u, x0 = v.perfect ? Lw * 0.28 : (w % Li) / 2;
    const gaps = [];
    for (let x = x0 - hop; x < w + hop; x += hop) gaps.push(x);
    const lit = (x) => (s >= x ? Math.max(0, 1 - (s - x) / (hop * 1.6)) : 0);

    if (!v.perfect) {
      const ra = ro * 0.56, gw = Math.max(5 * u, ro * 0.5);
      barrel(g, -20, w + 20, cy, ra, AXON);
      for (let i = 0; i < gaps.length - 1; i++) {
        const a = gaps[i] + gw / 2, b = gaps[i + 1] - gw / 2;
        barrel(g, a, b, cy, ro, MYELIN);
        g.strokeStyle = 'rgba(90,80,60,.28)'; g.lineWidth = 0.8;                       // the wrapped layers, seen at the ends
        for (const e of [a, b]) for (let k = 1; k <= 3; k++) { const d = (e === a ? 1 : -1) * k * ro * 0.16; g.beginPath(); g.ellipse(e + d, cy, ro * 0.12, ro * (1 - 0.1 * k), 0, 0, TAU); g.stroke(); }
        g.fillStyle = 'rgba(120,96,150,.5)'; g.beginPath(); g.ellipse((a + b) / 2, cy - ro * 0.86, ro * 0.6, ro * 0.2, 0, 0, TAU); g.fill();   // the nucleus of the cell that wraps it
      }
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const x of gaps) {
        const a = lit(x);
        for (let k = 0; k < 6; k++) spark(g, x + (k % 2 ? 1 : -1) * gw * 0.2, cy + (k - 2.5) * ra * 0.34, Math.max(1, ro * 0.06), '255,230,150', 0.35 + 0.65 * a);
        if (a > 0.02) { const gl = g.createRadialGradient(x, cy, 0, x, cy, ro * 2.4); gl.addColorStop(0, `rgba(255,236,170,${0.9 * a})`); gl.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gl; g.fillRect(x - ro * 2.4, cy - ro * 2.4, ro * 4.8, ro * 4.8); }
      }
      g.restore();
    } else {
      // shrimp-style: a thin axon in a gel-filled space, inside one tight sheath with small windows
      barrel(g, -20, w + 20, cy, ro, [[0, 'rgba(120,170,235,.5)'], [0.5, 'rgba(90,140,210,.16)'], [1, 'rgba(80,120,200,.5)']]);
      barrel(g, -20, w + 20, cy, ro * 0.2, AXON);
      const wall = ro * 0.2;
      for (const sg of [-1, 1]) {
        const y = cy + sg * (ro - wall / 2), gr = g.createLinearGradient(0, y - wall / 2, 0, y + wall / 2);
        gr.addColorStop(0, sg < 0 ? '#fffdf2' : '#b3a888'); gr.addColorStop(1, sg < 0 ? '#cfc4a4' : '#5c5340');
        g.fillStyle = gr; g.fillRect(0, y - wall / 2, w, wall);
        g.strokeStyle = 'rgba(70,60,40,.45)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, cy - ro * 0.72, w, ro * 0.3);                                             // the shine of a round, see-through sheath
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const x of gaps) {
        const a = lit(x);
        g.strokeStyle = `rgba(255,236,170,${0.55 + 0.45 * a})`; g.lineWidth = Math.max(1.2, ro * 0.09);
        g.beginPath(); g.ellipse(x, cy, ro * 0.3, ro * 0.52, 0, 0, TAU); g.stroke();
        if (a > 0.02) { const gl = g.createRadialGradient(x, cy, 0, x, cy, ro * 2.6); gl.addColorStop(0, `rgba(255,236,170,${0.9 * a})`); gl.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gl; g.fillRect(x - ro * 2.6, cy - ro * 2.6, ro * 5.2, ro * 5.2); }
      }
      g.restore();
    }
    // the signal itself, between two gaps
    if (s > -40 * u && s < w + 40 * u) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.translate(s, cy); g.scale(2.6, 1);
      spark(g, 0, 0, ro * 0.42, '255,244,200', 0.95);
      g.restore();
    }
    // what is what
    const size = clamp(12 * u, 11, 14), ly = cy + ro + 20 * u;
    const point = (name, x, toY) => {
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, ly - size * 0.75); g.lineTo(x, toY); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, toY, 1.8, 0, TAU); g.fill();
      text(g, kit, name, x, ly, { size, align: 'center', color: '#c9d1e0' });
    };
    const first = gaps.find((x) => x > 34 * u) ?? w * 0.3;
    if (v.perfect) { point('Axon', w * 0.2, cy); point('Myelin', w * 0.62, cy + ro * 0.9); }
    else { point('Axon', first, cy + ro * 0.3); point('Myelin', Math.min(w - 40 * u, first + hop / 2), cy + ro * 0.7); }

    // below: how many such fibers fit in the same space, and how fast they carry a signal
    const Rb = Math.min(w * 0.2, h * 0.18), bx = w * 0.27, by = h * 0.72;
    g.fillStyle = '#0a0d14'; g.beginPath(); g.arc(bx, by, Rb, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(bx, by, Rb, 0, TAU); g.clip();
    const rf = Rb * lerp(0.31, 0.105, thin);
    let n = 0;
    for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) {
      const x = (i + (j & 1) / 2) * 2 * rf, y = j * 1.732 * rf;
      if (Math.hypot(x, y) + rf > Rb * 1.02) continue;
      const fx = bx + x, fy = by + y, k = tw[n++ % tw.length], on = Math.pow(Math.max(0, Math.sin(t * k[1] * (v.perfect ? 2.4 : 1) + k[0] * 9)), 8);
      if (!v.perfect) {
        const mg = g.createRadialGradient(fx - rf * 0.2, fy - rf * 0.25, rf * 0.3, fx, fy, rf);
        mg.addColorStop(0, '#fffdf2'); mg.addColorStop(1, '#a3987a');
        g.fillStyle = mg; g.beginPath(); g.arc(fx, fy, rf * 0.93, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(80,70,50,.35)'; g.lineWidth = 0.6; g.beginPath(); g.arc(fx, fy, rf * 0.76, 0, TAU); g.stroke();
        g.fillStyle = on > 0.3 ? '#fff3c4' : '#d98a98'; g.beginPath(); g.arc(fx, fy, rf * 0.55, 0, TAU); g.fill();
      } else {
        g.fillStyle = 'rgba(90,140,215,.3)'; g.beginPath(); g.arc(fx, fy, rf * 0.9, 0, TAU); g.fill();
        g.strokeStyle = '#e9e1c6'; g.lineWidth = Math.max(0.8, rf * 0.16); g.beginPath(); g.arc(fx, fy, rf * 0.84, 0, TAU); g.stroke();
        g.fillStyle = on > 0.3 ? '#fff3c4' : '#d98a98'; g.beginPath(); g.arc(fx, fy, Math.max(0.9, rf * 0.22), 0, TAU); g.fill();
      }
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, Rb, 0, TAU); g.stroke();
    text(g, kit, 'Same space', bx, by + Rb + size * 1.1, { size, align: 'center' });
    const sx = w * 0.56, sw = w * 0.36, sy = by;
    text(g, kit, 'Signal speed', sx, sy - size * 1.3, { size });
    g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.roundRect(sx, sy, sw, 9 * u, 4.5 * u); g.fill();
    g.fillStyle = ctx.accent; g.beginPath(); g.roundRect(sx, sy, Math.max(9 * u, sw * Math.min(1, speed / top)), 9 * u, 4.5 * u); g.fill();
  }, { stillAt: 0 });
  return null;
}

/* ================= ion channel noise ================= */
const SIGNAL = '86,199,176', NOISE = '255,110,90';

export function noise(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const MARK = 0.76;                                                  // where ~0.1 µm sits on the slider
  let thin = 0.9;
  ctx.slider({ label: 'Fiber', ends: ['Thick', 'Thin'], ticks: [{ at: MARK, label: '~0.1 µm' }], value: thin, onInput: (v) => { thin = v; } });
  ctx.legend([{ color: `rgb(${SIGNAL})`, label: 'Signal' }, { color: `rgb(${NOISE})`, label: 'Noise' }]);
  const r = kit.rng(13), N = 64, STEP = 0.37, LOOP = N * STEP, PERIOD = LOOP / 16, CROSS = 0.75, WINDOW = 5;
  // chance openings of single channels, all the time; in a thin enough fiber one of them is a spike
  const EV = Array.from({ length: N }, (_, k) => ({ t: k * STEP + r() * 0.2, u: r(), x: 0.12 + r() * 0.76 }));
  const chans = Array.from({ length: 80 }, () => ({ x: r(), y: r() * 2 - 1, ph: r(), rate: 0.5 + r() }));
  const age = (now, at) => ((now - at) % LOOP + LOOP) % LOOP;

  ctx.canvas2d((g, v, t) => {
    backdrop(g, v.w, v.h);
    const w = v.w, h = v.h, u = Math.min(w, h) / 367, now = t % LOOP;
    const P = smooth(MARK - 0.1, MARK + 0.14, thin), cy = h * 0.27, rad = Math.max(8 * u, h * lerp(0.15, 0.016, Math.pow(thin, 0.7)));
    // the fiber: a tube of membrane
    const mem = g.createLinearGradient(0, cy - rad, 0, cy + rad);
    mem.addColorStop(0, 'rgba(196,204,255,.95)'); mem.addColorStop(0.12, 'rgba(112,122,200,.6)'); mem.addColorStop(0.5, 'rgba(70,80,150,.32)'); mem.addColorStop(0.88, 'rgba(90,100,180,.6)'); mem.addColorStop(1, 'rgba(160,170,240,.95)');
    g.fillStyle = mem; g.fillRect(0, cy - rad, w, 2 * rad);
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, cy - rad * 0.7, w, rad * 0.26);
    const shown = Math.round(lerp(80, 9, Math.pow(thin, 0.6))), pr = clamp(rad * 0.1, 1.5 * u, 3.6 * u);
    for (let i = 0; i < shown; i++) {
      const c = chans[i], x = c.x * w, y = cy + c.y * rad * 0.82, open = ((t * c.rate + c.ph) % 1) < 0.08;
      g.fillStyle = open ? '#fff0b0' : 'rgba(18,20,44,.85)'; g.beginPath(); g.arc(x, y, pr, 0, TAU); g.fill();
      g.strokeStyle = open ? '#fff0b0' : 'rgba(214,222,255,.75)'; g.lineWidth = Math.max(0.8, pr * 0.4); g.stroke();
    }
    const one = chans[3];
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1;
    const size = clamp(12 * u, 11, 14), lx = clamp(one.x * w, 60, w - 60), ly = cy + rad + 20 * u;
    g.beginPath(); g.moveTo(one.x * w, cy + one.y * rad * 0.82 + pr + 2); g.lineTo(lx, ly - size * 0.7); g.stroke();
    text(g, kit, 'Ion channels', lx, ly, { size, align: 'center', color: '#c9d1e0' });

    // spikes on the fiber: the real ones cross from the left; the false ones start anywhere and run both ways
    g.save(); g.beginPath(); g.rect(0, cy - rad * 2.4 - 8, w, rad * 4.8 + 16); g.clip(); g.globalCompositeOperation = 'lighter';
    const glow = (x, rgb, a) => {
      if (x < -40 || x > w + 40 || a <= 0) return;
      const R = Math.max(18 * u, rad * 2.2), gl = g.createRadialGradient(x, cy, 0, x, cy, R);
      gl.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); gl.addColorStop(0.25, `rgba(${rgb},${0.8 * a})`); gl.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gl; g.fillRect(x - R, cy - R, 2 * R, 2 * R);
    };
    const k0 = ((now % PERIOD) + PERIOD) % PERIOD;
    if (k0 < CROSS) glow(k0 / CROSS * w, SIGNAL, 1);
    for (const e of EV) {
      const a = age(now, e.t);
      if (a < 0.22) spark(g, e.x * w, cy, pr * 1.6, '255,240,176', 1 - a / 0.22);                    // the chance opening itself
      if (e.u < P && a < CROSS) { glow((e.x + a / CROSS) * w, NOISE, 1); glow((e.x - a / CROSS) * w, NOISE, 1); }
    }
    g.restore();

    // what was sent, and what arrives at the far end
    const x0 = 74 * u, x1 = w - 14, rows = [h * 0.66, h * 0.86], amp = h * 0.11;
    const X = (a) => x1 - (a / WINDOW) * (x1 - x0);
    ['Sent', 'Arrives'].forEach((name, i) => {
      const y = rows[i];
      text(g, kit, name, 12, y - amp * 0.4, { size, color: '#c9d1e0' });
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.beginPath();
      for (let x = x0; x <= x1; x += 3) { const j = i ? Math.sin(x * 0.9 + t * 7) * Math.sin(x * 0.37 - t * 3) * amp * 0.1 * P : 0; if (x === x0) g.moveTo(x, y + j); else g.lineTo(x, y + j); }
      g.stroke();
      const spike = (a, rgb) => {
        if (a > WINDOW) return;
        const x = X(a);
        g.strokeStyle = `rgb(${rgb})`; g.lineWidth = 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x, y - amp); g.lineTo(x + 3.5, y); g.stroke();
      };
      for (let a = age(now, i ? CROSS : 0) % PERIOD; a < WINDOW; a += PERIOD) spike(a, SIGNAL);
      if (i) for (const e of EV) if (e.u < P) spike(age(now, e.t + (1 - e.x) * CROSS), NOISE);
    });
  }, { stillAt: 3.3 });
  return null;
}
