// Knees: what its screens share. The left leg of the body model (assets/model/human.glb, BodyParts3D, CC BY 4.0)
// taken apart at the knee so it can bend; cartilage grown on the bones' own surfaces, the two menisci and the
// ligaments modelled in place (the model has none). Sources, numbers and what is drawn larger than life:
// docs/pelvis-knees-plan.md. Every picture is a function of the story time alone.

const Q = new URL(import.meta.url).search;
const R = await import('../pelvis/rig.js' + Q);
const { lathe } = await import('../limbs/kit.js' + Q);
const { M, bones, solid, ivory, glow } = R;
export { M, R, glow };
export const C = [0.0725, 0.4685, -0.0215], HIP = [0.0945, 0.888, -0.02];   // the knee's turning point, the hip
export const LIFT = 0.0032;                       // room for the cartilage between the bones
const LEFT = (o) => o.lo[0] > 0;

const LIT = `vec3 lit(vec3 base, vec3 n, vec3 v, float ao, float gloss) { vec3 L = normalize(vec3(-0.45, 0.62, 0.64)); float k = max(dot(n, L), 0.0);
  return base * (0.25 + 0.28 * (0.5 + 0.5 * n.y) + 0.7 * k) * ao + vec3(0.5, 0.66, 1.0) * pow(1.0 - abs(dot(n, v)), 2.4) * 0.18 + pow(max(dot(reflect(-L, n), v), 0.0), 34.0) * gloss; }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nz(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

/* ---------- cartilage ----------
   A skin on the joint faces of a bone. uWear 0..1: worn away from the place that carries the load; uBud 0..1:
   cells waking along the worn edge; uFill 0..1: filled with another tissue (the axolotl's joint). */
const CVS = `attribute vec3 nrm; attribute vec2 mk; uniform float uT, uWear; varying vec3 vN, vV, vP; varying vec2 vM; varying float vH;
${LIT}
void main() { vP = position; vM = mk; float w = clamp(uWear * 1.7 - (1.0 - mk.y) + (nz(position * 420.0) - 0.5) * 0.35 * step(0.001, uWear), 0.0, 1.0);
  vH = smoothstep(0.0, 0.5, mk.x) * (1.0 - w); vec3 p = position + nrm * (uT * vH - 0.0002);
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * nrm); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const CFS = `precision highp float; uniform float uBud, uTime, uHot; varying vec3 vN, vV, vP; varying vec2 vM; varying float vH;
${LIT}
void main() { if (vM.x < 0.12) discard; vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
  float raw = 1.0 - smoothstep(0.1, 0.45, vH / max(0.05, smoothstep(0.0, 0.5, vM.x)));
  vec3 bone = mix(vec3(0.86, 0.72, 0.56), vec3(0.78, 0.32, 0.24), smoothstep(0.35, 0.75, nz(vP * 900.0)) * 0.75);
  vec3 c = mix(vec3(0.72, 0.76, 0.77), bone, raw);
  c = mix(c, vec3(1.0, 0.3, 0.16), uHot * vM.y * 0.7 * (0.4 + 0.6 * raw));
  c = lit(c, n, v, 1.0, mix(0.26, 0.04, raw));
  float edge = smoothstep(0.02, 0.3, raw) * smoothstep(1.0, 0.55, raw) + raw * 0.5;
  vec3 q = vP * 1500.0; float cell = smoothstep(0.42, 0.15, length(fract(q) - 0.5 + 0.2 * (vec3(h3(floor(q))) - 0.5))) * step(0.45, h3(floor(q) + floor(uTime * 2.0 + h3(floor(q)) * 4.0)));
  c += vec3(0.35, 1.0, 0.75) * uBud * (cell * (0.35 + edge) + edge * 0.18) * smoothstep(0.05, 0.4, vM.y);
  gl_FragColor = vec4(c, 1.0); }`;
