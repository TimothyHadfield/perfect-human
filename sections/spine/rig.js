// Spine: the real spine of the site's body model, made to move. The model's 24 vertebrae and 23 discs are
// separate shells inside two meshes, so they are taken apart here and each vertebra becomes a rigid bone of
// a chain (discs, skin, ribs and nerves blend between bones). Also held per vertex, each behind one uniform:
// wider discs and bodies (uWide), wider-set joints (uSpread) and a disc's bulge (uBulge).
// Metres, y up, z to the front, +x the body's left. Bones: 0 = L5 ... 4 = L1, 5 = T12 ... 23 = atlas.

const Q = new URL(import.meta.url).search;
const M = await import('../brain/model.js' + Q);
const LK = await import('../limbs/kit.js' + Q);
export { M, LK };

// Natarajan & Andersson 1999: the middle and the large disc area of their model (mm2), same height.
export const AREA = [1512, 1885], GROW = Math.sqrt(AREA[1] / AREA[0]);
export const PELVIS = 24, ARM_L = 25, ARM_R = 26, LEGS = 27, BONES = 28;
const HIP = [0, 0.925, -0.02], ANKLE = [0, 0.08, -0.03], SHOULDER = [0.165, 1.4, -0.03];
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// Where a point is along a level's forward axis, and what widening adds to it: width and depth from the back
// edge (the canal stays as it is), never height.
export const along = (L, y, z) => (y - L.c[1]) * L.fy + (z - L.c[2]) * L.fz;
export const widen = (L, x, y, z, k) => { const d = (along(L, y, z) - L.back) * (GROW - 1) * k; return [x * (GROW - 1) * k, d * L.fy, d * L.fz]; };
// How much wider the joints sit: L5, L4, L3, and the sacrum's own.
export const APART = [0.24, 0.16, 0.06], APART_S1 = 0.28;
// A disc's tilt below level toward the front, from its own points (the long axis of its side view), in radians.
export function tiltOf(pos, list) {
  let my = 0, mz = 0, syy = 0, szz = 0, syz = 0;
  for (const k of list) { my += pos[k * 3 + 1] / list.length; mz += pos[k * 3 + 2] / list.length; }
  for (const k of list) { const y = pos[k * 3 + 1] - my, z = pos[k * 3 + 2] - mz; syy += y * y; szz += z * z; syz += y * z; }
  return Math.abs(0.5 * Math.atan2(2 * syz, szz - syy));
}

// A mesh's separate shells, as lists of vertex numbers, from the bottom up.
function shells({ pos, idx }) {
  const n = pos.length / 3, f = new Int32Array(n), seen = new Map();
  const find = (x) => { while (f[x] !== x) x = f[x] = f[f[x]]; return x; };
  for (let i = 0; i < n; i++) f[i] = i;
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos[i * 3] * 1e5) + ',' + Math.round(pos[i * 3 + 1] * 1e5) + ',' + Math.round(pos[i * 3 + 2] * 1e5);
    if (seen.has(k)) f[find(i)] = find(seen.get(k)); else seen.set(k, i);
  }
  for (let i = 0; i < idx.length; i += 3) { f[find(idx[i])] = find(idx[i + 1]); f[find(idx[i + 1])] = find(idx[i + 2]); }
  const own = new Int32Array(n).fill(-1), list = [], by = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!by.has(r)) { by.set(r, list.length); list.push({ v: [], m: [0, 0, 0], t: [] }); } own[i] = by.get(r); list[own[i]].v.push(i); }
  for (let i = 0; i < idx.length; i += 3) list[own[idx[i]]].t.push(idx[i], idx[i + 1], idx[i + 2]);
  for (const s of list) { for (const i of s.v) for (let c = 0; c < 3; c++) s.m[c] += pos[i * 3 + c] / s.v.length; }
  return list.filter((s) => s.v.length > 40).sort((a, b) => a.m[1] - b.m[1]);
}

