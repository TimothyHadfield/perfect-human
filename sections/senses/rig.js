// Extra senses: the site's own body, made able to move.
// The bones and the skin are the BodyParts3D model the home screen already shows (assets/model/human.glb,
// CC BY 4.0, credited in the site's "?" sheet). Each bone is found as a connected piece of that model and
// hung on a joint; the skin follows the bones under it. Used by the fall, the two swims and the reaching arm.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

import { fetchModel } from '../../js/again.js';

const HERE = new URL(import.meta.url);
const KEEP = ['spine.bone', 'spine.disc', 'pelvis.bone', 'knees.bone', 'limbs.leg', 'limbs.arm', 'limbs.hand', 'limbs.foot', 'skull.bone', 'skull.teeth', 'ribs.bone', 'ribs.cartilage', 'girdle.bone'];
// The joints. An arm is ARM + 3 * side (upper arm, then forearm, then hand); a leg is LEG + 3 * side (thigh, shank, foot).
export const LUMBAR = 1, THORAX = 6, NECK = 7, HEAD = 9, ARM = 10, LEG = 16, BONES = 22;
const PARENT = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 10, 11, 6, 13, 14, 0, 16, 17, 0, 19, 20];

// Sorting the model into bones is slow (seconds on a phone), and its answer is the same every time: it is
// worked out once and kept for every later screen.
const sorted = new WeakMap(), weighed = new WeakMap();

