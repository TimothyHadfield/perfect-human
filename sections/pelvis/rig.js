// Pelvis: what its screens share. The real bones of the body model (assets/model/human.glb, BodyParts3D,
// CC BY 4.0), taken apart into the two hip bones, the sacrum and the thigh bones so each can move, a newborn's
// head made from the model's own skull, and the floor of muscle. Sources, numbers and what is drawn larger or
// simpler than life: docs/pelvis-knees-plan.md. Every picture is a function of the story time alone.

const Q = new URL(import.meta.url).search;
const M = await import('../brain/model.js' + Q);
const { tissue } = await import('../limbs/kit.js' + Q);
export { M, tissue };

/* ---------- numbers with a source (docs/pelvis-knees-plan.md) ---------- */
export const NARROW = 0.0998;            // the narrowest width of the canal, metres (mean of 24 populations)
export const HEAD = 0.095;               // a term newborn's head, side to side (average)
export const LONG = 0.115;               // and front to back (average)
export const GAP = { today: 0.003, open: 0.023 };   // how far the front joint opens: people today, a guinea pig
/* ---------- the model's own size, and how it is stretched to the numbers above ---------- */
export const MODEL_NARROW = 0.0905;      // between the spines of the sit bones, as the body model has them (a man's pelvis)
export const SX = NARROW / MODEL_NARROW, SZ = 1.25, Z0 = -0.04;
export const HINGE = [0.052 * SX, 0.955, Z0 + (-0.1 - Z0) * SZ], FRONT = Z0 + (0.02 - Z0) * SZ;
// (its lower edge spreads a little more: the published outlet is 11.95 cm wide, this man's is far narrower)
const low = (y) => { const k = Math.min(1, Math.max(0, (0.888 - y) / 0.05)); return k * k * (3 - 2 * k); };
export const stretch = (p) => [p[0] * SX * (1 + 0.3 * low(p[1])) , p[1], Z0 + (p[2] - Z0) * SZ];
// the turn of each hip bone about the joint behind it that opens the front by `gap` metres
export const turnFor = (gap) => Math.asin(gap / 2 / (FRONT - HINGE[2]));

// A piece of the model taken apart into the bones it is made of: [{ pos, idx, ao, lo, hi }], biggest first.
// fine: one round of smoothing subdivision, for the pieces the model has only coarsely.
export function bones(part, { move = null, fine = false } = {}) {
  const { pos, idx, ao } = part, n = pos.length / 3, at = new Map(), up = new Int32Array(n);
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos[i * 3] * 1e5) + ',' + Math.round(pos[i * 3 + 1] * 1e5) + ',' + Math.round(pos[i * 3 + 2] * 1e5);
    if (!at.has(k)) at.set(k, i);
    up[i] = at.get(k);
  }
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); up[find(idx[i + 1])] = a; up[find(idx[i + 2])] = a; }
  const out = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const r = find(idx[i]);
    if (!out.has(r)) out.set(r, { P: [], A: [], I: [], map: new Map(), lo: [9, 9, 9], hi: [-9, -9, -9] });
    const o = out.get(r);
    for (let j = 0; j < 3; j++) {
      const k = idx[i + j];
      if (!o.map.has(k)) {
        o.map.set(k, o.A.length);
        for (let c = 0; c < 3; c++) { o.lo[c] = Math.min(o.lo[c], pos[k * 3 + c]); o.hi[c] = Math.max(o.hi[c], pos[k * 3 + c]); }
        const q = [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
        o.P.push(...(move ? move(q) : q)); o.A.push(ao[k]);
      }
      o.I.push(o.map.get(k));
    }
  }
  const list = [...out.values()].sort((a, b) => b.A.length - a.A.length).map((o) => ({ pos: o.P, ao: o.A, idx: o.I, lo: o.lo, hi: o.hi }));
  return Array.from({ length: +fine }).reduce((l) => l.map(finer), list);
}
function normals(pos, idx) {
  const N = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [a, b, c]) for (let d = 0; d < 3; d++) N[k + d] += n[d];
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
function finer(o) {
  const P = o.pos.slice(), A = o.ao.slice(), I = [], N = normals(o.pos, o.idx), mid = new Map();
  const half = (a, b) => {
    const key = a < b ? a + ',' + b : b + ',' + a;
    if (mid.has(key)) return mid.get(key);
    const m = [0, 1, 2].map((c) => (P[a * 3 + c] + P[b * 3 + c]) / 2), r = [0, 0, 0];
    for (const k of [a, b]) {      // the middle of the edge, pulled onto both ends' tangent planes
      const d = [0, 1, 2].reduce((s, c) => s + (m[c] - P[k * 3 + c]) * N[k * 3 + c], 0);
      for (let c = 0; c < 3; c++) r[c] += (m[c] - d * N[k * 3 + c]) / 2;
    }
    const i = A.length;
    for (let c = 0; c < 3; c++) P.push(m[c] + (r[c] - m[c]) * 0.75);
    A.push((A[a] + A[b]) / 2); mid.set(key, i);
    return i;
  };
  for (let i = 0; i < o.idx.length; i += 3) {
    const [a, b, c] = [o.idx[i], o.idx[i + 1], o.idx[i + 2]], x = half(a, b), y = half(b, c), z = half(c, a);
    I.push(a, x, z, x, b, y, z, y, c, x, y, z);
  }
  return { ...o, pos: P, ao: A, idx: I };
}
export function solid(T, o, mat, pivot = [0, 0, 0]) {
  const g = new T.BufferGeometry(), P = new Float32Array(o.pos);
  for (let i = 0; i < P.length; i += 3) for (let c = 0; c < 3; c++) P[i + c] -= pivot[c];
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('shade', new T.BufferAttribute(new Float32Array(o.ao), 1));
  g.setAttribute('normal', new T.BufferAttribute(normals(o.pos, o.idx), 3));
  g.setIndex(o.idx);
  const m = new T.Mesh(g, mat);
  m.position.set(...pivot); m.frustumCulled = false;
  return m;
}
export const ivory = (T, double = false) => tissue(T, { color: 0xdcd0b8, rim: 0xe8dcc0, double });

