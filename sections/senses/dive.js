// Extra senses under water, in 3D: "Whiskers that track wakes" and "Also echolocation and flow sensing".
// The swimmer is the site's own body (rig.js: the BodyParts3D skin on its joints), seen from behind and
// above; the water, the rocks and the fish are built here. The science and the values: docs/visual-sources.md.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

const Q = new URL(import.meta.url).search;
const { LUMBAR, NECK, HEAD, ARM, LEG, loadBody } = await import('./rig.js' + Q);
const { orbit, thrift } = await import('./cam.js' + Q);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const DEPTH = 1.3;                                               // how far above the sea floor the swimmers are (m)
const ground = (x, z) => 0.18 * Math.sin(x * 0.7 + 1.3) * Math.cos(z * 0.9) + 0.07 * Math.sin(x * 2.3 + z * 1.7) + 0.035 * Math.sin(z * 4.1 - x * 3.3);

// A smooth path through points [x, z], read by distance along it.
export function track(pts, n = 260) {
  const at = (i) => pts[clamp(i, 0, pts.length - 1)];
  const cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  const P = [], L = [0];
  for (let k = 0; k <= n; k++) {
    const f = k / n * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i;
    P.push([cr(at(i - 1)[0], at(i)[0], at(i + 1)[0], at(i + 2)[0], u), cr(at(i - 1)[1], at(i)[1], at(i + 1)[1], at(i + 2)[1], u)]);
    if (k) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  }
  const len = L[n];
  const point = (d, out) => {
    d = clamp(d, 0, len);
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= d) lo = m; else hi = m; }
    const u = (d - L[lo]) / Math.max(1e-9, L[hi] - L[lo]);
    out[0] = P[lo][0] + (P[hi][0] - P[lo][0]) * u; out[1] = P[lo][1] + (P[hi][1] - P[lo][1]) * u;
    return out;
  };
  const a = [0, 0], b = [0, 0];
  // where: [x, z, heading x, heading z]
  const where = (d, out) => {
    point(d - 0.25, a); point(d + 0.25, b);
    if (d < 0.25) point(0.5, b); else if (d > len - 0.25) point(len - 0.5, a);
    const hx = b[0] - a[0], hz = b[1] - a[1], h = Math.hypot(hx, hz) || 1;
    point(d, a);
    out[0] = a[0]; out[1] = a[1]; out[2] = hx / h; out[3] = hz / h;
    return out;
  };
  return { len, where };
}
// Speeds [[time, m/s], ...] -> the distance covered by time t.
export function odo(keys) {
  return (t) => {
    let d = 0;
    for (let i = 1; i < keys.length; i++) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      if (t <= t0) break;
      const u = Math.min(t, t1) - t0, v = v0 + (v1 - v0) * (u / (t1 - t0));
      d += u * (v0 + v) / 2;
    }
    return d;
  };
}

