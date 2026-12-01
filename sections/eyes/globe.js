// Eyes: the two stories told inside a real head, with one eye opened up in 3D: blind-spot and lens.
// The head, skull and eyes are the site's anatomical model; the opened eye is built here in eye radii
// (1 = the eyeball), at the place of the model's left eye, open toward the temple (+x).
// Science and the values used but not shown: docs/visual-sources.md.

const R = 0.0128;                       // eyeball radius in the model, metres
const EYE = [0.0302, 1.5958, 0.0505];   // centre of the model's left eye
const DISC = 0.42;                      // how far round the back the nerve leaves, toward the nose (radians)
const SUN = 0xffd27a;

// { bare: true } leaves out the nerve fibers and the receptors, for scenes that never show them (much faster to build).
export function makeGlobe(THREE, ctx, { bare = false } = {}) {
  const { rng, TAU, lerp } = ctx.kit;
  const G = new THREE.Group(), half = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const dirAt = (a, b) => V(-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b));   // a: round toward the nose, b: up
  const disc = dirAt(DISC, 0.03);

  // a painted retina: warm, mottled, with vessels branching from the disc
  const tex = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  // half a ball (x < 0), from the front opening to the back
  const shell = (r, mat, from = 0.62) => {
    const g = new THREE.SphereGeometry(r, 64, 64, 0, Math.PI, from, Math.PI - from);
    g.rotateX(Math.PI / 2);               // the pole (theta 0) to +z
    g.rotateZ(Math.PI / 2);               // the half kept: x < 0
    const p = g.attributes.position; let sx = 0; for (let i = 0; i < p.count; i++) sx += p.getX(i);
    if (sx > 0) g.rotateZ(Math.PI);
    const m = new THREE.Mesh(g, mat); G.add(m); return m;
  };
  const outer = shell(1, new THREE.MeshPhysicalMaterial({ color: 0xe9e2d8, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.4 }));
  const retinaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.BackSide, transparent: true, emissive: 0x3a1408, emissiveIntensity: 0.5 });
  const retina = shell(0.91, retinaMat, 0.72);
  // paint it by direction, so the vessels really start at the disc
  {
    const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), r = rng(5);
    g.fillStyle = '#b4512f'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const s = 2 + r() * 9; g.fillStyle = `rgba(${r() < 0.5 ? '150,50,26' : '214,120,74'},${0.05 + 0.08 * r()})`; g.beginPath(); g.arc(r() * W, r() * H, s, 0, TAU); g.fill(); }
    const pos = retina.geometry.attributes.position, uv = retina.geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getY(i) / 0.91 * 0.5, 0.5 + Math.atan2(-pos.getX(i), -pos.getZ(i)) / TAU * 1.2);
    const P = (a, b) => [(0.5 + Math.sin(b) * 0.5) * W, (1 - (0.5 + a / TAU * 1.2)) * H];
    const vessel = (a, b, th, w, n) => {
      for (let i = 0; i < n; i++) {
        const a2 = a + Math.cos(th) * 0.045, b2 = b + Math.sin(th) * 0.045, p = P(a, b), q = P(a2, b2);
        g.strokeStyle = `rgba(112,16,18,${0.75})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke();
        a = a2; b = b2; w *= 0.955; th += (r() - 0.5) * 0.36;
        if (r() < 0.13 && w > 1) vessel(a, b, th + (r() < 0.5 ? 0.7 : -0.7), w * 0.7, n - i - 2);
      }
    };
    for (const [th, w] of [[0.9, 6], [2.2, 5], [-0.9, 6], [-2.3, 5], [1.5, 4], [-1.5, 4]]) vessel(DISC, 0.03, th, w, 24);
    const mac = g.createRadialGradient(...P(0, 0), 2, ...P(0, 0), 34); mac.addColorStop(0, 'rgba(70,16,8,.85)'); mac.addColorStop(1, 'rgba(70,16,8,0)');
    g.fillStyle = mac; g.fillRect(0, 0, W, H);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; retinaMat.map = t;
  }
  // the cut faces: white, blood layer, retina
  for (const [a, b, col] of [[0.955, 1, 0xd9cfc2], [0.925, 0.955, 0x6d1f22], [0.9, 0.925, 0xd39a63]]) {
    const g = new THREE.RingGeometry(a, b, 90, 1, 0.72, TAU - 1.44);
    g.rotateY(Math.PI / 2); g.rotateX(0);
    const p = g.attributes.position;       // ring drawn in the y-z plane, its gap facing +z
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setXYZ(i, 0, y, -z); }
    g.computeVertexNormals();
    G.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, side: THREE.DoubleSide })));
  }
  // cornea, iris, lens, the muscle that holds it
  const cap = new THREE.SphereGeometry(0.72, 48, 24, 0, TAU, 0, 0.86); cap.rotateX(Math.PI / 2); cap.translate(0, 0, 0.42);
  const cornea = new THREE.Mesh(cap, new THREE.MeshPhysicalMaterial({ color: 0xdff0ff, roughness: 0.02, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 2.2 }));
  cornea.renderOrder = 20; G.add(cornea);
  const irisTex = tex(256, 256, (g, w) => {
    g.fillStyle = '#2d4a68'; g.fillRect(0, 0, w, w); const r = rng(3);
    for (let i = 0; i < 900; i++) { const a = r() * TAU, r0 = 40 + r() * 14, r1 = r0 + 20 + r() * 66; g.strokeStyle = `rgba(${r() < 0.5 ? '150,195,225' : '24,44,70'},${0.15 + 0.3 * r()})`; g.lineWidth = 0.6 + r() * 1.4; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a + 0.04) * r1, 128 + Math.sin(a + 0.04) * r1); g.stroke(); }
    g.strokeStyle = 'rgba(196,150,90,.35)'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 52, 0, TAU); g.stroke();
  });
  const irisG = new THREE.RingGeometry(0.21, 0.6, 72, 2);
  const iris = new THREE.Mesh(irisG, new THREE.MeshStandardMaterial({ map: irisTex, roughness: 0.5, side: THREE.DoubleSide }));
  iris.position.z = 0.775; G.add(iris);
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false, clearcoat: 1, envMapIntensity: 1, emissive: 0x0c1c2c, emissiveIntensity: 0.3 });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), lensMat); lens.position.z = 0.56; lens.renderOrder = 18; G.add(lens);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshBasicMaterial({ color: 0x050308 })); dark.position.z = 0.4; G.add(dark); dark.material.transparent = true; dark.material.depthWrite = false; dark.onBeforeRender = (rr, ss, cam) => { const p = cam.position, k = p.z / Math.max(0.001, p.length()); dark.material.opacity = Math.max(0, Math.min(1, (k - 0.45) / 0.25)); };   // a pupil looks black from the front only
  const muscle = new THREE.Group(); G.add(muscle);
  const mm = new THREE.MeshStandardMaterial({ color: 0xb4504a, roughness: 0.5, emissive: 0x5a1512, emissiveIntensity: 0.3 });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {           // what the cut shows of the ring: bundles above and below
    const a = s * (Math.PI / 2 - i * 0.16), m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), mm);
    m.position.set(-Math.abs(Math.cos(a)) * 0.66, Math.sin(a) * 0.66, 0.56); m.scale.set(1, 0.85, 1.7); muscle.add(m);
  }
  const zonG = new THREE.BufferGeometry(); zonG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 6), 3));
  const zon = new THREE.LineSegments(zonG, new THREE.LineBasicMaterial({ color: 0xdfe8f4, transparent: true, opacity: 0.5 })); G.add(zon);
  zon.frustumCulled = false;
  // round: 0 flat ... 1 bulging. squeeze: the muscle's pull.
  const setLens = (round, squeeze = round) => {
    const hl = 0.45 - 0.07 * round, d = 0.145 + 0.1 * round, mr = 1 - 0.09 * squeeze;
    lens.scale.set(hl, hl, d); muscle.scale.set(mr, mr, 1 + 0.25 * squeeze);
    const p = zonG.attributes.position.array;
    for (let i = 0; i < 64; i++) { const a = Math.PI / 2 + (i / 63) * Math.PI, z = 0.56 + ((i % 3) - 1) * 0.06; p.set([Math.cos(a) * 0.64 * mr, Math.sin(a) * 0.64 * mr, z, Math.cos(a) * hl * 0.98, Math.sin(a) * hl * 0.98, 0.56 + ((i % 3) - 1) * 0.03], i * 6); }
    zonG.attributes.position.needsUpdate = true;
  };
  setLens(0.2);

  // the nerve, leaving the back
  const nerveCurve = new THREE.CatmullRomCurve3([disc.clone().multiplyScalar(0.94), disc.clone().multiplyScalar(1.15).add(V(-0.02, -0.01, -0.05)), V(-0.85, -0.06, -1.8), V(-1.5, -0.05, -3.1), V(-2.1, 0.1, -4.6)]);
  const nerve = new THREE.Mesh(new THREE.TubeGeometry(nerveCurve, 40, 0.105, 20), new THREE.MeshPhysicalMaterial({ color: 0xe0c78c, roughness: 0.5, clearcoat: 0.3 })); G.add(nerve);

  // nerve fibers: over the front of the retina and down the hole, or behind it
  const r = rng(11), dirs = [];
  while (dirs.length < (bare ? 4 : 230)) { const a = -0.02 + 1.5 * Math.pow(r(), 0.8), b = (r() - 0.5) * 2.1; const d = dirAt(a, b); if (d.angleTo(disc) > 0.16 && d.x < -0.012) dirs.push(d); }
  const arc = (d, rad, n = 18) => { const pts = [], w = d.angleTo(disc), s = Math.sin(w); for (let i = 0; i <= n; i++) { const k = i / n; pts.push(d.clone().multiplyScalar(Math.sin((1 - k) * w) / s).add(disc.clone().multiplyScalar(Math.sin(k * w) / s)).multiplyScalar(rad)); } return pts; };
  const fibers = [0, 1].map((side) => {
    const pos = [], along = [], seed = [], idx = [];
    dirs.forEach((d, j) => {
      // each one wanders a little, crowds to the rim of the nerve and turns down into it
      const rim = d.clone().addScaledVector(disc, -d.dot(disc)).normalize(), lo = (0.045 + 0.05 * ((j * 0.618) % 1));
      const raw = arc(d, side ? 0.955 + (j % 5) * 0.009 : 0.884 - (j % 5) * 0.005), n = raw.length, pts = [];
      raw.forEach((q, i) => { const k = i / (n - 1), off = Math.sin(k * 7 + j * 2.4) * 0.022 * Math.sin(k * Math.PI), w = q.clone().cross(rim).normalize(); if (q.angleTo(disc) > lo + 0.03) pts.push(q.clone().addScaledVector(w, off)); });
      if (pts.length < 3) return;
      if (side) pts.unshift(d.clone().multiplyScalar(0.9));
      for (const [e, dep] of [[1, side ? 0.985 : 0.9], [0.8, side ? 1.06 : 0.97], [0.65, 1.14]]) pts.push(disc.clone().multiplyScalar(dep).addScaledVector(rim, lo * e));
      const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 34, 0.0034 + 0.0022 * ((j * 0.37) % 1), 5), base = pos.length / 3;
      const p = g.attributes.position, ii = g.index;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); along.push(Math.floor(i / 6) / 34); seed.push((j * 0.618) % 1); }
      for (let i = 0; i < ii.count; i++) idx.push(base + ii.getX(i));
      g.dispose();
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1)); g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uGlow: { value: new THREE.Color(side ? ctx.accent : '#ffe0a0') } },
      vertexShader: `attribute float along, seed; varying float vA, vS; varying vec3 vN; void main() { vA = along; vS = seed; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT, uA; uniform vec3 uGlow; varying float vA, vS; varying vec3 vN; void main() { float l = 0.45 + 0.55 * max(0.0, dot(normalize(vN), normalize(vec3(0.3, 0.6, 0.7)))); float x = fract(uT * 0.45 + vS) * 1.5 - vA; float p = exp(-x * x * 160.0); vec3 c = vec3(0.86, 0.72, 0.42) * l + uGlow * p * 1.3; gl_FragColor = vec4(c, uA * (0.72 + 0.28 * p)); }`,
    }));
    G.add(m); return m;
  });
  // the hole itself: a pale pit with nothing in it that can catch light
  const pit = new THREE.Group(); G.add(pit);
  {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), disc.clone().negate());
    const t = tex(128, 128, (g) => { const a = g.createRadialGradient(64, 64, 4, 64, 64, 62); a.addColorStop(0, '#1a0d08'); a.addColorStop(0.4, '#5a3a22'); a.addColorStop(0.62, '#e8c98e'); a.addColorStop(0.9, '#d9a86c'); a.addColorStop(1, 'rgba(180,81,47,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.135, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    m.quaternion.copy(q); m.position.copy(disc).multiplyScalar(0.893); pit.add(m);
  }
  // receptors around it: one instanced bed. light(dir, width) makes the ones under the picture glow.
  const N = bare ? 1 : 2600, rec = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0085, 0.045, 3, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), N);
  const spots = [], o = new THREE.Object3D(), ax = V(0.3, 1, 0.1).cross(disc).normalize(), ay = disc.clone().cross(ax);
  for (let i = 0; i < N; i++) { const a = i * 2.399963, w = 0.43 * Math.sqrt((i + 0.5) / N); spots.push({ u: Math.cos(a) * w, v: Math.sin(a) * w, w, d: disc.clone().multiplyScalar(Math.cos(w)).add(ax.clone().multiplyScalar(Math.sin(w) * Math.cos(a))).add(ay.clone().multiplyScalar(Math.sin(w) * Math.sin(a))) }); }
  for (let i = 0; i < N; i++) { rec.setColorAt(i, new THREE.Color(0xd08a78)); }
  G.add(rec); rec.frustumCulled = false;
  const col = new THREE.Color(), c0 = new THREE.Color(0xb9796c), c1 = new THREE.Color(0xffd98a), yUp = V(0, 1, 0);
  let placed = -1;
  const receptors = (side, lit, grow) => {
    const stamp = side + ':' + grow.toFixed(3), move = stamp !== placed;
    for (let i = 0; i < N; i++) {
      const s = spots[i];
      if (move) {
        const k = side || s.w > 0.128 ? grow : 0;
        o.position.copy(s.d).multiplyScalar(side ? 0.872 : 0.905); o.quaternion.setFromUnitVectors(yUp, s.d); o.scale.setScalar(Math.max(0.0001, k * (s.w > 0.36 ? 1 - (s.w - 0.36) / 0.07 : 1))); o.updateMatrix(); rec.setMatrixAt(i, o.matrix);
      }
      const x = lit ? Math.max(0, lit(s.u, s.v)) : 0;
      col.copy(c0).multiplyScalar(0.75 + 0.25 * ((i * 0.618) % 1)).lerp(c1, x); if (x > 0.3) col.multiplyScalar(1 + x * 0.9); rec.setColorAt(i, col);
    }
    if (move) rec.instanceMatrix.needsUpdate = true;
    rec.instanceColor.needsUpdate = true; placed = stamp;
  };
  G.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
  return { group: G, disc, dirAt, outer, retina, retinaMat, cornea, iris, lens, lensMat, setLens, muscle, mm, fibers, pit, rec, receptors, nerve, lerp };
}

// The head around it, scaled so that the opened eye has radius 1 at the origin.
export async function headStage(ctx, { fov = 30 } = {}) {
  const s3 = await ctx.three({ fov, near: 0.03, far: 400 });
  if (!s3) return null;
  const { THREE, scene } = s3;
  const body = await ctx.body(s3, {
    show: { eyes: { keep: (x) => x < 0 }, 'brain.cortex': { keep: (x) => x < 0.012, color: 0xb98d88 } },
    ghost: { skin: { keep: (x, y) => y > 1.42, gain: 0.85, base: 0.1, color: 0xd9b7a4 }, skull: { gain: 0.2, base: 0.01 } },
  });
  if (!body) return null;
  body.group.scale.setScalar(1 / R); body.group.position.set(-EYE[0] / R, -EYE[1] / R, -EYE[2] / R);
  const globe = makeGlobe(THREE, ctx);
  scene.add(globe.group);
  const fade = (k) => { for (const key in body.mesh) { const u = body.mesh[key].material.uniforms; if (u) { const g0 = key.startsWith('skin') ? 0.85 : 0.2, b0 = key.startsWith('skin') ? 0.1 : 0.015; u.uGain.value = g0 * k; u.uBase.value = b0 * k; body.mesh[key].visible = k > 0.01; } } };
  return { s3, THREE, body, globe, fade };
}

/* ================= no blind spot ================= */
export async function blindSpot(ctx) {
  const { smooth, lerp, clamp, TAU } = ctx.kit;
  const st = ctx.story([{ label: 'Look', s: 3.6 }, { label: 'Eye', s: 3 }, { label: 'Retina', s: 4.6, turn: true }, { label: 'Seen', s: 4.2 }], { hold: 0.8, still: 9.4 });
  const stage = await headStage(ctx);
  const [sky, eagle] = await Promise.all([ctx.image('eyes/sky.jpg'), ctx.image('eyes/eagle.webp')]);
  if (!stage || ctx.dead) return null;
  const { s3, THREE, globe, fade } = stage, d = globe.disc;
  const cam = ctx.cam3(s3.camera, [
    { at: 2.9, pos: [13, 3, 25], look: [-1.6, 0.6, -2] },
    { at: 4.6, pos: [5.6, 1.4, 7], look: [-0.4, 0, -0.4] },
    { at: 6.4, pos: [3.6, 0.9, 1.6], look: [-0.3, 0, -0.3] },
    { at: 8.2, pos: [0.42, 0.26, 0.12], look: [d.x, d.y, d.z] },
    { at: 11, pos: [0.3, 0.16, 0.0], look: [d.x, d.y, d.z] },
    { at: 12.4, pos: [0.55, 0.1, 0.5], look: [d.x, d.y, d.z] },
  ], { yaw: [-0.5, 2.4], low: -0.5 });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), new THREE.MeshBasicMaterial({ color: SUN, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  s3.scene.add(beam);
  const glow = new THREE.PointLight(SUN, 0, 2.2, 1.5); s3.scene.add(glow);
  const from = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  ctx.loop(() => s3.sides((i, a) => {
    const t = st.t;
    cam.apply(t, a);
    fade(1 - st.span(4.4, 6.3));
    globe.fibers.forEach((f, k) => { f.visible = k === i; f.material.uniforms.uT.value = t; f.renderOrder = k ? -1 : 0; });
    globe.pit.visible = !i;
    globe.retinaMat.opacity = i ? 1 - 0.55 * st.span(6, 7.6) : 1; globe.retinaMat.depthWrite = !i;
    globe.outer.visible = !i || t < 6.4;
    globe.cornea.material.opacity = 0.16 * (1 - st.span(6.2, 7.4)); globe.lensMat.opacity = 0.3 * (1 - 0.75 * st.span(6.4, 7.6));
    // the bird's picture slides over the retina, across the place where the nerve leaves
    const g = st.span(6.6, 8), x = lerp(0.34, -0.36, clamp((t - 8.2) / 3)), on = st.span(7.9, 8.6);
    const wing = 0.5 + 0.5 * Math.sin(t * 7);
    globe.receptors(i, (u, v) => { const du = u - x, w = Math.abs(v) / 0.16, s = 0.03 + 0.05 * Math.max(0, 1 - w); return on * smooth(1, 0.35, Math.abs(du + w * w * 0.04 * (0.4 + wing)) / s) * smooth(1.05, 0.85, w); }, g);
    const w = Math.abs(x);
    to.copy(d).multiplyScalar(0.87); dir.set(0, 0, 0).crossVectors(new THREE.Vector3(0.3, 1, 0.1), d).normalize(); to.addScaledVector(dir, x * 0.9);
    from.set(0, 0, 0.5);
    const len = from.distanceTo(to); dir.copy(from).sub(to).normalize();
    beam.position.copy(to).addScaledVector(dir, len / 2); beam.quaternion.setFromUnitVectors(up, dir.clone().negate()); beam.scale.set(0.1, len, 0.1);
    beam.material.opacity = 0.13 * on; glow.position.copy(to).multiplyScalar(0.8); glow.intensity = on * (i || w > 0.13 ? 0.9 : 0.12);
  }));

  // what is seen: at the start (the puzzle) and at the end (the answer), opening from and closing into the eye
  const photo = (g, w, h) => { if (!sky) return; const s = Math.max(w / sky.naturalWidth, h / sky.naturalHeight) * 1.05, W = sky.naturalWidth * s, H = sky.naturalHeight * s; g.drawImage(sky, (w - W) / 2, (h - H) * 0.6, W, H); };
  ctx.canvas2d((g, v) => {
    const t = st.t, k = Math.max(1 - st.span(2.6, 4, ctx.kit.ease.in), st.span(11, 12.3));
    if (k <= 0.001) return;
    const cx = v.w * 0.5, cy = v.h * 0.5, far = Math.hypot(v.w, v.h) * 0.56;
    g.save();
    const r = far * k;
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
    photo(g, v.w, v.h);
    const q = t < 5 ? clamp((t + 0.5) / 3.5) : clamp((t - 11.6) / 4.2), bw = Math.min(v.w * 0.42, v.h * 0.5), hx = v.w * 0.42, hy = v.h * 0.44, hr = bw * 0.62;
    if (eagle) {
      const x = lerp(v.w + bw * 0.2, -bw * 0.55, q), y = hy + Math.sin(q * 5) * v.h * 0.025, bh = bw * eagle.naturalHeight / eagle.naturalWidth, flap = 1 + 0.05 * Math.sin(t * 3.4);
      g.save(); g.translate(x, y); g.rotate(-0.04 + 0.05 * Math.sin(q * 6)); g.scale(1, flap); g.drawImage(eagle, -bw / 2, -bh / 2, bw, bh); g.restore();
    }
    if (!v.perfect && sky) {                 // the hole: the sky drawn over again, softly, because no receptor reports the bird
      const el = ctx.layer('hole', `${v.w}x${v.h}`, v.w, v.h, v.dpr, (lg) => {
        photo(lg, v.w, v.h); lg.globalCompositeOperation = 'destination-in';
        const gr = lg.createRadialGradient(hx, hy, hr * 0.8, hx, hy, hr); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lg.fillStyle = gr; lg.fillRect(0, 0, v.w, v.h);
      });
      g.drawImage(el, 0, 0, v.w, v.h);
      const ring = g.createRadialGradient(hx, hy, hr * 0.7, hx, hy, hr * 1.1); ring.addColorStop(0, 'rgba(6,12,30,.16)'); ring.addColorStop(0.75, 'rgba(6,12,30,.3)'); ring.addColorStop(1, 'rgba(6,12,30,0)');
      g.fillStyle = ring; g.beginPath(); g.arc(hx, hy, hr * 1.1, 0, TAU); g.fill();
    }
    const vg = g.createRadialGradient(cx, cy, r * 0.55, cx, cy, r); vg.addColorStop(0, 'rgba(4,6,12,0)'); vg.addColorStop(1, 'rgba(4,6,12,.75)');
    g.fillStyle = vg; g.fillRect(0, 0, v.w, v.h);
    g.restore();
  });
  return null;
}

/* ================= flexible lens ================= */
export function flexLens(READ) {
  return async (ctx) => {
    const { lerp, clamp, rng, TAU, font } = ctx.kit;
    const st = ctx.story([{ label: 'Years', s: 3.2 }, { label: 'Near', s: 3 }, { label: 'Focus', s: 4, turn: true }, { label: 'Read', s: 4 }], { hold: 0.8, still: 9.2 });
    const words = READ.split(' '), lines = [words.slice(0, 3).join(' '), words.slice(3, 5).join(' '), words.slice(5).join(' ')];
    // a worn paper page with Tim's line printed on it
    const paint = (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#f4ecdb'); bg.addColorStop(1, '#ddcfb4'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const r = rng(4); for (let i = 0; i < w * h / 400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,250,235'},${0.03 + 0.05 * r()})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
      g.fillStyle = '#2a241d'; g.textAlign = 'left'; g.textBaseline = 'middle';
      let s = w * 0.115; g.font = font(s, 600);
      const mw = Math.max(...lines.map((l) => g.measureText(l).width)); s *= Math.min(1.35, w * 0.8 / mw); g.font = font(s, 600);
      const n = Math.ceil(h / (s * 1.75)) + 2, y0 = h / 2 - s * 1.75;
      for (let i = -n; i < n; i++) { const li = ((i % 3) + 3) % 3, y = y0 + i * s * 1.75 + Math.floor(i / 3) * s * 0.5; if (y > -s && y < h + s) g.fillText(lines[li], w * 0.1, y); }
    };
    const stage = await headStage(ctx, { fov: 28 });
    if (!stage || ctx.dead) return null;
    const { s3, THREE, globe, fade } = stage;
    const pc = document.createElement('canvas'); pc.width = 320; pc.height = 440; paint(pc.getContext('2d'), 320, 440);
    const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
    const pageG = new THREE.PlaneGeometry(5.2, 7.2, 14, 1); { const p = pageG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * p.getX(i) * p.getX(i)); pageG.computeVertexNormals(); }
    const page = new THREE.Mesh(pageG, new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: ptex, emissiveIntensity: 0.12 })); page.rotation.y = Math.PI; s3.scene.add(page);
    globe.rec.visible = false; globe.fibers[1].visible = false; globe.pit.visible = true;
    const mk = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshBasicMaterial({ color: SUN, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.renderOrder = 25; s3.scene.add(m); return m; };
    const cones = [mk(), mk(), mk()];
    const cone = (m, z0, r0, z1, r1) => {                       // a light cone along the line of sight
      const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const top = i < 49, a = ((i % 49) / 48) * TAU, r = top ? r1 : r0; p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, top ? z1 : z0); } p.needsUpdate = true;
    };
    const spot = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); spot.renderOrder = 26; s3.scene.add(spot);
    const cam = ctx.cam3(s3.camera, [
      { at: 1.2, pos: [11, 2.2, 13], look: [-0.8, 0.2, 0.4] },
      { at: 3.4, pos: [8, 1.5, 6], look: [0, 0, 0.1] },
      { at: 4.6, pos: [11, 1.2, 6], look: [0, 0, 2.2] },
      { at: 6.6, pos: [4.6, 0.5, 1.3], look: [0, 0, 0.02] },
      { at: 9.4, pos: [4.1, 0.35, 0.5], look: [0, 0, -0.12] },
      { at: 11.2, pos: [4.1, 0.35, 0.9], look: [0, 0, 0.1] },
    ], { yaw: [-1.1, 2], low: -0.5 });
    const young = new THREE.Color(0xcfe6ff), old = new THREE.Color(0xd9a648), c = new THREE.Color();
    const at = (i) => {
      const t = st.t, age = i ? 0 : st.span(0.2, 3), near = st.span(3, 5.8);
      const need = near, pull = st.span(5.4, 7.6) * (0.96 + 0.04 * Math.sin(t * 9)), got = i ? pull : pull * 0.12;
      return { t, age, near, pull, got, miss: Math.max(0, need - got - (i ? 0 : 0)) };
    };
    ctx.loop(() => s3.sides((i, a) => {
      const q = at(i);
      cam.apply(q.t, a); fade(1 - 0.9 * st.span(4.8, 6.4));
      globe.fibers[0].material.uniforms.uT.value = q.t; globe.fibers[0].visible = true;
      globe.setLens(0.08 + 0.92 * q.got, q.pull);
      c.copy(young).lerp(old, q.age); globe.lensMat.color.copy(c); globe.lensMat.opacity = 0.3 + 0.45 * q.age; globe.lensMat.emissive.setHex(0x0c1c2c).lerp(new THREE.Color(0x5a3a08), q.age);
      globe.mm.emissiveIntensity = 0.3 + 1.6 * q.pull;
      const z = lerp(26, 4.3, q.near); page.position.set(0, 0, z);
      const half = 0.19, zl = 0.62, zr = -0.9, zf = zr - 1.15 * q.miss * q.near, rr = half * (zr - zf) / (zl - zf), on = st.span(3.6, 5.4);
      cone(cones[0], zl, half, z, 0.01); cone(cones[1], zr, rr, zl, half); cone(cones[2], zf, 0.002, zr, rr);
      cones[0].material.opacity = 0.2 * on; cones[1].material.opacity = 0.34 * on; cones[2].material.opacity = 0.16 * on;
      spot.position.set(0, 0, zr + 0.02); spot.scale.set(Math.max(0.03, rr), Math.max(0.03, rr), 0.018); spot.material.opacity = on * clamp(0.95 - rr * 2.6, 0.35, 1);
      globe.retinaMat.opacity = 1;
    }));
    // what this eye reads, opening out of the pupil
    ctx.canvas2d((g, v) => {
      const open = 1 - st.span(1.1, 2.6, ctx.kit.ease.in), k = Math.max(open, st.span(10.2, 11.8));
      if (k <= 0.001) return;
      const el = ctx.layer('page' + v.i, `${v.w}x${v.h}`, v.w, v.h, 1, (lg) => {
        paint(lg, v.w, v.h);
        if (!v.perfect) {                     // out of focus: the page averaged over the light's smear
          const src = document.createElement('canvas'); src.width = v.w; src.height = v.h; paint(src.getContext('2d'), v.w, v.h);
          const n = 40, rad = Math.min(v.w, v.h) * 0.024;
          lg.clearRect(0, 0, v.w, v.h);
          for (let j = 0; j < n; j++) { const a = j * 2.39996, r = rad * Math.sqrt((j + 0.5) / n); lg.globalAlpha = 1 / (j + 1); lg.drawImage(src, Math.cos(a) * r, Math.sin(a) * r); }
          src.width = 0;
        }
      });
      const cx = v.w / 2, cy = v.h / 2, r = Math.hypot(v.w, v.h) * 0.54 * k, z = open > 0 ? 1.04 + 0.05 * st.t : 1.16 - 0.1 * st.span(10.2, 14.2);
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
      g.translate(cx, cy); g.rotate(-0.03); g.scale(z, z); g.imageSmoothingQuality = 'high'; const aged = v.perfect || open <= 0 ? 1 : st.span(0.1, 1.2); if (aged < 1) g.drawImage(ctx.layer('page1', `${v.w}x${v.h}`, v.w, v.h, 1, (lg) => paint(lg, v.w, v.h)), -cx, -cy, v.w, v.h);
      g.globalAlpha = aged; g.drawImage(el, -cx, -cy, v.w, v.h); g.globalAlpha = 1; g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      g.translate(v.i && ctx.split ? v.w : 0, 0);
      const vg = g.createRadialGradient(cx * 0.8, cy * 0.7, r * 0.2, cx, cy, r); vg.addColorStop(0, 'rgba(255,220,160,.10)'); vg.addColorStop(0.6, 'rgba(30,18,6,.22)'); vg.addColorStop(1, 'rgba(8,4,0,.85)');
      g.fillStyle = vg; g.fillRect(0, 0, v.w, v.h); g.restore();
    });
    return null;
  };
}

// A cone of light between two discs: set(from, radius, to, radius, opacity).
export function lightCone(THREE, color) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mesh.renderOrder = 25; mesh.frustumCulled = false;
  return { mesh, set(a, r0, b, r1, op) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const top = i < 49, an = ((i % 49) / 48) * Math.PI * 2, r = top ? r1 : r0, c = top ? b : a; p.setXYZ(i, c[0] + Math.cos(an) * r, c[1] + Math.sin(an) * r, c[2]); } p.needsUpdate = true; mesh.material.opacity = op; mesh.visible = op > 0.005; } };
}