// A patch of light on a bone (0 or 1), at a point of the bone's own frame: strain, warmth, a joint waking.
export function glow(mesh, i, p, r, rgb, a) {
  const u = mesh.material.uniforms, o = mesh.userData.at || [0, 0, 0];
  u.uSrc.value[i].set(p[0] - o[0], p[1] - o[1], p[2] - o[2], r);
  u.uGlow.value[i].set(rgb[0], rgb[1], rgb[2], a);
}

// Everything beyond a plane is gone, with a clean edge (the tissue material's own cut).
export function cut(m, c, d) { const u = m.material.uniforms; u.uClip.value = 1; u.uClipC.value.set(...c); u.uClipD.value.set(...d); u.uClipR.value = 9; }

// The pelvis: hips[0] = the body's right (x < 0), hips[1] = its left. open(gap) turns them apart at the front.
export function pelvis(T, S, { front = null } = {}) {      // front: everything before that z is cut away
  const group = new T.Group(), list = bones(S.body['pelvis.bone'], { move: stretch });
  const hips = [null, null];
  let sacrum = null;
  for (const o of list) {
    const left = o.lo[0] > 0 ? 1 : o.hi[0] < 0 ? 0 : 2, pivot = left === 2 ? [0, HINGE[1], HINGE[2]] : [HINGE[0] * (left ? 1 : -1), HINGE[1], HINGE[2]];
    const m = solid(T, o, ivory(T, front != null), pivot);
    if (front != null) cut(m, [0, 0, front - pivot[2]], [0, 0, 1]);
    m.userData.at = pivot;
    if (left === 2) sacrum = m; else hips[left] = m;
    group.add(m);
  }
  return { group, hips, sacrum, all: [...hips, sacrum], open(gap) { const a = turnFor(gap); hips[0].rotation.y = -a; hips[1].rotation.y = a; }, tail(a) { sacrum.rotation.x = a; } };
}
// The thigh bone of each side with the knee end it carries; swing(a, b) turns them in the hip (radians, + forward).
export function thighs(T, S, { out = 0.085 * (SX - 1) } = {}) {
  const group = new T.Group(), hip = [0.0865, 0.888, -0.02];
  const list = bones(S.body['limbs.leg'], { fine: true }).filter((o) => o.hi[1] > 0.8).concat(bones(S.body['knees.bone'], { fine: true }).filter((o) => o.hi[1] > 0.5));
  const sides = [-1, 1].map((sx) => {
    const g = new T.Group();
    g.position.set(sx * (hip[0] + out), hip[1], hip[2]);
    for (const o of list) if (o.lo[0] * sx > 0 || o.hi[0] * sx > 0 && o.lo[0] * sx >= 0) { const m = solid(T, o, ivory(T), [sx * hip[0], hip[1], hip[2]]); m.position.set(0, 0, 0); g.add(m); }
    group.add(g);
    return g;
  });
  return { group, sides, swing(a, b) { sides[0].rotation.x = -a; sides[1].rotation.x = -b; } };
}

/* ---------- the newborn's head ----------
   The model's own skull, reshaped the way a newborn's differs: a big round braincase, a small face, and the
   soft gaps between the plates still open. Its own frame: the crown leads down -y, the face looks to -z. */