/* ---- the water: floor, rocks, drifting specks, light from above ---- */
function water(THREE, scene, o) {
  scene.fog = new THREE.FogExp2(new THREE.Color(...o.fog), o.density);
  const wall = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uLow: { value: new THREE.Color(...o.fog) }, uTop: { value: new THREE.Color(...o.top) } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uLow, uTop; varying vec3 vP; void main() { float h = normalize(vP).y; gl_FragColor = vec4(mix(uLow, uTop, smoothstep(0.02, 0.75, h)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  wall.renderOrder = -1; scene.add(wall);
  scene.add(new THREE.HemisphereLight(o.sky, o.deep, o.amb));
  const sun = new THREE.DirectionalLight(o.sunColor, o.sun);
  sun.position.set(-1.2, 6, 1.8); scene.add(sun);

  const tint = (m) => { if (o.patch) o.patch(m); return m; };
  const fg = new THREE.PlaneGeometry(64, 44, 128, 88);
  fg.rotateX(-Math.PI / 2);
  const fp = fg.attributes.position, fc = new Float32Array(fp.count * 3);
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i) + 2, z = fp.getZ(i), y = ground(x, z);
    fp.setXYZ(i, x, y, z);
    const k = 0.74 + 0.9 * y + 0.1 * Math.sin(x * 9.1 + z * 6.7) * Math.sin(z * 11.3 - x * 3.1);
    fc[i * 3] = o.sand[0] * k; fc[i * 3 + 1] = o.sand[1] * k; fc[i * 3 + 2] = o.sand[2] * k;
  }
  fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  fg.computeVertexNormals();
  scene.add(new THREE.Mesh(fg, tint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }))));

  const rockMat = tint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  for (const [x, z, r, seed] of o.rocks) {
    const g = new THREE.SphereGeometry(r, 30, 20), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const ax = p.getX(i) / r, ay = p.getY(i) / r, az = p.getZ(i) / r;
      const bump = 1 + 0.2 * Math.sin(ax * 2.3 + seed) * Math.cos(az * 2.9 - seed * 1.7) + 0.13 * Math.sin(ay * 3.7 + seed * 2.1 + ax * 1.9) + 0.06 * Math.sin(ax * 7.3 + az * 6.1 + seed) * Math.sin(ay * 8.3 - seed);
      p.setXYZ(i, ax * r * bump, ay * r * bump * 0.78, az * r * bump);
      const k = 0.62 + 0.5 * (bump - 1) + 0.16 * ay + 0.05 * Math.sin(ax * 23 + az * 17 + ay * 13);
      c[i * 3] = o.stone[0] * k; c[i * 3 + 1] = o.stone[1] * k; c[i * 3 + 2] = o.stone[2] * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, rockMat);
    m.position.set(x, ground(x, z) + r * 0.32, z); m.rotation.y = seed * 1.3;
    scene.add(m);
  }

  // specks adrift in the water: they give the depth, and the speed of the swim
  const N = 520, sp = new Float32Array(N * 3);
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N; i++) { sp[i * 3] = -11 + rnd() * 27; sp[i * 3 + 1] = 0.2 + rnd() * 3.6; sp[i * 3 + 2] = -9 + rnd() * 18; }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const specks = new THREE.Points(sg, new THREE.PointsMaterial({ color: o.speck, size: 0.03, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false }));
  specks.frustumCulled = false; scene.add(specks);

  // shafts of daylight from the surface
  let shaft = null;
  if (o.shafts) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float uT; varying vec2 vUv; varying vec3 vW; void main() { float e = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x); float f = smoothstep(0.0, 0.35, vUv.y) * (0.6 + 0.4 * sin(uT * 0.7 + vW.x * 1.3)); float far = exp(-pow(distance(cameraPosition, vW) * 0.13, 2.0)); gl_FragColor = vec4(vec3(0.62, 0.95, 1.0), e * e * f * 0.16 * far); }' });
    for (const [x, z, w, turn] of o.shafts) {
      for (let k = 0; k < 2; k++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), mat);
        m.position.set(x, 4.2, z); m.rotation.set(0, turn + k * Math.PI / 2, 0.22);
        scene.add(m);
      }
    }
    shaft = mat;
  }
  return { specks, sun, shaft };
}

