// Brain: the three pictures drawn on the side view of the head (cooling, the sense organs, heat density).
// How each mechanism runs is from the sources in docs/visual-sources.md; the wording is Tim's.

const Q = new URL(import.meta.url).search;
const { HEAD, BRAIN_BOX, sprites, ramp, BLOOD, TISSUE, bitmaps, cortexSpots, backdrop, text, spark, thermo } = await import('./anat.js' + Q);

/* ---------- vessels, in head px ---------- */
const CAROTID = [[452, 828], [447, 720], [436, 620], [426, 530], [420, 480], [422, 440]];
const SIPHON = [[422, 440], [416, 410], [430, 385], [450, 360], [462, 341]];       // the bends under the brain
const EXIT = [[440, 378], [452, 358], [462, 341]];
const BRANCH = [[[462, 341], [400, 300], [335, 252], [292, 200]], [[462, 341], [470, 280], [452, 200], [470, 132]], [[462, 341], [530, 318], [590, 272], [622, 212]]];
const RETE_A = [422, 440], RETE_B = [440, 378], POOL = [429, 409, 30];
const VEIN = [[240, 398], [300, 404], [355, 414], [402, 412]];                     // cooled blood coming back from the nose
const JUG = [[410, 436], [398, 470], [396, 530], [404, 620], [414, 720], [418, 828]];
const LENS = [690, 652, 104], MAG = 3.3;                                          // a magnified look at the spot under the brain
const AIR = [[168, 438], [195, 420], [235, 404], [290, 402], [335, 425], [358, 480], [372, 560], [385, 640]];

function retePaths() {
  const out = [], dx = RETE_B[0] - RETE_A[0], dy = RETE_B[1] - RETE_A[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  for (let k = -3; k <= 3; k++) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const s = i / 14, o = (k * 7.4 + 2.6 * Math.sin(s * 21 + k * 1.7)) * Math.sin(Math.PI * s);
      pts.push([RETE_A[0] + dx * s + nx * o, RETE_A[1] + dy * s + ny * o]);
    }
    out.push(pts);
  }
  return out;
}

function tube(g, path, w, rgb, a = 0.55) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = `rgba(${rgb},${a})`; g.lineWidth = w; g.stroke(path);
  g.strokeStyle = 'rgba(14,5,10,.6)'; g.lineWidth = Math.max(0.6, w - 2.6); g.stroke(path);
}
const poly = (pts) => { const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); return p; };