// The model's bone meshes, every bone piece given to one joint.
function sort(THREE, gltf) {
  gltf.scene.updateMatrixWorld(true);
  const parts = [], v = new THREE.Vector3();
  gltf.scene.traverse((o) => {
    const ud = o.userData || {}, key = ud.id + '.' + ud.sub;
    if (!o.isMesh || ud.role === 'pick' || !KEEP.includes(key) || !o.geometry.index) return;
    const pa = o.geometry.attributes.position, ca = o.geometry.attributes.color, idx = o.geometry.index.array, n = pa.count;
    const pos = new Float32Array(n * 3), shade = new Float32Array(n), par = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      shade[i] = ca ? ca.getX(i) : 1; par[i] = i;
    }
    // single bones: the connected pieces of the mesh
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]); par[find(idx[t + 1])] = a; par[find(idx[t + 2])] = a; }
    const map = new Map();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      let pc = map.get(r);
      if (!pc) { pc = { verts: [], lo: [9, 9, 9], hi: [-9, -9, -9], bone: 0 }; map.set(r, pc); }
      pc.verts.push(i);
      for (let a = 0; a < 3; a++) { const x = pos[i * 3 + a]; if (x < pc.lo[a]) pc.lo[a] = x; if (x > pc.hi[a]) pc.hi[a] = x; }
    }
    parts.push({ key, pos, shade, idx, n, pieces: [...map.values()] });
  });
  const get = (key) => parts.find((p) => p.key === key);
  if (KEEP.some((k) => !get(k))) return null;

  const mid = (pc, a) => (pc.lo[a] + pc.hi[a]) / 2;
  const centre = (pc) => [mid(pc, 0), mid(pc, 1), mid(pc, 2)];
  const sideOf = (pc) => (mid(pc, 0) > 0 ? 0 : 1);
  const avg = (part, list, pred) => {                           // the middle of the vertices that pass
    let n = 0; const s = [0, 0, 0];
    for (const pc of list) for (const i of pc.verts) {
      const x = part.pos[i * 3], y = part.pos[i * 3 + 1], z = part.pos[i * 3 + 2];
      if (pred(x, y, z)) { s[0] += x; s[1] += y; s[2] += z; n++; }
    }
    return n ? s.map((q) => q / n) : centre(list[0]);
  };
  const byHeight = (a, b) => mid(a, 1) - mid(b, 1);
  const pivots = Array.from({ length: BONES }, () => [0, 0, 0]);

  // the spine: 24 vertebrae from the lowest up, and the discs between them
  const sp = get('spine.bone'), dc = get('spine.disc');
  const vert = [...sp.pieces].sort(byHeight), disc = [...dc.pieces].sort(byHeight);
  const spineBone = (i) => (i < 5 ? LUMBAR + i : i < 17 ? THORAX : i < 20 ? NECK : i < 23 ? NECK + 1 : HEAD);
  vert.forEach((pc, i) => { pc.bone = spineBone(Math.round(i * 23 / Math.max(1, vert.length - 1))); });
  disc.forEach((pc, i) => { pc.bone = spineBone(Math.round(i * 22 / Math.max(1, disc.length - 1))); });
  const discAt = (i) => centre(disc[Math.min(disc.length - 1, i)]);
  for (let i = 0; i < 5; i++) pivots[LUMBAR + i] = discAt(i);
  pivots[THORAX] = discAt(5); pivots[NECK] = discAt(17); pivots[NECK + 1] = discAt(20);
  const atlas = vert[vert.length - 1];
  pivots[HEAD] = [0, atlas.lo[1], mid(atlas, 2)];
  const pv = get('pelvis.bone');
  const plo = Math.min(...pv.pieces.map((p) => p.lo[1])), phi = Math.max(...pv.pieces.map((p) => p.hi[1]));
  pivots[0] = [0, (plo + phi) / 2, pivots[LUMBAR][2]];
  for (const k of ['skull.bone', 'skull.teeth']) for (const pc of get(k).pieces) pc.bone = HEAD;
  for (const k of ['ribs.bone', 'ribs.cartilage', 'girdle.bone']) for (const pc of get(k).pieces) pc.bone = THORAX;

  // arms and legs: the long bone that starts highest is the upper one
  const arm = get('limbs.arm'), leg = get('limbs.leg'), knee = get('knees.bone'), hand = get('limbs.hand'), foot = get('limbs.foot');
  for (let s = 0; s < 2; s++) {
    const mine = (part) => part.pieces.filter((pc) => sideOf(pc) === s);
    const top = (list) => list.reduce((a, b) => (b.hi[1] > a.hi[1] ? b : a));
    const a = ARM + 3 * s, l = LEG + 3 * s;
    const arms = mine(arm), hum = top(arms), fore = arms.filter((pc) => pc !== hum);
    hum.bone = a; for (const pc of fore) pc.bone = a + 1;
    for (const pc of mine(hand)) pc.bone = a + 2;
    pivots[a] = avg(arm, [hum], (x, y) => y > hum.hi[1] - 0.04);
    pivots[a + 1] = avg(arm, [hum], (x, y) => y < hum.lo[1] + 0.03);
    const wrist = Math.min(...fore.map((pc) => pc.lo[1]));
    pivots[a + 2] = fore.length ? avg(arm, fore, (x, y) => y < wrist + 0.02) : pivots[a + 1];
    const legs = mine(leg), fem = top(legs), shin = legs.filter((pc) => pc !== fem);
    const knees = mine(knee), cap = top(knees);
    fem.bone = l; cap.bone = l;
    for (const pc of shin) pc.bone = l + 1;
    for (const pc of knees) if (pc !== cap) pc.bone = l + 1;
    for (const pc of mine(foot)) pc.bone = l + 2;
    const inner = Math.min(Math.abs(fem.lo[0]), Math.abs(fem.hi[0]));
    pivots[l] = avg(leg, [fem], (x, y) => y > fem.hi[1] - 0.05 && Math.abs(x) < inner + 0.045);
    pivots[l + 1] = avg(knee, [cap], (x, y) => y < cap.lo[1] + 0.045);
    const ankle = Math.min(...shin.map((pc) => pc.lo[1]));
    pivots[l + 2] = shin.length ? avg(leg, shin, (x, y) => y < ankle + 0.03) : pivots[l + 1];
  }

  // Every bone piece follows exactly one joint, so each joint gets one rigid mesh of its own pieces
  // (the graphics chip then has nothing to bend: only the skin is truly skinned).
  let total = 0, tris = 0;
  for (const p of parts) { p.base = total; total += p.n; tris += p.idx.length; }
  const position = new Float32Array(total * 3), color = new Float32Array(total * 3);
  const skinIndex = new Uint16Array(total * 4), index = new Uint32Array(tris);
  let at = 0;
  for (const p of parts) {
    position.set(p.pos, p.base * 3);
    for (let i = 0; i < p.n; i++) { const f = 0.3 + 0.7 * Math.pow(p.shade[i], 1.25); color[(p.base + i) * 3] = f; color[(p.base + i) * 3 + 1] = f; color[(p.base + i) * 3 + 2] = f; }
    for (const pc of p.pieces) for (const i of pc.verts) skinIndex[(p.base + i) * 4] = pc.bone;
    for (let i = 0; i < p.idx.length; i++) index[at++] = p.idx[i] + p.base;
  }
  return { pivots, position, color, skinIndex, index, total, cells: new Map() };
}

