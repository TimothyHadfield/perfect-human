// Arms and legs: what the three screens share. The real left arm and hand of the site's body model
// (assets/model/human.glb, BodyParts3D, CC BY 4.0), read through the Brain section's stage
// (sections/brain/model.js), with a material of its own that can also lose the end of one finger; and
// "lathes": round bodies turned about a straight axis (a bud, a bone, a muscle, a flat cell), each one
// lit, cut open on one side if wanted, and grown by a uniform, so every picture is a function of the
// story time alone (docs/story-plan.md).
//
// The figure faces +z, y is up, +x is its left, in metres. The arm hangs; the elbow bend turns everything
// below the elbow forward and up (the same bend as the Brain section's nerve screen).

const Q = new URL(import.meta.url).search;
const { BEND, bent } = await import('../brain/tube.js' + Q);

export const ELBOW = [0.21, 1.13, -0.035];
// The left arm's centre line (shoulder, elbow, wrist, fingertips) and how far the skin is from it.
export const LIMB = [[0.165, 1.41, -0.022, 0.074], [0.21, 1.13, -0.035, 0.058], [0.254, 0.9, 0.015, 0.054], [0.28, 0.71, 0.085, 0.09]];
export const onArm = (x, y, z) => {
  for (let k = 0; k < 3; k++) {
    const a = LIMB[k], b = LIMB[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
    if (x > a[0] + dx * t - 0.062 && Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) < a[3] + (b[3] - a[3]) * t + 0.02) return true;
  }
  return false;
};
export const LEFT = (x) => x > 0;
// The index finger of the left hand, measured from the model's bones: the middle bone of the finger
// runs from A to B, the end bone on to the tip; the finger is cut through the middle of the middle bone.
export const CUT = [0.3022, 0.7588, 0.0625], AXIS = [0.264, -0.65, 0.713], GONE = 0.034, FINGER = 0.0078;

