// Every cell, the trade-off: two patches of the same tissue get the same damage, one after the other.
// Lax guards (one in each cell): the damaged cells are let through, keep dividing and build a lump.
// Strict guards (many in each cell): every damaged cell is made to take itself apart, none is replaced,
// and the patch thins, dulls and sinks. The last view holds both.
const Q = new URL(import.meta.url).search;
const S = await import('./soft.js' + Q);
const { sheet, line, plan, ROSE, mixc } = await import('./sheet.js' + Q);

const GOLD = [1.0, 0.72, 0.22], HOT = [1.0, 0.33, 0.14], LX = -3, RX = 3, GUARDS = [1, 12];

export async function guards(ctx) {
  const { clamp, lerp, smooth, rng, TAU, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Lax', s: 3.4 }, { label: 'Tumor', s: 3.8 }, { label: 'Strict', s: 4.2, turn: true }, { label: 'Aging', s: 4 }], { hold: 1.4, still: 14.8 });
  ctx.legend([{ color: '#ffc247', label: 'Guard' }, { color: '#ff5a36', label: 'Damage' }]);
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 36, near: 0.05, far: 80 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const U = S.makeLook(THREE, ctx, { fog: [0.16, 0.045, 0.06] });
  const bg = S.backdrop(THREE, U, { far: [0.1, 0.03, 0.05], near: [0.22, 0.06, 0.07], glow: [0.5, 0.17, 0.13] }); scene.add(bg.mesh);
  const soft = S.cells(THREE, ctx, U, { max: 300, seg: 40 }); scene.add(soft.mesh);
  const dust = S.motes(THREE, U, { max: 1400 }); scene.add(dust.mesh);

  const r = rng(57), shape = { cols: 3, back: 4, front: 3, wide: 2.75, taper: 0.06, under: 3.1 };
  const left = sheet(r, { ...shape, x0: LX }), right = sheet(r, { ...shape, x0: RX }), nL = left.base.length;
  const base = [...left.base, ...right.base], deep = [...left.deep, ...right.deep].filter((c) => c.z > -4.2 && c.z < 3.1);
  // the lax patch: two damaged cells, and a healthy one that divides as tissue should
  const D1 = left.near(LX, 0), D2 = left.near(LX + 1.35, -1.2), H1 = left.near(LX - 1.5, 1.0), hitL = new Map([[D1, 0.9], [D2, 1.6]]);
  // the strict patch: the same damage, then every small fault after it
  const hitR = new Map([[0, 0, 7.9], [1.25, -0.9, 8.4], [-1.25, 0.8, 8.9], [-0.6, -1.75, 9.6], [1.5, 1.0, 10.2], [0.3, 1.75, 10.8], [-1.9, -0.7, 11.4], [1.9, -2.2, 12.0]].map(([x, z, t]) => [nL + right.near(RX + x, z), t]));
  const end = (k) => (hitR.has(k) ? hitR.get(k) + 1.1 : 1e9);
  const sim = S.grow(base, plan([[{ t: 1.4, i: H1, dir: [1, 0.05, 0.5] }], line(D1, 22, 2.3, 1.2, 1), line(D2, 9, 3.3, 1.3, 4)], base.length),
    { total: st.total, rogue: [D1, D2], stiff: 0.04, pull: 0.006, radius: (k, t, R) => R * (1 - smooth(end(k), end(k) + 1.6, t)) });
  const orbit = Array.from({ length: 20 }, () => ({ a: r() * TAU, b: Math.acos(2 * r() - 1), s: 0.5 + r(), p: r() * TAU, q: r() }));
  const bits = [...hitR].flatMap(([k, t]) => Array.from({ length: 7 }, () => { const a = r() * TAU, b = r() * 1.2; return { k, d: [Math.cos(a) * Math.cos(b), 0.25 + Math.sin(b) * 0.7, Math.sin(a) * Math.cos(b)], s: 0.07 + 0.08 * r(), t: t + 1.4 + r() * 1.1, sd: r() }; }));

  const cam = ctx.cam3(camera, [
    { at: 0, pos: [LX - 0.4, 2.9, 3.9], look: [LX, -0.1, -0.2], fov: 36 },
    { at: 2.0, pos: [LX - 0.1, 2.05, 2.7], look: [LX + 0.25, 0, -0.2], fov: 35 },
    { at: 4.6, pos: [LX + 0.3, 2.4, 3.2], look: [LX + 0.35, 0.2, -0.35], fov: 36 },
    { at: 6.9, pos: [LX + 0.5, 3.0, 4.1], look: [LX + 0.35, 0.25, -0.35], fov: 36 },
    { at: 8.1, pos: [RX - 0.2, 2.5, 3.3], look: [RX, 0, -0.2], fov: 36 },
    { at: 10.4, pos: [RX + 0.15, 2.1, 2.8], look: [RX + 0.1, 0, -0.15], fov: 35 },
    { at: 12.6, pos: [RX + 0.3, 2.8, 3.8], look: [RX, -0.05, -0.3], fov: 36 },
    { at: 14.8, pos: [0, 9.2, 11.2], look: [0, 0, -0.7], fov: 40 },
    { at: 16.8, pos: [0, 9.4, 11.5], look: [0, 0, -0.7], fov: 40 },
  ], { yaw: 0.6, pitch: 0.25 });
  // a narrow stage sees the two patches one behind the other, so they fill its height
  const camTall = ctx.cam3(camera, [
    { at: 12.6, pos: [RX + 0.3, 2.8, 3.8], look: [RX, -0.05, -0.3], fov: 36 },
    { at: 14.8, pos: [6.6, 7.4, 6.4], look: [0.2, 0, -0.5], fov: 40 },
    { at: 16.8, pos: [6.7, 7.6, 6.5], look: [0.2, 0, -0.5], fov: 40 },
  ], { turn: false });

  const o = {}, list = [], lights = [];
  const build = (s) => {
    list.length = lights.length = 0;
    for (const c of deep) list.push({ ...c, c: [0.55, 0.2, 0.24], nr: 0.4, free: true, lit: -0.35 });
    const aging = smooth(9.6, 14.6, s);
    for (let k = 0; k < sim.n; k++) {
      sim.at(s, k, o); if (o.R < 0.03) continue;
      let root = k; while (sim.par[root] >= 0) root = sim.par[root];
      const c0 = base[root], strict = root >= nL, seed = (c0.seed + k * 0.137) % 1, th = strict ? hitR.get(root) : hitL.get(root), age = th == null ? -1 : s - th;
      const rogue = !strict && sim.rogue[k], hot = age > 0 ? smooth(0, 0.5, age) : 0, die = strict && age > 0 ? smooth(0.6, 2.6, age) : 0, mark = strict && age > 0 ? smooth(0.3, 1.0, age) * (1 - smooth(1.5, 2.6, age)) : 0;
      const old = strict ? aging * (0.75 + 0.25 * seed) : 0, cond = sim.grown[k] > 0 ? 1 - smooth(0.2, 1.0, Math.abs(s - sim.grown[k])) : 0;
      const px = 0.05 * Math.sin(s * 0.7 + seed * 20), pz = 0.05 * Math.cos(s * 0.6 + seed * 14), y = o.y - 0.16 * old, R = o.R * (1 - 0.07 * old);
      const tint = rogue ? mixc(ROSE[Math.floor(c0.seed * 3.999)], [0.95, 0.26, 0.12], hot * (0.5 + 0.35 * smooth(2, 7, s))) : mixc(mixc(ROSE[Math.floor(c0.seed * 3.999)], [0.95, 0.26, 0.12], hot * 0.4), GOLD, mark * 0.35);
      list.push({ x: o.x, y, z: o.z, R, c: tint, seed, hot: hot * 0.85 * (1 - die), nx: px * R, ny: 0.1 * R, nz: pz * R, nr: rogue ? 0.4 + 0.1 * hot * (0.5 + seed) : 0.4, cond, dull: 0.9 * old, gold: mark, bleb: die > 0 ? 0.75 * smooth(0, 0.25, die) : rogue ? 0.1 * hot : 0.1 * old, a: 1 - smooth(0.9, 1, die), free: die > 0.75 });
      const nx = o.x + px * R, ny = y + 0.1 * R, nz = o.z + pz * R;
      // the damage arrives from above, and stays as a spark in the nucleus
      if (th != null && k === root) {
        const fall = clamp((s - th + 0.5) / 0.5), fl = Math.exp(-((s - th - 0.1) ** 2) / 0.05);
        if (fall > 0 && fall < 1) lights.push({ x: nx + 0.5 * (1 - fall), y: ny + 2.6 * (1 - fall) ** 1.5, z: nz + 0.3 * (1 - fall), s: 0.12, c: HOT, a: smooth(0, 0.2, fall) });
        if (age > 0) lights.push({ x: nx + 0.05, y: ny + 0.1 * R, z: nz + 0.06, s: 0.16 + 0.4 * fl, c: HOT, a: (hot * 0.5 + fl * 1.2) * (1 - die) });
      }
      if (die > 0.7 || Math.hypot(o.x - camera.position.x, o.y - camera.position.y, o.z - camera.position.z) > 7.5) continue;
      // lax: the one guard never finds the damage, and the daughters carry none; strict: all of them close on it
      const n = strict ? GUARDS[1] : rogue && sim.par[k] >= 0 ? 0 : GUARDS[0];
      for (let g = 0; g < n; g++) {
        const u = orbit[(g + k * 7) % 20], rr = R * 0.42, ph = s * 0.5 * u.s + u.p + k, sb = Math.sin(u.b + 0.4 * Math.sin(ph));
        let sp = 0.62 + 0.35 * u.q, size = 0.052, al = 0.75;
        if (strict && age > 0) { const ga = ease.inOut(clamp((age - 0.2 - u.q * 0.5) / 0.7)); sp *= 1 - 0.62 * ga; size *= 1 + 0.7 * ga; al *= (1 + 0.6 * ga) * (1 - smooth(0.35, 0.8, die)); }
        if (rogue) al *= 1 - smooth(1.6, 3.0, age);
        if (al > 0.02) lights.push({ x: nx + sb * Math.cos(u.a + ph * 0.5) * rr * sp, y: ny + Math.cos(u.b + 0.4 * Math.sin(ph)) * rr * sp, z: nz + sb * Math.sin(u.a + ph * 0.5) * rr * sp, s: size * (strict ? 1 : 1.35), c: GOLD, a: al });
      }
    }
    for (const p of bits) { const k = clamp((s - p.t) / 2.2); if (k <= 0 || k >= 1) continue; const q = ease.out(k), e = Math.sin(Math.PI * Math.min(1, k * 1.15)), c = base[p.k]; list.push({ x: c.x + p.d[0] * (0.2 + 0.55 * q), y: 0.1 + p.d[1] * (0.15 + 0.35 * q) - 0.2 * k * k, z: c.z + p.d[2] * (0.2 + 0.55 * q), R: p.s * (0.3 + 0.7 * Math.max(0, e)), c: [0.92, 0.6, 0.36], seed: p.sd, nr: 0.45, gold: 0.25, a: smooth(0, 0.12, k) * (1 - smooth(0.75, 1, k)), free: true }); }
  };
  if (!await S.ready(ctx, s3)) return null;
  const pace = S.pace(s3.renderer, st), focus = new THREE.Vector3();
  ctx.loop(() => {
    pace();
    const s = st.t; U.uT.value = s;
    s3.sides((i, aspect) => {
      if (s > 12.6 && aspect < 1.3) { camTall.turn.yaw = cam.turn.yaw; camTall.turn.pitch = cam.turn.pitch; camTall.apply(s, aspect); } else cam.apply(s, aspect);
      // the last view holds both patches: a wide stage lets the camera stay nearer
      camera.position.lerp(focus.set(0, 0, -0.7), smooth(12.6, 14.8, s) * clamp((aspect - 1) * 0.5, 0, 0.3));
      const d = camera.position.distanceTo(focus.set(lerp(LX, RX, smooth(6.9, 8.1, s)) * (1 - smooth(12.6, 14.8, s)), 0, 0));
      U.uDof.value.set(d, 2.2 + d * 0.95, d + 2.5, d + 9.5);
      bg.u.uAsp.value = aspect; bg.u.uSlide.value.set(s * 0.03 + camera.position.x * 0.05, 0.2);
      build(s);
      soft.set(list, camera); dust.set(lights);
    });
  });
  return { destroy() { soft.dispose(); dust.dispose(); U.uTex.value.dispose(); } };
}
