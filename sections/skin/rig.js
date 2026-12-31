// Skin section: the real body surface of the anatomical model with a skeleton inside it, so that it can
// run, reach and turn. Also a fish body (lofted from cross-sections) used by two screens.
// Units: meters, y up, z to the front, +x = the body's left (as in the model).

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// joints of the model's pose (left side; the right side is mirrored)
export const J = {
  pelvis: [0, 0.96, 0], chest: [0, 1.2, -0.02], neck: [0, 1.46, -0.03],
  shoulder: [0.172, 1.395, -0.04], elbow: [0.224, 1.11, -0.035], wrist: [0.262, 0.862, 0.024], knuckle: [0.276, 0.79, 0.056],
  hip: [0.088, 0.93, 0], knee: [0.088, 0.5, -0.02], ankle: [0.088, 0.09, -0.045],
};
const ORDER = ['pelvis', 'chest', 'neck', 'shoulderL', 'elbowL', 'wristL', 'knuckleL', 'shoulderR', 'elbowR', 'wristR', 'knuckleR', 'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR'];
const PARENT = { chest: 'pelvis', neck: 'chest', shoulderL: 'chest', shoulderR: 'chest', elbowL: 'shoulderL', elbowR: 'shoulderR', wristL: 'elbowL', wristR: 'elbowR', knuckleL: 'wristL', knuckleR: 'wristR', hipL: 'pelvis', hipR: 'pelvis', kneeL: 'hipL', kneeR: 'hipR', ankleL: 'kneeL', ankleR: 'kneeR' };
const at = (n) => { const b = J[n.replace(/[LR]$/, '')]; return /R$/.test(n) ? [-b[0], b[1], b[2]] : b; };

// the gap between the arm and the trunk: the arm is outside this line
const GAP = [[0, 0.19], [0.75, 0.19], [0.9, 0.187], [1, 0.175], [1.06, 0.162], [1.12, 0.156], [1.2, 0.154], [1.28, 0.15], [1.36, 0.145], [2, 0.145]];
const gap = (y) => { let i = 1; while (GAP[i][0] < y) i++; const a = GAP[i - 1], b = GAP[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); };

function weigh(x, y, z) {
  const sg = x >= 0 ? 'L' : 'R', ax = Math.abs(x), w = {};
  const add = (n, v) => { if (v > 1e-4) w[n] = (w[n] || 0) + v; };
  // how much of this point belongs to the arm: a sharp line below the armpit, a soft one above it
  const soft = 0.004 + 0.034 * smooth(1.16, 1.3, y);
  const arm = y < 1.5 && y > 0.6 ? smooth(gap(y) - soft, gap(y) + soft, ax) * (1 - smooth(1.44, 1.5, y)) : 0;
  if (arm > 0) {
    const along = (a, b) => { const A = J[a], B = J[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2]; return ((ax - A[0]) * dx + (y - A[1]) * dy + (z - A[2]) * dz) / (dx * dx + dy * dy + dz * dz); };
    const e = smooth(0.86, 1.12, along('shoulder', 'elbow')), wr = smooth(0.88, 1.06, along('elbow', 'wrist')), k = smooth(0.7, 1.3, along('wrist', 'knuckle'));
    add('shoulder' + sg, arm * (1 - e)); add('elbow' + sg, arm * e * (1 - wr)); add('wrist' + sg, arm * e * wr * (1 - k)); add('knuckle' + sg, arm * e * wr * k);
  }
  const rest = 1 - arm;
  if (rest > 0) {
    const n = smooth(1.42, 1.5, y), c = smooth(0.98, 1.2, y), leg = 1 - smooth(0.82, 1.0, y - 0.35 * Math.max(0, ax - 0.06));
    const kn = 1 - smooth(0.43, 0.56, y), an = 1 - smooth(0.06, 0.13, y);
    const lr = leg * (y > 0.8 ? smooth(-0.03, 0.05, ax) : 1);
    add('neck', rest * n); add('chest', rest * (1 - n) * c); add('pelvis', rest * (1 - c) * (1 - lr));
    add('hip' + sg, rest * (1 - c) * lr * (1 - kn)); add('knee' + sg, rest * lr * (1 - c) * kn * (1 - an)); add('ankle' + sg, rest * (1 - c) * lr * kn * an);
  }
  return w;
}