const VS = `
uniform mat4 uB[${BONES}]; uniform float uWide, uSpread, uBulge;
attribute float shade, aW; attribute vec2 aB; attribute vec3 aWide, aSpread, aBulge;
varying vec3 vN, vV, vP, vW; varying float vAo, vAdd;
void main() {
  vP = position; vAo = shade; vAdd = length(aWide) * uWide / 0.0026 + length(aSpread) * uSpread / 0.004;
  vec3 p = position + aWide * uWide + aSpread * uSpread + aBulge * uBulge;
  mat4 b = uB[int(aB.x + 0.5)] * (1.0 - aW) + uB[int(aB.y + 0.5)] * aW;
  vec4 w = modelMatrix * (b * vec4(p, 1.0)); vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vN = normalize(normalMatrix * (mat3(b) * normal)); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
precision highp float;
uniform vec3 uBase, uRim, uAdd, uCenter, uCrackC; uniform float uAlpha, uGlass, uPow, uCut, uKind, uTint, uCrack, uFeed, uDamp;
uniform vec4 uSrc[4]; uniform vec4 uGlow[4];
varying vec3 vN, vV, vP, vW; varying float vAo, vAdd;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  if (vP.x > uCut) discard;
#ifdef CAP
  gl_FragDepth = gl_FragCoord.z;
#endif
  vec3 n = normalize(vN), v = normalize(vV), L = normalize(vec3(-0.45, 0.62, 0.64));
  vec3 q = vP; vec3 col;
  if (!gl_FrontFacing && uCut < 1.0) {
    // Looking into a shell that is cut open: what shows is the cut face, solid, found where this line of
    // sight crosses the plane of the cut.
    vec3 c = cameraPosition, d = vW - c; q = c + d * ((uCut - c.x) / (abs(d.x) < 1e-5 ? -1e-5 : d.x));
    vec3 r = q - uCenter;
#ifdef CAP
    float dz = (viewMatrix * vec4(q, 1.0)).z - (uKind < 0.5 ? 0.0002 : 0.0); if (uKind > 0.5 || (abs(vP.x) < 0.026 && vP.z > uCenter.z - 0.017 && vP.z < uCenter.z + 0.05)) gl_FragDepth = 0.5 + 0.5 * (20.02 + 0.8 / dz) / 19.98;   // the cut face lies at the cut (near 0.02, far 20)
#endif
    if (uKind < 0.5) {
      vec2 y = q.yz, r2 = mat2(0.8, 0.6, -0.6, 0.8) * y; float web = abs(n3(vec3(y * 1000.0, 3.0)) - 0.5) + abs(n3(vec3(r2 * 1250.0, 9.0)) - 0.5) + 0.06;
      col = mix(vec3(0.9, 0.82, 0.67), vec3(0.6, 0.36, 0.29), smoothstep(0.1, 0.45, web) * 0.6);
    } else if (uKind > 1.5) {
      col = uBase * 0.8;
    } else {
      float ring = 0.5 + 0.5 * sin(abs(r.z) * 5200.0 + r.y * r.y * 60000.0 * sign(r.z));
      col = mix(vec3(0.5, 0.63, 0.74), mix(vec3(0.66, 0.68, 0.66), vec3(0.84, 0.82, 0.74), ring), smoothstep(0.5, 0.72, abs(r.z) / 0.0195));
      col *= 0.86 + 0.14 * n3(r * 1400.0);
      if (uFeed > 0.0) col = mix(col * 0.5, col * 1.06 + vec3(0.16, 0.08, 0.0), smoothstep(0.0, 1.0, abs(r.y) / 0.004 * 0.4 + uFeed * 0.8));
    }
    col *= 0.95;
  } else {
    if (!gl_FrontFacing) n = -n;
    float key = max(dot(n, L), 0.0), fill = 0.5 + 0.5 * n.y, fres = pow(1.0 - abs(dot(n, v)), 2.4);
    vec3 base = mix(uBase, uAdd, clamp(vAdd, 0.0, 1.0) * uTint);
    if (uKind < 0.5) base *= 0.9 + 0.14 * n3(vP * 420.0);
    col = base * (0.2 + 0.26 * fill + 0.78 * key) * vAo;
    col += vec3(0.5, 0.66, 1.0) * fres * 0.2 * vAo + pow(max(dot(reflect(-L, n), v), 0.0), 28.0) * 0.2 * vAo;
  }
  if (uCrack > 0.0) {
    vec3 r = vec3(abs(q.x) - uCrackC.x, q.yz - uCrackC.yz);
    float line = abs(r.y + r.z * 0.35 + (n3(q * 420.0) - 0.5) * 0.005), open = 0.00085 * uCrack;
    float near = smoothstep(0.0125, 0.009, length(r));
    col = mix(col, vec3(0.2, 0.02, 0.02), near * smoothstep(open, open * 0.55, line));
    col += vec3(0.9, 0.16, 0.08) * near * uCrack * smoothstep(0.004, 0.0006, line) * 0.42;
  }
  for (int i = 0; i < 4; i++) col = mix(col, col * 0.25 + uGlow[i].rgb * 0.85, min(1.0, uGlow[i].a * smoothstep(uSrc[i].w, uSrc[i].w * 0.1, distance(vec3(abs(q.x), q.yz), uSrc[i].xyz))));
  col = mix(col, uRim, uGlass) * (1.0 - uDamp);
  gl_FragColor = vec4(col, mix(uAlpha, uAlpha * (pow(1.0 - abs(dot(n, v)), uPow) * 0.85 + 0.035), uGlass));
}`;
const rgb = (T, c) => new T.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);