// One body for one screen: fresh joints and meshes on the sorted model.
export function buildBody(THREE, gltf, opts = {}) {
  let k = sorted.get(gltf);
  if (!k) { k = sort(THREE, gltf); if (!k) return null; sorted.set(gltf, k); }
  const { pivots, position, color, skinIndex, index, total } = k;

  const bones = pivots.map(() => new THREE.Bone());
  bones.forEach((b, i) => {
    const p = pivots[i], q = PARENT[i] < 0 ? [0, 0, 0] : pivots[PARENT[i]];
    b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (PARENT[i] >= 0) bones[PARENT[i]].add(b);
  });
  const mesh = new THREE.Group();
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  const rig = { skeleton: new THREE.Skeleton(bones), bindMatrix: new THREE.Matrix4() };
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe2d6bd, roughness: 0.6, metalness: 0, vertexColors: true });
  // The model's bones are far finer than this picture can show (155 thousand triangles). Points that fall
  // in the same 6 mm box become one point, and triangles that close up are dropped: well under half the work.
  const CELL = opts.cell || 0.006;
  if (opts.bones !== false && !k.cells.has(CELL)) {
    const boxes = bones.map(() => new Map()), sums = bones.map(() => []), group = new Int32Array(total), I = bones.map(() => []);
    for (let v = 0; v < total; v++) {
      const b = skinIndex[v * 4], x = position[v * 3], y = position[v * 3 + 1], z = position[v * 3 + 2];
      const key = (Math.round(x / CELL) + 2048) * 16777216 + (Math.round(y / CELL) + 2048) * 4096 + Math.round(z / CELL) + 2048;
      let id = boxes[b].get(key);
      if (id === undefined) { id = sums[b].length / 5; boxes[b].set(key, id); sums[b].push(0, 0, 0, 0, 0); }
      const a = sums[b], o = id * 5;
      a[o] += x; a[o + 1] += y; a[o + 2] += z; a[o + 3] += color[v * 3]; a[o + 4]++;
      group[v] = id;
    }
    for (let i = 0; i < index.length; i += 3) {
      const b = skinIndex[index[i] * 4], a0 = group[index[i]], a1 = group[index[i + 1]], a2 = group[index[i + 2]];
      if (a0 !== a1 && a1 !== a2 && a0 !== a2) I[b].push(a0, a1, a2);
    }
    k.cells.set(CELL, { sums, I });
  }
  const { sums, I } = k.cells.get(CELL) || {};
  const shell = opts.skin === false ? null : buildShell(THREE, gltf, position, skinIndex, total, rig, opts);
  bones.forEach((bone, b) => {
    if (opts.bones === false || !I[b].length) return;
    const a = sums[b], n = a.length / 5, P = new Float32Array(n * 3), C = new Float32Array(n * 3), pv = pivots[b];
    for (let k = 0; k < n; k++) {
      const o = k * 5, w = 1 / a[o + 4];
      P[k * 3] = a[o] * w - pv[0]; P[k * 3 + 1] = a[o + 1] * w - pv[1]; P[k * 3 + 2] = a[o + 2] * w - pv[2];
      C[k * 3] = C[k * 3 + 1] = C[k * 3 + 2] = a[o + 3] * w;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(I[b]), 1));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, boneMat);
    m.frustumCulled = false;
    bone.add(m);
  });
  // a thin sample of the surface, to find what touches the ground: [bone, x, y, z in that bone's own space]
  const samples = [];
  const from = shell ? { pos: shell.pos, n: shell.pos.length / 3, bone: (i) => shell.bone[i], every: 7 } : { pos: position, n: total, bone: (i) => skinIndex[i * 4], every: 23 };
  for (let i = 0; i < from.n; i += from.every) { const b = from.bone(i), p = pivots[b]; samples.push(b, from.pos[i * 3] - p[0], from.pos[i * 3 + 1] - p[1], from.pos[i * 3 + 2] - p[2]); }
  return { mesh, shell: shell && shell.mesh, bones, samples, pivots };
}