// data = the arrays ctx.body gives; keep(x, y, z) cuts a piece out. split: cut every triangle in four (smoother close up).
// The work comes in slices with a pause between them, so the page can paint and answer a tap meanwhile.
const slices = () => { let t = performance.now(); return async () => { if (performance.now() - t > 24) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } }; };
export async function human(THREE, data, material, { keep = null, split = 0, move = null } = {}) {
  const rest = slices();
  const d = data['skin.skin'];
  const map = new Int32Array(d.pos.length / 3).fill(-1), P = [], A = [];
  let I = [];
  for (let i = 0; i < d.idx.length; i += 3) {
    const v = [d.idx[i], d.idx[i + 1], d.idx[i + 2]];
    if (keep && !keep((d.pos[v[0] * 3] + d.pos[v[1] * 3] + d.pos[v[2] * 3]) / 3, (d.pos[v[0] * 3 + 1] + d.pos[v[1] * 3 + 1] + d.pos[v[2] * 3 + 1]) / 3, (d.pos[v[0] * 3 + 2] + d.pos[v[1] * 3 + 2] + d.pos[v[2] * 3 + 2]) / 3)) continue;
    for (const k of v) {
      if (map[k] < 0) {
        map[k] = P.length / 3;
        const q = [d.pos[k * 3], d.pos[k * 3 + 1], d.pos[k * 3 + 2]];
        if (move) move(q);
        P.push(...q); A.push(0.3 + 0.7 * Math.pow(d.ao[k], 1.2));
      }
      I.push(map[k]);
    }
  }
  await rest();
  for (let n = 0; n < split; n++) ({ I } = subdivide(P, A, I));
  await rest();
  const g = new THREE.BufferGeometry(), nv = P.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  g.setAttribute('aRest', new THREE.BufferAttribute(new Float32Array(P), 3));
  for (let i = 0; i < nv; i++) g.attributes.color.setXYZ(i, A[i], A[i], A[i]);
  const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    if ((i & 127) === 0) await rest();
    const list = Object.entries(weigh(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = list.reduce((s, e) => s + e[1], 0) || 1;
    list.forEach(([n, v], k) => { si[i * 4 + k] = ORDER.indexOf(n); sw[i * 4 + k] = v / sum; });
    if (!list.length) sw[i * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(I);
  await rest();
  g.computeVertexNormals();
  await rest();
  const bones = {}, list = ORDER.map((n) => { const b = new THREE.Bone(); bones[n] = b; return b; });
  for (const n of ORDER) {
    const p = at(n), q = PARENT[n] ? at(PARENT[n]) : [0, 0, 0];
    bones[n].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (PARENT[n]) bones[PARENT[n]].add(bones[n]);
  }
  const mesh = new THREE.SkinnedMesh(g, material);
  mesh.frustumCulled = false;
  mesh.add(bones.pelvis);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list));
  return { mesh, bones, home: bones.pelvis.position.clone() };
}

// one round of Loop-style subdivision: new points are pulled toward the neighbors so the surface rounds off
function subdivide(P, A, I) {
  const edge = new Map(), out = [], n0 = P.length / 3;
  const opp = new Map(), ek = (a, b) => (a < b ? a * n0 + b : b * n0 + a);
  for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) { const k = ek(I[i + j], I[i + (j + 1) % 3]); const o = opp.get(k); if (o) o.push(I[i + (j + 2) % 3]); else opp.set(k, [I[i + (j + 2) % 3]]); }
  const src = P.slice();
  const mid = (a, b) => {
    const k = ek(a, b);
    let m = edge.get(k);
    if (m == null) {
      const o = opp.get(k); m = P.length / 3; edge.set(k, m);
      for (let c = 0; c < 3; c++) P.push(o.length === 2 ? 0.375 * (src[a * 3 + c] + src[b * 3 + c]) + 0.125 * (src[o[0] * 3 + c] + src[o[1] * 3 + c]) : 0.5 * (src[a * 3 + c] + src[b * 3 + c]));
      A.push((A[a] + A[b]) / 2);
    }
    return m;
  };
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const nb = Array.from({ length: n0 }, () => new Set()), rim = new Set();
  for (const [k, o] of opp) { const a = Math.floor(k / n0), b = k % n0; nb[a].add(b); nb[b].add(a); if (o.length < 2) { rim.add(a); rim.add(b); } }
  for (let i = 0; i < n0; i++) {
    if (rim.has(i)) continue;
    const n = nb[i].size, be = n > 3 ? 3 / (8 * n) : 3 / 16;
    for (let c = 0; c < 3; c++) { let s = 0; for (const j of nb[i]) s += src[j * 3 + c]; P[i * 3 + c] = src[i * 3 + c] * (1 - n * be) + s * be; }
  }
  return { I: out };
}

