// Lungs: the section's one change, "One-way bird lungs." (docs/sections-plan.md is the contract.)
//
// Original: air goes in and out the same way (tidal), so each breath meets used air and only partly renews it.
// Perfect: bird-style. Air sacs work as bellows and push air through a rigid lung in one direction on the
// breath in and on the breath out. How the flow runs is from the sources listed in docs/visual-sources.md;
// no wording or number here is outside Tim's notes. Everything is computed from the story's time.

const FRESH = '#78e8ff', STALE = '#8f5a9c';

export const demos = [{
  id: 'one-way',
  title: 'One-way bird lungs.',
  caption: { perfect: 'Oxygen and blood delivery must scale too.' },
  borrowed: ['Birds'],
  labels: ['In', 'Out', 'Blood', 'Run', 'Fresh air', 'Used air'],
  mount,
}];

async function mount(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, rng, TAU } = kit;
  const st = ctx.story([{ label: 'In', s: 3.2 }, { label: 'Out', s: 3.2 }, { label: 'Blood', s: 4.4, turn: true }, { label: 'Run', s: 5 }], { hold: 0.4, still: 4.4 });
  const key = ctx.legend([{ color: FRESH, label: 'Fresh air' }, { color: STALE, label: 'Used air' }]);
  const vista = await ctx.image('eyes/vista.jpg');
  if (ctx.dead) return null;
  // how far the runner has come (the Original slows as it tires) and how it moves
  const runner = (i, t) => { const u = Math.max(0, t - 10.2), tire = i ? 0 : smooth(1.4, 5, u), dist = i ? u : u - 0.085 * Math.pow(Math.max(0, u - 1.2), 2); return { u, tire, phase: dist * 8.6, dist }; };

  ctx.canvas2d((g, v) => {                 // behind everything: the dark of the chest, then the open country of the run
    const t = st.t, run = st.span(10, 10.6); key.el.style.visibility = t > 9.6 ? 'hidden' : '';
    const bg = g.createRadialGradient(v.w / 2, v.h * 0.4, 10, v.w / 2, v.h * 0.5, Math.max(v.w, v.h) * 0.75); bg.addColorStop(0, '#2a1c22'); bg.addColorStop(0.6, '#140f16'); bg.addColorStop(1, '#08070b'); g.fillStyle = bg; g.fillRect(0, 0, v.w, v.h);
    if (run <= 0 || !vista) return;
    const r = runner(v.i, t), s = Math.max(v.h / vista.naturalHeight, v.w / vista.naturalWidth) * 1.18, W = vista.naturalWidth * s, H = vista.naturalHeight * s, x = -(W - v.w) * clamp(0.12 + r.dist * 0.09);
    g.drawImage(vista, x, v.h - H * 0.94, W, H);
    const k = r.tire; g.fillStyle = `rgba(20,16,40,${0.42 * k})`; g.fillRect(0, 0, v.w, v.h);
    const sun = g.createRadialGradient(v.w * 0.7, v.h * 0.1, 0, v.w * 0.7, v.h * 0.1, v.h); sun.addColorStop(0, `rgba(255,220,160,${0.34 * (1 - k)})`); sun.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = sun; g.fillRect(0, 0, v.w, v.h);
  });

  const s3 = await ctx.three({ fov: 28, near: 0.05, far: 40 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const body = await ctx.body(s3, {
    show: { 'lungs.airways': { color: 0xe8c9b4, rough: 0.4, coat: 0.4 }, 'organs.heart': { color: 0x9c2f36, rough: 0.35, coat: 0.7 }, spine: { color: 0x8f8374, keep: (x, y) => y > 0.95 && y < 1.5 } },
    ghost: { skin: { keep: (x, y) => y > 0.9 && y < 1.72, gain: 0.55, base: 0.03, color: 0xd9b7a4 }, ribs: { gain: 0.6, base: 0.03, color: 0xe8dccb }, 'lungs.lobes': { gain: 0.8, base: 0.13, power: 1.5, color: 0xe08a8a } },
  });
  const whole = body && await ctx.body(s3, { show: { skin: { color: 0xb98468, rough: 0.55, coat: 0.2 }, eyes: {} }, lights: false });
  if (!whole || ctx.dead) return null;

  // where things are, read off the model
  const pts = (k) => body.data[k] ? body.data[k].pos : new Float32Array(0);
  const keyOf = (n) => Object.keys(body.data).filter((k) => k === n || k.startsWith(n + '.'));
  const bounds = (n) => { const b = new THREE.Box3(), p = new THREE.Vector3(); for (const k of keyOf(n)) { const a = pts(k); for (let i = 0; i < a.length; i += 3) b.expandByPoint(p.set(a[i], a[i + 1], a[i + 2])); } return b; };
  const L = bounds('lungs.lobes'), W = bounds('lungs.airways'), c = L.getCenter(new THREE.Vector3()), sz = L.getSize(new THREE.Vector3());
  const V = (x, y, z) => new THREE.Vector3(x, y, z), p = V(0, 0, 0), q = V(0, 0, 0);
  const mouth = V(0, W.max.y + 0.1, W.max.z * 0.6 + 0.02), neck = V(0, W.max.y, (W.min.z + W.max.z) / 2 + 0.01), fork = V(0, c.y + sz.y * 0.16, c.z - 0.005);
  const r = rng(17);
  // ends of the airway tree: points of the real airway model, low and out to the sides
  const ends = []; { const a = keyOf('lungs.airways').flatMap((k) => Array.from(pts(k))); for (let n = 0; n < 6000 && ends.length < 150; n++) { const i = Math.floor(r() * (a.length / 3)) * 3; if (Math.abs(a[i]) > sz.x * 0.17 && a[i + 1] < c.y + sz.y * 0.36) ends.push(V(a[i], a[i + 1], a[i + 2])); } }
  while (ends.length < 150) { const s = r() < 0.5 ? -1 : 1; ends.push(V(c.x + s * sz.x * (0.18 + 0.2 * r()), c.y + sz.y * (r() - 0.6) * 0.6, c.z + sz.z * (r() - 0.5) * 0.5)); }
  const curve = (p) => new THREE.CatmullRomCurve3(p, false, 'centripetal');
  const tidal = ends.map((e) => { const s = Math.sign(e.x); return curve([mouth, neck, fork, V(s * sz.x * 0.16, fork.y - sz.y * 0.07, fork.z), e]); });
  // the bird plan: rear sacs below, front sacs above, and parallel tubes through a lung that stays still
  const sides = [-1, 1].map((s) => ({ s, rear: V(s * sz.x * 0.27, c.y - sz.y * 0.43, c.z + 0.01), front: V(s * sz.x * 0.2, c.y + sz.y * 0.47, c.z + sz.z * 0.12) }));
  const tubes = []; for (const S of sides) for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, k = i % 3 ? 1 : 0.35, x = S.s * sz.x * (0.265 + 0.095 * Math.cos(a) * k), z = c.z + sz.z * 0.21 * Math.sin(a) * k; tubes.push({ S, bot: V(x, c.y - sz.y * 0.25, z), top: V(S.s * sz.x * (0.22 + 0.06 * Math.cos(a) * k), c.y + sz.y * 0.27, z) }); }
  // living membrane: lit, thin in the middle and dense at the rim, with blood vessels branching over it
  const U2 = { uT: { value: 0 } };
  const membrane = (color, { body: bodyA = 0.2, rim = 0.75, vein = 1, ring = 0 } = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: new THREE.Vector4(bodyA, rim, vein, ring) }, uT: U2.uT },
    vertexShader: `varying vec3 vN, vV, vP; varying vec2 vUv; void main() { vP = position; vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vN, vV, vP; varying vec2 vUv; uniform vec3 uC; uniform vec4 uK; uniform float uT;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float veins(vec3 p, float w) { vec3 q = p + 0.35 * vec3(n(p * 2.1), n(p * 2.1 + 7.0), n(p * 2.1 + 13.0)); return smoothstep(w, w * 0.2, abs(n(q) - 0.5)); }
      void main() {
        vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.0) N = -N;
        float f = pow(1.0 - max(0.0, dot(N, V)), 2.2), l = 0.5 + 0.5 * dot(N, normalize(vec3(-0.4, 0.8, 0.5)));
        vec3 S = normalize(normalize(vec3(-0.35, 0.75, 0.6)) + V); float sp = pow(max(0.0, dot(N, S)), 60.0);
        float v = uK.z * max(veins(vP * 1.9 + 3.0, 0.035), 0.65 * veins(vP * 4.6, 0.04));
        float r = uK.w * smoothstep(0.55, 0.8, abs(fract(vUv.x * uK.w) - 0.5) * 2.0) * 0.06;
        vec3 c = uC * (0.32 + 0.75 * l) + vec3(1.0, 0.82, 0.72) * f * 0.75 + vec3(1.0) * sp * 0.8; c = mix(c, vec3(0.62, 0.06, 0.09) * (0.5 + 0.8 * l), clamp(v, 0.0, 0.85)); c += vec3(0.35, 0.3, 0.26) * r;
        gl_FragColor = vec4(c, clamp(uK.x + uK.y * f + 0.5 * v + sp * 0.7 + r * 0.3, 0.0, 0.96));
        #include <colorspace_fragment>
      }` });
  const bird = new THREE.Group(); scene.add(bird);
  const tubeMat = new THREE.MeshPhysicalMaterial({ color: 0xd46a64, transparent: true, opacity: 0.5, roughness: 0.4, clearcoat: 0.5, depthWrite: false });
  for (const t of tubes) bird.add(new THREE.Mesh(new THREE.TubeGeometry(curve([t.bot, t.bot.clone().lerp(t.top, 0.5), t.top]), 20, 0.0052, 10), tubeMat));
  // a duct whose width follows w(u): the real thing narrows, and opens like a trumpet where it meets a sac or the lung
  const duct = (pts, w, mat, seg = 44) => { const cv = curve(pts), g = new THREE.TubeGeometry(cv, seg, 1, 22), a = g.attributes.position, c0 = V(0, 0, 0); for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, c0); for (let j = 0; j <= 22; j++) { const k = i * 23 + j; p.set(a.getX(k), a.getY(k), a.getZ(k)).sub(c0).multiplyScalar(w(i / seg)).add(c0); a.setXYZ(k, p.x, p.y, p.z); } } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.renderOrder = 2; bird.add(m); };
  const wall = membrane(0xd9a08c, { body: 0.16, rim: 0.7, vein: 0, ring: 16 }), soft = membrane(0xd08a7c, { body: 0.14, rim: 0.65, vein: 0 });
  duct([mouth.clone().lerp(neck, 0.75), neck, neck.clone().lerp(fork, 0.5).add(V(0, 0, 0.003)), fork], (u) => 0.0125 - 0.0015 * u, wall);
  for (const S of sides) {
    const turn = V(S.s * sz.x * 0.13, c.y - sz.y * 0.1, c.z + 0.004), into = V(S.s * sz.x * 0.265, c.y - sz.y * 0.25, c.z), out = V(S.s * sz.x * 0.22, c.y + sz.y * 0.27, c.z);
    duct([fork, fork.clone().lerp(turn, 0.35).add(V(S.s * 0.008, 0, 0.004)), turn, turn.clone().lerp(S.rear, 0.5).add(V(S.s * -0.004, -0.004, 0.004)), S.rear], (u) => 0.0105 - 0.0045 * smooth(0, 0.6, u) + 0.005 * smooth(0.8, 1, u), wall, 60);
    duct([S.rear, S.rear.clone().lerp(into, 0.55).add(V(S.s * 0.004, 0, 0.006)), into], (u) => 0.012 + 0.032 * smooth(0.25, 1, u) * sz.x / 0.3, soft, 30);
    duct([out, out.clone().lerp(S.front, 0.5).add(V(S.s * 0.003, 0, 0.004)), S.front], (u) => 0.026 - 0.018 * smooth(0, 0.55, u) + 0.008 * smooth(0.8, 1, u), soft, 30);
    duct([S.front, S.front.clone().lerp(fork, 0.5).add(V(0, 0.006, 0.004)), fork], (u) => 0.014 - 0.0075 * smooth(0, 0.4, u) + 0.002 * u, wall, 36);
  }
  // the sacs: not balls but soft bags, lobed and a little different from each other
  const bag = (seed) => { const g = new THREE.SphereGeometry(1, 72, 48), a = g.attributes.position, nn = g.attributes.normal, f = (d) => 1 + 0.07 * Math.sin(d.x * 3.1 + seed) * Math.cos(d.y * 2.7 + seed * 2) + 0.045 * Math.sin(d.z * 5.2 + d.y * 4 + seed * 3) - 0.16 * Math.max(0, d.y) * Math.max(0, d.y), d = V(0, 0, 0), e1 = V(0, 0, 0), e2 = V(0, 0, 0), P0 = V(0, 0, 0), P1 = V(0, 0, 0), P2 = V(0, 0, 0); for (let i = 0; i < a.count; i++) { d.fromBufferAttribute(a, i).normalize(); e1.set(-d.y, d.x, 0.001).cross(d).normalize(); e2.crossVectors(d, e1); P0.copy(d).multiplyScalar(f(d)); P1.copy(d).addScaledVector(e1, 0.01).normalize(); P1.multiplyScalar(f(P1)).sub(P0); P2.copy(d).addScaledVector(e2, 0.01).normalize(); P2.multiplyScalar(f(P2)).sub(P0); P1.cross(P2).normalize(); if (P1.dot(d) < 0) P1.negate(); a.setXYZ(i, P0.x, P0.y, P0.z); nn.setXYZ(i, P1.x, P1.y, P1.z); } return g; };
  const sacs = sides.map((S, si) => [[S.rear, sz.x * 0.2, sz.y * 0.16, sz.z * 0.36, 1], [S.front, sz.x * 0.13, sz.y * 0.11, sz.z * 0.24, -1]].map(([at, x, yy, z, d], j) => { const m = new THREE.Mesh(bag(si * 1.7 + j * 2.3 + 0.6), membrane(0xd8927e, { body: 0.34, rim: 0.66, vein: 1 })); m.position.copy(at); m.userData = { s: [x, yy, z], p: at, d }; m.renderOrder = 3; bird.add(m); return m; }));

  // the air: glowing grains
  const N = 560, grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0034, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N), o = new THREE.Object3D(), col = new THREE.Color(), fresh = new THREE.Color(FRESH), stale = new THREE.Color(STALE);
  grains.frustumCulled = false; grains.renderOrder = 8; scene.add(grains);
  for (let i = 0; i < N; i++) grains.setColorAt(i, fresh);
  const gr = Array.from({ length: N }, (_, i) => ({ a: r(), b: r(), c: r() * TAU, d: r() * TAU, j: i }));
  const put = (i, pos, k, s) => { o.position.copy(pos); o.scale.setScalar(Math.max(0.0001, s)); o.updateMatrix(); grains.setMatrixAt(i, o.matrix); grains.setColorAt(i, col.copy(stale).lerp(fresh, clamp(k))); };
  const jit = (g, w, t) => p.add(q.set(Math.cos(g.c + t * 0.7) * w, Math.sin(g.d + t * 0.9) * w, Math.sin(g.c * 2 + t * 0.6) * w));
  const PER = 3.2;
  const air = (side, t) => {
    const ph = (t % (PER * 2)) / PER, inn = ph < 1, u = inn ? ph : ph - 1;   // 0..1 in, then 0..1 out
    for (const g of gr) {
      const i = g.j;
      if (!side) {
        const T = tidal[i % tidal.length];
        if (i < 250) {                                                      // this breath: in, mixed, and only part of it back out the same way
          const go = g.a < 0.62, x = inn ? smooth(0, 1, (u * 1.6 - g.b * 0.6)) : go ? 1 - smooth(0, 1, u * 1.5 - g.b * 0.5) : 1;
          T.getPoint(x, p); jit(g, lerp(0.004, 0.013, x * x), t); put(i, p, inn ? 1 - 0.45 * smooth(0.75, 1, x) * u : 0.5 - 0.5 * smooth(0, 0.5, u), x < 0.015 ? 0 : 1);
        } else { T.getPoint(1, p); jit(g, 0.017, t); put(i, p, 0.04 + 0.16 * (inn ? u : 1 - u) * g.a, 1); }   // what never left
      } else {
        const S = sides[i % 2], T = tubes[(i % 2) * 15 + Math.floor(g.b * 15)];
        if (i < 150) {                                                      // in: to the rear sacs. out: from them, up through the lung
          if (inn) { const x = smooth(0, 1, u * 1.6 - g.a * 0.6); if (x < 0.45) p.copy(mouth).lerp(x < 0.2 ? neck : fork, x < 0.2 ? x / 0.2 : (x - 0.2) / 0.25); else p.copy(fork).lerp(S.rear, (x - 0.45) / 0.55); if (x >= 0.2 && x < 0.45) p.copy(neck).lerp(fork, (x - 0.2) / 0.25); jit(g, lerp(0.004, 0.026, smooth(0.8, 1, x)), t); put(i, p, 1, x < 0.015 ? 0 : 1); }
          else { const x = clamp(u * 1.7 - g.a * 0.7); if (x < 0.25) p.copy(S.rear).lerp(T.bot, smooth(0, 1, x / 0.25)); else p.copy(T.bot).lerp(T.top, (x - 0.25) / 0.75); jit(g, lerp(0.024, 0.0025, smooth(0, 0.25, x)), t); put(i, p, 1 - 0.9 * smooth(0.3, 1, x), 1); }
        } else if (i < 420) {                                               // the lung itself: one direction, all the time
          const x = (g.a + t * 0.26) % 1; p.copy(T.bot).lerp(T.top, x); jit(g, 0.0024, t); put(i, p, 1 - 0.92 * x, smooth(0, 0.06, x) * smooth(1, 0.94, x) * 1.1);
        } else {                                                            // used air: to the front sacs, then out
          if (inn) { const x = smooth(0, 1, u * 1.6 - g.a * 0.6); p.copy(T.top).lerp(S.front, x); jit(g, 0.004 + 0.016 * x, t); } else { const x = smooth(0, 1, u * 1.6 - g.a * 0.6); if (x < 0.35) p.copy(S.front).lerp(fork, x / 0.35); else if (x < 0.7) p.copy(fork).lerp(neck, (x - 0.35) / 0.35); else p.copy(neck).lerp(mouth, (x - 0.7) / 0.3); jit(g, lerp(0.02, 0.004, smooth(0, 0.3, x)), t); }
          put(i, p, 0.04, inn || u * 1.6 - g.a * 0.6 < 0.98 ? 0.95 : 0);
        }
      }
    }
    grains.instanceMatrix.needsUpdate = true; grains.instanceColor.needsUpdate = true;
    return inn ? smooth(0, 1, u) : 1 - smooth(0, 1, u);
  };

  // the runner: the real body's skin, its legs and arms swung in the vertex shader
  const U = { uPh: { value: 0 }, uAmp: { value: 1 }, uLean: { value: 0 } };
  const bend = `
uniform float uPh, uAmp, uLean;
void turnX(inout vec3 p, inout vec3 n, float y, float z, float a) { float c = cos(a), s = sin(a); vec2 d = vec2(p.y - y, p.z - z); p.y = y + c * d.x - s * d.y; p.z = z + s * d.x + c * d.y; vec2 m = n.yz; n.y = c * m.x - s * m.y; n.z = s * m.x + c * m.y; }
void pose(inout vec3 p, inout vec3 n) {
  vec3 q = p; float s = q.x > 0.0 ? 1.0 : -1.0, ax = abs(q.x);
  float arm = smoothstep(0.165, 0.2, ax - 0.08 * smoothstep(1.2, 0.9, q.y) * 0.0) * smoothstep(1.5, 1.34, q.y) * smoothstep(0.55, 0.75, q.y + (ax - 0.2) * 1.2);
  float leg = (1.0 - arm) * smoothstep(0.98, 0.8, q.y) * smoothstep(0.0, 0.03, ax);
  float w = sin(uPh + (s > 0.0 ? 0.0 : 3.14159265)), k = sin(uPh + (s > 0.0 ? 0.0 : 3.14159265) + 1.9);
  turnX(p, n, 0.5, 0.0, leg * smoothstep(0.58, 0.42, q.y) * (0.75 - 0.6 * k) * uAmp);
  turnX(p, n, 0.92, 0.0, leg * (-0.62 * w - 0.12) * uAmp);
  turnX(p, n, 1.1, 0.0, arm * smoothstep(1.16, 1.04, q.y) * -1.15 * uAmp);
  turnX(p, n, 1.4, 0.0, arm * 0.6 * w * uAmp);
  turnX(p, n, 0.95, 0.0, smoothstep(0.85, 1.15, q.y) * uLean);
  p.y += 0.022 * sin(uPh * 2.0) * uAmp;
}`;
  for (const k in whole.mesh) { const m = whole.mesh[k]; m.frustumCulled = false; m.material.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + bend).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 posed = position; pose(posed, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = posed;'); }; }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 40), new THREE.MeshBasicMaterial({ color: 0x0a1206, transparent: true, opacity: 0.45, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.scale.y = 0.6; shadow.position.y = 0.0; scene.add(shadow);

  const y = c.y, cam = ctx.cam3(camera, [
    { at: 0, pos: [0.36, y + 0.16, 1.5], look: [0, y + 0.07, 0.02] },
    { at: 2.4, pos: [0.12, y + 0.05, 0.98], look: [0, y + 0.015, 0.02] },
    { at: 6, pos: [0.02, y + 0.02, 0.86], look: [0, y, 0.02] },
    { at: 7.8, pos: [-sz.x * 0.25, y - 0.03, 0.2], look: [-sz.x * 0.26, y - 0.04, 0] },
  ], { yaw: 0.9 });
  const runCam = ctx.cam3(camera, [{ at: 10, pos: [2.0, 1.2, 1.7], look: [0, 1.12, 0.1] }, { at: 12.6, pos: [3.2, 1.15, 2.4], look: [0, 0.92, 0.1] }, { at: 15.8, pos: [3.5, 1.1, 1.7], look: [0, 0.9, 0.1] }], { yaw: 0.6 });
  const lobes = Object.keys(body.mesh).filter((k) => k.startsWith('lungs.lobes')).map((k) => body.mesh[k]);
  const airways = Object.keys(body.mesh).filter((k) => k.startsWith('lungs.airways')).map((k) => body.mesh[k]);
  const heart = Object.keys(body.mesh).filter((k) => k.includes('heart')).map((k) => body.mesh[k]);
  ctx.loop(() => s3.sides((i, a) => {
    const t = st.t, run = t > 9.4;
    body.group.visible = grains.visible = !run; bird.visible = !run && !!i; whole.group.visible = shadow.visible = run;
    if (run) {
      const R = runner(i, t); U.uPh.value = R.phase; U.uAmp.value = lerp(1, 0.5, R.tire); U.uLean.value = 0.1 + 0.42 * R.tire;
      for (const k in whole.mesh) if (k.startsWith('skin')) whole.mesh[k].material.color.setHex(0xb98468).lerp(col.setHex(i ? 0xc98c6c : 0x8a6a72), i ? 0.4 : R.tire);
      runCam.apply(t, a); return;
    }
    cam.apply(t, a);
    const vol = air(i, t), g = 0.9 + 0.1 * vol;
    for (const m of lobes) { const k = i ? 0.97 : 0.955 + 0.06 * vol; m.scale.setScalar(k); m.position.set(c.x * (1 - k), (c.y + sz.y * 0.3) * (1 - k), c.z * (1 - k)); m.material.uniforms.uBase.value = i ? 0.05 : 0.15; m.material.uniforms.uGain.value = i ? 0.4 : 0.8; }
    for (const m of airways) { m.visible = !i; m.material.transparent = true; m.material.opacity = 0.42; m.material.depthWrite = false; }
    const b = 1 + 0.035 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 6); for (const m of heart) { m.scale.setScalar(b); m.position.set(0, c.y * (1 - b), c.z * (1 - b)); }
    U2.uT.value = t; sacs.forEach((s) => s.forEach((m) => { const k = lerp(0.6, 1.14, vol), [x, yy, z] = m.userData.s; m.scale.set(x * k * g, yy * lerp(0.74, 1.12, vol), z * k); m.position.copy(m.userData.p); m.position.y += m.userData.d * yy * (1 - lerp(0.74, 1.12, vol)); }));
  }));

  // the exchange surface: air above, one thin wall, blood below
  const cell = (g, x, yy, R, k, li, turn) => {
    const mix = (a, b) => a.map((v, j) => Math.round(lerp(v, b[j], k) * li)).join(','), c0 = mix([120, 34, 58], [255, 92, 70]), c1 = mix([70, 14, 38], [206, 24, 26]), c2 = mix([26, 4, 18], [92, 4, 10]);
    g.save(); g.translate(x, yy); g.rotate(turn); g.scale(1, 0.62 + 0.2 * Math.sin(turn * 3));
    const a = g.createRadialGradient(-R * 0.3, -R * 0.45, R * 0.1, 0, 0, R); a.addColorStop(0, `rgb(${c0})`); a.addColorStop(0.6, `rgb(${c1})`); a.addColorStop(1, `rgb(${c2})`); g.fillStyle = a; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    const d = g.createRadialGradient(R * 0.08, R * 0.1, 0, 0, 0, R * 0.62); d.addColorStop(0, `rgba(${c2},.75)`); d.addColorStop(1, `rgba(${c2},0)`); g.fillStyle = d; g.beginPath(); g.arc(0, 0, R * 0.62, 0, TAU); g.fill();
    g.strokeStyle = `rgba(255,190,170,${0.3 * li})`; g.lineWidth = R * 0.06; g.beginPath(); g.arc(0, 0, R * 0.9, 3.5, 5.2); g.stroke(); g.restore();
  };
  const paintBed = (g, w, h) => {
    const rr = rng(31), a = g.createLinearGradient(0, 0, 0, h * 0.5); a.addColorStop(0, '#12202c'); a.addColorStop(1, '#2c3a44'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = rr() * w, yy = rr() * h * 0.36, R = h * (0.07 + 0.12 * rr()); const c1 = g.createRadialGradient(x - R * 0.3, yy - R * 0.3, R * 0.2, x, yy, R); c1.addColorStop(0, 'rgba(190,120,124,.16)'); c1.addColorStop(0.85, 'rgba(120,60,72,.14)'); c1.addColorStop(1, 'rgba(230,160,160,.2)'); g.fillStyle = c1; g.beginPath(); g.arc(x, yy, R, 0, TAU); g.fill(); }
    const b = g.createLinearGradient(0, h * 0.5, 0, h); b.addColorStop(0, '#7a2a34'); b.addColorStop(0.25, '#4a1020'); b.addColorStop(0.8, '#2a0814'); b.addColorStop(1, '#10040a'); g.fillStyle = b; g.fillRect(0, h * 0.5, w, h);
  };
  const G = Array.from({ length: 64 }, () => [r(), r(), r(), r()]);
  ctx.canvas2d((g, v) => {
    const t = st.t, k = Math.min(st.span(6.6, 8), 1 - st.span(10, 11.2)); if (k <= 0.001) return;
    const w = v.w, h = v.h, cx = w / 2, cy = h / 2, R0 = Math.hypot(w, h) * 0.55 * k, mid = h * 0.47;
    g.save(); g.beginPath(); g.arc(cx, cy, R0, 0, TAU); g.clip();
    const z = 1.14 - 0.12 * st.span(6.6, 10); g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy);
    g.drawImage(ctx.layer('bed', w + 'x' + h, w, h, v.dpr, (lg) => paintBed(lg, w, h)), 0, 0, w, h);
    const wall = (x) => mid + Math.sin(x / w * 4 + 0.6) * h * 0.018 + Math.sin(t * 1.1 + x / w * 3) * h * 0.006;
    // the blood, reddening as it goes: far, dim rows first
    for (let row = 0; row < 3; row++) { const n = 8, R = h * (0.062 + 0.026 * row), sp = 0.085 + 0.02 * row; for (let i = 0; i < n; i++) { const x = ((i / n + t * sp + row * 0.17) % 1) * 1.3 - 0.15, red = smooth(0.12, 0.85, x) * (v.perfect ? 1 : 0.34); cell(g, x * w, wall(x * w) + h * (0.14 + 0.13 * row) + Math.sin(i * 2.4 + t) * h * 0.012, R, red, 0.5 + 0.25 * row, i * 1.7 + t * 0.35); } }
    // the wall between, thin and lit
    g.lineCap = 'round'; for (const [lw, c1] of [[h * 0.04, 'rgba(214,120,118,.5)'], [h * 0.024, 'rgba(240,170,160,.75)'], [h * 0.006, 'rgba(255,230,220,.8)']]) { g.strokeStyle = c1; g.lineWidth = lw; g.beginPath(); for (let x = -20; x <= w + 20; x += 12) g[x < 0 ? 'moveTo' : 'lineTo'](x, wall(x)); g.stroke(); }
    // the air: always new from one side (Perfect), or swaying back and forth, mostly used (Original)
    g.globalCompositeOperation = 'lighter';
    G.forEach((a, i) => {
      const sway = 0.07 * Math.sin(t * 1.9 + a[3]), x = v.perfect ? 1.15 - ((a[0] + t * 0.16) % 1) * 1.3 : a[0] * 1.1 - 0.05 + sway, yy = (0.05 + 0.36 * a[1] + 0.012 * Math.sin(t * 1.3 + i)) * h, fr = v.perfect ? 0.45 + 0.55 * smooth(-0.1, 1, x) : a[2] < 0.24 ? 0.8 : 0, c1 = fr > 0.3 ? '120,232,255' : '150,84,160', R = h * (0.012 + 0.012 * a[2]);
      const gg = g.createRadialGradient(x * w, yy, 0, x * w, yy, R * 2.6); gg.addColorStop(0, `rgba(${c1},${fr > 0.3 ? 0.95 * fr + 0.05 : 0.7})`); gg.addColorStop(0.3, `rgba(${c1},${0.45})`); gg.addColorStop(1, `rgba(${c1},0)`); g.fillStyle = gg; g.fillRect(x * w - R * 3, yy - R * 3, R * 6, R * 6);
    });
    // oxygen crossing the wall
    const M = v.perfect ? 22 : 5; for (let i = 0; i < M; i++) { const u = (t * 0.55 + i * 0.618) % 1, x = ((i * 0.381 + 0.07) % 1) * w + u * w * 0.04, yy = wall(x) + h * (-0.09 + 0.2 * u), al = Math.sin(u * Math.PI); const gg = g.createRadialGradient(x, yy, 0, x, yy, h * 0.024); gg.addColorStop(0, `rgba(150,240,255,${al})`); gg.addColorStop(1, 'rgba(120,232,255,0)'); g.fillStyle = gg; g.fillRect(x - h * 0.03, yy - h * 0.03, h * 0.06, h * 0.06); }
    g.globalCompositeOperation = 'source-over';
    const vg = g.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.hypot(w, h) * 0.56); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,2,8,.75)'); g.fillStyle = vg; g.fillRect(-w, -h, w * 3, h * 3);
    g.restore();
  });
  return null;
}