/* ---- a fish: one smooth body with a forked tail and fins; the tail's beat is done on the graphics chip ---- */
function makeFish(THREE, len, wag) {
  const sph = new THREE.SphereGeometry(1, 30, 16), sp = sph.attributes.position, n0 = sp.count;
  const P = [], C = [], I = Array.from(sph.index.array);
  const tall = 0.15 * len, wide = 0.07 * len;
  for (let i = 0; i < n0; i++) {
    const along = sp.getY(i), ry = sp.getX(i), rz = sp.getZ(i);                   // the sphere's pole axis becomes nose (+) to tail (-)
    const slim = 0.34 + 0.66 * Math.min(1, Math.max(0, (along + 1) / 1.15)) ** 0.8;   // a narrow root for the tail
    const x = along * len * 0.47 + (along > 0 ? -0.02 * len * along * along : 0), y = ry * tall * slim, z = rz * wide * slim;
    P.push(x, y, z);
    const up = ry / Math.max(1e-6, Math.hypot(ry, rz)) * Math.sqrt(Math.max(0, 1 - along * along));
    const bars = 0.5 + 0.5 * Math.sin(x * 46 / len + 2.2 * up);
    const back = Math.min(1, Math.max(0, (up - 0.05) / 0.5)), belly = Math.min(1, Math.max(0, (-up - 0.1) / 0.5));
    let r = 0.62, g = 0.7, b = 0.72;                                              // silver flank
    r = r + (0.16 - r) * back * (0.75 + 0.25 * bars); g = g + (0.27 - g) * back * (0.75 + 0.25 * bars); b = b + (0.31 - b) * back * (0.75 + 0.25 * bars);
    r += 0.3 * belly; g += 0.26 * belly; b += 0.24 * belly;
    if (along > 0.55 && Math.abs(up - 0.12) < 0.1 && Math.abs(rz) > 0.6) { r = g = b = 0.04; }     // the eye
    C.push(r, g, b);
  }
  const fin = (pts, col) => { const k = P.length / 3; for (const [x, y] of pts) { P.push(x * len, y * len, 0); C.push(...col); } for (let i = 1; i + 1 < pts.length; i++) I.push(k, k + i, k + i + 1); };
  const dark = [0.2, 0.3, 0.33];
  fin([[-0.4, 0], [-0.5, 0.075], [-0.64, 0.2], [-0.6, 0.06], [-0.555, 0], [-0.6, -0.06], [-0.64, -0.2], [-0.5, -0.075]], dark);   // tail
  fin([[0.12, 0.1], [0.02, 0.23], [-0.1, 0.2], [-0.2, 0.09]], dark);                                                              // back fin
  fin([[-0.12, -0.1], [-0.2, -0.19], [-0.28, -0.07]], dark);                                                                      // belly fin
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWag = wag;
    sh.vertexShader = 'uniform float uWag;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat kw = smoothstep(${(0.2 * len).toFixed(4)}, ${(-0.6 * len).toFixed(4)}, position.x); transformed.z += sin(position.x * ${(7 / len).toFixed(4)} + uWag) * ${(0.085 * len).toFixed(4)} * kw;`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  return mesh;
}
const aim = (fish, x, y, z, dx, dz, lean) => { fish.position.set(x, y, z); fish.rotation.set(0, Math.atan2(-dz, dx) + (lean || 0), 0); };

