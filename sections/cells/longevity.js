// Every cell, screen 3: years pass over one tissue. Every cell collects the same faults on both sides: breaks
// in its DNA and clumps of waste. Original: one repair crew per cell, slow, so the faults pile up; the cells
// dull and swell, and some are lost. Perfect: several fast crews reach each fault soon after it appears, and
// the old tissue still looks young. The light circling overhead is the time going by.
const Q = new URL(import.meta.url).search;
const S = await import('./soft.js' + Q);
const { sheet, ROSE, mixc } = await import('./sheet.js' + Q);

const HOT = [1.0, 0.36, 0.2], GOLD = [0.85, 0.64, 0.24];
const CREWS = [1, 6], JOB = [3.4, 0.8];      // repair crews in a cell and the seconds one repair takes: Original, Perfect

export async function longevity(ctx) {
  const { clamp, lerp, smooth, rng, TAU, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Young', s: 3 }, { label: 'Years', s: 4.2 }, { label: 'Repair', s: 4.2, turn: true }, { label: 'Later', s: 4 }], { hold: 1.2, still: 13.6 });
  ctx.legend([{ color: '#ff5c33', label: 'Damage' }, { color: '#d9a33d', label: 'Waste' }, { color: ctx.accent, label: 'Repair crew' }]);
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 36, near: 0.05, far: 60 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const U = S.makeLook(THREE, ctx, { fog: [0.16, 0.045, 0.06] });
  const bg = S.backdrop(THREE, U, { far: [0.1, 0.03, 0.05], near: [0.22, 0.06, 0.07], glow: [0.5, 0.17, 0.13] }); scene.add(bg.mesh);
  const soft = S.cells(THREE, ctx, U, { max: 260, seg: 40 }); scene.add(soft.mesh);
  const dust = S.motes(THREE, U, { max: 1500 }); scene.add(dust.mesh);
  const ac = new THREE.Color(ctx.accent).convertLinearToSRGB(), ACC = [ac.r, ac.g, ac.b];

  const r = rng(41), { base, deep, near } = sheet(r);
  const A = near(0, 0); base[A].x = 0; base[A].z = 0; base[A].y = 0.06; base[A].R = 0.68;
  // the faults of each cell (the same on both sides), who repairs which and when, and the crews' idle paths
  const life = base.map((c, k) => {
    const n = k === A ? 14 : 9 + Math.floor(r() * 5);
    const faults = Array.from({ length: n }, (_, j) => { const a = r() * TAU, b = Math.acos(2 * r() - 1), dna = r() < 0.5, rad = dna ? 0.3 * Math.sqrt(r()) : 0.48 + 0.26 * r(); return { t: 2.5 + 10.6 * (j + r()) / n, d: [Math.sin(b) * Math.cos(a) * rad, Math.cos(b) * rad * 0.75, Math.sin(b) * Math.sin(a) * rad], dna }; });
    const jobs = [0, 1].map((i) => { const free = new Array(CREWS[i]).fill(0); return faults.map((f) => { let c = 0; for (let q = 1; q < free.length; q++) if (free[q] < free[c]) c = q; const go = Math.max(f.t + 0.2, free[c]), done = go + JOB[i]; free[c] = done; return { c, go, done }; }); });
    const crew = Array.from({ length: CREWS[1] }, () => ({ a: r() * TAU, b: Math.acos(2 * r() - 1), s: 0.5 + r(), p: r() * TAU }));
    return { faults, jobs, crew, end: k !== A && r() < 0.24 ? 9.8 + 3 * r() : 1e9 };
  });
  const simO = S.grow(base, [], { total: st.total, stiff: 0.05, radius: (k, t, R) => R * (1 - smooth(life[k].end, life[k].end + 1.7, t)) });

  const cam = ctx.cam3(camera, [
    { at: 0, pos: [-0.5, 3.1, 4.3], look: [0, -0.15, -0.15], fov: 36 },
    { at: 3.0, pos: [-0.1, 2.0, 2.5], look: [0, 0, 0], fov: 35 },
    { at: 5.4, pos: [0.15, 1.5, 1.75], look: [0, 0.06, 0], fov: 35 },
    { at: 9.6, pos: [0.4, 1.6, 1.85], look: [0.05, 0.08, 0], fov: 35 },
    { at: 11.6, pos: [0.3, 2.1, 2.7], look: [0.1, 0, -0.1], fov: 36 },
    { at: 14.2, pos: [-0.3, 3.0, 4.5], look: [0.1, -0.1, -0.2], fov: 36 },
    { at: 16.6, pos: [-0.5, 3.1, 4.6], look: [0.1, -0.1, -0.2], fov: 36 },
  ], { yaw: 0.7, pitch: 0.3 });

  const o = {}, list = [], lights = [];
  const build = (i, s) => {
    list.length = lights.length = 0;
    for (const c of deep) list.push({ ...c, c: [0.55, 0.2, 0.24], nr: 0.4, free: true, lit: -0.35 });
    for (let k = 0; k < base.length; k++) {
      const c0 = base[k], L = life[k], J = L.jobs[i];
      if (i) { o.x = c0.x; o.y = c0.y; o.z = c0.z; o.R = c0.R; } else simO.at(s, k, o);
      if (o.R < 0.03) continue;
      let n = 0;
      for (let j = 0; j < L.faults.length; j++) if (s > L.faults[j].t) n += smooth(L.faults[j].t, L.faults[j].t + 0.4, s) * (1 - smooth(J[j].done - 0.4, J[j].done, s));
      const old = smooth(0, 1, clamp(n / 8)), die = i ? 0 : smooth(L.end - 0.5, L.end + 1.4, s), R = o.R * (1 + 0.1 * old);
      const px = 0.05 * Math.sin(s * 0.7 + c0.seed * 20), pz = 0.05 * Math.cos(s * 0.6 + c0.seed * 14), nx = o.x + px * R, ny = o.y + 0.1 * R, nz = o.z + pz * R;
      list.push({ x: o.x, y: o.y - 0.07 * old, z: o.z, R, c: mixc(ROSE[Math.floor(c0.seed * 3.999)], [0.9, 0.3, 0.16], 0.25 * old), seed: c0.seed, hot: 0.4 * old * (1 - die), dull: 0.95 * old, nx: px * R, ny: 0.1 * R, nz: pz * R, nr: 0.4, bleb: die > 0 ? 0.7 * smooth(0, 0.25, die) : 0.14 * old, a: 1 - smooth(0.9, 1, die), free: die > 0.75 });
      if (die > 0.6 || Math.hypot(o.x - camera.position.x, o.y - camera.position.y, o.z - camera.position.z) > 6.2) continue;
      const at = (f) => (f.dna ? [nx + f.d[0] * R, ny + f.d[1] * R, nz + f.d[2] * R] : [o.x + f.d[0] * R, o.y + f.d[1] * R, o.z + f.d[2] * R]);
      for (let j = 0; j < L.faults.length; j++) {
        const f = L.faults[j], age = s - f.t; if (age < 0 || s > J[j].done) continue;
        const p = at(f), fl = Math.exp(-age / 0.3), a = smooth(0, 0.12, age) * (1 - smooth(J[j].done - 0.4, J[j].done, s));
        lights.push({ x: p[0], y: p[1], z: p[2], s: (f.dna ? 0.075 : 0.085) + 0.16 * fl, c: f.dna ? HOT : GOLD, a: a * (0.85 + fl) });
      }
      for (let c = 0; c < CREWS[i]; c++) {
        const u = L.crew[c], ph = s * 0.5 * u.s + u.p + k, sb = Math.sin(u.b + 0.4 * Math.sin(ph)), rr = 0.5 * R;
        let x = o.x + sb * Math.cos(u.a + ph * 0.5) * rr, y = o.y + Math.cos(u.b + 0.4 * Math.sin(ph)) * rr * 0.7, z = o.z + sb * Math.sin(u.a + ph * 0.5) * rr, work = 0;
        for (let j = 0; j < J.length; j++) {
          if (J[j].c !== c || s < J[j].go || s > J[j].done + 0.4) continue;
          const p = at(L.faults[j]), q = ease.inOut(clamp((s - J[j].go) / 0.45)) * (1 - ease.inOut(clamp((s - J[j].done) / 0.4)));
          x = lerp(x, p[0], q); y = lerp(y, p[1], q); z = lerp(z, p[2], q); work = q;
        }
        lights.push({ x, y, z, s: 0.06 * (1 + 0.35 * work * Math.sin(s * 9 + c)), c: ACC, a: 0.95, solid: true });
      }
    }
  };
  if (!await S.ready(ctx, s3)) return null;
  const pace = S.pace(s3.renderer, st);
  ctx.loop(() => {
    pace();
    const s = st.t; U.uT.value = s;
    // the light goes round twice while the years pass, and ends where it began
    const az = -0.785 + 2 * TAU * smooth(2.6, 13.8, s);
    U.uKey.value.set(Math.sin(az) * 0.62, 0.8, Math.cos(az) * 0.62).normalize();
    s3.sides((i, aspect) => {
      cam.apply(s, aspect);
      const d = camera.position.length();
      U.uDof.value.set(d, 2.2 + d * 0.95, d + 2.5, d + 8.5);
      bg.u.uAsp.value = aspect; bg.u.uSlide.value.set(s * 0.03, 0.2);
      build(i, s);
      soft.set(list, camera); dust.set(lights);
    });
  });
  return { destroy() { soft.dispose(); dust.dispose(); U.uTex.value.dispose(); } };
}
