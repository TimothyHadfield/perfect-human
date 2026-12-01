// Every cell, screen 2: radiation crosses a tissue; the camera goes into one nucleus, to a stretch of its DNA.
// Original: the reactive particles the tracks leave reach the bare helix, strands break, two breaks close
// together cut it in two, and back outside the cell takes itself apart. Perfect: strings of Dsup protein lie
// around the helix and take the hits; back outside the cell divides.
const Q = new URL(import.meta.url).search;
const S = await import('./soft.js' + Q);
const { sheet, rays, track, ROSE, mixc } = await import('./sheet.js' + Q);

const N = 56, RISE = 0.34, TWIST = 34.3 * Math.PI / 180, GROOVE = 2.5, CUT = 23;
const IN = 4.7, OUT = 11.0, HOME = [0, 60, 0];
const HOT = [1.0, 0.36, 0.2], PALE = [1.0, 0.93, 0.69], BONE = [0.86, 0.82, 0.76], SUGAR = [0.5, 0.56, 0.7];
const BASES = [[0.46, 0.62, 0.88], [0.89, 0.76, 0.4], [0.7, 0.52, 0.85], [0.91, 0.56, 0.47]];
// the hits on the stretch of DNA in view: when the particle lands, which strand, which step of the helix
const HITS = [[6.6, 0, 35], [7.0, 0, 22], [7.4, 1, 24], [8.3, 1, 12], [8.9, 0, 42], [9.5, 1, 31]];
const T = { die: 11.7, split: 12.2 };