/* ---- the swimmer: the real body, face down, kicking ---- */
function swimmer(THREE, body) {
  const { bones } = body, e = new THREE.Euler(), X = new THREE.Vector3(), D = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), M = new THREE.Matrix4(), r = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const set = (i, x, y, z) => bones[i].quaternion.setFromEuler(e.set(x, y || 0, z || 0));
  // o: { arms: 0 at the sides .. 1 stretched ahead, kick: 0..1, look: the head's turn (rad), feel: 0..1 hands feeling about }
  return (x, y, z, dx, dz, t, o) => {
    const ph = t * 7, kick = o.kick == null ? 1 : o.kick;
    D.set(dx, 0, dz).normalize(); X.crossVectors(D, down);
    bones[0].quaternion.setFromRotationMatrix(M.makeBasis(X, D, down)).multiply(r.setFromAxisAngle(up, 0.06 * Math.sin(ph * 0.5) * kick));
    for (let i = 0; i < 6; i++) set(LUMBAR + i, -0.028 + 0.02 * Math.sin(ph * 0.5 - i * 0.5) * kick);
    for (let i = 0; i < 3; i++) set(NECK + i, -0.3, (o.look || 0) / 3);
    for (let s = 0; s < 2; s++) {
      const a = ARM + 3 * s, l = LEG + 3 * s, sg = s ? -1 : 1, w = Math.sin(ph + s * Math.PI);
      const feel = (o.feel || 0) * Math.sin(t * 2.3 + s * 2.1);
      set(a, -(0.05 + 2.72 * (o.arms || 0)) + 0.25 * feel, 0, sg * (0.1 + 0.1 * (o.arms || 0) + 0.2 * Math.max(0, feel)));
      set(a + 1, -0.12 - 0.3 * Math.abs(feel));
      set(a + 2, 0);
      set(l, -0.04 + 0.2 * w * kick, 0, sg * 0.03);
      set(l + 1, 0.1 + 0.24 * Math.max(0, -w) * kick);
      set(l + 2, 0.62);
    }
    bones[0].position.set(x, y, z);
    bones[0].updateMatrixWorld(true);
  };
}
// The camera rides behind and above one swimmer. o: { back, up, side (to the swimmer's right), ahead, fov }
function chase(camera, aspect, p, o, orb) {
  const a = Math.atan2(p[3], p[2]) + orb.yaw, cx = Math.cos(a), cz = Math.sin(a);
  camera.position.set(p[0] - o.back * cx - o.side * cz, DEPTH + o.up + orb.lift * 2, p[1] - o.back * cz + o.side * cx);
  camera.fov = Math.atan(Math.tan(o.fov * Math.PI / 360) * Math.max(1, 1.05 / aspect)) * 360 / Math.PI;
  camera.lookAt(p[0] + o.ahead * p[2], DEPTH + (o.drop || 0), p[1] + o.ahead * p[3]);
  camera.updateMatrixWorld();
}

