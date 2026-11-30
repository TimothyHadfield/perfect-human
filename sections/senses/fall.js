// Extra senses: the cat righting reflex, shown on the site's own skeleton.
// The bones are the BodyParts3D model the home screen already shows (assets/model/human.glb, CC BY 4.0,
// credited in the site's "?" sheet). Each bone is found as a connected piece of that model and hung on a
// joint, so the body can bend where a body bends. The motion and its sources: docs/visual-sources.md.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

const HERE = new URL(import.meta.url);
const KEEP = ['spine.bone', 'spine.disc', 'pelvis.bone', 'knees.bone', 'limbs.leg', 'limbs.arm', 'limbs.hand', 'limbs.foot', 'skull.bone', 'skull.teeth', 'ribs.bone', 'ribs.cartilage', 'girdle.bone'];
// The joints. An arm is ARM + 3 * side (upper arm, then forearm, then hand); a leg is LEG + 3 * side (thigh, shank, foot).
const LUMBAR = 1, THORAX = 6, NECK = 7, HEAD = 9, ARM = 10, LEG = 16, BONES = 22;
const PARENT = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 10, 11, 6, 13, 14, 0, 16, 17, 0, 19, 20];

// The model's bone meshes -> one skinned mesh, every bone piece riding on one joint.
function buildBody(THREE, gltf) {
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
  const CELL = 0.006, boxes = bones.map(() => new Map()), sums = bones.map(() => []), group = new Int32Array(total), I = bones.map(() => []);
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
  const shell = buildShell(THREE, gltf, position, skinIndex, total, rig);
  bones.forEach((bone, b) => {
    if (!I[b].length) return;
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
  return { mesh, shell: shell && shell.mesh, bones, samples };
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
function buildShell(THREE, gltf, bonePos, boneIndex, boneCount, skeletonMesh) {
  let node = null;
  gltf.scene.traverse((o) => { const ud = o.userData || {}; if (o.isMesh && ud.role === 'part' && ud.id === 'skin' && o.geometry.index) node = o; });
  if (!node) return null;
  const pa = node.geometry.attributes.position, idx = node.geometry.index.array, n = pa.count, v = new THREE.Vector3();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(node.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
  // the skeleton, thinned and sorted into slabs by height, so that the nearest bone is quick to find
  const SLAB = 0.03, slabs = [], inner = new Float32Array(BONES).fill(9);
  for (let i = 0; i < boneCount; i++) { const b = boneIndex[i * 4], ax = Math.abs(bonePos[i * 3]); if (ax < inner[b]) inner[b] = ax; }
  for (let i = 0; i < boneCount; i += 4) { const k = Math.max(0, Math.floor(bonePos[i * 3 + 1] / SLAB)); (slabs[k] || (slabs[k] = [])).push(i); }
  let w = new Float32Array(n * BONES), w2 = new Float32Array(n * BONES);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], k0 = Math.floor(y / SLAB);
    let best = 1e9, bone = 0;
    for (let k = Math.max(0, k0 - 4); k <= k0 + 4; k++) {
      const list = slabs[k];
      if (!list) continue;
      for (let m = 0; m < list.length; m++) {
        const j = list[m], b = boneIndex[j * 4];
        // an arm hangs beside the hip: skin nearer the middle than the arm's own bones belongs to the trunk or the leg
        if (b >= ARM && b < LEG && (Math.abs(x) < inner[b] - 0.035 || x * bonePos[j * 3] < 0)) continue;
        const dx = bonePos[j * 3] - x, dy = bonePos[j * 3 + 1] - y, dz = bonePos[j * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz;
        if (d < best) { best = d; bone = b; }
      }
    }
    w[i * BONES + bone] = 1;
  }
  const count = new Float32Array(n);
  for (let t = 0; t < idx.length; t++) count[idx[t]] += 2;
  for (let pass = 0; pass < 10; pass++) {
    w2.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = idx[t + e] * BONES, b = idx[t + (e + 1) % 3] * BONES, c = idx[t + (e + 2) % 3] * BONES;
        for (let k = 0; k < BONES; k++) w2[a + k] += w[b + k] + w[c + k];
      }
    }
    for (let i = 0; i < n; i++) { const c = count[i] || 1; for (let k = 0; k < BONES; k++) w2[i * BONES + k] = 0.4 * w[i * BONES + k] + 0.6 * w2[i * BONES + k] / c; }
    const swap = w; w = w2; w2 = swap;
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
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geo.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({ vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, uniforms: { uColor: { value: new THREE.Color(0xc9d3e6) } }, transparent: true, depthWrite: false });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(skeletonMesh.skeleton, skeletonMesh.bindMatrix);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  return { mesh, pos, bone };
}

export async function righting(ctx) {
  const { clamp, lerp, smooth, ease } = ctx.kit;
  // The story: one slip in slow motion; the turn in the air is the turning point. (The kit wants the clock first.)
  const st = ctx.story([{ label: 'Slip', s: 1.2 }, { label: 'Twist', s: 4.4, turn: true }, { label: 'Landing', s: 3.4 }], { hold: 1.4, still: 3.7 });
  ctx.tag('Slow motion');
  const s3 = await ctx.three({ fov: 30, near: 0.1, far: 60 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  let gltf = null;
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import(new URL('../../vendor/GLTFLoader.js', HERE).href), import(new URL('../../vendor/meshopt_decoder.module.js', HERE).href)]);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const url = new URL('../../assets/model/human.glb', HERE), stamp = HERE.searchParams.get('v');
    if (stamp) url.searchParams.set('v', stamp);          // the same address the home screen used: no second download
    gltf = await loader.loadAsync(url.href);
  } catch (e) { gltf = null; }
  if (ctx.dead) return null;
  const body = gltf && buildBody(THREE, gltf);
  if (!body) { ctx.stage.dataset.nogl = '1'; return null; }
  const { mesh, shell, bones, samples } = body;
  scene.add(mesh);
  if (shell) scene.add(shell);

  // the room: a dark floor that fades out, one key light with a shadow, a rim light from behind
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1c2029, 1.0));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.4);
  key.position.set(-1.6, 6, 3.4);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 1.5);
  rim.position.set(2.5, 2.2, -4); scene.add(rim);
  // The floor and the body's shadow on it: one soft patch under each joint, cast along the lamp's light,
  // wide and faint while the body is high, tight and dark as it comes down. (A true shadow map cost several
  // times the rest of the picture on machines without a graphics chip.)
  const SHADE = [0, LUMBAR + 2, LUMBAR + 5, NECK + 2, ARM, ARM + 1, ARM + 2, ARM + 3, ARM + 4, ARM + 5, LEG, LEG + 1, LEG + 2, LEG + 3, LEG + 4, LEG + 5];
  const WIDE = [0.2, 0.2, 0.21, 0.13, 0.1, 0.085, 0.08, 0.1, 0.085, 0.08, 0.13, 0.1, 0.09, 0.13, 0.1, 0.09];
  const blobs = new Float32Array(SHADE.length * 4), sun = key.position.clone().normalize();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 72), new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uBlob: { value: blobs } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec4 uBlob[${SHADE.length}]; varying vec3 vW;
      void main() {
        float s = 0.0;
        for (int i = 0; i < ${SHADE.length}; i++) { vec2 d = vW.xz - uBlob[i].xy; s += uBlob[i].w * exp(-dot(d, d) / (uBlob[i].z * uBlob[i].z)); }
        float r = length(vW.xz);
        vec3 c = mix(vec3(0.5, 0.55, 0.67), vec3(0.3, 0.34, 0.44), smoothstep(0.0, 4.5, r)) * (1.0 - 0.66 * (1.0 - exp(-1.6 * s)));
        gl_FragColor = vec4(c, 1.0 - smoothstep(1.5, 7.0, r));
      }`,
  }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xcfd8e6, transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; scene.add(ring);
  // the room behind: a soft glow low down, dark above, so the body never hangs in plain black
  const wall = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vP; void main() { float h = normalize(vP).y; vec3 c = mix(vec3(0.115, 0.135, 0.175), vec3(0.03, 0.035, 0.05), smoothstep(-0.02, 0.5, h)); gl_FragColor = vec4(c, 1.0); }' }));
  wall.renderOrder = -1; scene.add(wall);

  /* ---- the two falls ---- */
  const DROP = 2.25, PULL = 0.4, TWIST = 2.3, WAIT = 0.45;   // start height of the hips (m), the slowed-down pull of gravity, how long the turn takes, and how long both bodies fall alike before it starts
  const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)));
  const BACK_DOWN = basis([0, 0, -1], [-1, 0, 0], [0, 1, 0]);     // lying level, belly up, head to the left
  const SOLE = basis([0, 0, 1], [0, 1, 0], [-1, 0, 0]);           // a foot flat on the floor, toes toward the head end
  const PALM = basis([0, 0, -1], [1, 0, 0], [0, -1, 0]);          // a hand flat on the floor, fingers toward the head end
  const mk = () => ({ q: Array.from({ length: BONES }, () => new THREE.Quaternion()), y: 0 });
  const A = mk(), t1 = new THREE.Quaternion(), t2 = new THREE.Quaternion(), w1 = new THREE.Quaternion(), ax = new THREE.Vector3();
  const rot = (out, x, y, z, a) => out.setFromAxisAngle(ax.set(x, y, z), a);
  const hit = [null, null];                                       // when each body meets the ground
  let reach = 0.2;                                                // how far the trunk tips forward once the hands are down (solved below)

  // Every joint's turn at time tau (seconds on screen) for one of the two bodies.
  function pose(perfect, tau, P) {
    for (const k of P.q) k.identity();
    const h = hit[perfect ? 1 : 0], c = h == null ? 0 : smooth(h, h + 0.5, tau);     // 0 in the air ... 1 landed and settled
    P.y = DROP - 0.5 * PULL * tau * tau;
    if (!perfect) {
      // No reflex: startled, limbs loose, and still back-down at the ground.
      const loose = smooth(0, 0.7, tau) * (1 - c);
      P.q[0].copy(BACK_DOWN).multiply(rot(t1, 1, 0, 0, -0.07 * smooth(0, 2.4, tau) * (1 - c))).multiply(rot(t2, 0, 1, 0, 0.11 * Math.sin(tau * 1.7) * (1 - c)));
      for (let i = 0; i < 6; i++) P.q[LUMBAR + i].multiply(rot(t1, 1, 0, 0, 0.05 * loose));
      for (let i = 0; i < 3; i++) P.q[NECK + i].multiply(rot(t1, 1, 0, 0, 0.15 * loose));
      for (let s = 0; s < 2; s++) {
        const a = ARM + 3 * s, l = LEG + 3 * s, sg = s ? -1 : 1;
        P.q[a].multiply(rot(t1, 0, 0, 1, sg * (0.22 + 0.3 * c))).multiply(rot(t2, 1, 0, 0, -(0.6 + 0.3 * Math.sin(tau * 2.3 + s * 1.4)) * loose));
        P.q[a + 1].multiply(rot(t1, 1, 0, 0, -(0.75 + 0.35 * Math.sin(tau * 2.9 + s)) * loose - 0.12 * c));
        P.q[l].multiply(rot(t1, 0, 0, 1, sg * (0.06 + 0.1 * c))).multiply(rot(t2, 1, 0, 0, -(0.42 + 0.2 * Math.sin(tau * 2.1 + s * 2)) * loose));
        P.q[l + 1].multiply(rot(t1, 1, 0, 0, (0.75 + 0.3 * Math.sin(tau * 2.6 + s * 1.1)) * loose));
        P.q[l + 2].multiply(rot(t1, 1, 0, 0, 0.45 * c));
      }
      return;
    }
    // The reflex (bend and twist): fold in the middle, then turn each half about its own long axis.
    // The fold keeps its direction in space while the body turns inside it, so the turn needs no push.
    const s = clamp((tau - WAIT) / TWIST);
    const psi = Math.PI * ease.inOut(clamp((s - 0.05) / 0.8));
    const bend = 1.2 * smooth(0, 0.16, s) * Math.pow(Math.max(0, Math.cos(psi / 2)), 1.2);
    const nx = Math.cos(psi), nz = Math.sin(psi);                 // the fold's axis, seen from inside the turning body
    const k = smooth(0.64, 1, s), k2 = smooth(0.5, 0.95, s);      // getting the legs, then the arms, ready to land
    const tuck = smooth(0.04, 0.28, s) * (1 - k2);                // arms pulled in while the front half turns
    P.q[0].copy(BACK_DOWN).multiply(rot(t1, 1, 0, 0, 0.05 * bend + k * lerp(0.4, reach, c))).multiply(rot(t2, 0, 1, 0, psi));
    for (let i = 0; i < 6; i++) P.q[LUMBAR + i].multiply(rot(t1, nx, 0, nz, 0.35 * bend / 6)).multiply(rot(t2, 1, 0, 0, -0.03 * k + 0.07 * c));
    const lead = 0.8 * Math.sin(Math.PI * clamp(s / 0.62));       // the head turns first
    for (let i = 0; i < 3; i++) P.q[NECK + i].multiply(rot(t1, 0, 1, 0, lead / 3)).multiply(rot(t2, 1, 0, 0, -(0.2 + 0.1 * c) * k));
    w1.copy(P.q[0]);
    for (let i = 0; i < 6; i++) w1.multiply(P.q[LUMBAR + i]);     // the chest's turn in the room
    for (let sd = 0; sd < 2; sd++) {
      const a = ARM + 3 * sd, l = LEG + 3 * sd, sg = sd ? -1 : 1;
      P.q[a].multiply(rot(t1, 0, 0, 1, sg * 0.1 * k2)).multiply(rot(t2, 1, 0, 0, -lerp(0.2 + 1.0 * tuck, 1.55 - 0.2 * c, k2)));
      P.q[a + 1].multiply(rot(t1, 1, 0, 0, -lerp(0.25 + 1.8 * tuck, 0.2 + 0.6 * c, k2)));
      t2.copy(w1).multiply(P.q[a]).multiply(P.q[a + 1]).invert().multiply(PALM);
      P.q[a + 2].slerp(t2, smooth(0.6, 1, s));
      P.q[l].multiply(rot(t1, nx, 0, nz, -0.65 * bend)).multiply(rot(t2, 0, 0, 1, sg * 0.1 * k)).multiply(rot(t1, 1, 0, 0, -k * lerp(1.2, 2.05, c)));
      P.q[l + 1].multiply(rot(t1, 1, 0, 0, k * lerp(0.8, 2.0, c)));
      t2.copy(P.q[0]).multiply(P.q[l]).multiply(P.q[l + 1]).invert().multiply(SOLE);
      P.q[l + 2].slerp(t2, smooth(0.7, 1, s));
    }
  }
  // Put a pose on the bones and rest the body on the floor if it has reached it. Returns the lowest
  // point of [everything, the hands, the feet] before the floor was applied.
  const low = [0, 0, 0];
  function place(P) {
    for (let i = 0; i < BONES; i++) bones[i].quaternion.copy(P.q[i]);
    bones[0].position.set(0.12, P.y, 0);
    bones[0].updateMatrixWorld(true);
    low[0] = low[1] = low[2] = 99;
    for (let i = 0; i < samples.length; i += 4) {
      const b = samples[i], e = bones[b].matrixWorld.elements;
      const y = e[1] * samples[i + 1] + e[5] * samples[i + 2] + e[9] * samples[i + 3] + e[13];
      if (y < low[0]) low[0] = y;
      if ((b === ARM + 2 || b === ARM + 5) && y < low[1]) low[1] = y;
      if ((b === LEG + 2 || b === LEG + 5) && y < low[2]) low[2] = y;
    }
    if (low[0] < 0) { bones[0].position.y -= low[0]; bones[0].updateMatrixWorld(true); }
    return low;
  }
  // when does each body land?
  for (const side of [0, 1]) {
    let tau = 0;
    for (; tau < 8; tau += 1 / 60) { pose(side === 1, tau, A); if (place(A)[0] < 0) break; }
    hit[side] = tau;
  }
  // how far the trunk tips so that hands and feet both end on the floor
  let lo = -0.7, hi = 0.7;
  for (let i = 0; i < 14; i++) {
    reach = (lo + hi) / 2;
    pose(true, hit[1] + 2, A); place(A);
    if (low[1] > low[2]) hi = reach; else lo = reach;
  }

  const RATE = 0.5;                                               // seconds of fall for each second of story
  let tau = 0, yaw = 0.16, lift = 0.12, last = null;
  ctx.drag(ctx.stage, {                                           // drag to walk around the fall
    start: (p) => { last = p; },
    move: (p) => { yaw = clamp(yaw - (p.x - last.x) * 0.008, -1.5, 1.5); lift = clamp(lift + (p.y - last.y) * 0.004, 0.02, 0.6); last = p; },
  });
  const eye = new THREE.Vector3(), look = new THREE.Vector3(0.17, 1.12, 0);
  function shoot(side, aspect) {
    pose(side === 1, tau, A);
    place(A);
    const h = hit[side], since = tau - h;
    if (since > 0 && !side) bones[0].position.y += 0.05 * Math.exp(-since * 5) * Math.abs(Math.sin(since * 9));     // a hard landing bounces
    ring.material.opacity = since > 0 ? (side ? 0.12 : 0.4) * Math.exp(-since * 3) : 0;
    ring.scale.setScalar(0.25 + Math.max(0, since) * (side ? 0.9 : 1.7));
    ring.position.x = 0.12 + (side ? -0.1 : -0.2);
    const shake = since > 0 && !side ? 0.035 * Math.exp(-since * 7) * Math.sin(since * 42) : 0;
    // the camera: the whole drop first, in close while the body turns, back out for the landing
    const close = st.span(0.7, 2.6) - st.span(5.6, 7.2), dist = 6.3 - 2.2 * close - 1.7 * st.span(5.6, 7.2);
    look.y = lerp(1.12, clamp(bones[0].position.y, 0.45, 2.3), 0.25 + 0.65 * close + 0.3 * st.span(5.6, 7.2));
    const around = yaw + 0.22 * st.span(0.6, 6.5, ease.inOut);    // and it drifts round the body a little as it falls
    eye.set(look.x + Math.sin(around) * Math.cos(lift) * dist, look.y + Math.sin(lift) * dist + shake, Math.cos(around) * Math.cos(lift) * dist);
    camera.fov = Math.atan(Math.tan(15 * Math.PI / 180) * Math.max(1, 1.12 / aspect)) * 360 / Math.PI;     // a narrow view (a phone) widens the lens
    camera.position.copy(eye); camera.lookAt(look);
    for (let i = 0; i < SHADE.length; i++) {                      // where each joint's shadow falls
      const e = bones[SHADE[i]].matrixWorld.elements, up = Math.max(0, e[13]);
      blobs[i * 4] = e[12] - sun.x * up / sun.y; blobs[i * 4 + 1] = e[14] - sun.z * up / sun.y;
      blobs[i * 4 + 2] = WIDE[i] * (1.25 + 0.5 * up); blobs[i * 4 + 3] = 1 / (1 + 0.5 * up * up);
    }
  }
  ctx.loop(() => {
    tau = st.t * RATE;
    s3.sides(shoot);
  });
  return null;
}