// The model's skin, hung on the same joints: the see-through shell of the home screen, here able to move.
// Each point of skin follows the bone it lies over, and the hand-over between bones is smoothed so that
// knees, hips and shoulders bend instead of tearing.
const SHELL_VERT = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  vN = normalMatrix * objectNormal; vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const SHELL_FRAG = `
uniform vec3 uColor;
varying vec3 vN; varying vec3 vV;
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float rim = pow(1.0 - abs(dot(n, v)), 1.7);
  vec3 h = normalize(normalize(vec3(-0.45, 0.65, 0.6)) + v);
  float spec = pow(max(dot(n, h), 0.0), 40.0) * 0.35;
  gl_FragColor = vec4(uColor * (0.84 + 0.16 * n.y) + vec3(spec), clamp(0.13 + 0.72 * rim + spec, 0.0, 1.0));
  #include <colorspace_fragment>
}`;
function buildShell(THREE, gltf, bonePos, boneIndex, boneCount, skeletonMesh, opts) {
  let s = weighed.get(gltf);
  if (!s) { s = weigh(THREE, gltf, bonePos, boneIndex, boneCount); if (!s) return null; weighed.set(gltf, s); }
  const { pos, idx, skinIndex, skinWeight, bone } = s;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  let use = idx.slice();
  if (opts.only) {                                              // only the skin over some joints (an arm, say)
    const keep = [];
    for (let t = 0; t < idx.length; t += 3) if (opts.only(bone[idx[t]]) && opts.only(bone[idx[t + 1]]) && opts.only(bone[idx[t + 2]])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    use = new Uint32Array(keep);
  }
  geo.setIndex(new THREE.BufferAttribute(use, 1));
  geo.computeVertexNormals();
  const solid = opts.skin === 'solid';
  const mat = solid
    ? new THREE.MeshStandardMaterial({ color: opts.color || 0xd9b7a0, roughness: 0.6, metalness: 0 })
    : new THREE.ShaderMaterial({ vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, uniforms: { uColor: { value: new THREE.Color(opts.color || 0xe6d8c8) } }, transparent: true, depthWrite: false });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(skeletonMesh.skeleton, skeletonMesh.bindMatrix);
  mesh.frustumCulled = false; if (!solid) mesh.renderOrder = 2;
  return { mesh, pos, bone };
}

// Which joints each point of the skin follows, and how much.
function weigh(THREE, gltf, bonePos, boneIndex, boneCount) {
  let node = null;
  gltf.scene.traverse((o) => { const ud = o.userData || {}; if (o.isMesh && ud.role === 'part' && ud.id === 'skin' && o.geometry.index) node = o; });
  if (!node) return null;
  const pa = node.geometry.attributes.position, idx = node.geometry.index.array, n = pa.count, v = new THREE.Vector3();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(node.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
  // the skeleton, thinned and sorted into slabs by height and, in each slab, from side to side, so that the
  // nearest bone is quick to find
  const SLAB = 0.03, slabs = [], inner = new Float32Array(BONES).fill(9);
  for (let i = 0; i < boneCount; i++) { const b = boneIndex[i * 4], ax = Math.abs(bonePos[i * 3]); if (ax < inner[b]) inner[b] = ax; }
  for (let i = 0; i < boneCount; i += 4) { const k = Math.max(0, Math.floor(bonePos[i * 3 + 1] / SLAB)); (slabs[k] || (slabs[k] = [])).push(i); }
  for (const list of slabs) if (list) list.sort((p, q) => bonePos[p * 3] - bonePos[q * 3]);
  let w = new Float32Array(n * BONES), w2 = new Float32Array(n * BONES), has = new Int32Array(n), has2 = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], k0 = Math.floor(y / SLAB);
    let best = 1e9, bone = 0;
    for (let s = 0; s <= 8; s++) {                               // this point's own slab first, then the ones above and below
      const k = k0 + ((s & 1) ? (s + 1) >> 1 : -(s >> 1)), list = k < 0 ? null : slabs[k];
      if (!list) continue;
      let lo = 0, hi = list.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (bonePos[list[mid] * 3] < x) lo = mid + 1; else hi = mid; }
      for (let dir = 1; dir >= -1; dir -= 2) {                   // outward to each side, until too far to the side to win
        for (let m = dir > 0 ? lo : lo - 1; m >= 0 && m < list.length; m += dir) {
          const j = list[m], dx = bonePos[j * 3] - x;
          if (dx * dx >= best) break;
          const b = boneIndex[j * 4];
          // an arm hangs beside the hip: skin nearer the middle than the arm's own bones belongs to the trunk or the leg
          if (b >= ARM && b < LEG && (Math.abs(x) < inner[b] - 0.035 || x * bonePos[j * 3] < 0)) continue;
          const dy = bonePos[j * 3 + 1] - y, dz = bonePos[j * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz;
          if (d < best) { best = d; bone = b; }
        }
      }
    }
    w[i * BONES + bone] = 1; has[i] = 1 << bone;
  }
  const count = new Float32Array(n);
  for (let t = 0; t < idx.length; t++) count[idx[t]] += 2;
  // Ten passes: each point takes on some of its neighbours' joints. "has" keeps one bit for every joint a
  // point carries, so a triangle is only worked through for the joints its corners carry (mostly one).
  for (let pass = 0; pass < 10; pass++) {
    w2.fill(0); has2.set(has);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2], m = has[i0] | has[i1] | has[i2], a = i0 * BONES, b = i1 * BONES, c = i2 * BONES;
      has2[i0] |= m; has2[i1] |= m; has2[i2] |= m;
      for (let mm = m; mm; mm &= mm - 1) {
        const k = 31 - Math.clz32(mm & -mm), x = w[a + k], y = w[b + k], z = w[c + k];
        w2[a + k] += y + z; w2[b + k] += z + x; w2[c + k] += x + y;
      }
    }
    for (let i = 0; i < n; i++) {
      const c = count[i] || 1, o = i * BONES;
      for (let mm = has2[i]; mm; mm &= mm - 1) { const k = o + 31 - Math.clz32(mm & -mm); w2[k] = 0.4 * w[k] + 0.6 * w2[k] / c; }
    }
    let swap = w; w = w2; w2 = swap; swap = has; has = has2; has2 = swap;
  }
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4), bone = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let s = 0; s < 4; s++) {
      let top = -1, at = 0;
      for (let k = 0; k < BONES; k++) if (w[i * BONES + k] > top) { top = w[i * BONES + k]; at = k; }
      skinIndex[i * 4 + s] = at; skinWeight[i * 4 + s] = top; sum += top; w[i * BONES + at] = -1;
    }
    for (let s = 0; s < 4; s++) skinWeight[i * 4 + s] /= sum || 1;
    bone[i] = skinIndex[i * 4];
  }
  return { pos, idx, skinIndex, skinWeight, bone };
}