/* ================= whiskers that track wakes ================= */
// A fish crosses ahead and is lost in the murk. Its tail leaves a street of swirls behind it. Whiskers feel
// them: that swimmer follows the trail to the fish, the other searches the wrong water.
export async function wake(ctx) {
  const { smooth } = ctx.kit;
  const st = ctx.story([{ label: 'Fish', s: 3.2 }, { label: 'Lost', s: 2.6, turn: true }, { label: 'Trail', s: 5 }, { label: 'Found', s: 2.4 }], { hold: 1.5, still: 9.2 });
  const s3 = await ctx.three({ fov: 36, near: 0.1, far: 90 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  const body = await loadBody(ctx, THREE, { bones: false, skin: 'solid', color: 0xe6c1a8 });
  if (ctx.dead) return null;
  if (!body || !body.shell) { ctx.stage.dataset.nogl = '1'; return null; }
  scene.add(body.mesh, body.shell);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const FOG = 0.165;
  const sea = water(THREE, scene, { fog: [0.045, 0.2, 0.25], top: [0.2, 0.52, 0.56], density: FOG, sky: 0xe2f5f4, deep: 0x123840, amb: 1.2, sunColor: 0xfff6e8, sun: 1.9,
    sand: [0.62, 0.6, 0.47], stone: [0.42, 0.43, 0.4], speck: 0xbfe6ea,
    rocks: [[-2.6, 2.6, 0.8, 1], [0.6, -2.6, 0.9, 2], [3.2, 4.2, 1.1, 3], [5.4, 0.2, 0.7, 4], [11.4, 2.6, 1.2, 5], [8.4, 4.4, 0.9, 6], [6.4, -4.4, 1.0, 7], [-5.5, -3.4, 0.9, 8], [1.6, -5.6, 1.2, 9]],
    shafts: [[-2.6, -1.8, 1.4, 0.3], [1.2, 2.6, 1.8, 1.1], [4.6, -0.8, 1.3, 2.0], [8.2, 3.2, 1.7, 0.7]] });

  const wagU = { value: 0 }, fish = makeFish(THREE, 0.62, wagU);
  scene.add(fish);
  const fishPath = track([[-4, -2.6], [-2.2, -1.0], [-0.2, 0.3], [2, 1.6], [4.6, 2.4], [7, 2.2], [8.6, 1.4], [9.4, 0.6]]);
  const fishD = odo([[0, 2.6], [3, 2.4], [6, 1.1], [9, 0.35], [11, 0.1], [13.2, 0.08]]);
  const paths = [track([[-5.5, 0], [-4, 0], [-2.4, 0.1], [-0.8, -0.2], [0.8, -1.0], [2.2, -2.2], [3.2, -3.6]]), track([[-5.5, 0], [-4, 0], [-2.4, -0.45], [-0.6, 0.05], [2, 1.6], [4.6, 2.4], [6.6, 2.3], [7.9, 1.8]])];
  const dist = [odo([[0, 1.0], [3.2, 1.0], [4.2, 0.45], [9, 0.55], [13.2, 0.3]]), odo([[0, 1.0], [3.2, 1.0], [4.2, 0.45], [5.8, 0.6], [7, 1.7], [10.6, 1.7], [12.6, 0.3], [13.2, 0.15]])];

  // the wake: swirls shed left and right of the fish's path, each born as the tail passes
  const swirlMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uGlow: { value: 0 }, uSpin: { value: 0 }, uTint: { value: new THREE.Color(0.55, 0.95, 1.0) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uGlow, uSpin; uniform vec3 uTint; varying vec2 vUv; void main() { vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x); float arms = 0.5 + 0.5 * sin(a * 2.0 + r * 9.0 - uSpin); float m = smoothstep(1.0, 0.55, r) * smoothstep(0.02, 0.28, r); gl_FragColor = vec4(uTint, (pow(arms, 2.5) * m + exp(-r * r * 16.0) * 0.3) * uGlow); }' });
  const swirlGeo = new THREE.PlaneGeometry(1, 1);
  swirlGeo.rotateX(-Math.PI / 2);
  const swirls = [], w4 = [0, 0, 0, 0];
  for (let d = 1.0, k = 0; d < fishPath.len - 0.3; d += 0.5, k++) {
    fishPath.where(d, w4);
    const sgn = k % 2 ? 1 : -1, m = new THREE.Mesh(swirlGeo, swirlMat.clone());
    m.position.set(w4[0] - w4[3] * 0.13 * sgn, DEPTH + 0.02 * sgn, w4[1] + w4[2] * 0.13 * sgn);
    let born = 0, felt = 99, best = 9;
    for (let t = 0; t < 13.2; t += 0.05) if (fishD(t) < d + 0.3) born = t;
    for (let t = 0; t < 13.2; t += 0.05) {                       // when the whiskered swimmer's face reaches it
      paths[1].where(dist[1](t) + 0.75, w4);
      const gap = Math.hypot(w4[0] - m.position.x, w4[1] - m.position.z);
      if (gap < best) { best = gap; felt = t; }
    }
    if (best > 0.7) felt = 99;
    swirls.push({ m, born, felt, sgn });
    m.frustumCulled = false; scene.add(m);
  }
  // whiskers on the face (the perfect body only): fine hairs fanning out beside the nose
  let nose = [0, 0, 0.1];
  for (let i = 0; i < body.samples.length; i += 4) if (body.samples[i] === HEAD && body.samples[i + 3] > nose[2]) nose = [0, body.samples[i + 2], body.samples[i + 3]];
  const hair = [];
  for (let s = -1; s <= 1; s += 2) for (let j = 0; j < 7; j++) {
    const f = (j - 3) / 3;
    hair.push(s * 0.02, nose[1] - 0.026 + f * 0.006, nose[2] - 0.02, s * (0.085 + 0.02 * Math.cos(f * 1.4)), nose[1] - 0.03 + f * 0.035, nose[2] + 0.012 - 0.02 * Math.abs(f));
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hair), 3));
  const whisk = new THREE.LineSegments(hg, new THREE.LineBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.9 }));
  whisk.frustumCulled = false; body.bones[HEAD].add(whisk);

  const pose = swimmer(THREE, body), orb = orbit(ctx), p = [0, 0, 0, 0], f = [0, 0, 0, 0];
  thrift(ctx, renderer);
  function shoot(side, aspect) {
    const t = st.t, lost = smooth(3.2, 4.4, t), found = st.span(10.8, 12.6);
    paths[side].where(dist[side](t), p);
    const search = side ? lost * (1 - smooth(5.6, 6.6, t)) : lost;
    pose(p[0], DEPTH, p[1], p[2], p[3], t, { arms: 0, kick: side ? 1 - 0.3 * search : 1 - 0.3 * lost, look: 0.55 * Math.sin(t * 1.5 + 0.6) * search });
    whisk.visible = side === 1;
    fishPath.where(fishD(t), f);
    wagU.value = -t * (5 + 9 * (1 - smooth(5, 10, t)));
    aim(fish, f[0], DEPTH + 0.04 + 0.05 * Math.sin(t * 0.9), f[1], f[2], f[3], 0.05 * Math.sin(t * 6));
    // the camera: behind and above, in close while the trail is followed, back out for the end
    const close = st.span(5.6, 7.4) - found;
    chase(camera, aspect, p, { back: 2.35 - 0.35 * close + 0.35 * found, up: 1.15 - 0.15 * close + 0.85 * found, side: 0.85 - 0.25 * close, ahead: 0.75 + 0.8 * found, fov: 36 }, orb);    for (const s of swirls) {
      const age = t - s.born, u = s.m.material.uniforms;
      const near = Math.hypot(camera.position.x - s.m.position.x, camera.position.y - s.m.position.y, camera.position.z - s.m.position.z);
      const feel = side ? smooth(s.felt - 1.5, s.felt - 0.1, t) * (1 - 0.75 * smooth(s.felt + 0.3, s.felt + 2.6, t)) : 0;
      u.uGlow.value = age <= 0 ? 0 : smooth(0, 0.5, age) * ((side ? 0.2 : 0.07) + 0.7 * feel) * Math.exp(-((near * FOG * (0.9 - 0.45 * feel)) ** 2));
      u.uSpin.value = (age * 2.2 + s.born) * s.sgn;
      s.m.scale.setScalar(0.26 + 0.14 * smooth(0, 6, age) + 0.08 * feel);
    }
  }

  ctx.loop(() => {
    sea.specks.position.x = -0.12 * st.t;
    if (sea.shaft) sea.shaft.uniforms.uT.value = st.t;
    s3.sides(shoot);
  });
  return null;
}