function cartilage(T, o, pivot, { mask, load, thick }) {
  const m = solid(T, o, null, pivot), N = m.geometry.attributes.normal.array, P = o.pos, n = P.length / 3, mk = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], k = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; mk[i * 2] = mask(p, k); mk[i * 2 + 1] = load(p); }
  // the edge of the covering is softened over the mesh, so it does not follow single triangles
  for (let pass = 0; pass < 3; pass++) {
    const sum = new Float32Array(n), cnt = new Float32Array(n);
    for (let i = 0; i < o.idx.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { sum[o.idx[i + a]] += mk[o.idx[i + b] * 2]; cnt[o.idx[i + a]]++; }
    for (let i = 0; i < n; i++) mk[i * 2] = sum[i] / Math.max(1, cnt[i]);
  }
  const idx = [];
  for (let i = 0; i < o.idx.length; i += 3) if (mk[o.idx[i] * 2] + mk[o.idx[i + 1] * 2] + mk[o.idx[i + 2] * 2] > 0.2) idx.push(o.idx[i], o.idx[i + 1], o.idx[i + 2]);
  m.geometry.setAttribute('nrm', m.geometry.attributes.normal); m.geometry.setAttribute('mk', new T.BufferAttribute(mk, 2)); m.geometry.setIndex(idx);
  m.material = new T.ShaderMaterial({ vertexShader: CVS, fragmentShader: CFS, uniforms: { uT: { value: thick }, uWear: { value: 0 }, uBud: { value: 0 }, uTime: { value: 0 }, uHot: { value: 0 } } });
  return m;
}

/* ---------- the menisci ----------
   Two wedges, each a C in plan: thick at the rim, sharp inside. vS.x = along the C in metres, vS.y = 0 inner .. 1 rim.
   uReach: how far in from the rim the vessels go; uNerve; uTear: a split along the inner part (0 shut). */
const MVS = `attribute vec2 sr; varying vec3 vN, vV, vP; varying vec2 vS; uniform float uTear;
void main() { vec3 p = position; vS = sr; float a = smoothstep(0.016, 0.004, abs(sr.x - 0.041)); p.y += uTear * a * 0.0013 * smoothstep(0.5, 0.3, sr.y);
  vP = p; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const MFS = `precision highp float; uniform float uReach, uNerve, uTear, uBlood, uTime, uHot, uAlpha; varying vec3 vN, vV, vP; varying vec2 vS;
${LIT}
float tree(vec2 s, float n, float seed) {          // lines that start at the rim and fork on the way in
  float d = 1.0 - s.y, best = 0.0;
  for (int k = 0; k < 2; k++) { float f = float(k); float x = s.x * n + seed + f * 0.5 + 0.22 * sin(d * 9.0 + seed * 3.0 + f * 2.0 + floor(s.x * n + seed + f * 0.5) * 2.4) * (0.3 + d);
    float c = abs(fract(x) - 0.5), spread = 0.16 * max(0.0, d - 0.25); c = min(abs(c - spread), c + 1.0 * step(0.25, d)); best = max(best, smoothstep(0.075, 0.03, c * (1.0 + d * 0.8))); }
  return best; }