/* ================= a brain cooling system ================= */
export async function cooling(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const { head, brain } = await sprites(ctx);
  if (!head || !brain) return null;
  const bm = bitmaps(), rnd = kit.rng(7);
  let effort = 0.6;
  ctx.slider({ label: 'Effort', ends: ['Rest', 'Hard run'], value: effort, onInput: (v) => { effort = v; } });

  const sm = (pts) => kit.splinePoints(pts, false, 6);
  const rete = retePaths();
  const car = sm(CAROTID), br = BRANCH.map(sm);
  const route = (parts) => { const pts = [].concat(...parts); return kit.track(pts); };
  // original: neck -> the bends -> one of three arteries over the brain
  const R0 = br.map((b) => { const tr = route([car, sm(SIPHON), b]); tr.s0 = tr.s1 = kit.track(car).len; tr.sb = tr.len - kit.track(b).len; return tr; });
  // perfect: neck -> one strand of the net -> the brain
  const R1 = [];
  for (const strand of rete) for (const b of br) {
    const tr = route([car, strand, sm(EXIT), b]);
    tr.s0 = kit.track(car).len; tr.s1 = tr.s0 + kit.track(strand).len; tr.sb = tr.len - kit.track(b).len;
    R1.push(tr);
  }
  const vein = kit.track(sm(VEIN)), jug = kit.track(sm(JUG)), air = kit.track(sm(AIR));
  const spots = cortexSpots(brain, 70, rnd).map((p) => ({ x: p[0], y: p[1], ph: rnd() * TAU, rate: 1.5 + rnd() * 3 }));

  const bodyT = () => 37 + 3.6 * effort;                                // values: docs/visual-sources.md
  const cool = () => 2.7 * smooth(0.05, 0.85, effort);
  const target = (i) => bodyT() + 0.2 - (i ? cool() : 0);
  function makeSim(i) {
    const routes = i ? R1 : R0;
    const ps = Array.from({ length: 54 }, () => { const r = (rnd() * routes.length) | 0; return { r, s: rnd() * routes[r].len, off: rnd() * 2 - 1, ph: rnd() * TAU }; });
    const vs = i ? Array.from({ length: 40 }, (_, k) => ({ st: k % 3, s: rnd(), a: rnd() * TAU, rr: Math.sqrt(rnd()), off: rnd() * 2 - 1, warm: rnd() })) : [];
    const sim = { ps, vs, brain: target(i), done: false };
    sim.step = (dt) => {
      const sp = 70 + 150 * effort;
      sim.brain = dt > 0 ? lerp(sim.brain, target(i), 1 - Math.exp(-dt / 0.9)) : target(i);
      for (const p of ps) {
        const tr = routes[p.r];
        p.s += sp * dt * (p.s > tr.s0 && p.s < tr.s1 ? 0.42 : 1);
        if (p.s >= tr.len) { p.r = (rnd() * routes.length) | 0; p.s = 0; p.off = rnd() * 2 - 1; }
      }
      for (const q of vs) {
        if (q.st === 0) { q.s += dt * (0.25 + 0.5 * effort); if (q.s >= 1) { q.st = 1; q.s = 0; q.warm = 0; } }
        else if (q.st === 1) { q.s += dt * (0.3 + 0.5 * effort); q.warm = Math.min(1, q.warm + dt * 0.9); q.a += dt * 1.4; if (q.s >= 1) { q.st = 2; q.s = 0; } }
        else { q.s += dt * (0.3 + 0.5 * effort); if (q.s >= 1) { q.st = 0; q.s = 0; q.warm = 0; q.off = rnd() * 2 - 1; } }
      }
    };
    return sim;
  }
  const sims = [makeSim(0), makeSim(1)];
  let lastT = -1, breath = 0;
  const pt = [0, 0];

  const lens = (g) => { g.beginPath(); g.arc(LENS[0], LENS[1], LENS[2], 0, TAU); };
  const intoLens = (g) => { lens(g); g.clip(); g.translate(LENS[0], LENS[1]); g.scale(MAG, MAG); g.translate(-POOL[0], -POOL[1]); };
  function blood(g, v, sim, Tb) {
    if (v.perfect) for (const u of sim.vs) {
      let x, y, T;
      if (u.st === 0) { const o = vein.at(u.s * vein.len, pt); x = o[0] + u.off * 2.2; y = o[1] + u.off * 2.2; T = 35; }
      else if (u.st === 1) { x = POOL[0] + Math.cos(u.a) * u.rr * POOL[2] * 0.9; y = POOL[1] + Math.sin(u.a) * u.rr * POOL[2] * 0.9; T = 35 + u.warm * (Tb - 35.6); }
      else { const o = jug.at(u.s * jug.len, pt); x = o[0] + u.off * 3; y = o[1]; T = Tb - 0.6; }
      spark(g, x, y, 2.5, ramp(BLOOD, T), 0.9);
    }
    const routes = v.perfect ? R1 : R0, drop = v.perfect ? cool() : 0;
    for (const p of sim.ps) {
      const tr = routes[p.r], o = tr.at(p.s, pt);
      const inNet = p.s > tr.s0 && p.s < tr.s1, hw = inNet ? 0.5 : p.s > tr.sb ? 1.4 : 3.2;
      const T = Tb - drop * smooth(tr.s0, tr.s1, p.s);
      spark(g, o[0] + p.off * hw * Math.cos(p.ph), o[1] + p.off * hw * Math.sin(p.ph), inNet ? 1.9 : 2.7, ramp(BLOOD, T), 1 - 0.85 * smooth(tr.sb, tr.len, p.s));
    }
  }
  function paintVessels(g, perfect) {
    tube(g, kit.spline(CAROTID, false), 11, '190,70,78');
    if (!perfect) { tube(g, kit.spline(SIPHON, false), 9, '190,70,78'); return; }
    tube(g, kit.spline(JUG, false), 10, '96,120,206', 0.5);
    tube(g, kit.spline(VEIN, false), 7, '96,150,230', 0.5);
    // the pool of cooled blood, and the net of fine arteries lying in it
    const pool = g.createRadialGradient(POOL[0], POOL[1], 4, POOL[0], POOL[1], POOL[2] + 6);
    pool.addColorStop(0, 'rgba(70,130,235,.62)'); pool.addColorStop(0.75, 'rgba(60,110,220,.5)'); pool.addColorStop(1, 'rgba(60,110,220,0)');
    g.fillStyle = pool; g.beginPath(); g.arc(POOL[0], POOL[1], POOL[2] + 6, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(160,200,255,.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc(POOL[0], POOL[1], POOL[2], 0, TAU); g.stroke();
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const strand of rete) { g.strokeStyle = 'rgba(232,96,104,.85)'; g.lineWidth = 2.3; g.stroke(poly(strand)); }
    for (let i = 2; i < 13; i += 2) for (let k = 0; k < rete.length - 1; k++) {          // cross-links: it is a net
      const a = rete[k][i + (k % 2)], b = rete[k + 1][i + 1 - (k % 2)];
      g.strokeStyle = 'rgba(232,96,104,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    tube(g, kit.spline(EXIT, false), 8, '190,70,78');
  }

  ctx.canvas2d((g, v, t, dt) => {
    if (t !== lastT) { lastT = t; breath += dt * (0.22 + 0.95 * effort); sims[0].done = sims[1].done = false; }
    const sim = sims[v.i];
    if (!sim.done) { sim.done = true; sim.step(dt); }
    const S = Math.min(v.w, v.h), s = S / HEAD, ox = (v.w - S) / 2, oy = (v.h - S) / 2;
    const stamp = `${Math.round(v.w)}x${Math.round(v.h)}@${v.dpr}`;
    g.drawImage(ctx.layer('base' + v.i, stamp, v.w, v.h, v.dpr, (lg) => {
      backdrop(lg, v.w, v.h);
      lg.translate(ox, oy); lg.scale(s, s);
      lg.drawImage(head, 0, 0, HEAD, HEAD);
      paintVessels(lg, v.perfect);
      lg.strokeStyle = 'rgba(255,255,255,.4)'; lg.lineWidth = 1.6;
      lg.beginPath(); lg.arc(POOL[0], POOL[1], 37, 0, TAU); lg.moveTo(456, 434); lg.lineTo(614, 581); lg.stroke();
      lg.save(); lens(lg); lg.fillStyle = '#0a0f1a'; lg.fill(); intoLens(lg); paintVessels(lg, v.perfect); lg.restore();
      lg.strokeStyle = 'rgba(255,255,255,.5)'; lg.lineWidth = 2.2; lens(lg); lg.stroke();
    }), 0, 0, v.w, v.h);

    const Tb = bodyT(), Tn = sim.brain, hot = smooth(38.6, 40.6, Tn), fail = smooth(39.5, 40.2, Tn);
    const [bx, by, bw, bh] = BRAIN_BOX;
    if (hot > 0.02) {                                                   // heat radiating from the tissue
      const c = ramp(TISSUE, Tn), cx = ox + (bx + bw * 0.48) * s, cy = oy + (by + bh * 0.42) * s;
      const halo = g.createRadialGradient(cx, cy, bw * s * 0.2, cx, cy, bw * s * 0.72);
      halo.addColorStop(0, `rgba(${c},${0.5 * hot})`); halo.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = halo; g.fillRect(0, 0, v.w, v.h);
    }
    const tint = bm.tinted('brain' + v.i, brain, Math.round(bw * s * v.dpr), Math.round(bh * s * v.dpr), ramp(TISSUE, Math.round(Tn * 10) / 10));
    g.drawImage(tint, ox + bx * s, oy + by * s, bw * s, bh * s);

    g.save(); g.translate(ox, oy); g.scale(s, s);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const b of BRANCH) { g.strokeStyle = 'rgba(120,24,40,.38)'; g.lineWidth = 4.5; g.stroke(kit.spline(b, false)); }
    g.globalCompositeOperation = 'lighter';
    // thinking: the cortex sparkles while its neurons work, and goes dark when they fail
    for (const p of spots) {
      const tw = Math.pow(Math.max(0, Math.sin(t * p.rate + p.ph)), 6);
      spark(g, bx + p.x * bw, by + p.y * bh, 2.6, '255,244,214', tw * 0.85 * (1 - fail));
    }
    if (fail > 0.05) for (let i = 0; i < 9; i++) {
      const p = spots[(i * 7 + ((t * 3) | 0)) % spots.length];
      spark(g, bx + p.x * bw, by + p.y * bh, 2.2, '255,60,40', fail * 0.5 * Math.abs(Math.sin(t * 9 + i)));
    }
    if (v.perfect) {
      // panting: air over the wet lining of the nose cools the blood there
      const q = Math.sin(TAU * breath), lining = 0.35 + 0.65 * effort;
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = `rgba(110,190,255,${0.3 + 0.45 * lining})`; g.lineWidth = 4;
        g.beginPath(); g.moveTo(214, 392 + k * 12); g.bezierCurveTo(240, 382 + k * 12, 270, 386 + k * 13, 298, 398 + k * 9); g.stroke();
      }
      for (let k = 0; k < 16; k++) {
        const s0 = ((k / 16 + breath * 0.5 + 0.06 * Math.sin(k * 5.1)) % 1 + 1) % 1, o = air.at((q >= 0 ? s0 : 1 - s0) * air.len, pt);
        spark(g, o[0] + 5 * Math.sin(k * 2.3), o[1] + 5 * Math.cos(k * 3.1), 1.7, '200,236,255', 0.5 * Math.abs(q) * lining);
      }
    }
    blood(g, v, sim, Tb);
    g.save(); intoLens(g); blood(g, v, sim, Tb); g.restore();
    g.restore();

    // two thermometers: the body's blood and the brain
    const size = clamp(S / 33, 10.5, 13), w = Math.max(6, 15 * s);
    const X = (x) => ox + x * s, Y = (y) => oy + y * s;
    const yOf = thermo(g, kit, X(60), Y(104), Y(300), Tb, 'Body', { w, size });
    thermo(g, kit, X(140), Y(104), Y(300), Tn, 'Brain', { w, size });
    const y40 = yOf(40);
    g.strokeStyle = 'rgba(255,128,96,.95)'; g.lineWidth = 1.2; g.setLineDash([3, 3]);
    g.beginPath(); g.moveTo(X(30), y40); g.lineTo(X(172), y40); g.stroke(); g.setLineDash([]);
    text(g, kit, '40°C', X(100), y40 - size * 0.75, { size, align: 'center', color: '#ff9478', weight: 600 });
    if (v.perfect) {
      text(g, kit, 'Carotid rete', X(LENS[0]), Y(LENS[1] - LENS[2]) - size * 0.9, { size, align: 'center', color: '#e8ebf2', weight: 600 });
    }
  }, { stillAt: 2.4 });

  return { destroy: () => bm.free() };
}

