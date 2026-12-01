// Every cell, screen 1: one cell of a living tissue copies itself wrongly. Original: its single guard fails
// and it divides on and on; a second one beside it does the same, and the lump pushes the tissue apart.
// Perfect: many TP53 guards gather at the damage and the cell takes itself apart; the second damaged cell
// divides once or twice into a thick gel of long strands, feels its neighbors and stops.
const Q = new URL(import.meta.url).search;
const S = await import('./soft.js' + Q);

const GOLD = [1.0, 0.72, 0.22], T = { err: 1.5, gather: 3.6, die: 4.9, gone: 7.6, err2: 8.1 };

export async function cancer(ctx) {
  const { clamp, lerp, smooth, rng, TAU, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Error', s: 3.4 }, { label: 'TP53', s: 4.4, turn: true }, { label: 'Crowding', s: 4.4 }, { label: 'Tissue', s: 3.4 }], { hold: 1.2, still: 14.2 });
  ctx.legend([{ color: '#ffc247', label: 'TP53' }, { color: '#ff5a36', label: 'Damage' }]);
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 36, near: 0.05, far: 60 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const U = S.makeLook(THREE, ctx, { fog: [0.16, 0.045, 0.06] });
  const bg = S.backdrop(THREE, U, { far: [0.1, 0.03, 0.05], near: [0.22, 0.06, 0.07], glow: [0.5, 0.17, 0.13] }); scene.add(bg.mesh);
  const soft = S.cells(THREE, ctx, U, { max: 330, seg: 40 }); scene.add(soft.mesh);
  const dust = S.motes(THREE, U, { max: 1400 }); scene.add(dust.mesh);

  /* the tissue: a sheet one cell thick over a deeper, darker layer */
  const r = rng(12), base = [], deep = [];
  for (let j = -9; j <= 5; j++) for (let i = -6; i <= 6; i++) {
    const x = (i + (j & 1) * 0.5) * 0.98 + (r() - 0.5) * 0.2, z = j * 0.86 + (r() - 0.5) * 0.2;
    if (Math.abs(x) < 3.6 - z * 0.42 + 0.6) base.push({ x, y: (r() - 0.5) * 0.16, z, R: 0.6 + r() * 0.07, seed: r() });
  }
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) deep.push({ x: (i + (j & 1) * 0.5) * 1.02 + (r() - 0.5) * 0.2, y: -0.95, z: j * 0.9 - 0.4, R: 0.66, seed: r() });
  const near = (x, z) => base.reduce((b, c, i) => (Math.hypot(c.x - x, c.z - z) < Math.hypot(base[b].x - x, base[b].z - z) ? i : b), 0);
  const A = near(0, 0); base[A].x = 0; base[A].z = 0; base[A].y = 0.06; base[A].R = 0.68;
  const B = near(1.75, -0.8), N0 = near(-1.15, 0.95);

  // divisions: which cell, when, which way
  const line = (start, n, t0, beat, spin) => {
    const ev = []; let list = [start], t = t0, k = spin;
    while (list.length < n) { const nx = []; for (const i of list) { if (list.length + nx.length >= n) break; const a = k++ * 2.4; ev.push({ t: t + (k % 5) * 0.11, i, dir: [Math.cos(a), k % 3 === 0 ? 0.8 : 0.25, Math.sin(a)], key: nx.length + list.length, root: start }); nx.push([ev.length - 1]); } list = list.concat(nx); t += beat; }
    return ev;
  };
  // events name their cells by number: a cell made by an event gets the next number in time order
  const plan = (groups) => {
    const all = groups.flat().sort((a, b) => a.t - b.t); let m = base.length;
    const num = new Map(); for (const e of all) num.set(e, m++);
    for (const g of groups) for (const e of g) e.n = Array.isArray(e.i) ? num.get(g[e.i[0]]) : e.i;
    const out = all.map((e) => ({ t: e.t, i: e.n, dir: e.dir }));
    // a child can only divide after it is born
    return out;
  };
  const healthy = () => [{ t: 0.9, i: N0, dir: [1, 0.05, 0.5] }];
  const simO = S.grow(base, plan([healthy(), line(A, 34, 4.1, 1.5, 1), line(B, 20, 8.6, 1.15, 4)]), { total: st.total, rogue: [A, B], stiff: 0.035, pull: 0.006 });
  const simP = S.grow(base, plan([healthy(), line(B, 4, 8.6, 1.3, 4)]), { total: st.total, rogue: [B], stiff: 0.05, pull: 0.02, rest: 0.9, radius: (i, t, R) => (i === A ? R * (1 - smooth(T.die, T.gone - 0.4, t)) : R) });
  // the cells round the gap lean in and fill it
  const apop = Array.from({ length: 13 }, () => { const a = r() * TAU, b = r() * 1.2; return { d: [Math.cos(a) * Math.cos(b), 0.25 + Math.sin(b) * 0.7, Math.sin(a) * Math.cos(b)], s: 0.07 + 0.1 * r(), t: T.die + 0.35 + r() * 1.5, sd: r() }; });

  /* the gel: long tangled strands of hyaluronan between the cells */
  const cv = [];
  for (let k = 0; k < 105; k++) { const x = (r() - 0.5) * 8.4, z = r() * 8 - 5.2, a = r() * TAU, pts = []; let px = x, pz = z, pa = a; for (let q = 0; q < 8; q++) { pts.push([px, 0.14 + 0.36 * r() - 0.1, pz]); pa += (r() - 0.5) * 2.4; px += Math.cos(pa) * 0.42; pz += Math.sin(pa) * 0.42; } cv.push(pts); }
  const gel = S.threads(THREE, U, cv, { radius: 0.019, color: [0.34, 0.78, 0.7], sway: 0.05, order: 3 }); scene.add(gel.mesh);
  const bx = base[B].x, bz = base[B].z;

  const guards = Array.from({ length: 20 }, () => ({ a: r() * TAU, b: Math.acos(2 * r() - 1), s: 0.5 + r(), p: r() * TAU, q: r() }));
  const rose = [[0.86, 0.47, 0.42], [0.9, 0.55, 0.46], [0.82, 0.42, 0.44], [0.88, 0.5, 0.5]], bad = [0.95, 0.26, 0.12];
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [-0.5, 3.1, 4.3], look: [0, -0.15, -0.15], fov: 36 },
    { at: 1.6, pos: [-0.2, 2.15, 2.75], look: [0, -0.05, 0.02], fov: 35 },
    { at: 3.5, pos: [0.1, 1.7, 1.85], look: [0, 0.05, 0], fov: 35 },
    { at: 5.2, pos: [0.25, 1.85, 1.95], look: [0, 0.08, 0], fov: 35 },
    { at: 7.6, pos: [0.5, 3.0, 3.7], look: [0.3, 0.1, -0.1], fov: 36 },
    { at: 8.9, pos: [1.4, 3.0, 3.6], look: [1.0, 0.2, -0.5], fov: 36 },
    { at: 11.4, pos: [1.8, 3.3, 4.0], look: [1.0, 0.3, -0.5], fov: 36 },
    { at: 13.6, pos: [0.4, 5.5, 7.9], look: [0.1, 0.4, -0.5], fov: 37 },
    { at: 15.6, pos: [-0.2, 6.0, 8.8], look: [-0.05, 0.45, -0.5], fov: 37 },
  ], { yaw: 0.7, pitch: 0.3 });

  const o = {}, list = [], lights = [];
  const build = (i, s) => {
    const sim = i ? simP : simO; list.length = lights.length = 0;
    for (const c of deep) list.push({ ...c, c: [0.55, 0.2, 0.24], nr: 0.4, free: true, lit: -0.35 });
    for (let k = 0; k < sim.n; k++) {
      sim.at(s, k, o); if (o.R < 0.03) continue;
      let root = k; while (sim.par[root] >= 0) root = sim.par[root];
      const c0 = base[root], rogue = sim.rogue[k] || k === A, col = rose[Math.floor(c0.seed * 3.999)], seed = (c0.seed + k * 0.137) % 1;
      const mine = root === A ? T.err : T.err2;
      let hot = rogue && (root === A || root === B) ? smooth(mine, mine + 0.5, s) : 0;
      let calm = 0;
      if (i && root === B) { calm = smooth(10.4, 12.4, s); }
      const cond = sim.born[k] > 0 || sim.grown[k] > 0 ? 1 - smooth(0.2, 1.0, Math.abs(s - sim.grown[k])) : 0;
      const pre = root === A && s < T.err + 0.6 ? smooth(0.5, 1.4, s) * (1 - smooth(T.err, T.err + 0.6, s)) : 0;
      const die = i && k === A ? smooth(T.die - 0.5, T.gone - 0.5, s) : 0, mark = i && k === A ? smooth(T.gather + 0.3, T.die, s) * (1 - smooth(T.gone - 1.2, T.gone, s)) : 0;
      const age = smooth(T.err, T.err + 7, s);
      const tint = i ? mixc(mixc(col, bad, hot * 0.45 * (1 - calm)), GOLD, mark * 0.35) : mixc(col, bad, hot * (root === A ? 0.5 + 0.4 * age : 0.7));
      const px = 0.05 * Math.sin(s * 0.7 + seed * 20), pz = 0.05 * Math.cos(s * 0.6 + seed * 14);
      list.push({ x: o.x, y: o.y, z: o.z, R: o.R * (i ? 0.97 : 1), gap: i ? 0.95 : 0.985, c: tint, seed, hot: hot * (1 - calm * 0.75) * (1 - die) * 0.85, nx: px * o.R, ny: 0.1 * o.R, nz: pz * o.R, nr: rogue && !i && root !== A + 1e9 ? 0.4 + 0.1 * hot * (0.5 + seed) : 0.4, cond: Math.max(cond, pre), bleb: die > 0 ? 0.75 * smooth(0, 0.25, die) : (!i && hot ? 0.1 * hot : 0), gold: mark, a: 1 - smooth(0.9, 1, die), free: die > 0.75, lit: calm * 0.06 });
      // guards: one in an ordinary nucleus, many in the Perfect's
      const n = i ? 20 : 1, d2 = Math.hypot(o.x - camera.position.x, o.y - camera.position.y, o.z - camera.position.z);
      if (d2 > 6.5) continue;
      for (let g = 0; g < n; g++) {
        if (lights.length > 1300) break;
        const u = guards[(g + (k * 7) % 20) % 20], rr = o.R * 0.42, ph = s * 0.5 * u.s + u.p + k;
        let gx = Math.sin(u.b + 0.4 * Math.sin(ph)) * Math.cos(u.a + ph * 0.5), gy = Math.cos(u.b + 0.4 * Math.sin(ph)), gz = Math.sin(u.b + 0.4 * Math.sin(ph)) * Math.sin(u.a + ph * 0.5);
        let sc = 0.052, al = 0.75, sp = 0.62 + 0.35 * u.q;
        if (k === A && i) { const ga = ease.inOut(clamp((s - T.gather - u.q * 0.7) / 0.8)); sp *= 1 - 0.62 * ga; sc *= 1 + 0.7 * ga; al *= (1 + 0.6 * ga) * (1 - smooth(0.35, 0.8, die)); }
        if (!i && rogue && hot) { al *= 1 - smooth(mine + 1.8, mine + 3.2, s) * (k === root ? 1 : 1); if (sim.par[k] >= 0) al = 0; }
        if (i && root === B && sim.par[k] >= 0) al *= 0.8;
        if (al > 0.02) lights.push({ x: o.x + px * o.R + gx * rr * sp, y: o.y + 0.1 * o.R + gy * rr * sp, z: o.z + pz * o.R + gz * rr * sp, s: sc * (i ? 1 : 1.35), c: GOLD, a: al });
      }
      // the error itself: a spark in the nucleus
      if (hot > 0.02 && (k === A || k === B)) { const fl = Math.exp(-((s - mine - 0.15) ** 2) / 0.05), al = (hot * 0.5 + fl * 1.2) * (1 - die) * (1 - calm); if (al > 0.02) lights.push({ x: o.x + 0.05, y: o.y + 0.2 * o.R, z: o.z + 0.06, s: 0.16 + 0.4 * fl, c: [1, 0.3, 0.1], a: al }); }
    }
    // the cell that took itself apart: small sealed pieces, taken in by the neighbors
    if (i) for (const p of apop) { const k = clamp((s - p.t) / 2.2); if (k <= 0 || k >= 1) continue; const q = ease.out(k), e = Math.sin(Math.PI * Math.min(1, k * 1.15)); list.push({ x: p.d[0] * (0.2 + 0.55 * q), y: 0.1 + p.d[1] * (0.15 + 0.35 * q) - 0.2 * k * k, z: p.d[2] * (0.2 + 0.55 * q), R: p.s * (0.3 + 0.7 * Math.max(0, e)), c: [0.92, 0.6, 0.36], seed: p.sd, nr: 0.45, hot: 0, gold: 0.25, a: smooth(0, 0.12, k) * (1 - smooth(0.75, 1, k)), free: true }); }
  };
  if (!await S.ready(ctx, s3)) return null;
  const pace = S.pace(s3.renderer, st);
  ctx.loop(() => {
    pace();
    const s = st.t; U.uT.value = s;
    s3.sides((i, aspect) => {
      cam.apply(s, aspect);
      const d = camera.position.distanceTo(new THREE.Vector3(...(s > 8 && s < 12 ? [1.15, 0.1, -0.55] : [0, 0, 0])));
      U.uDof.value.set(d, 2.2 + d * 0.95, d + 2.5, d + 8.5);
      bg.u.uAsp.value = aspect; bg.u.uSlide.value.set(s * 0.03, 0.2);
      build(i, s);
      soft.set(list, camera); dust.set(lights);
      gel.mesh.visible = !!i; gel.u.uAt.value.set(bx, 0.2, bz, 1.25); gel.u.uTight.value = smooth(9.4, 11, s);
    });
  });
  return { destroy() { soft.dispose(); dust.dispose(); U.uTex.value.dispose(); } };
}