// The model, loaded once (the same address the home screen used: no second download), then a fresh body from it.
//   opts: { bones: false (no skeleton meshes), skin: 'solid' | false (default: the glass shell), color, only(joint) }
let model = null;
export async function loadBody(ctx, THREE, opts) {
  if (!model) {
    model = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import(new URL('../../vendor/GLTFLoader.js', HERE).href), import(new URL('../../vendor/meshopt_decoder.module.js', HERE).href)]);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const url = new URL('../../assets/model/human.glb', HERE), stamp = HERE.searchParams.get('v');
      if (stamp) url.searchParams.set('v', stamp);
      const gltf = await loader.parseAsync(await fetchModel(url), '');
      // the slow sorting, once, in two goes with a breath between them so the page can still answer a touch
      const breath = () => new Promise((r) => setTimeout(r, 0));
      await breath();
      const k = sort(THREE, gltf);
      if (k) {
        sorted.set(gltf, k);
        await breath();
        const s = weigh(THREE, gltf, k.position, k.skinIndex, k.total);
        if (s) weighed.set(gltf, s);
        await breath();
      }
      return gltf;
    })().catch(() => null);
  }
  const gltf = await model;
  if (!gltf) { model = null; return null; }
  if (ctx.dead) return null;
  return buildBody(THREE, gltf, opts);
}