/* ================= also: echolocation (Ears) and flow sensing (Skin) ================= */
// Dark water, rocks in the way. One swimmer feels the way with the hands and meets the rock; the other
// clicks, and the echo shows each rock as the sound reaches it. Then a fish passes the flank: only the
// skin that senses flow notices it.
const CLICKS = [1.5, 3.3, 5.1], RING = 2.6, LAST = 3;         // when the clicks go out (s), how fast the drawn shell grows (m/s), how long it lasts (s)
export async function also(ctx) {
  const { smooth } = ctx.kit;
  const st = ctx.story([{ label: 'Dark', s: 1.4 }, { label: 'Echolocation', s: 5.2, turn: true }, { label: 'Flow sensing', s: 5.2 }], { hold: 1.5, still: 4.6 });
  const s3 = await ctx.three({ fov: 38, near: 0.1, far: 90 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  const body = await loadBody(ctx, THREE, { bones: false, skin: 'solid', color: 0xe6c1a8 });
  if (ctx.dead) return null;
  if (!body || !body.shell) { ctx.stage.dataset.nogl = '1'; return null; }
  scene.add(body.mesh, body.shell);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;

  // what an echo lights: a bright band where the sound is just arriving, and a glow where it has been
  const click = new Float32Array(CLICKS.length * 4), gain = new THREE.Vector3(), touch = new THREE.Vector4(0, 0, 0, 0);
  const patch = (mat) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uClick = { value: click }; sh.uniforms.uGain = { value: gain };
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `varying vec3 vW; uniform vec4 uClick[${CLICKS.length}]; uniform vec3 uGain;\n` + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\nfor (int i = 0; i < ${CLICKS.length}; i++) { float dd = distance(vW, uClick[i].xyz), rr = uClick[i].w; float band = exp(-pow((dd - rr) / 0.22, 2.0)); float been = (dd < rr ? 1.0 : 0.0) * exp(-(rr - dd) * 0.42); totalEmissiveRadiance += vec3(0.2, 0.8, 1.0) * uGain[i] * (0.9 * band + 0.26 * been) * (0.3 + 0.7 * diffuseColor.rgb); }`);
    };
  };
  const sea = water(THREE, scene, { fog: [0.008, 0.028, 0.042], top: [0.02, 0.06, 0.085], density: 0.07, sky: 0x4d8ca6, deep: 0x02080c, amb: 0.2, sunColor: 0x9fd6e6, sun: 0.16,
    sand: [0.6, 0.58, 0.5], stone: [0.62, 0.62, 0.6], speck: 0x6fa3b0, patch,
    rocks: [[0.8, 0, 1.15, 1], [2.6, 3.7, 0.85, 2], [3.3, -0.5, 0.7, 3], [5.6, 2.8, 0.9, 4], [6.3, -1.3, 0.85, 5], [-2.5, -2.4, 0.7, 6], [-1.6, 2.9, 0.65, 7], [8.8, 2.3, 1.0, 8], [0.7, -4.4, 0.85, 9], [10.5, -0.8, 1.1, 10], [4.4, 5.2, 1.0, 11]] });
  const lamp = new THREE.PointLight(0xdfe9e6, 1.7, 4.6, 2);      // the little that eyes get in this water: only what is near
  scene.add(lamp);

  // the skin that feels flow: it lights where the fish's pressure wave touches
  body.shell.material.onBeforeCompile = (sh) => {
    sh.uniforms.uTouch = { value: touch };
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vW; uniform vec4 uTouch;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 dd = vW - uTouch.xyz; totalEmissiveRadiance += vec3(0.1, 0.75, 1.0) * uTouch.w * exp(-dot(dd, dd) / 0.03); }');
  };
  const shellMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uA; varying vec3 vN; varying vec3 vV; void main() { float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6); gl_FragColor = vec4(vec3(0.3, 0.85, 1.0), (0.05 + rim) * uA); }' });
  const shells = CLICKS.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 28), shellMat.clone()); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
  const halos = CLICKS.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.982, 1, 96), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.rotation.x = -Math.PI / 2; m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), ringMat.clone()); m.frustumCulled = false; scene.add(m); return m; });
  const wagU = { value: 0 }, fish = makeFish(THREE, 0.5, wagU);
  scene.add(fish);

  const paths = [track([[-5, 0], [-3.4, 0], [-1.95, 0], [-1.9, -0.7], [-1.25, -1.8], [0.3, -2.6], [1.5, -2.5]]), track([[-5, 0], [-3, 0], [-1.2, 0.5], [0.6, 1.95], [2.6, 2.1], [4.6, 1.0], [6.6, 0.4], [9, 0.4]])];
  const dist = [odo([[0, 0.8], [3.4, 0.8], [3.95, 0], [4.9, 0], [5.6, 0.4], [11.8, 0.4]]), odo([[0, 1.25], [11.8, 1.25]])];
  const pose = swimmer(THREE, body), orb = orbit(ctx), p = [0, 0, 0, 0], head = body.bones[HEAD].matrixWorld.elements;
  const posed = (side, t) => {
    paths[side].where(dist[side](t), p);
    const stuck = side ? 0 : smooth(3.3, 3.95, t), pass = clamp((t - 6.9) / 4.6);
    pose(p[0], DEPTH, p[1], p[2], p[3], t, { arms: side ? 1 : 0.86, kick: side ? 1 : 0.75 - 0.5 * stuck, feel: side ? 0 : 0.5 + 0.5 * stuck, look: side ? -0.6 * smooth(0.3, 0.55, pass) * (1 - smooth(0.7, 0.95, pass)) : 0.3 * Math.sin(t * 1.1) * stuck });
  };
  // where each click starts: the clicking swimmer's head at that moment
  CLICKS.forEach((tc, i) => { posed(1, tc); click[i * 4] = head[12]; click[i * 4 + 1] = head[13]; click[i * 4 + 2] = head[14]; });
  thrift(ctx, renderer);
  const v = new THREE.Vector3();
  function shoot(side, aspect) {
    const t = st.t;
    posed(side, t);
    lamp.position.set(head[12] - 0.5 * p[2], DEPTH + 0.9, head[14] - 0.5 * p[3]);
    CLICKS.forEach((tc, i) => {
      const age = t - tc, live = side === 1 && age > 0 && age < LAST, fade = live ? (1 - age / LAST) ** 1.3 : 0;
      click[i * 4 + 3] = live ? age * RING : -9;
      gain.setComponent(i, fade);
      shells[i].visible = halos[i].visible = live;
      if (live) { halos[i].position.set(click[i * 4], click[i * 4 + 1], click[i * 4 + 2]); halos[i].scale.setScalar(Math.max(0.01, age * RING)); halos[i].material.opacity = 0.85 * fade; }
      if (live) { shells[i].position.set(click[i * 4], click[i * 4 + 1], click[i * 4 + 2]); shells[i].scale.setScalar(Math.max(0.01, age * RING)); shells[i].material.uniforms.uA.value = 0.6 * fade; }
    });
    // the fish comes up along the left flank and passes
    const pass = clamp((t - 6.9) / 4.6), along = -3.3 + 7.2 * pass, off = 0.62 - 0.1 * Math.sin(pass * Math.PI);
    const lx = p[3], lz = -p[2];                                 // the swimmer's left
    const fx = p[0] + p[2] * along + lx * off, fz = p[1] + p[3] * along + lz * off, fy = DEPTH - 0.02 + 0.04 * Math.sin(t * 1.3);
    fish.visible = t > 6.6;
    wagU.value = -t * 11;
    aim(fish, fx, fy, fz, p[2], p[3], 0.06 * Math.sin(t * 7));
    const by = clamp(along, -0.85, 0.62), near = smooth(-1.7, -0.7, along) * (1 - smooth(0.9, 2.0, along));
    const tx = p[0] + p[2] * by + lx * 0.17, tz = p[1] + p[3] * by + lz * 0.17;
    touch.set(tx, DEPTH, tz, side ? 0.8 * near * (0.75 + 0.25 * Math.sin(t * 9)) : 0);
    rings.forEach((r, i) => {
      const k = (t * 0.9 + i / 3) % 1;
      r.position.set(fx + (tx - fx) * k, fy + (DEPTH - fy) * k, fz + (tz - fz) * k);
      r.lookAt(v.set(tx, DEPTH, tz));
      r.scale.setScalar(0.07 + 0.2 * k);
      r.material.opacity = fish.visible ? near * Math.sin(k * Math.PI) * (side ? 0.75 : 0.3) : 0;
    });
    const flow = st.span(6.4, 7.6);
    chase(camera, aspect, p, { back: 2.9 - 0.45 * flow, up: 1.75 - 0.5 * flow, side: 0.6 + 0.75 * flow, ahead: 1.0 - 0.7 * flow, fov: 38 }, orb);
  }
  ctx.loop(() => {
    sea.specks.position.x = -0.1 * st.t;
    s3.sides(shoot);
  });
  return null;
}