// The groin is drawn smooth under painted shorts.
export const modest = (q) => {
  const [x, y, z] = q, k = smooth(0.80, 0.84, y) * (1 - smooth(0.92, 0.97, y)) * (1 - smooth(0.045, 0.085, Math.abs(x))) * smooth(0.0, 0.03, z);
  if (k > 0) q[2] = z + (Math.min(z, 0.072) - z) * k;
};

// A running step. ph = stride phase in turns, k = how hard (0 standing .. 1 running), tired = 0..1 (bent, arms hanging).
export function run(h, ph, k, tired = 0) {
  const T = Math.PI * 2, b = h.bones, s = (o) => Math.sin(T * (ph + o));
  for (const [sd, o] of [['L', 0], ['R', 0.5]]) {
    const sw = s(o), c = Math.cos(T * (ph + o));
    b['hip' + sd].rotation.set(-k * (0.62 * sw + 0.22) - tired * 0.42, 0, 0);
    b['knee' + sd].rotation.set(k * (0.42 + 0.72 * Math.max(0, c) + 0.28 * Math.max(0, -sw) ) + tired * 0.3, 0, 0);
    b['ankle' + sd].rotation.set(k * (0.25 * sw - 0.05) + tired * 0.06, 0, 0);
    b['shoulder' + sd].rotation.set(k * (0.62 * sw + 0.08) * (1 - tired) - tired * 0.15, 0, (sd === 'L' ? -1 : 1) * (0.06 * k - 0.03));
    b['elbow' + sd].rotation.set(-(0.12 + 1.35 * k * (1 - 0.6 * tired)) + 0.18 * k * sw - tired * 0.2, 0, (sd === 'L' ? -1 : 1) * 0.12 * k);
    b['wrist' + sd].rotation.set(-0.1 * k, (sd === 'L' ? -1 : 1) * 1.1 * k, 0);
    b['knuckle' + sd].rotation.set(-0.75 * k, 0, 0);
  }
  b.pelvis.position.copy(h.home);
  b.pelvis.position.y += k * (0.018 * Math.cos(T * 2 * ph) - 0.035) - tired * 0.05;
  b.pelvis.rotation.set(0.06 * k + tired * 0.2, 0.12 * k * s(0), 0);
  b.chest.rotation.set(0.1 * k + tired * 0.5, -0.26 * k * s(0), 0);
  b.neck.rotation.set(-0.1 * k + tired * 0.12, 0.14 * k * s(0), 0);
}