export async function radiation(ctx) {
  const { clamp, lerp, smooth, rng, TAU, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Storm', s: 3.4 }, { label: 'DNA', s: 3 }, { label: 'Hits', s: 4.4, turn: true }, { label: 'Outcome', s: 4.2 }], { hold: 1.2, still: 9.2 });
  ctx.legend([{ color: '#ffedb0', label: 'Radiation' }, { color: ctx.accent, label: 'Dsup protein' }]);
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 36, near: 0.03, far: 90 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const U = S.makeLook(THREE, ctx, { fog: [0.16, 0.045, 0.06] });
  const bg = S.backdrop(THREE, U, { far: [0.1, 0.03, 0.05], near: [0.22, 0.06, 0.07], glow: [0.5, 0.17, 0.13] }); scene.add(bg.mesh);
  // the inside of the nucleus: what the camera goes into, and what lies behind the DNA
  const inner = S.backdrop(THREE, U, { far: [0.07, 0.04, 0.17], near: [0.2, 0.12, 0.38], glow: [0.36, 0.26, 0.7] }); inner.mesh.renderOrder = 4; scene.add(inner.mesh);
  const soft = S.cells(THREE, ctx, U, { max: 260, seg: 40 }); scene.add(soft.mesh);
  const dust = S.motes(THREE, U, { max: 1000 }); scene.add(dust.mesh);
  const beam = rays(THREE, { max: 40 }); scene.add(beam.mesh);
  const ac = new THREE.Color(ctx.accent).convertLinearToSRGB(), ACC = [ac.r, ac.g, ac.b];

  /* ---------- outside: the tissue ---------- */
  const r = rng(23), { base, deep, near } = sheet(r);
  const A = near(0, 0); base[A].x = 0; base[A].z = 0; base[A].y = 0.06; base[A].R = 0.68;
  const C1 = near(-1.3, -0.9), C2 = near(1.5, 0.4), C3 = near(0.9, -2.1), struck = new Map([[C3, 0.6], [C1, 1.25], [C2, 1.9], [A, 2.7]]);
  const simO = S.grow(base, [], { total: st.total, stiff: 0.05, radius: (k, t, R) => (k === A ? R * (1 - smooth(T.die, T.die + 1.8, t)) : k === C2 ? R * (1 - smooth(T.die + 0.8, T.die + 2.6, t)) : R) });
  const simP = S.grow(base, [{ t: T.split, i: A, dir: [1, 0.05, 0.4] }, { t: T.split + 0.9, i: C1, dir: [-0.6, 0.05, 1] }], { total: st.total, stiff: 0.05 });
  const pieces = [A, C2].flatMap((k, n) => Array.from({ length: 10 }, () => { const a = r() * TAU, b = r() * 1.2; return { k, d: [Math.cos(a) * Math.cos(b), 0.25 + Math.sin(b) * 0.7, Math.sin(a) * Math.cos(b)], s: 0.07 + 0.09 * r(), t: T.die + n * 0.8 + 0.4 + r() * 1.3, sd: r() }; }));
  const coat = Array.from({ length: 6 }, () => ({ a: r() * TAU, b: Math.acos(2 * r() - 1), s: 0.5 + r(), p: r() * TAU }));
  // tracks through the tissue: the four that strike a nucleus, and the rest of the storm
  const slant = () => { const d = [0.25 + 0.5 * (r() - 0.5), -1, 0.15 + 0.5 * (r() - 0.5)], l = Math.hypot(...d); return d.map((x) => x / l); };
  const through = (p, t0) => { const d = slant(); return { t0, a: [p[0] - d[0] * 5, p[1] - d[1] * 5, p[2] - d[2] * 5], b: [p[0] + d[0] * 3.5, p[1] + d[1] * 3.5, p[2] + d[2] * 3.5] }; };
  const storm = [...struck].map(([k, t]) => through([base[k].x, base[k].y + 0.12, base[k].z], t - 0.14));
  // late: the unprotected cells that the storm's last tracks cross
  const late = new Map();
  for (let k = 0; k < 26; k++) {
    const p = [(r() - 0.5) * 6.5, 0, r() * 6 - 4], t0 = k < 15 ? 0.25 + k * 0.29 + r() * 0.15 : 11.3 + (k - 15) * 0.42 + r() * 0.2; storm.push(through(p, t0));
    const c = near(p[0], p[2]); if (!struck.has(c) && !late.has(c)) late.set(c, k < 15 ? 11 + k * 0.12 : t0 + 0.14);
  }

  /* ---------- inside: a stretch of the double helix ---------- */
  const helix = new THREE.Group(), spin = new THREE.Group(); helix.position.set(...HOME); helix.rotation.z = -0.9; helix.add(spin); scene.add(helix);
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: `varying vec3 vP, vN, vC;
      void main() { vC = instanceColor; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; ${S.LIT} varying vec3 vP, vN, vC;
      void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float dist = length(cameraPosition - vP);
        vec3 c = cLit(min(vC, vec3(1.0)), n, v, 0.55) + max(vC - 1.0, 0.0) * 0.7;
        gl_FragColor = vec4(cFog(c, dist), 1.0 - smoothstep(uDof.z, uDof.w, dist)); }`,
  });
  const ballG = new THREE.SphereGeometry(1, 16, 11), rodG = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), col = new THREE.Color();
  const inst = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.renderOrder = 5; m.setColorAt(0, col.setRGB(1, 1, 1)); spin.add(m); return m; };
  const pair = Array.from({ length: N }, () => Math.floor(r() * 4));
  // the Dsup coat: strings of beads that wind round the helix, and one where each particle will land
  const bead = HITS.map(([, sd, k]) => ({ a: k * TWIST + (sd ? GROOVE : 0), idx: k, rad: 1.36, size: 0.24, hit: true }));
  for (let c = 0; c < 15; c++) {
    let ang = r() * TAU, idx = r() * N; const dir = r() < 0.5 ? 1 : -1;
    for (let k = 0; k < 30; k++) { ang += 0.28 + (r() - 0.5) * 0.5; idx += (0.55 + (r() - 0.5) * 0.6) * dir; if (idx < 0 || idx > N - 1) break; bead.push({ a: ang, idx, rad: 1.32 + (r() - 0.5) * 0.2, size: 0.17 + r() * 0.07 }); }
  }
  const balls = inst(ballG, 4 * N), links = inst(rodG, 4 * N), rungs = inst(rodG, 2 * N), beads = inst(ballG, bead.length);
  const a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3(), d3 = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q0 = new THREE.Quaternion();
  const put = (m, i, p, size, c) => { m.setMatrixAt(i, m4.compose(p, q0, sc.setScalar(Math.max(size, 1e-5)))); m.setColorAt(i, col.setRGB(c[0], c[1], c[2])); };
  const rod = (m, i, a, b, rad, c) => { d3.subVectors(b, a); const len = d3.length() || 1e-5; q4.setFromUnitVectors(up, d3.divideScalar(len)); c3.addVectors(a, b).multiplyScalar(0.5); m.setMatrixAt(i, m4.compose(c3, q4, sc.set(Math.max(rad, 1e-5), len, Math.max(rad, 1e-5)))); m.setColorAt(i, col.setRGB(c[0], c[1], c[2])); };
  const fray = [new Float32Array(N), new Float32Array(N)], Y0 = (CUT - 0.5 - (N - 1) / 2) * RISE, bendX = (y) => 0.9 * Math.sin(y * 0.16 + 0.5), bendZ = (y) => 0.7 * Math.sin(y * 0.11 + 2);
  // where a piece of the backbone (or its sugar) is, in the helix's own space; part: how far the cut has opened
  const nuc = (sd, k, sugar, part, out) => {
    const th = k * TWIST + (sd ? GROOVE : 0) + (sugar ? (sd ? -0.22 : 0.22) : 0), rad = (sugar ? 0.74 : 1) * (1 + fray[sd][k]);
    let y = (k - (N - 1) / 2) * RISE, x = Math.cos(th) * rad + bendX(y), z = Math.sin(th) * rad + bendZ(y);
    if (part > 0) { const sg = k < CUT ? -1 : 1, an = sg * 0.2 * part, dx = x - bendX(Y0), dy = y - Y0, c = Math.cos(an), q = Math.sin(an); x = bendX(Y0) + dx * c - dy * q + 0.45 * part; y = Y0 + dx * q + dy * c + sg * 0.55 * part; z += sg * 0.4 * part; }
    return out.set(x, y, z);
  };
  const beadAt = (b, out) => { const y = (b.idx - (N - 1) / 2) * RISE; return out.set(Math.cos(b.a) * b.rad + bendX(y), y, Math.sin(b.a) * b.rad + bendZ(y)); };
  const world = (v) => spin.localToWorld(v);
  const hitLine = HITS.map(() => slant()), hitOff = HITS.map(() => [(r() - 0.5) * 1.2, 0.6 + r(), 1.0 + r()]);
  const lights = [], lines = [];

  const strand = (i, s) => {
    const w = HITS.map(([t]) => (i ? 0 : smooth(t, t + 0.5, s))), part = i ? 0 : smooth(HITS[2][0] + 0.05, HITS[2][0] + 1.6, s), open = i ? 0 : smooth(HITS[2][0], HITS[2][0] + 0.3, s);
    fray[0].fill(0); fray[1].fill(0);
    HITS.forEach(([, sd, k], h) => { if (w[h] > 0) for (let j = -3; j <= 3; j++) if (k + j >= 0 && k + j < N) fray[sd][k + j] += w[h] * 0.42 * Math.exp(-Math.abs(j) * 0.8); });
    if (part > 0) for (let k = 0; k < N; k++) { const f = part * 0.5 * Math.exp(-Math.abs(k - CUT + 0.5) * 0.45); fray[0][k] += f; fray[1][k] += f; }
    let nb = 0, nl = 0, nr = 0;
    for (let sd = 0; sd < 2; sd++) for (let k = 0; k < N; k++) {
      let heat = 0, gone = 0, next = 0;
      HITS.forEach(([, s2, k2], h) => { if (s2 !== sd) return; heat = Math.max(heat, w[h] * Math.exp(-Math.abs(k - k2) * 0.7)); if (k2 === k) gone = w[h]; if (k2 === k + 1) next = w[h]; });
      heat = Math.max(heat, part * Math.exp(-Math.abs(k - CUT + 0.5) * 0.6));
      nuc(sd, k, false, part, a3); nuc(sd, k, true, part, b3);
      put(balls, nb++, a3, 0.21 * (1 - gone), mixc(BONE, [1.5, 0.5, 0.3], heat * 0.8));
      put(balls, nb++, b3, 0.17, mixc(SUGAR, [1.3, 0.45, 0.3], heat * 0.6));
      rod(links, nl++, a3, b3, 0.07 * (1 - gone), mixc(SUGAR, HOT, heat * 0.6));
      if (k + 1 < N) { const first = a3.clone(); nuc(sd, k + 1, false, part, a3); rod(links, nl++, b3, a3, 0.07 * (1 - Math.max(next, k === CUT - 1 ? open : 0)), mixc(SUGAR, HOT, heat * 0.6)); a3.copy(first); } else put(links, nl++, b3, 0, SUGAR);
      nuc(1 - sd, k, true, part, c3); const mid = c3.add(b3).multiplyScalar(0.5).clone();
      rod(rungs, nr++, b3, mid, 0.11, mixc(BASES[pair[k] ^ sd], HOT, heat * 0.25));
    }
    for (const m of [balls, links, rungs]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    beads.visible = !!i;
    if (i) { bead.forEach((b, n) => { let hot = 0; if (b.hit) { const k = s - HITS[n][0]; hot = k > 0 ? Math.exp(-k / 0.5) : 0; } put(beads, n, beadAt(b, a3), b.size * (1 + 0.5 * hot + 0.05 * Math.sin(s * 1.3 + n)), ACC.map((x) => x * (0.95 + 1.7 * hot))); }); beads.instanceMatrix.needsUpdate = true; beads.instanceColor.needsUpdate = true; }
    // the particles: each drifts in from where its track passed, and lands on the backbone or on the coat
    HITS.forEach(([t, sd, k], h) => {
      if (i) beadAt(bead[h], a3); else nuc(sd, k, false, part, a3);
      const rad = Math.hypot(a3.x - bendX(a3.y), a3.z - bendZ(a3.y)) || 1, o = hitOff[h];
      b3.set(a3.x + (a3.x - bendX(a3.y)) / rad * 2.4 + o[0], a3.y + o[1], a3.z + (a3.z - bendZ(a3.y)) / rad * 2.4 + o[2]);
      world(a3); world(b3);
      const d = hitLine[h], tk = track(s, t - 0.74, [b3.x - d[0] * 26, b3.y - d[1] * 26, b3.z - d[2] * 26], [b3.x + d[0] * 26, b3.y + d[1] * 26, b3.z + d[2] * 26], 0.09);
      if (tk) lines.push(tk);
      const k0 = (s - t + 0.6) / 0.6;
      if (k0 > 0 && k0 < 1) for (let j = 0; j < 4; j++) { const q = ease.inOut(clamp(k0 - j * 0.05)); lights.push({ x: lerp(b3.x, a3.x, q), y: lerp(b3.y, a3.y, q), z: lerp(b3.z, a3.z, q), s: 0.3 - j * 0.05, c: HOT, a: smooth(0, 0.15, k0) * (1 - j * 0.22) }); }
      const age = s - t;
      if (age > 0) { const fl = Math.exp(-age / 0.3); lights.push({ x: a3.x, y: a3.y, z: a3.z, s: 0.5 + 1.1 * fl, c: i ? ACC : HOT, a: i ? fl : 0.45 + fl }); }
    });
  };

  /* ---------- the two camera paths: one cut between them, each way under a picture full of nucleus ---------- */
  const H = (x, y, z) => [HOME[0] + x, HOME[1] + y, HOME[2] + z], AT = { pos: [0.02, 0.5, 0.36], look: [0, 0.13, 0], fov: 28 };
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [-0.5, 3.1, 4.3], look: [0, -0.15, -0.15], fov: 36 },
    { at: 2.0, pos: [-0.25, 2.4, 3.1], look: [0, -0.05, 0], fov: 35 },
    { at: 3.5, pos: [0.1, 1.5, 1.7], look: [0, 0.06, 0], fov: 34 },
    { at: IN, ...AT }, { at: OUT, ...AT },
    { at: 12.5, pos: [0.25, 1.85, 2.2], look: [0.1, 0.05, 0], fov: 35 },
    { at: 15.0, pos: [-0.3, 2.9, 4.4], look: [0.15, 0, -0.2], fov: 36 },
    { at: 16.2, pos: [-0.4, 2.95, 4.5], look: [0.15, 0, -0.2], fov: 36 },
  ], { yaw: 0.7, pitch: 0.3 });
  const camIn = ctx.cam3(camera, [
    { at: IN, pos: H(-3, 2, 44), look: H(-0.4, -0.4, 0), fov: 30 },
    { at: 5.8, pos: H(0.6, 1.2, 13), look: H(-0.4, -0.4, 0), fov: 30 },
    { at: 6.7, pos: H(0.3, 0.6, 11), look: H(-0.6, -0.6, 0), fov: 30 },
    { at: 7.9, pos: H(-0.8, -0.4, 8.8), look: H(-1.15, -1.15, 0), fov: 30 },
    { at: 10.1, pos: H(-1, 0.6, 11.5), look: H(-0.8, -0.8, 0), fov: 30 },
    { at: OUT, pos: H(2, 3, 44), look: H(-0.4, -0.4, 0), fov: 30 },
  ], { turn: false });

  const o = {}, list = [];
  const tissue = (i, s) => {
    const sim = i ? simP : simO;
    for (const c of deep) list.push({ ...c, c: [0.55, 0.2, 0.24], nr: 0.4, free: true, lit: -0.35 });
    for (let k = 0; k < sim.n; k++) {
      sim.at(s, k, o); if (o.R < 0.03) continue;
      let root = k; while (sim.par[root] >= 0) root = sim.par[root];
      const c0 = base[root], seed = (c0.seed + k * 0.137) % 1, th = struck.get(root), age = th == null ? -1 : s - th;
      const worn = !i && late.has(root) ? smooth(0, 1.6, s - late.get(root)) : 0;
      const hot = i || age < 0 ? worn * 0.7 : smooth(0, 0.5, age) * (0.55 + 0.45 * smooth(OUT, OUT + 1, s)), flash = age > 0 ? Math.exp(-age / 0.45) : 0;
      const when = root === A ? T.die : root === C2 ? T.die + 0.8 : 1e9, die = i ? 0 : smooth(when - 0.5, when + 1.5, s), dull = !i && root === C1 ? smooth(11.5, 14.5, s) * 0.85 : worn * 0.75 * seed;
      const cond = sim.grown[k] > 0 ? 1 - smooth(0.2, 1.0, Math.abs(s - sim.grown[k])) : 0, px = 0.05 * Math.sin(s * 0.7 + seed * 20), pz = 0.05 * Math.cos(s * 0.6 + seed * 14);
      list.push({ x: o.x, y: o.y, z: o.z, R: o.R, c: mixc(ROSE[Math.floor(c0.seed * 3.999)], [0.95, 0.26, 0.12], hot * 0.5), seed, hot: hot * 0.85 * (1 - die), nx: px * o.R, ny: 0.1 * o.R, nz: pz * o.R, nr: 0.4, cond, dull, bleb: die > 0 ? 0.75 * smooth(0, 0.25, die) : 0.1 * hot, a: 1 - smooth(0.9, 1, die), free: die > 0.75, lit: i ? 0.3 * flash : 0 });
      const nx = o.x + px * o.R, ny = o.y + 0.1 * o.R, nz = o.z + pz * o.R;
      if (flash > 0.02) lights.push({ x: nx, y: ny, z: nz, s: 0.2 + 0.5 * flash, c: i ? ACC : PALE, a: flash });
      if (hot > 0.02) lights.push({ x: nx + 0.05, y: ny + 0.1 * o.R, z: nz + 0.06, s: 0.17, c: HOT, a: hot * 0.6 * (1 - die) });
      // the Perfect's coat, seen from out here as a few points of its color in every nucleus
      if (i && Math.hypot(o.x - camera.position.x, o.y - camera.position.y, o.z - camera.position.z) < 6.5) for (const u of coat) {
        const ph = s * 0.4 * u.s + u.p + k, rr = o.R * 0.3, sb = Math.sin(u.b + 0.4 * Math.sin(ph));
        lights.push({ x: nx + sb * Math.cos(u.a + ph * 0.5) * rr, y: ny + Math.cos(u.b + 0.4 * Math.sin(ph)) * rr, z: nz + sb * Math.sin(u.a + ph * 0.5) * rr, s: 0.065, c: ACC, a: 0.95, solid: true, coat: true });
      }
    }
    // a point of the coat behind a nearer cell stays hidden
    if (i) for (let q = lights.length - 1; q >= 0; q--) {
      const m = lights[q]; if (!m.coat) continue;
      const P = camera.position, dx = m.x - P.x, dy = m.y - P.y, dz = m.z - P.z, d = Math.hypot(dx, dy, dz);
      const cover = list.some((c) => { if (c.free) return false; const ax = c.x - P.x, ay = c.y - P.y, az = c.z - P.z, l = (ax * dx + ay * dy + az * dz) / d; return l > 0 && l < d - c.R * 0.6 && ax * ax + ay * ay + az * az - l * l < c.R * c.R * 0.85; });
      if (cover) lights.splice(q, 1);
    }
    if (!i) for (const p of pieces) { const k = clamp((s - p.t) / 2.2); if (k <= 0 || k >= 1) continue; const q = ease.out(k), e = Math.sin(Math.PI * Math.min(1, k * 1.15)), c = base[p.k]; list.push({ x: c.x + p.d[0] * (0.2 + 0.55 * q), y: 0.1 + p.d[1] * (0.15 + 0.35 * q) - 0.2 * k * k, z: c.z + p.d[2] * (0.2 + 0.55 * q), R: p.s * (0.3 + 0.7 * Math.max(0, e)), c: [0.92, 0.6, 0.36], seed: p.sd, nr: 0.45, a: smooth(0, 0.12, k) * (1 - smooth(0.75, 1, k)), free: true }); }
    for (const t of storm) { const tk = track(s, t.t0, t.a, t.b, 0.03); if (tk) lines.push(tk); }
  };

  if (!await S.ready(ctx, s3)) return null;
  const pace = S.pace(s3.renderer, st);
  ctx.loop(() => {
    pace();
    const s = st.t; U.uT.value = s;
    s3.sides((i, aspect) => {
      const inside = s >= IN && s < OUT;
      list.length = lights.length = lines.length = 0;
      spin.rotation.y = 0.2 * (s - 7.5); helix.visible = inside; soft.mesh.visible = bg.mesh.visible = !inside;
      inner.u.uA.value = inside ? 1 : s < IN ? smooth(IN - 0.65, IN - 0.03, s) : 1 - smooth(OUT + 0.03, OUT + 0.65, s);
      inner.mesh.visible = inner.u.uA.value > 0.003; inner.u.uAsp.value = bg.u.uAsp.value = aspect; inner.u.uSlide.value.set(s * 0.05, 0.4); bg.u.uSlide.value.set(s * 0.03, 0.2);
      if (inside) {
        camIn.turn.yaw = cam.turn.yaw; camIn.turn.pitch = cam.turn.pitch; camIn.apply(s, aspect);
        const d = camera.position.distanceTo(helix.position);
        U.uFog.value.set(0.1, 0.06, 0.23); U.uDof.value.set(d, 60, 24, 43);
        helix.updateMatrixWorld(true); strand(i, s);
      } else {
        cam.apply(s, aspect);
        const d = camera.position.length();
        U.uFog.value.set(0.16, 0.045, 0.06); U.uDof.value.set(d, 2.2 + d * 0.95, d + 2.5, d + 8.5);
        tissue(i, s); soft.set(list, camera);
      }
      dust.set(lights); beam.set(lines);
    });
  });
  return { destroy() { soft.dispose(); dust.dispose(); U.uTex.value.dispose(); ballG.dispose(); rodG.dispose(); mat.dispose(); } };
}