const HVS = `attribute float shade; varying vec3 vN, vV, vP; varying float vAo; uniform float uMold;
void main() { vP = position; vAo = shade; vec3 p = position; p.xz *= 1.0 - 0.07 * uMold * smoothstep(0.035, -0.05, p.y); p.y *= 1.0 + 0.07 * uMold;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const HFS = `precision highp float; varying vec3 vN, vV, vP; varying float vAo; uniform float uPress;
void main() { vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
  vec3 L = normalize(vec3(-0.45, 0.62, 0.64)); float key = max(dot(n, L), 0.0), fr = pow(1.0 - abs(dot(n, v)), 2.4);
  vec3 q = vP / 0.05;
  float mid = smoothstep(0.1, 0.03, abs(q.x) + 0.05 * sin(q.z * 22.0) * 0.25) * smoothstep(0.1, -0.2, q.y);                       // the seam along the middle
  float cross = smoothstep(0.1, 0.03, abs(q.z + 0.22 + 0.04 * sin(q.x * 24.0))) * smoothstep(0.0, -0.3, q.y);
  float soft = smoothstep(0.3, 0.2, abs(q.x) * 1.15 + abs(q.z + 0.22)) * smoothstep(0.0, -0.4, q.y);                              // the soft spot
  vec3 base = mix(vec3(0.92, 0.83, 0.72), vec3(0.82, 0.5, 0.46), max(soft, max(mid, cross) * 0.75));
  base = mix(base, vec3(1.0, 0.42, 0.28), uPress * smoothstep(0.55, 0.95, abs(q.x)) * smoothstep(0.9, 0.0, abs(q.y)) * 0.75);
  vec3 c = base * (0.24 + 0.26 * (0.5 + 0.5 * n.y) + 0.72 * key) * mix(0.6, 1.0, vAo) + vec3(0.5, 0.66, 1.0) * fr * 0.16 + pow(max(dot(reflect(-L, n), v), 0.0), 24.0) * 0.16;
  gl_FragColor = vec4(c, 1.0); }`;
export function newborn(T, S) {
  const part = S.body['skull.bone'], C = [0, 1.632, -0.018], a = 0.72, ca = Math.cos(a), sa = Math.sin(a);
  const k = HEAD / 0.151, kz = LONG / 0.2;
  const pos = new Float32Array(part.pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    let x = (part.pos[i] - C[0]) * k, y = (part.pos[i + 1] - C[1]) * k * 1.04, z = (part.pos[i + 2] - C[2]) * kz;
    const face = Math.min(1, Math.max(0, (-y - 0.004) / 0.06)) * Math.min(1, Math.max(0, (z + 0.02) / 0.05));   // the face is small
    y *= 1 - 0.36 * face; z *= 1 - 0.14 * face; x *= 1 - 0.12 * face;
    // turned over: the crown leads downward, the chin is tucked on the chest
    const yy = -y, zz = -z;
    pos[i] = x; pos[i + 1] = yy * ca - zz * sa * -1; pos[i + 2] = zz * ca - yy * sa;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('shade', new T.BufferAttribute(part.ao, 1));
  g.setIndex(new T.BufferAttribute(part.idx, 1));
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: HVS, fragmentShader: HFS, side: T.DoubleSide, uniforms: { uMold: { value: 0 }, uPress: { value: 0 } } }));
  m.frustumCulled = false;
  // what shows through the openings of the face: bone, not the hollow inside
  const inner = new T.Mesh(new T.SphereGeometry(1, 32, 24), m.material);
  inner.geometry.setAttribute('shade', new T.BufferAttribute(new Float32Array(inner.geometry.attributes.position.count).fill(0.75), 1));
  inner.geometry.scale(HEAD * 0.42, HEAD * 0.4, LONG * 0.4); inner.frustumCulled = false; m.add(inner);
  return m;
}
// The way through, after the stretch: in over the brim, down between the spines, forward under the front joint.
export const WAY = [[0, 1.04, 0.105], [0, 0.99, 0.085], [0, 0.945, 0.044], [0, 0.908, -0.012], [0, 0.872, -0.042], [0, 0.835, -0.05], [0, 0.795, -0.035], [0, 0.755, 0.01], [0, 0.73, 0.06]];
export function way(T) {
  const c = new T.CatmullRomCurve3(WAY.map((p) => new T.Vector3(...p))), p = new T.Vector3(), t = new T.Vector3(), d = new T.Vector3(0, -1, 0), q = new T.Quaternion(), r = new T.Quaternion();
  return {
    // head at share s of the way; it enters sideways and turns a quarter on the way down
    put(mesh, s, turn) {
      s = Math.min(1, Math.max(0, s));
      c.getPoint(s, p); c.getTangent(s, t);
      mesh.position.copy(p);
      q.setFromUnitVectors(d, t); r.setFromAxisAngle(d, (1 - turn) * 0.75);
      mesh.quaternion.copy(q).multiply(r);
    },
  };
}

/* ---------- words on the picture ---------- */
export function word(g, kit, s, x, y, { size = 12, color = '#dfe6f2', align = 'left', weight = 600, a = 1 } = {}) {
  if (a <= 0.01) return;
  g.save(); g.globalAlpha *= a;
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 3.5; g.strokeStyle = 'rgba(6,8,12,.85)'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
  g.restore();
}
// A word with a line to a point of the scene; dx, dy as shares of the view.
export function pointer(S, kit, box, p, s, a, dx, dy, color = '#dfe6f2') {
  if (a <= 0.01) return;
  const g = S.over.g, q = S.at(p, box), size = kit.clamp(12 * Math.min(box.w, box.h) / 367, 12, 15);
  const wide = s.length * size * 0.58, right = dx >= 0, x = right ? Math.min(q[0] + dx * box.w, box.x + box.w - 10 - wide) : Math.max(q[0] + dx * box.w, box.x + 10 + wide), y = kit.clamp(q[1] + dy * box.h, 46, box.h - 26);
  g.save(); g.globalAlpha = a;      // a dark line under the light one, so it also shows on pale bone
  for (const [c, w] of [['rgba(6,8,12,.6)', 3], ['rgba(255,255,255,.75)', 1]]) {
    g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(x + (right ? -5 : 5), y); g.stroke();
    g.beginPath(); g.arc(q[0], q[1], 1.7 + w * 0.6, 0, 6.2832); g.fill();
  }
  g.restore();
  word(g, kit, s, x, y, { size, color, align: right ? 'left' : 'right', a });
}
// A measured line between two points of the scene, with its length written on it.
export function span(S, kit, box, p, q, s, a, color = '#56c7b0', dy = -14) {
  if (a <= 0.01) return;
  const g = S.over.g, A = S.at(p, box, [0, 0]), B = S.at(q, box, [0, 0]), size = kit.clamp(13 * Math.min(box.w, box.h) / 367, 12.5, 17);
  g.save(); g.globalAlpha = a; g.lineCap = 'round';
  for (const [w, c] of [[5, 'rgba(6,8,12,.7)'], [2, color]]) {
    g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]);
    for (const e of [A, B]) { g.moveTo(e[0], e[1] - 6); g.lineTo(e[0], e[1] + 6); }
    g.stroke();
  }
  g.restore();
  word(g, kit, s, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + dy, { size, color: '#fff', align: 'center', weight: 700, a });
}
// A bar with its name; v 0..1.
export function bar(g, kit, x, y, w, s, v, color, size = 12) {
  word(g, kit, 'Not to scale', x, y - 16 - size * 1.35, { size: Math.max(11, size - 2), weight: 500, color: '#aab4c6' });
  word(g, kit, s, x, y - 14, { size, weight: 500 });
  g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(8,11,18,.8)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
  g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.17)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
  if (v > 0.005) { g.strokeStyle = color; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * Math.min(1, v), y); g.stroke(); }
}
// What no one has built or tested is marked so on the picture, on the Perfect side (spec); what is drawn larger than
// life or without data, on both (ex: 0..1).
export function guess(S, kit, box, spec = 1, ex = 0, y = box.h - 14) {
  const at = { size: 11.5, weight: 500, color: '#e8c77a' }, g = S.over.g;
  if (spec) { word(g, kit, 'Speculative', box.x + 12, y, { ...at, a: 1 - ex }); word(g, kit, 'Speculative · exaggerated', box.x + 12, y, { ...at, a: ex }); }
  else word(g, kit, 'Exaggerated', box.x + 12, y, { ...at, a: ex });
}

// Camera keys: [{ at, target, size, yaw, pitch, shift }], eased from one to the next.
export function shots(kit, keys) {
  const mix = (a, b, k) => a + (b - a) * k;
  return (t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].at) i++;
    const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)], k = a === b ? 0 : kit.smooth(a.at, b.at, t);
    return { target: [0, 1, 2].map((c) => mix(a.target[c], b.target[c], k)), size: [0, 1].map((c) => a.size[c] * Math.pow(b.size[c] / a.size[c], k)), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), shift: [0, 1].map((c) => mix((a.shift || [0, 0])[c], (b.shift || [0, 0])[c], k)) };
  };
}
export const stepping = (t, rate = 1.15) => Math.sin(t * rate * Math.PI * 2);