const rgb = (T, c) => new T.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);
const LIGHT = `
vec3 kLit(vec3 base, vec3 n, vec3 v, float ao) {
  vec3 L = normalize(vec3(-0.45, 0.62, 0.64));
  float key = max(dot(n, L), 0.0), fill = 0.5 + 0.5 * n.y, fres = pow(1.0 - abs(dot(n, v)), 2.4);
  vec3 col = base * (0.22 + 0.26 * fill + 0.78 * key) * ao;
  col += vec3(0.5, 0.66, 1.0) * fres * 0.2 * ao;
  col += pow(max(dot(reflect(-L, n), v), 0.0), 28.0) * 0.22 * ao;
  return col;
}
float kHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float kNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kHash(i), kHash(i + vec3(1, 0, 0)), f.x), mix(kHash(i + vec3(0, 1, 0)), kHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(kHash(i + vec3(0, 0, 1)), kHash(i + vec3(1, 0, 1)), f.x), mix(kHash(i + vec3(0, 1, 1)), kHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

/* ---------- the body's own pieces ----------
   Lit tissue with the model's baked shade. uGlass: only its outline shows, so the bones inside do.
   uLimb: one limb out of the whole skin. uClip 1: the end of the finger beyond the cut is gone;
   uClip -1: only that end is drawn (the piece that falls: uShift moves it, uSpin turns it). */
const VS = `
uniform vec3 uShift, uSpinC; uniform float uSpin;
attribute float shade;
varying vec3 vN, vV, vP; varying float vAo;
${BEND}
void main() {
  vP = position; vAo = shade;
  vec3 p = position, n = normal;
  if (uBend != 0.0) { float a = bendW(p); n = bendV(n, a); p = uElbow + bendV(p - uElbow, a); }
  if (uSpin != 0.0) { n = bendV(n, uSpin); p = uSpinC + bendV(p - uSpinC, uSpin); }
  p += uShift;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
precision highp float;
uniform vec3 uBase, uRim, uClipC, uClipD; uniform float uAlpha, uGlass, uPow, uClip, uClipR, uLimbOn, uFade;
uniform vec4 uLimb[4]; uniform vec4 uSrc[2]; uniform vec4 uGlow[2];
varying vec3 vN, vV, vP; varying float vAo;
${LIGHT}
float limb(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < 3; i++) {
    vec3 a = uLimb[i].xyz, ab = uLimb[i + 1].xyz - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    d = min(d, length(p - a - ab * t) - mix(uLimb[i].w, uLimb[i + 1].w, t));
  }
  return d;
}
void main() {
  if (uClip != 0.0) {
    float t = dot(vP - uClipC, uClipD);
    bool gone = t > 0.0 && length(vP - uClipC - uClipD * t) < uClipR;
    if (uClip > 0.0 ? gone : !gone) discard;
  }
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  vec3 col = kLit(uBase, n, v, vAo);
  if (!gl_FrontFacing) col *= 0.5;
  for (int i = 0; i < 2; i++) col += uGlow[i].rgb * (uGlow[i].a * smoothstep(uSrc[i].w, uSrc[i].w * 0.15, distance(vP, uSrc[i].xyz)));
  col = mix(col, uRim, uGlass);
  float alpha = mix(uAlpha, uAlpha * (pow(1.0 - abs(dot(n, v)), uPow) * 0.85 + 0.05), uGlass) * uFade;
  if (uLimbOn > 0.5) alpha *= 1.0 - smoothstep(-0.016, 0.0, limb(vP));
  gl_FragColor = vec4(col, alpha);
}`;
export function tissue(T, { color = 0xc99f88, rim = 0x9dbcf0, alpha = 1, glass = 0, pow = 2.4, double = false } = {}) {
  const m = new T.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, side: double ? T.DoubleSide : T.FrontSide,
    uniforms: {
      uBase: { value: rgb(T, color) }, uRim: { value: rgb(T, rim) }, uAlpha: { value: alpha }, uGlass: { value: glass }, uPow: { value: pow }, uFade: { value: 1 },
      uClip: { value: 0 }, uClipC: { value: new T.Vector3(...CUT) }, uClipD: { value: new T.Vector3(...AXIS).normalize() }, uClipR: { value: 0.0155 },
      uShift: { value: new T.Vector3() }, uSpin: { value: 0 }, uSpinC: { value: new T.Vector3() },
      uLimbOn: { value: 0 }, uLimb: { value: LIMB.map((p) => new T.Vector4(p[0], p[1], p[2], p[3])) },
      uSrc: { value: [new T.Vector4(0, 0, 0, 0.01), new T.Vector4(0, 0, 0, 0.01)] }, uGlow: { value: [new T.Vector4(), new T.Vector4()] },
      uBend: { value: 0 }, uElbow: { value: new T.Vector3(...ELBOW) },
    },
  });
  return m;
}

/* ---------- lathes ----------
   A round body about its own x axis, from x = 0 to uLen, radius uR0 at the start and uR1 at the end.
   uCap / uBase round the end / the start (the length of the rounding, in radii). uFlat squashes it
   across its y (a strap, a nail). uCutDir/uCutCos: the wedge facing that way is cut out. uArcDir/uArcCos:
   only the part facing that way is there. uA to uB along it (uMix); uFiber: strands along it;
   uGrain: a rough, clotted surface; uLift: its own light. */
const LVS = `
uniform float uLen, uR0, uR1, uCap, uBase, uFlat, uCells, uNeck, uWaist;
attribute vec2 sa;
varying vec3 vN, vV, vRad, vL; varying float vS;
float prof(float s) {
  float r = mix(uR0, uR1, s) * (1.0 - uWaist * sin(3.14159 * s));
  if (uCells > 0.5) { float f = fract(s * uCells), e = min(f, 1.0 - f); r *= mix(uNeck, 1.0, sqrt(clamp(e / 0.17, 0.0, 1.0))); }   // a stack of flat cells
  float c = min(uCap * uR1, uLen), e = (1.0 - s) * uLen;
  if (c > 0.0 && e < c) { float k = 1.0 - e / c; r *= sqrt(max(0.0, 1.0 - k * k)); }
  float cb = min(uBase * uR0, uLen), b = s * uLen;
  if (cb > 0.0 && b < cb) { float k = 1.0 - b / cb; r *= sqrt(max(0.0, 1.0 - k * k)); }
  return r;
}
void main() {
  float u = sa.x, s = uCells > 0.5 ? u : mix(u, 0.5 - 0.5 * cos(u * 3.14159), 0.75), a = sa.y * 6.2832, ds = uCells > 0.5 ? 0.0012 : 0.006;
  float s0 = max(0.0, s - ds), s1 = min(1.0, s + ds);
  float slope = (prof(s1) - prof(s0)) / ((s1 - s0) * max(uLen, 1e-6));
  vec3 rad = vec3(0.0, cos(a), sin(a));
  vec3 p = vec3(s * uLen, 0.0, 0.0) + rad * prof(s) * vec3(1.0, uFlat, 1.0);
  vec3 n = normalize(vec3(-clamp(slope, -8.0, 8.0), rad.y / uFlat, rad.z));
  vRad = rad; vS = s; vL = p;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const LFS = `
precision highp float;
uniform vec3 uA, uB, uInner, uRim, uCutDir, uArcDir; uniform vec2 uMix;
uniform float uAlpha, uGlass, uPow, uCutCos, uArcCos, uFiber, uGrain, uLift, uLen, uCells, uOn, uSum;
uniform vec3 uFace, uHot;
varying vec3 vN, vV, vRad, vL; varying float vS;
${LIGHT}
void main() {
  vec3 rad = normalize(vRad);
  if (dot(rad, uCutDir) > uCutCos) discard;
  if (dot(rad, uArcDir) < uArcCos) discard;
  vec3 n = normalize(vN); bool back = !gl_FrontFacing; if (back) n = -n;
  vec3 v = normalize(vV);
  vec3 base = mix(uA, uB, smoothstep(uMix.x, uMix.y, vS));
  if (uFiber > 0.0) {
    float ang = atan(rad.z, rad.y);
    float f = sin(ang * 26.0 + kNoise(vec3(vL.x * 260.0, ang * 3.0, 0.0)) * 5.0) * 0.5 + 0.5;
    base *= 1.0 - uFiber * 0.45 * f;
  }
  if (uGrain > 0.0) base *= 1.0 - uGrain * 0.5 * kNoise(vL * 1500.0);
  float charge = 0.0;
  if (uCells > 0.5) {                                              // each cell: the face its nerve ends on, and its share of the sum
    float f = fract(vS * uCells), id = floor(vS * uCells) / uCells;
    base = mix(base, mix(base * 0.62, uFace, uOn), smoothstep(0.52, 0.68, f));
    charge = uOn * smoothstep(id - 0.01, id + 0.03, uSum) * (0.15 + 0.85 * id);
    base = mix(base, uHot, 0.55 * charge);
  }
  if (back) base = mix(base, uInner, 0.8);
  vec3 col = kLit(base, n, v, 1.0);
  if (back) col *= 0.66;
  col += base * uLift + uHot * charge * 0.6;
  col = mix(col, uRim, uGlass);
  float alpha = mix(uAlpha, uAlpha * (pow(1.0 - abs(dot(n, v)), uPow) * 0.85 + 0.05), uGlass);
  gl_FragColor = vec4(col, alpha);
}`;
const grids = new Map();
export function lathe(T, o = {}) {
  const n = o.rows ?? 44, m = o.sides ?? 30;
  let grid = grids.get(n + '.' + m);
  if (!grid) {
    const sa = new Float32Array((n + 1) * (m + 1) * 2), idx = new Uint16Array(n * m * 6);
    for (let k = 0; k <= n; k++) for (let j = 0; j <= m; j++) { sa[(k * (m + 1) + j) * 2] = k / n; sa[(k * (m + 1) + j) * 2 + 1] = j / m; }
    for (let k = 0, q = 0; k < n; k++) for (let j = 0; j < m; j++) { const a = k * (m + 1) + j, c = a + m + 1; idx[q++] = a; idx[q++] = a + 1; idx[q++] = c; idx[q++] = a + 1; idx[q++] = c + 1; idx[q++] = c; }
    grids.set(n + '.' + m, grid = { sa, idx, count: (n + 1) * (m + 1) });
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(grid.count * 3), 3));
  geo.setAttribute('sa', new T.BufferAttribute(grid.sa, 2));
  geo.setIndex(new T.BufferAttribute(grid.idx, 1));
  const see = (o.alpha ?? 1) < 1 || (o.glass ?? 0) > 0 || o.see;
  const mat = new T.ShaderMaterial({
    vertexShader: LVS, fragmentShader: LFS, transparent: !!see, depthWrite: o.depthWrite ?? !see, side: T.DoubleSide,
    uniforms: {
      uLen: { value: o.len ?? 0.01 }, uR0: { value: o.r0 ?? o.r ?? 0.003 }, uR1: { value: o.r1 ?? o.r ?? 0.003 }, uCap: { value: o.cap ?? 0 }, uBase: { value: o.base ?? 0 }, uFlat: { value: o.flat ?? 1 },
      uA: { value: rgb(T, o.color ?? 0xcccccc) }, uB: { value: rgb(T, o.to ?? o.color ?? 0xcccccc) }, uMix: { value: new T.Vector2(0, 1) }, uInner: { value: rgb(T, o.inner ?? 0x40181c) }, uRim: { value: rgb(T, o.rim ?? 0x9dbcf0) },
      uAlpha: { value: o.alpha ?? 1 }, uGlass: { value: o.glass ?? 0 }, uPow: { value: o.pow ?? 2.4 }, uCutDir: { value: new T.Vector3(0, 0, -1) }, uCutCos: { value: o.cut ?? 2 },
      uArcDir: { value: new T.Vector3(0, -1, 0) }, uArcCos: { value: o.arc ?? -2 }, uFiber: { value: o.fiber ?? 0 }, uGrain: { value: o.grain ?? 0 }, uLift: { value: o.lift ?? 0 },
      uWaist: { value: o.waist ?? 0 }, uCells: { value: o.cells ?? 0 }, uNeck: { value: o.neck ?? 0.2 }, uOn: { value: 0 }, uSum: { value: 0 }, uFace: { value: rgb(T, o.face ?? 0xffd060) }, uHot: { value: rgb(T, o.hot ?? 0x9ff5e0) },
    },
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  if (o.order != null) mesh.renderOrder = o.order;
  return mesh;
}

// A frame that rides on the arm below the elbow: `rig` turns with the elbow bend, and `at` inside it has
// its origin at `origin` (a point of the hanging arm) with x along `axis` and its -z toward `side`.
export function frame(T, origin, axis, side = [1, 0, 0]) {
  const rig = new T.Group(), at = new T.Group();
  rig.position.set(...ELBOW);
  const X = new T.Vector3(...axis).normalize(), S = new T.Vector3(...side);
  S.addScaledVector(X, -S.dot(X)).normalize();
  const Y = new T.Vector3().crossVectors(X, S), Z = S.clone().negate();
  at.matrixAutoUpdate = false;
  at.matrix.makeBasis(X, Y, Z).setPosition(origin[0] - ELBOW[0], origin[1] - ELBOW[1], origin[2] - ELBOW[2]);
  rig.add(at);
  const v = new T.Vector3();
  return {
    rig, at, X, Y, Z,
    bend(a) { rig.rotation.x = -a; rig.updateMatrixWorld(true); },
    // where a point of the frame (metres along x, y, z) is in the scene
    world(x, y, z, out = [0, 0, 0]) { v.set(x, y, z).applyMatrix4(at.matrixWorld); out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; },
  };
}

// Camera keys [{ at, target, size, yaw, pitch }] glided through with eased steps; target is a point of
// the hanging arm and follows the elbow bend.
export function shots(kit, keys) {
  const mix = (a, b, k) => a + (b - a) * k;
  return (t, bend, out = {}) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].at) i++;
    const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)], k = b === a ? 0 : kit.smooth(a.at, b.at, t);
    const tg = [0, 1, 2].map((c) => mix(a.target[c], b.target[c], k));
    out.target = bent(tg, bend, ELBOW);
    // sizes change by ratio, so a move in feels even
    out.size = [a.size[0] * Math.pow(b.size[0] / a.size[0], k), a.size[1] * Math.pow(b.size[1] / a.size[1], k)];
    out.yaw = mix(a.yaw, b.yaw, k); out.pitch = mix(a.pitch, b.pitch, k);
    out.shift = [mix(a.shift ? a.shift[0] : 0, b.shift ? b.shift[0] : 0, k), mix(a.shift ? a.shift[1] : 0, b.shift ? b.shift[1] : 0, k)];
    return out;
  };
}

// The real arm: skin (see-through, so the bones show) and the bones of the arm and hand.
export async function arm(ctx, M, { fov = 30, glass = 0.55 } = {}) {
  const S = await M.stage(ctx, ['skin.skin', 'limbs.arm', 'limbs.hand'], { fov, cut: { 'skin.skin': onArm, 'limbs.arm': LEFT, 'limbs.hand': LEFT } });
  if (!S) return null;
  const T = S.THREE;
  const bone = () => tissue(T, { color: 0xe6dcc6, rim: 0xe8dcc0, glass: 0.18, alpha: 0.96 });
  const bones = [S.add('limbs.arm', bone(), LEFT), S.add('limbs.hand', bone(), LEFT)];
  const skin = S.add('skin.skin', tissue(T, { color: 0xd3a48c, rim: 0xb9c6ee, glass, alpha: 0.95, pow: 1.7 }), onArm);
  skin.material.uniforms.uLimbOn.value = 1;
  skin.renderOrder = 6;
  const all = [...bones, skin];
  return { S, T, bones, skin, all, setBend(a) { for (const m of all) m.material.uniforms.uBend.value = a; } };
}