/* ================= processing in the sense organs ================= */
const SENSES = [
  // world -> organ -> the nerve -> the part of the cortex that reads it (head px)
  { from: [70, 343, 80], at: [272, 343], hub: [312, 343], nerve: [[312, 343], [380, 350], [440, 340], [500, 306], [570, 290], [626, 284]], area: [616, 280, 116], rgb: '255,214,120' },
  { from: [446, 372, 96], ring: true, at: [446, 372], hub: [470, 378], nerve: [[470, 378], [494, 388], [504, 350], [480, 316], [452, 300]], area: [448, 298, 54], rgb: '120,214,255' },
  { from: [80, 470, 50], at: [212, 408], hub: [258, 378], nerve: [[258, 378], [298, 324], [330, 308], [372, 316], [396, 328]], area: [392, 326, 42], rgb: '206,156,255' },
];
const DONE = '86,199,176';

export async function organs(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU } = kit;
  const { head, brain } = await sprites(ctx);
  if (!head || !brain) return null;
  const bm = bitmaps(), rnd = kit.rng(19);
  let input = 0.55;
  ctx.slider({ label: 'Input', ends: ['Quiet', 'Busy'], value: input, onInput: (v) => { input = v; } });
  ctx.legend([{ color: 'rgb(255,214,120)', label: 'Raw signal' }, { color: `rgb(${DONE})`, label: 'Processed' }], { at: 'bottom' });
  const senses = SENSES.map((S) => ({ ...S, tr: kit.track(kit.splinePoints(S.nerve, false, 6)), cells: Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, r = i ? 5 + 11 * Math.sqrt(rnd()) : 0; return [Math.cos(a) * r, Math.sin(a) * r * 0.9]; }) }));
  const burst = [0, 0, 0];
  const lay = { ox: 0, oy: 0, s: 1, w: 1 };

  function makeSim(i) {
    const sim = { raw: [], out: [], load: [0, 0, 0], hub: [0, 0, 0], carry: [0, 0, 0], n: [0, 0, 0], done: false };
    sim.step = (dt) => {
      senses.forEach((S, k) => {
        const rate = (k === 0 ? 1.5 : 1) * lerp(3, 26, input) + (burst[k] > 0 ? 60 : 0);
        sim.carry[k] += rate * dt;
        while (sim.carry[k] >= 1) {
          sim.carry[k]--;
          const a = rnd() * TAU, r = S.from[2] * (S.ring ? 0.7 + 0.3 * rnd() : Math.sqrt(rnd()));
          sim.raw.push({ k, x0: S.from[0] + Math.cos(a) * r, y0: S.from[1] + Math.sin(a) * r, u: 0, s: -1, off: rnd() * 2 - 1, ph: rnd() * TAU });
        }
        sim.load[k] *= Math.exp(-dt / 0.7); sim.hub[k] *= Math.exp(-dt / 0.5);
      });
      for (let j = sim.raw.length - 1; j >= 0; j--) {
        const p = sim.raw[j], S = senses[p.k];
        if (p.s < 0) {                                               // through the air, then into the organ
          p.u += dt * 1.6;
          if (p.u >= 1) {
            if (i) { sim.hub[p.k] += 1; if (++sim.n[p.k] % 9 === 0) sim.out.push({ k: p.k, s: 0 }); sim.raw[j] = sim.raw[sim.raw.length - 1]; sim.raw.pop(); }
            else p.s = 0;
          }
        } else {
          p.s += 230 * dt;                                           // everything, unsorted, up the nerve
          if (p.s >= S.tr.len + 44) { sim.load[p.k] += 1; sim.raw[j] = sim.raw[sim.raw.length - 1]; sim.raw.pop(); }
        }
      }
      for (let j = sim.out.length - 1; j >= 0; j--) {
        const p = sim.out[j]; p.s += 230 * dt;
        if (p.s >= senses[p.k].tr.len) { sim.load[p.k] += 1; sim.out[j] = sim.out[sim.out.length - 1]; sim.out.pop(); }
      }
    };
    return sim;
  }
  const sims = [makeSim(0), makeSim(1)];
  for (let n = 0; n < 150; n++) { sims[0].step(1 / 30); sims[1].step(1 / 30); }   // walk into a steady stream
  let lastT = -1;
  const pt = [0, 0];

  // a tap on an organ sends it a burst
  ctx.on(ctx.stage, 'pointerdown', (e) => {
    const r = ctx.stage.getBoundingClientRect();
    let x = e.clientX - r.left; const y = e.clientY - r.top;
    if (ctx.split) x %= r.width / 2;
    const hx = (x - lay.ox) / lay.s, hy = (y - lay.oy) / lay.s;
    let best = -1, bd = 90;
    senses.forEach((S, k) => { const d = Math.hypot(S.at[0] - hx, S.at[1] - hy); if (d < bd) { bd = d; best = k; } });
    if (best >= 0) burst[best] = 0.5;
  });

  ctx.canvas2d((g, v, t, dt) => {
    if (t !== lastT) { lastT = t; sims[0].done = sims[1].done = false; for (let k = 0; k < 3; k++) burst[k] = Math.max(0, burst[k] - dt); }
    const sim = sims[v.i];
    if (!sim.done) { sim.done = true; if (dt > 0) sim.step(dt); }
    const S = Math.min(v.w, v.h), s = S / HEAD, ox = (v.w - S) / 2, oy = (v.h - S) / 2;
    lay.ox = ox; lay.oy = oy; lay.s = s;
    const stamp = `${Math.round(v.w)}x${Math.round(v.h)}@${v.dpr}`;
    const [bx, by, bw, bh] = BRAIN_BOX, pw = Math.round(bw * s * v.dpr), ph = Math.round(bh * s * v.dpr);
    g.drawImage(ctx.layer('base' + v.i, stamp, v.w, v.h, v.dpr, (lg) => {
      backdrop(lg, v.w, v.h);
      lg.translate(ox, oy); lg.scale(s, s);
      lg.drawImage(head, 0, 0, HEAD, HEAD);
      lg.drawImage(bm.tinted('pink', brain, pw, ph, ramp(TISSUE, 37.3)), bx, by, bw, bh);
      lg.lineCap = 'round'; lg.lineJoin = 'round';
      for (const N of senses) {                                      // the nerves, pale, running under the brain's surface
        const p = kit.spline(N.nerve, false);
        lg.strokeStyle = 'rgba(30,14,20,.55)'; lg.lineWidth = 10; lg.stroke(p);
        lg.strokeStyle = 'rgba(244,226,186,.3)'; lg.lineWidth = 6; lg.stroke(p);
      }
    }), 0, 0, v.w, v.h);

    // the cortex at work: how much of it the incoming signals keep busy
    const L = sim.load.map((x, k) => 1 - Math.exp(-x / (k === 0 ? 9 : 6)));
    const lit = bm.lit('lit' + v.i, brain, pw, ph, pw / bw, (lg) => {
      senses.forEach((N, k) => {
        const r = N.area[2] * (v.perfect ? 0.42 : 0.62 + 0.38 * L[k]), a = (v.perfect ? 0.5 : 0.35 + 0.6 * L[k]) * (0.9 + 0.1 * Math.sin(t * 13 + k * 2));
        const x = N.area[0] - bx, y = N.area[1] - by, gr = lg.createRadialGradient(x, y, 0, x, y, r);
        const c = v.perfect ? DONE : N.rgb;
        gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.6, `rgba(${c},${a * 0.55})`); gr.addColorStop(1, `rgba(${c},0)`);
        lg.fillStyle = gr; lg.fillRect(x - r, y - r, 2 * r, 2 * r);
        if (!v.perfect) for (let j = 0; j < 26; j++) {               // raw detail being sorted out up here
          const aa = j * 2.399 + k, rr = r * 0.85 * Math.sqrt((j + 0.5) / 26), tw = Math.pow(Math.max(0, Math.sin(t * (4 + (j % 5)) + j * 1.3)), 4);
          spark(lg, x + Math.cos(aa) * rr, y + Math.sin(aa) * rr, 3.2, '255,255,255', tw * L[k]);
        }
      });
    });
    g.save(); g.globalCompositeOperation = 'lighter';
    g.drawImage(lit, ox + bx * s, oy + by * s, bw * s, bh * s);
    g.translate(ox, oy); g.scale(s, s);
    senses.forEach((N, k) => {
      if (!v.perfect) return;
      // neurons in the organ itself: they do the sorting on the spot
      const act = 1 - Math.exp(-sim.hub[k] / 5), [hx, hy] = N.hub;
      const gl = g.createRadialGradient(hx, hy, 2, hx, hy, 36);
      gl.addColorStop(0, `rgba(${DONE},${0.2 + 0.3 * act})`); gl.addColorStop(1, `rgba(${DONE},0)`);
      g.fillStyle = gl; g.fillRect(hx - 36, hy - 36, 72, 72);
      g.strokeStyle = `rgba(${DONE},.55)`; g.lineWidth = 1.1;
      N.cells.forEach((c, j) => { const d = N.cells[(j * 3 + 1) % N.cells.length]; g.beginPath(); g.moveTo(hx + c[0], hy + c[1]); g.lineTo(hx + d[0], hy + d[1]); g.stroke(); });
      N.cells.forEach((c, j) => spark(g, hx + c[0], hy + c[1], 2.3, DONE, 0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(t * (5 + j) + j)), 2) * (0.3 + 0.7 * act)));
    });
    for (const p of sim.raw) {
      const N = senses[p.k];
      let x, y, a = 0.9;
      if (p.s < 0) { const e = kit.ease.in(clamp(p.u)), to = v.perfect ? N.hub : N.at; x = lerp(p.x0, to[0], e); y = lerp(p.y0, to[1], e); a = 0.25 + 0.65 * p.u; }
      else if (p.s < 44) { x = lerp(N.at[0], N.hub[0], p.s / 44); y = lerp(N.at[1], N.hub[1], p.s / 44); }
      else { const o = N.tr.at(p.s - 44, pt); x = o[0] + p.off * 4.5 * Math.cos(p.ph); y = o[1] + p.off * 4.5 * Math.sin(p.ph); }
      spark(g, x, y, 2.6, N.rgb, a);
    }
    for (const p of sim.out) {
      const o = senses[p.k].tr.at(p.s, pt);
      for (let j = 3; j >= 0; j--) { const q = senses[p.k].tr.at(Math.max(0, p.s - j * 9), pt); spark(g, q[0], q[1], 4.6 - j * 0.9, DONE, 1 - j * 0.24); }
    }
    g.restore();
  }, { stillAt: 1.3 });

  return { destroy: () => bm.free() };
}