void main() { vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n; float d = 1.0 - vS.y;
  float fib = 0.5 + 0.5 * sin(vS.y * 46.0 + 2.2 * sin(vS.x * 160.0) + 3.0 * nz(vP * 300.0));
  vec3 c = mix(vec3(0.83, 0.76, 0.66), vec3(0.93, 0.88, 0.8), fib);
  c = mix(c, vec3(0.86, 0.56, 0.48), 0.55 * smoothstep(uReach, uReach - 0.3, d));
  float t = tree(vS, 190.0, 0.3) * smoothstep(uReach + 0.02, uReach - 0.06, d);
  float run = 0.6 + 0.4 * sin(d * 24.0 - uTime * 6.0);
  c = mix(c, mix(vec3(0.62, 0.05, 0.07), vec3(1.0, 0.2, 0.16), run), t * 0.92);
  float nv = tree(vS + vec2(0.0031, 0.0), 120.0, 0.8) * smoothstep(uNerve + 0.02, uNerve - 0.08, d) * step(0.01, uNerve);
  float spark = smoothstep(0.2, 0.0, abs(fract(d * 1.2 + uTime * 0.7) - 0.5));
  c = mix(c, mix(vec3(0.95, 0.78, 0.2), vec3(1.0, 1.0, 0.7), spark), nv);
  float along = abs(vS.x - 0.041 - 0.001 * sin(vS.y * 30.0)), path = abs(vS.y - 0.36 - 0.05 * sin(vS.x * 260.0)) , len = smoothstep(0.0155, 0.011, along);
  float gap = len * smoothstep(0.075, 0.035, path), edge = len * smoothstep(0.17, 0.07, path);
  c = mix(c, vec3(0.75, 0.1, 0.1), edge * uBlood * 0.85);
  c = lit(c, n, v, 1.0, 0.16);
  c = mix(c, vec3(0.04, 0.015, 0.015), gap * smoothstep(0.0, 0.35, uTear));
  c += vec3(1.0, 0.35, 0.15) * uHot * edge * 0.45;
  gl_FragColor = vec4(c, uAlpha); }`;
function meniscus(T, { c, rx, rz, face, open, high, inner, y }) {
  const pos = [], sr = [], idx = [], N = 84, ring = [];
  for (let k = 0; k <= 10; k++) ring.push([k / 10, 1]);                        // the upper face, hollow like a dish
  for (let k = 1; k <= 8; k++) ring.push([1 + 0.07 * Math.sin(Math.PI * k / 8), 1 - 2 * k / 8]);   // the rim
  for (let k = 1; k <= 8; k++) ring.push([1 - k / 8, -1]);
  for (let j = 0; j <= N; j++) {
    const s = j / N, a = face + (open + (360 - 2 * open) * s) * Math.PI / 180, horn = Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, s))) * 3.2), wide = 0.5 + 0.5 * horn;
    for (const [r, side] of ring) {
      const q = 1 - (1 - inner) * wide * (1 - r), h = high * (0.55 + 0.45 * horn), top = Math.pow(Math.min(1, r), 1.35) * h + 0.0006;
      pos.push(c[0] + Math.cos(a) * rx * q, y(c[0] + Math.cos(a) * rx * q) + (side >= 1 ? top : side <= -1 ? 0 : (side + 1) / 2 * top), c[1] + Math.sin(a) * rz * q);
      sr.push(s * (rx + rz) / 2 * (360 - 2 * open) * Math.PI / 180, Math.min(1, r));
    }
  }
  const K = ring.length;
  for (let j = 0; j < N; j++) for (let k = 0; k < K - 1; k++) { const p = j * K + k, q = p + K; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('sr', new T.Float32BufferAttribute(sr, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: MVS, fragmentShader: MFS, side: T.DoubleSide, transparent: true, uniforms: { uReach: { value: 0.25 }, uNerve: { value: 0 }, uTear: { value: 0 }, uBlood: { value: 0 }, uTime: { value: 0 }, uHot: { value: 0 }, uAlpha: { value: 1 } } }));
  m.frustumCulled = false;
  return m;
}

/* ---------- the leg ---------- */
const soft = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const MEDIAL = [0.0535, -0.0165], LATERAL = [0.0935, -0.0145];
export async function knee(ctx, { foot = false, short = false } = {}) {
  const want = ['knees.bone', 'limbs.leg', ...(foot ? ['limbs.foot'] : [])];
  const S = await M.stage(ctx, want, { fov: 26 });
  if (!S) return null;
  const T = S.THREE, leg = new T.Group(), femur = new T.Group(), shin = new T.Group(), cap = new T.Group();
  for (const g of [femur, shin, cap]) g.position.set(...C);
  leg.add(femur, shin, cap); S.scene.add(leg);
  // the bones of the left leg, in the group each one moves with
  const part = {}, list = bones(S.body['knees.bone'], { fine: 2 }).filter(LEFT);
  for (const o of list) part[o.hi[1] > 0.53 ? 'femur' : o.lo[0] > 0.09 ? 'fibula' : o.lo[0] > 0.05 ? 'cap' : 'tibia'] = o;
  // the model's own shading is dark inside the joint, which here opens
  for (const o of list) o.ao = Float32Array.from(o.ao, (a) => 0.6 + 0.4 * a);
  const put = (g, o) => { const m = solid(T, o, ivory(T), C); m.position.set(0, 0, 0); m.userData.at = C; g.add(m); return m; };
  const mesh = { femur: put(femur, part.femur), tibia: put(shin, part.tibia), fibula: put(shin, part.fibula), cap: put(cap, part.cap) };
  for (const o of bones(S.body['limbs.leg'], { fine: true }).filter(LEFT)) {
    const up = o.hi[1] > 0.8, m = put(up ? femur : shin, o);
    if (up && short) R.cut(m, [0, 0.64 - C[1], 0], [0, 1, 0]);      // the rest of the thigh bone would hang in the background of a bent knee
  }
  if (foot) for (const o of bones(S.body['limbs.foot']).filter(LEFT)) put(shin, o);
  // cartilage: the ends of the thigh bone, and the two faces of the shin
  const contact = (x, y, z, sx = 0.012, sz = 0.014) => (p) => Math.exp(-(((p[0] - x) / sx) ** 2 + ((p[2] - z) / sz) ** 2 + ((p[1] - y) / 0.02) ** 2));
  const onFemur = cartilage(T, part.femur, C, {
    thick: 0.0024,
    mask: (p, n) => { const notch = soft(0.011, 0.006, Math.abs(p[0] - 0.0735)) * soft(0.0, -0.008, p[2]); return soft(0.494, 0.482, p[1]) * soft(0.86, 0.62, Math.abs(n[0])) * soft(0.85, 0.55, n[1]) * (1 - notch); },
    load: (p) => Math.max(contact(0.052, 0.446, -0.018)(p), 0.75 * contact(0.093, 0.451, -0.016)(p)),
  });
  const onTibia = cartilage(T, part.tibia, C, {
    thick: 0.0021,
    mask: (p, n) => soft(0.35, 0.62, n[1]) * soft(0.428, 0.436, p[1]) * soft(0.004, 0.0085, Math.abs(p[0] - 0.0735)),
    load: (p) => Math.max(contact(MEDIAL[0], 0.444, MEDIAL[1])(p), 0.75 * contact(LATERAL[0], 0.448, LATERAL[1])(p)),
  });
  onFemur.position.set(0, 0, 0); onTibia.position.set(0, 0, 0); femur.add(onFemur); shin.add(onTibia);
  const inShin = new T.Group(); inShin.position.set(-C[0], -C[1], -C[2]); shin.add(inShin);
  const discs = [
    meniscus(T, { c: MEDIAL, rx: 0.0175, rz: 0.0215, face: 0, open: 52, high: 0.0066, inner: 0.42, y: (x) => 0.4425 + 0.05 * (x - 0.04) }),
    meniscus(T, { c: LATERAL, rx: 0.0165, rz: 0.0185, face: Math.PI, open: 30, high: 0.0064, inner: 0.42, y: () => 0.4478 }),
  ];
  inShin.add(...discs);
  const v = new T.Vector3(), w = new T.Vector3(), d = new T.Vector3(), X = new T.Vector3(1, 0, 0);
  const K = {
    S, T, leg, femur, shin, cap, mesh, onFemur, onTibia, discs, kit: ctx.kit,
    // flex: the knee's bend; rise: how far the thigh bone is lifted off; tip: the whole shin's lean
    bend(flex, rise = 0) {
      femur.rotation.x = -flex; femur.position.y = C[1] + LIFT + rise;
      cap.rotation.x = -0.32 * flex; cap.position.set(C[0], C[1] - 0.012 * Math.min(1, flex), C[2] + 0.003 - 0.006 * Math.min(1, flex));
    },
    // the whole leg from a fixed hip: thigh swung forward by `a`, knee bent by `b`
    stride(a, b) {
      K.bend(b); leg.rotation.x = 0;
      const h = HIP[1] - C[1];
      leg.position.set(0, 0, 0); leg.rotation.x = b - a;
      v.set(...C).applyQuaternion(leg.quaternion);
      leg.position.set(C[0] - v.x, HIP[1] - h * Math.cos(a) - v.y, HIP[2] + h * Math.sin(a) - v.z);
      leg.updateMatrixWorld(true);
    },
    // where a point of the standing model is now, carried by one of the groups
    at(g, p, out = [0, 0, 0]) { leg.updateMatrixWorld(true); v.set(p[0] - C[0], p[1] - C[1], p[2] - C[2]).applyMatrix4(g.matrixWorld); out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; },
    wear(x) { onFemur.material.uniforms.uWear.value = onTibia.material.uniforms.uWear.value = x; },
    hot(x) { onFemur.material.uniforms.uHot.value = onTibia.material.uniforms.uHot.value = x; },
    bud(x, t) { for (const m of [onFemur, onTibia]) { m.material.uniforms.uBud.value = x; m.material.uniforms.uTime.value = t; } },
    showCap(a) { mesh.cap.material.uniforms.uFade.value = a; mesh.cap.visible = a > 0.02; },
    // a strap of fibres, set each frame between two points (scene metres)
    strap(o) {
      const m = lathe(T, { r: 0.004, cap: 0, rows: 30, color: 0xe9dcc2, to: 0xe9dcc2, inner: 0x9c5a4c, fiber: 1, ...o });
      S.scene.add(m);
      return { mesh: m, set(p, q) { v.set(...p); w.set(...q); d.subVectors(w, v); const L = d.length(); m.position.copy(v); m.quaternion.setFromUnitVectors(X, d.multiplyScalar(1 / L)); m.material.uniforms.uLen.value = L; } };
    },
  };
  K.bend(0);
  return K;
}
// Where the ligaments hold on (standing model): the front cruciate, and the one on the inner side.
export const ACL = { shin: [0.0735, 0.4485, -0.0015], femur: [0.0825, 0.468, -0.0355] };
export const PCL = { shin: [0.0715, 0.436, -0.044], femur: [0.0655, 0.4625, -0.0165] };
export const MCL = { shin: [0.0365, 0.425, -0.0195], femur: [0.0335, 0.476, -0.025] };