// The rig: parts = which other pieces of the body come along ('skin', 'ribs', 'skull', 'pelvis', 'arms', 'legs').
export async function rig(ctx, parts = [], { fov = 26, cap = false } = {}) {
  const R = { cap };
  const KEYS = { skin: ['skin.skin'], ribs: ['ribs.bone', 'ribs.cartilage'], skull: ['skull.bone'], girdle: ['girdle.bone'], pelvis: ['pelvis.bone'], arms: ['limbs.arm', 'limbs.hand'], legs: ['limbs.leg', 'limbs.foot', 'knees.bone'] };
  const names = ['spine.bone', 'spine.disc', ...parts.flatMap((p) => KEYS[p])];
  const S = await M.stage(ctx, names, { fov, cut: { 'skin.skin': undefined } });
  if (!S) return null;
  const T = S.THREE, B = S.body['spine.bone'], D = S.body['spine.disc'];
  const vs = shells(B), ds = shells(D);
  const { breathe } = await import(new URL('../../js/kit.js' + Q, import.meta.url).href);
  await breathe();
  if (ctx.dead) return null;

  // Each lumbar level's own frame: its middle, up (across the discs) and forward, and where its body ends at the back.
  const level = vs.map((s, i) => {
    const a = ds[Math.min(i, 22)].m, b = ds[Math.min(i + 1, 22)].m;
    let uy = b[1] - a[1], uz = b[2] - a[2]; const l = Math.hypot(uy, uz) || 1; uy /= l; uz /= l;
    return { c: [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], uy, uz, fy: -uz, fz: uy };
  });
  level.forEach((L, i) => {
    let lo = 9, hi = -9;
    for (const j of [Math.min(i, 22), Math.min(i + 1, 22)]) { let a = 9, b = -9; for (const k of ds[j].v) { const f = along(L, D.pos[k * 3 + 1], D.pos[k * 3 + 2]); a = Math.min(a, f); b = Math.max(b, f); } lo = Math.min(lo, a); hi = Math.max(hi, b); }
    L.back = lo + 0.002; L.front = hi;
  });
  // The tilt of the lowest disc (L5 on the sacrum).
  const tilt = tiltOf(D.pos, ds[0].v);

  const uB = { value: Array.from({ length: BONES }, () => new T.Matrix4()) };
  const mat = (o = {}) => {
    const see = (o.alpha ?? 1) < 1 || (o.glass ?? 0) > 0;
    return new T.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: see, depthWrite: !see, defines: o.cap ?? R.cap ? { CAP: 1 } : {}, side: o.double === false ? T.FrontSide : T.DoubleSide,
      uniforms: {
        uB, uWide: { value: 0 }, uSpread: { value: 0 }, uBulge: { value: 0 }, uBase: { value: rgb(T, o.color ?? 0xe6dcc6) }, uRim: { value: rgb(T, o.rim ?? 0x9dbcf0) }, uAdd: { value: rgb(T, 0x56c7b0) },
        uAlpha: { value: o.alpha ?? 1 }, uGlass: { value: o.glass ?? 0 }, uPow: { value: o.pow ?? 2.2 }, uCut: { value: 1e3 }, uKind: { value: o.kind ?? 0 }, uTint: { value: 0.5 }, uCrack: { value: 0 }, uCrackC: { value: new T.Vector3() },
        uFeed: { value: 0 }, uDamp: { value: 0 }, uCenter: { value: new T.Vector3() },
        uSrc: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 0.01)) }, uGlow: { value: [0, 1, 2, 3].map(() => new T.Vector4()) },
      },
    });
  };
  // A mesh out of positions and triangles: at(x, y, z) -> { a, b, w, wide, spread, bulge } for each vertex.
  const build = (pos, tri, ao, at, material, normals) => {
    const map = new Map(), P = [], A = [], bb = [], ww = [], wd = [], sp = [], bl = [], I = [], Z = [0, 0, 0];
    for (const k of tri) {
      let j = map.get(k);
      if (j === undefined) {
        j = P.length / 3; map.set(k, j);
        const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], r = at(x, y, z);
        P.push(x, y, z); A.push(ao ? ao[k] : 1); bb.push(r.a, r.b ?? r.a); ww.push(r.w ?? 0); wd.push(...(r.wide || Z)); sp.push(...(r.spread || Z)); bl.push(...(r.bulge || Z));
      }
      I.push(j);
    }
    const g = new T.BufferGeometry(), put = (n, a, s) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), s));
    put('position', P, 3); put('shade', A, 1); put('aB', bb, 2); put('aW', ww, 1); put('aWide', wd, 3); put('aSpread', sp, 3); put('aBulge', bl, 3);
    g.setIndex(I);
    if (normals) g.setAttribute('normal', normals); else g.computeVertexNormals();
    const me = new T.Mesh(g, material); me.frustumCulled = false; S.scene.add(me);
    return me;
  };
  const strength = (i) => (i <= 4 ? 1 : i === 5 ? 0.4 : 0);               // the five lumbar levels, fading out into T12
  const apart = APART;                                       // L5, L4, L3: how much wider the joints sit (the sacrum: 0.28)
  const vertebra = (i) => (x, y, z) => {
    const L = level[i], f = along(L, y, z), k = strength(i) * sm(L.back - 0.004, L.back + 0.003, f), p = (apart[i] || 0) * sm(L.back - 0.004, L.back - 0.016, f) * sm(0.002, 0.01, Math.abs(x)) * sm(0.034, 0.024, Math.abs(x));
    return { a: i, wide: k > 0 ? widen(L, x, y, z, k) : null, spread: p ? [x * p, 0, 0] : null };
  };
  const disc = (j) => (x, y, z) => {
    const L = level[Math.max(0, j - 1)], m = ds[j].m, u0 = j < 23 ? (j ? level[j - 1] : level[0]) : L;
    const up = (y - m[1]) * u0.uy + (z - m[2]) * u0.uz, k = j <= 4 ? 1 : j === 5 ? 0.7 : 0, f = (y - m[1]) * u0.fy + (z - m[2]) * u0.fz, r = Math.hypot(x, f) || 1;
    const hump = Math.exp(-((Math.abs(x) - 0.008) ** 2) / 0.00005) * sm(0.004, -0.016, f) * Math.max(0, 1 - (up / 0.0062) ** 2);   // back and to the side, where nerve roots leave
    const belly = 0.22 * Math.max(0, 1 - (up / 0.0065) ** 2);
    return { a: j ? j - 1 : PELVIS, b: Math.min(j, 23), w: Math.min(1, Math.max(0, 0.5 + up / 0.009)), wide: k ? widen(level[Math.min(j, 4)], x, y, z, k) : null,
      bulge: [x / r * belly + Math.sign(x) * hump * 0.15, (f / r * belly - hump) * u0.fy, (f / r * belly - hump) * u0.fz] };
  };
  // The sacrum's top and its joints go with the lowest disc.
  const S1 = level[0], sacral = (x, y, z) => {
    const up = (y - ds[0].m[1]) * S1.uy + (z - ds[0].m[2]) * S1.uz, f = along(S1, y, z), near = sm(-0.032, -0.006, up) * sm(0.044, 0.028, Math.abs(x));
    const k = near * sm(S1.back - 0.004, S1.back + 0.003, f), p = APART_S1 * near * sm(S1.back - 0.004, S1.back - 0.016, f) * sm(0.002, 0.01, Math.abs(x));
    return { a: PELVIS, wide: k ? widen(S1, x, y, z, k) : null, spread: p ? [x * p, 0, 0] : null };
  };
  // Which bone a point of the trunk follows: the level it is at.
  const trunk = (y) => {
    if (y < level[0].c[1]) return { a: LEGS, b: PELVIS, w: sm(0.76, 0.96, y) };
    let i = 0; while (i < 22 && y > level[i + 1].c[1]) i++;
    return { a: i, b: i + 1, w: Math.min(1, Math.max(0, (y - level[i].c[1]) / (level[i + 1].c[1] - level[i].c[1]))) };
  };
  const limbAt = (x, y, z) => {
    const ax = Math.abs(x), out = LK.onArm(ax, y, z);
    if (out && y < 1.44) { const k = sm(0.13, 0.215, ax + (1.36 - y) * 0.12) * (ax > 0.14 + Math.max(0, 1.25 - y) * 0.05 || y < 1.0 ? 1 : 0.6); return { a: 11, b: x > 0 ? ARM_L : ARM_R, w: Math.min(1, k) }; }
    return trunk(y);
  };

  Object.assign(R, { S, T, vs, ds, level, tilt, mat, build, uB, vert: [], disc: [], body: {}, all: [] });
  const each = (m) => { R.all.push(m); return m; };
  for (let i = 0; i < 6; i++) R.vert.push(each(build(B.pos, vs[i].t, B.ao, vertebra(i), mat())));
  for (let j = 0; j < 6; j++) R.disc.push(each(build(D.pos, ds[j].t, D.ao, disc(j), mat({ color: 0xa9bfca, kind: 1 }))));
  await breathe();
  for (let i = 6; i < 24; i++) each(build(B.pos, vs[i].t, B.ao, () => ({ a: i }), R.upper || (R.upper = mat())));
  for (let j = 6; j < 23; j++) each(build(D.pos, ds[j].t, D.ao, disc(j), R.upperDisc || (R.upperDisc = mat({ color: 0xa9bfca, kind: 1 }))));
  for (const p of parts) for (const key of KEYS[p]) {
    await breathe();
    if (ctx.dead) return null;
    const { pos, idx, ao } = S.body[key];
    const at = p === 'pelvis' ? sacral : p === 'legs' ? (x, y) => ({ a: LEGS, b: PELVIS, w: sm(0.72, 0.9, y) }) : p === 'arms' ? (x) => ({ a: x > 0 ? ARM_L : ARM_R })
      : p === 'skull' ? () => ({ a: 23 }) : p === 'girdle' ? (x) => ({ a: 11, b: x > 0 ? ARM_L : ARM_R, w: 0.12 }) : p === 'ribs' ? (x, y, z) => trunk(Math.min(1.43, y + Math.max(0, z + 0.03) * 0.35)) : limbAt;
    const soft = p === 'skin' ? mat({ color: 0xd3a48c, rim: 0xb9c6ee, glass: 0.8, alpha: 0.72, pow: 1.7, double: false })
      : p === 'pelvis' ? mat({ cap: false }) : mat({ color: p === 'ribs' && key.endsWith('cartilage') ? 0xb9c6ca : 0xe2d8c2, rim: 0xcfc9b8, glass: 0.62, alpha: 0.8, pow: 1.5 });
    const me = build(pos, idx, ao, at, soft);
    me.renderOrder = p === 'skin' ? 9 : p === 'pelvis' ? 0 : 4;
    R.body[key] = me;
    R.all.push(me);
  }

  /* ---------- the pose ---------- */
  const X = new T.Matrix4(), A = new T.Matrix4(), Z3 = new T.Vector3(), EX = new T.Euler();
  const spin = (out, c, rx, rz = 0, ty = 0, tz = 0) => { EX.set(rx, 0, rz); out.makeRotationFromEuler(EX); Z3.set(c[0], c[1], c[2]).applyMatrix4(out); out.setPosition(c[0] - Z3.x, c[1] - Z3.y + ty, c[2] - Z3.z + tz); return out; };
  // hip, lumbar, chest, neck: forward bends in radians (negative = back). lean: to the side. slide: metres L5 slips
  // forward along the disc. press: metres each disc gives. reach / spread: the arms' swing and how far in they come.
  R.pose = ({ hip = 0, lumbar = 0, chest = 0, neck = 0, lean = 0, slide = 0, press = 0, legs = 0, hang = 1, inward = 0 } = {}) => {
    const b = uB.value;
    spin(b[LEGS], ANKLE, legs);
    b[PELVIS].copy(b[LEGS]).multiply(spin(X, HIP, hip));
    for (let i = 0; i < 24; i++) {
      const low = i < 5, c = i < 23 ? ds[i].m : [0, 1.54, -0.02], rx = low ? lumbar / 5 : i < 17 ? chest / 12 : neck / 7, rz = low ? lean / 5 : i < 17 ? lean / 30 : 0;
      const sl = i === 0 ? slide : 0, L = level[0], pr = low ? press * (i === 1 ? 1.6 : 1) : 0;
      spin(X, c, rx, rz, -sl * Math.sin(tilt) - pr * level[Math.max(0, i - 1)].uy, sl * Math.cos(tilt) - pr * level[Math.max(0, i - 1)].uz);
      b[i].copy(i ? b[i - 1] : b[PELVIS]).multiply(X);
    }
    const total = hip + lumbar + chest * 0.55 + legs;
    for (const [k, s] of [[ARM_L, 1], [ARM_R, -1]]) b[k].copy(b[11]).multiply(spin(A, [SHOULDER[0] * s, SHOULDER[1], SHOULDER[2]], -total * hang, 0)).multiply(spin(X, [SHOULDER[0] * s, SHOULDER[1], SHOULDER[2]], 0, -inward * s));
  };
  const v = new T.Vector3();
  R.point = (bone, p, out = [0, 0, 0]) => { v.set(p[0], p[1], p[2]).applyMatrix4(uB.value[bone]); out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; };
  // A point of level i: x, f metres in front of the body's back edge, u metres up from its middle.
  R.at = (i, x, f, u = 0) => { const L = level[i], k = L.back + f; return [x, L.c[1] + k * L.fy + u * L.uy, L.c[2] + k * L.fz + u * L.uz]; };
  R.set = (name, val, list = R.all) => { for (const m of list) m.material.uniforms[name].value = val; };
  R.glow = (m, k, p, radius, color, amp) => { m.material.uniforms.uSrc.value[k].set(p[0], p[1], p[2], radius); m.material.uniforms.uGlow.value[k].set(color[0], color[1], color[2], amp); };
  // A tapered tube that moves with the bones: pts = [[x, y, z, radius]], at = which bones (default: the level).
  R.tube = (pts, o = {}) => {
    const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), n = o.n ?? pts.length * 8, m = o.m ?? 10, fr = c.computeFrenetFrames(n, false), P = [], I = [], q = new T.Vector3();
    const rad = (t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), r = pts[i][3] + (pts[i + 1][3] - pts[i][3]) * (f - i); return o.round ? r * Math.sqrt(Math.max(0.0004, 1 - Math.pow(Math.abs(2 * t - 1), 6))) : r; };
    for (let k = 0; k <= n; k++) {
      c.getPoint(k / n, q);
      for (let j = 0; j < m; j++) { const a = j / m * 6.2832, r = rad(k / n) * (o.bone ? 1 + 0.1 * Math.sin(a * 2 + k * 0.23) + 0.07 * Math.sin(k * 0.55 + a) : 1); for (let e = 0; e < 3; e++) P.push(q.getComponent(e) + r * (Math.cos(a) * fr.normals[k].getComponent(e) + Math.sin(a) * fr.binormals[k].getComponent(e))); }
      if (k) for (let j = 0; j < m; j++) { const a = (k - 1) * m + j, b = (k - 1) * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); }
    }
    const me = build(P, I, null, o.at || ((x, y) => trunk(y)), o.mat || mat(o));
    if (!o.apart) R.all.push(me);
    return me;
  };
  R.trunk = trunk;

  // The nerves: a bundle down the canal, and a pair of roots out at each lumbar level, where a disc can reach them.
  R.nerves = () => {
    const cm = mat({ color: 0xf0dc8e, kind: 2, cap: false }), main = [];
    for (let i = 20; i >= 0; i--) { const p = R.at(i, 0, -0.0085 + (i > 4 ? 0.001 : 0)); main.push([p[0], p[1], p[2], i > 5 ? 0.0042 : 0.0046]); }
    const e = [0, ds[0].m[1] - 0.012, ds[0].m[2] - 0.028]; main.push([...e, 0.003]);
    const list = [R.tube(main, { mat: cm, n: 150, at: (x, y) => trunk(Math.max(y, level[0].c[1] + 0.0001)) })];
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) {
      const a = R.at(i, 0.003 * s, -0.008, 0.012), b = R.at(i, 0.011 * s, -0.005, 0.001), c = R.at(i, 0.019 * s, -0.003, -0.011), d = R.at(i, 0.03 * s, 0.006, -0.026);
      list.push(R.tube([[...a, 0.0014], [...b, 0.0017], [...c, 0.0019], [...d, 0.0011]], { mat: s > 0 && i === 1 ? (R.root = mat({ color: 0xf0dc8e, kind: 2, cap: false })) : cm, n: 24, at: () => ({ a: i }) }));
    }
    return list;
  };
  // The armadillo's idea: beside the ordinary joint, a peg of the lower vertebra that rides in a cuff of the upper.
  R.locks = () => {
    const m1 = mat({ color: 0xa9cdb8 }), m2 = mat({ color: 0xc6d3bd }), out = [];
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) {
      const low = i ? i - 1 : 0, x0 = 0.0235 * s * (1 + (i ? apart[i - 1] || 0 : APART_S1)), x1 = 0.0235 * s * (1 + (i ? apart[i - 1] || 0 : APART_S1)), x2 = 0.0165 * s * (1 + (apart[i] || 0));
      const a = i ? R.at(low, x0 * 0.82, -0.013, -0.001) : R.at(0, x0 * 0.9, -0.02, -0.036), b = i ? R.at(low, x0, -0.0215, 0.005) : R.at(0, x0, -0.027, -0.028);
      const c = R.at(i, x1, -0.0255, -0.016), d = R.at(i, x1 * 0.99, -0.0255, -0.0105), e = R.at(i, x1 * 0.92, -0.025, -0.003), f = R.at(i, x2, -0.0185, 0.003);
      out.push(R.tube([[...a, 0.0062], [...b, 0.0038], [...c, 0.003], [...d, 0.0024], [...e, 0.0012]], { mat: m1, round: true, bone: 1, n: 34, m: 16, at: () => ({ a: i ? low : PELVIS }) }));
      out.push(R.tube([[...c, 0.0044], [...d, 0.0046], [...e, 0.0042], [...f, 0.0062]], { mat: m2, round: true, bone: 1, n: 34, m: 16, at: () => ({ a: i }) }));
    }
    return out;
  };
  return R;
}