/* ================= heat density: a compact brain needs dedicated cooling ================= */
export async function heat(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const brain = await ctx.image('brain/brain-side.webp');
  if (!brain) return null;
  const bm = bitmaps(), rnd = kit.rng(31);
  let dense = 1, cooled = false, T = 40.7;
  ctx.stepper({ label: 'Neurons', options: ['86 billion', '~2x'], value: dense, onChange: (i) => { dense = i; } });
  ctx.toggle({ label: 'Cooling', value: cooled, onChange: (on) => { cooled = on; } });
  const spots = cortexSpots(brain, 240, rnd).map((p) => ({ x: p[0], y: p[1], ph: rnd() * TAU, rate: 1.5 + rnd() * 3 }));
  const rise = Array.from({ length: 26 }, () => ({ x: rnd(), ph: rnd(), w: rnd() }));
  const feed = [[[0.56, 0.98], [0.54, 0.8], [0.5, 0.62], [0.38, 0.5], [0.22, 0.42]], [[0.56, 0.98], [0.55, 0.8], [0.53, 0.6], [0.5, 0.4], [0.52, 0.2]], [[0.56, 0.98], [0.56, 0.8], [0.58, 0.62], [0.72, 0.52], [0.86, 0.4]]]
    .map((p) => kit.track(kit.splinePoints(p, false, 6)));
  const drops = Array.from({ length: 30 }, (_, i) => ({ r: i % 3, s: rnd(), off: rnd() * 2 - 1 }));
  const target = () => (dense ? 40.7 : 37.3) - (cooled ? (dense ? 2.9 : 0.5) : 0);                 // values: docs/visual-sources.md
  const pt = [0, 0];

  ctx.canvas2d((g, v, t, dt) => {
    T = dt > 0 ? lerp(T, target(), 1 - Math.exp(-dt / 0.8)) : target();
    backdrop(g, v.w, v.h);
    const size = clamp(Math.min(v.w, v.h) / 31, 11, 14);
    const colW = Math.max(54, v.w * 0.15), bw = Math.min((v.w - colW) * 0.92, v.h * 0.88 * 660 / 594), bh = bw * 594 / 660;
    const bx = colW + (v.w - colW - bw) / 2, by = (v.h - bh) / 2;
    const hot = smooth(38.4, 40.6, T), fail = smooth(39.6, 40.3, T), c = ramp(TISSUE, T);
    if (hot > 0.02) {
      const cx = bx + bw * 0.48, cy = by + bh * 0.42, halo = g.createRadialGradient(cx, cy, bw * 0.2, cx, cy, bw * 0.75);
      halo.addColorStop(0, `rgba(${c},${0.55 * hot})`); halo.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = halo; g.fillRect(0, 0, v.w, v.h);
    }
    g.drawImage(bm.tinted('brain', brain, Math.round(bw * v.dpr), Math.round(bh * v.dpr), ramp(TISSUE, Math.round(T * 10) / 10)), bx, by, bw, bh);
    g.save(); g.globalCompositeOperation = 'lighter';
    const n = dense ? spots.length : spots.length / 2, r = bw / 190;
    for (let i = 0; i < n; i++) {
      const p = spots[i], tw = Math.pow(Math.max(0, Math.sin(t * p.rate + p.ph)), 4);
      const on = (0.25 + 0.75 * tw) * (1 - fail);
      if (on > 0.02) spark(g, bx + p.x * bw, by + p.y * bh, r, '255,246,220', on);
      else if (fail > 0.5 && i % 5 === 0) { g.fillStyle = `rgba(60,8,8,${0.5 * fail})`; g.beginPath(); g.arc(bx + p.x * bw, by + p.y * bh, r * 1.2, 0, TAU); g.fill(); }
    }
    for (const p of rise) {                                          // heat leaving the surface
      const k = (p.ph + t * (0.18 + 0.1 * p.w)) % 1;
      const hx = bx + bw * (0.1 + 0.8 * p.x) + Math.sin(t * 2 + p.ph * 9) * 5, hy = by + bh * (0.3 - 0.16 * Math.sin(Math.PI * p.x)) - k * bh * 0.34, hr = bw * (0.05 + 0.04 * p.w);
      const hg = g.createRadialGradient(hx, hy, 0, hx, hy, hr);
      hg.addColorStop(0, `rgba(${c},${0.3 * hot * Math.sin(Math.PI * k)})`); hg.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = hg; g.fillRect(hx - hr, hy - hr, 2 * hr, 2 * hr);
    }
    if (cooled) for (const d of drops) {                             // cooled blood coming up into the brain
      const tr = feed[d.r], s0 = (d.s + t * 0.28) % 1, o = tr.at(s0 * tr.len, pt);
      spark(g, bx + o[0] * bw + d.off * 3, by + o[1] * bh, r * 1.5, '110,190,255', 0.95 * (1 - smooth(0.7, 1, s0)));
    }
    g.restore();
    const x = colW * 0.5, yOf = thermo(g, kit, x, v.h * 0.2, v.h * 0.7, T, 'Brain', { w: clamp(colW * 0.16, 8, 12), size });
    const y40 = yOf(40);
    g.strokeStyle = 'rgba(255,128,96,.95)'; g.lineWidth = 1.2; g.setLineDash([3, 3]);
    g.beginPath(); g.moveTo(x - colW * 0.36, y40); g.lineTo(x + colW * 0.36, y40); g.stroke(); g.setLineDash([]);
    text(g, kit, '40°C', x + colW * 0.14, y40 - size * 0.75, { size, color: '#ff9478', weight: 600 });
  }, { stillAt: 2.1 });

  return { destroy: () => bm.free() };
}