/* ---------- a fish, lofted ---------- */
// prof: [s, half height up, half height down, half width] along the body from nose (s = 0) to tail root (s = 1).
// fins: [[s0, s1, ...outline points (s, y)], ...] thin plates in the middle plane; pect: flat side fins.
// Geometry: x forward (nose at +x 0.5 of the length), y up, z to the side. aS = s, for the swimming wave.
export function fish(THREE, { prof, tail, fins = [], pect = [], rings = 60, segs = 28, len = 1 }) {
  const P = [], S = [], K = [], I = [];
  const pr = (s) => { let i = 1; while (i < prof.length - 1 && prof[i][0] < s) i++; const a = prof[i - 1], b = prof[i], k = clamp((s - a[0]) / (b[0] - a[0])); const p0 = prof[Math.max(0, i - 2)], p3 = prof[Math.min(prof.length - 1, i + 1)]; return [1, 2, 3].map((j) => { const m1 = (b[j] - p0[j]) / Math.max(1e-4, b[0] - p0[0]) * (b[0] - a[0]), m2 = (p3[j] - a[j]) / Math.max(1e-4, p3[0] - a[0]) * (b[0] - a[0]), k2 = k * k, k3 = k2 * k; return Math.max(0, (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * b[j] + (k3 - k2) * m2); }); };
  for (let i = 0; i <= rings; i++) {
    const u = i / rings, s = u * u * (0.6 + 0.4 * u) + u * (1 - u) * 0.55, [up, dn, wd] = pr(Math.min(1, s));
    for (let j = 0; j <= segs; j++) { const a = j / segs * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); P.push(0.5 - s, q > 0 ? q * up : q * dn, c * wd); S.push(s); K.push(0); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  // a thin plate: outline points fan out from a spine line, so that it can bend with the body
  const plate = (pts, to) => {
    const n = 14, half = pts.length / 2;
    const line = (arr, k) => { const f = k * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(f)), r = f - i; return [arr[i][0] + (arr[i + 1][0] - arr[i][0]) * r, arr[i][1] + (arr[i + 1][1] - arr[i][1]) * r]; };
    const A = pts.slice(0, half), B = pts.slice(half).reverse(), m = 5;
    const base = P.length / 3;
    for (let i = 0; i <= n; i++) { const a = line(A, i / n), b = line(B, i / n); for (let j = 0; j <= m; j++) { const k = j / m, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k; const q = to(x, y); P.push(q[0], q[1], q[2]); S.push(x); K.push(0.35 + 0.65 * k); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  for (const f of [...fins, ...tail]) plate(f, (s, y) => [0.5 - s, y, 0]);
  for (const f of pect) for (const sg of [1, -1]) plate(f.pts, (s, w) => [0.5 - s, f.y - Math.abs(w) * (f.droop || 0), sg * w]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.map((v) => v * len)), 3));
  g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(S), 1));
  g.setAttribute('aFin', new THREE.BufferAttribute(new Float32Array(K), 1));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
// half-outlines: the first half runs along the body, the second half is the outer edge (reversed)
export const SHARK = {
  prof: [[0, 0, 0, 0], [0.02, 0.012, 0.01, 0.022], [0.08, 0.034, 0.028, 0.05], [0.2, 0.066, 0.052, 0.074], [0.36, 0.082, 0.064, 0.08], [0.55, 0.066, 0.052, 0.058], [0.72, 0.038, 0.032, 0.032], [0.86, 0.02, 0.018, 0.016], [0.95, 0.014, 0.012, 0.011], [1, 0.003, 0.003, 0.003]],
  fins: [[[0.36, 0.06], [0.42, 0.06], [0.46, 0.06], [0.5, 0.06], [0.565, 0.1], [0.565, 0.16], [0.555, 0.185], [0.5, 0.16]], [[0.76, 0.025], [0.82, 0.018], [0.86, 0.045], [0.82, 0.05]]],
  tail: [[[0.9, 0.0], [0.98, 0.0], [1.2, 0.2], [1.12, 0.2]], [[0.9, 0.0], [1.0, 0.0], [1.08, -0.11], [1.02, -0.12]]],
  pect: [{ pts: [[0.27, 0.05], [0.31, 0.05], [0.36, 0.05], [0.4, 0.05], [0.485, 0.15], [0.52, 0.24], [0.515, 0.268], [0.44, 0.22]], y: -0.035, droop: 0.3 }, { pts: [[0.64, 0.02], [0.66, 0.02], [0.69, 0.02], [0.71, 0.02], [0.735, 0.05], [0.75, 0.075], [0.745, 0.09], [0.695, 0.06]], y: -0.02, droop: 0.2 }],
};
export const TROUT = {
  prof: [[0, 0, 0, 0], [0.02, 0.02, 0.018, 0.013], [0.08, 0.05, 0.045, 0.03], [0.2, 0.088, 0.08, 0.05], [0.38, 0.11, 0.105, 0.058], [0.58, 0.09, 0.088, 0.044], [0.76, 0.055, 0.055, 0.025], [0.9, 0.036, 0.036, 0.013], [0.98, 0.04, 0.04, 0.006], [1, 0.036, 0.036, 0.002]],
  fins: [[[0.4, 0.1], [0.56, 0.085], [0.6, 0.155], [0.45, 0.2]], [[0.68, 0.06], [0.74, 0.05], [0.77, 0.085], [0.74, 0.09]], [[0.64, -0.07], [0.76, -0.05], [0.79, -0.12], [0.7, -0.155]], [[0.48, -0.09], [0.54, -0.085], [0.6, -0.145], [0.55, -0.15]]],
  tail: [[[0.93, 0.0], [0.95, 0.034], [1.2, 0.17], [1.11, 0.0]], [[0.93, 0.0], [0.95, -0.034], [1.2, -0.17], [1.11, 0.0]]],
  pect: [{ pts: [[0.24, 0.03], [0.28, 0.032], [0.38, 0.09], [0.35, 0.1]], y: -0.045, droop: 0.9 }],
};

export const armKeep = (sg = 1) => (x, y, z) => y < 1.36 && y > 0.6 && x * sg > gap(y) - 0.002;

// small shader helpers shared by the screens (names start with s so they never meet three's own)
export const NOISE = `
float sHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 sHash2(vec2 p) { return vec2(sHash(p), sHash(p + 17.31)); }
float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float sFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * 1.07 * sNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// light bent by waves on the water: thin bright lines that wander
float sCaustic(vec2 p, float t) { float c = 0.0; mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) { p = m * p * 1.35 + 3.1; vec2 q = p + 0.55 * vec2(sin(p.y * 1.7 + t), cos(p.x * 1.9 - t * 0.8)); c += pow(1.0 - abs(sin(q.x + sin(q.y))), 5.0); }
  return c / 3.0; }
// cells: distance to the nearest edge of an irregular mesh, and the cell's own number
vec2 sCells(vec2 p) { vec2 n = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + 0.15 + 0.7 * sHash2(n + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = sHash(n + g + 7.7); } else if (d < d2) d2 = d; }
  return vec2(sqrt(d2) - sqrt(d1), id); }
`;

// Adds code to a three material: vert = after begin_vertex, color = after the base color, out = before the final color.
export function patch(mat, uniforms, { head = '', vert = '', normal = '', color = '', rough = '', out = '' }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const put = (src, tag, code) => src.replace(`#include <${tag}>`, `#include <${tag}>\n${code}`);
    sh.vertexShader = head.split('//FRAG')[0] + '\n' + sh.vertexShader;
    sh.vertexShader = put(sh.vertexShader, 'begin_vertex', vert);
    sh.fragmentShader = (head.split('//FRAG')[1] || '') + '\n' + sh.fragmentShader;
    sh.fragmentShader = put(put(put(sh.fragmentShader, 'color_fragment', color), 'normal_fragment_maps', normal), 'roughnessmap_fragment', rough);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', out + '\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => head + vert + normal + color + rough + out;
  return mat;
}

// The skin of a swimming animal: a wave runs down the body, dark above and pale below.
export function swimMaterial(THREE, { top = 0x4c5660, belly = 0xd8dcd8, spots = 0, rim = 0 } = {}) {
  const u = { uPh: { value: 0 }, uAmp: { value: 0.05 }, uBend: { value: 0 }, uTop: { value: new THREE.Color(top) }, uBelly: { value: new THREE.Color(belly) }, uDark: { value: 1 }, uRim: { value: rim } };
  const mat = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), u, {
    head: `attribute float aS; attribute float aFin; uniform float uPh, uAmp, uBend; varying vec3 vP; varying float vS, vFin, vUp;
//FRAG
uniform vec3 uTop, uBelly; uniform float uDark, uRim; varying vec3 vP; varying float vS, vFin, vUp; ${NOISE}`,
    vert: `vP = position; vS = aS; vFin = aFin; vUp = normal.y;
      float sw = uAmp * (0.16 + aS * aS) * sin(6.2832 * (uPh - aS * 1.05)) - uBend * (aS - 0.35) * (aS - 0.35) * sign(aS - 0.35);
      transformed.z += sw;`,
    color: `float back = smoothstep(-0.35, 0.45, vUp + 0.35 * (sFbm(vP.xy * 14.0) - 0.5));
      back = mix(back, 0.62, step(0.01, vFin));
      vec3 hide = mix(uBelly, uTop, back);
      hide *= 0.82 + 0.36 * sFbm(vP.xz * 26.0 + vP.y * 9.0);
      ${spots ? 'hide *= 1.0 - 0.6 * smoothstep(0.62, 0.7, sNoise(vP.xy * 55.0)) * smoothstep(-0.2, 0.4, vUp);' : ''}
      hide *= mix(1.0, 0.8 + 0.2 * sin(vS * 160.0 + vP.y * 60.0), step(0.01, vFin) * 0.5);
      hide = mix(hide, uTop * (0.75 + 0.35 * vFin) * (0.85 + 0.3 * sFbm(vP.xz * 30.0 + vP.y * 22.0)), step(0.01, vFin) * 0.85);
      diffuseColor.rgb = hide * uDark;`,
    out: `float rimk = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5); outgoingLight += uRim * rimk * vec3(0.2, 0.5, 0.65);`,
  });
  return { mat, u };
}
// On a slow machine the picture is drawn with fewer pixels, so that the story still plays. Only while it
// plays: a still or a paused moment never changes.
export function pace(renderer, st, { slow = 42, least = 0.4 } = {}) {
  // not in Safari: there a canvas that changes size while it plays can go black (seen in headless WebKit)
  if (/applewebkit/i.test(navigator.userAgent) && !/chrome|chromium/i.test(navigator.userAgent)) return () => {};
  let last = 0, t0 = -1, n = 0, was = false;               // was: it played at the last call (the wait of a pause is no slow frame)
  return () => {
    const now = performance.now(), gap = now - last, t = st.t, ran = was;
    was = st.playing;
    if (last && ran && (t !== t0 || t < 0.05) && gap < 8000) {
      n = gap > slow ? n + (gap > 300 ? 9 : gap > 150 ? 3 : 1) : Math.max(0, n - 1);
      if (n > 8) { n = 0; const pr = renderer.getPixelRatio(); if (pr > least) renderer.setPixelRatio(Math.max(least, pr * (gap > 300 ? 0.5 : 0.75))); }
    }
    last = now; t0 = t;
  };
}
// Photos go to the graphics card one by one, not all inside the first frame.
export async function upload(ctx, { renderer }, texs) {
  for (const t of texs) { await new Promise((r) => setTimeout(r, 0)); if (ctx.dead) return false; if (t.image) renderer.initTexture(t); }
  return true;
}
// Waits until every shader is ready and the section has come in, without holding the page up. Stops if the visitor has moved on.
export async function ready(ctx, { renderer, scene, camera }) {
  const list = renderer.compile(scene, camera), done = (m) => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); };
  for (let k = 0; k < 200 && !ctx.dead && (k < 18 || ![...list].every(done)); k++) await new Promise((r) => setTimeout(r, 25));
  return !ctx.dead;
}