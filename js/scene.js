// js/scene.js : the 3D figure for The Perfect Human.
//
// 2026-11-29, Tim: "Just build the repository with the simple 3D human design that you can
// select the specific parts of the body and it will talk to you about it."
//   -> "simple 3D human design": the figure is built from three.js primitives only (spheres,
//      lathes, tubes, cylinders). No downloaded model, no texture files.
//   -> "select the specific parts": each of the 13 part ids in docs/v1-plan.md is a tappable object.
//
// Contract (docs/v1-plan.md, "Scene module contract"):
//   createScene(containerEl, { onSelect, accent }) -> { select, selected, resize, screenPos, dispose, ok }
//   - select(id) highlights + eases the camera, and never calls onSelect. null clears.
//   - a tap on a part highlights it, eases to it and calls onSelect(id).
//   - a tap on empty space does nothing; a drag never selects.
//   - without WebGL nothing is drawn, nothing throws, and ok is false.
//   - screenPos(id) -> { x, y, hit } in CSS px relative to the container. (x, y) is a point where a tap
//     selects that id in the CURRENT camera view; hit is false when no such point is on screen (for
//     example the spine while it is hidden behind the lungs): call select(id) first, wait for the
//     ease (about 0.7 s), then ask again. Returns null when ok is false.
//
// Which body bits belong to which id: arms = limbs, everything else on the outside (head, neck,
// torso, legs, feet) = skin. The plan's table says limbs sit on the "arms (hands to shoulders)".

import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';

export const PART_IDS = [
  'brain', 'eyes', 'senses', 'ears', 'throat', 'lungs', 'gut',
  'spine', 'pelvis', 'knees', 'limbs', 'skin', 'cells',
];

const DEFAULT_ACCENT = '#6ea8fe';
const FOV = 32;                      // narrow lens: less distortion on a standing figure
const TAN = Math.tan((FOV / 2) * Math.PI / 180);
const HOME_THETA = 0.3;              // a slight three-quarter turn so the figure reads as 3D
const HOME_PHI = 1.44;               // a touch above eye level
const EASE_MS = 620;                 // design-taste rule 9: "Visible motion instead of teleportation"
const TAP_SLOP = 6;                  // px a pointer may move and still count as a tap
const MIN_DIST = 0.45;

// Picking order: organs and small parts first (nearest of them wins), then the arms, then skin.
// So an inner part always beats the shell it sits in, and skin is always last.
const rankOf = (id) => (id === 'skin' ? 0 : id === 'limbs' ? 1 : 2);

// Where the camera goes for each part: centre, framing radius, preferred side (theta 0 = front,
// PI = back) and how far off that side the current view may be before the camera swings round.
const FOCUS = {
  brain:  { c: [0, 1.68, 0],        r: 0.17, pref: 0,       tol: 2.6 },
  eyes:   { c: [0, 1.655, 0.04],    r: 0.16, pref: 0,       tol: 0.7 },
  senses: { c: [0, 1.62, 0.04],     r: 0.16, pref: 0,       tol: 0.7 },
  ears:   { c: [0, 1.645, 0],       r: 0.17, pref: 0,       tol: 1.9 },
  throat: { c: [0, 1.5, 0],         r: 0.17, pref: 0,       tol: 1.1 },
  lungs:  { c: [0, 1.32, 0],        r: 0.26, pref: 0,       tol: 0.9 },
  gut:    { c: [0, 1.1, 0],         r: 0.24, pref: 0,       tol: 0.9 },
  spine:  { c: [0, 1.25, -0.03],    r: 0.42, pref: Math.PI, tol: 0.7 },
  pelvis: { c: [0, 0.95, 0],        r: 0.26, pref: 0,       tol: 1.1 },
  knees:  { c: [0, 0.5, 0],         r: 0.27, pref: 0,       tol: 1.0 },
  limbs:  { c: [0, 1.05, 0],        r: 0.52, pref: 0,       tol: 1.0 },
  skin:   null,                     // whole figure, from wherever the camera already is
  cells:  { c: [0.52, 1.32, 0.04],  r: 0.2,  pref: 0.3,     tol: 0.9 },
};

const SHELL_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
// See-through shell: nearly clear face-on, brighter toward the silhouette (like glass).
const SHELL_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uBase;
  uniform float uRim;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    float f = 1.0 - abs(dot(n, normalize(vV)));
    float a = clamp(uBase + uRim * pow(f, uPower), 0.0, 1.0);
    float top = 0.86 + 0.14 * n.y;
    gl_FragColor = vec4(uColor * top, a);
    #include <colorspace_fragment>
  }`;
const FLOOR_FRAG = /* glsl */`
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float d = distance(vUv, vec2(0.5)) * 2.0;
    float a = 0.16 * pow(clamp(1.0 - d, 0.0, 1.0), 1.7);
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;
const FLOOR_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const lerp = (a, b, k) => a + (b - a) * k;
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// What the page gets when WebGL is missing: same API, draws nothing, never throws.
function inertScene() {
  let sel = null;
  return {
    ok: false,
    select(id) { if (id == null) sel = null; else if (PART_IDS.includes(id)) sel = id; },
    selected: () => sel,
    resize() {},
    screenPos: () => null,
    dispose() {},
  };
}

// ---------------------------------------------------------------------------------------------
// The figure. Units are metres, y is up, feet on y = 0, the figure faces +z, about 1.77 tall.
// ---------------------------------------------------------------------------------------------
function buildFigure() {
  const root = new THREE.Group();
  const geos = [];
  const mats = [];
  const parts = {};                  // id -> { mats: [records], meshes: [visible meshes], anchors: [Vector3] }
  const picks = [];                  // every mesh a tap can land on (visible parts + invisible proxies)
  for (const id of PART_IDS) parts[id] = { mats: [], meshes: [], anchors: [] };

  const G = (g) => { geos.push(g); return g; };
  const sphere = G(new THREE.SphereGeometry(1, 32, 22));
  const sphereLo = G(new THREE.SphereGeometry(1, 16, 12));

  // Opaque, softly lit material for the inner parts.
  function solid(id, hex, extra = {}) {
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0, ...extra });
    mats.push(m);
    parts[id].mats.push({ kind: 'std', m, base: new THREE.Color(hex), keep: !!extra.userData?.keep });
    return m;
  }
  // See-through shell. It is drawn in two steps: first only its depth (pre), then its colour where it
  // is the front-most shell surface. That way overlapping shell pieces (leg into torso, neck into
  // head) read as one body instead of showing their seams through each other.
  function shell(id, hex, base, rim, power, selBase, selRim) {
    const uniforms = {
      uColor: { value: new THREE.Color(hex) }, uBase: { value: base }, uRim: { value: rim }, uPower: { value: power },
    };
    const m = new THREE.ShaderMaterial({
      uniforms, vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const pre = new THREE.ShaderMaterial({
      uniforms, vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG,
      transparent: true, colorWrite: false, depthWrite: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    mats.push(m, pre);
    parts[id].mats.push({ kind: 'shell', m, base: new THREE.Color(hex), b0: base, r0: rim, b1: selBase, r1: selRim });
    m.userData.pre = pre;
    return m;
  }
  const proxyMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  mats.push(proxyMat);

  function place(mesh, o) {
    if (o.p) mesh.position.set(o.p[0], o.p[1], o.p[2]);
    if (o.s) mesh.scale.set(o.s[0], o.s[1], o.s[2]);
    if (o.r) mesh.rotation.set(o.r[0], o.r[1], o.r[2]);
    if (o.q) mesh.quaternion.copy(o.q);
    return mesh;
  }
  // A visible piece of a part. o: { p, s, r, q, pick = true, anchor = false }
  function add(id, geo, mat, o = {}) {
    const mesh = place(new THREE.Mesh(geo, mat), o);
    if (mat.userData.pre) {
      mesh.renderOrder = 2;
      const pre = place(new THREE.Mesh(geo, mat.userData.pre), o);
      pre.renderOrder = 1;
      root.add(pre);
    }
    root.add(mesh);
    parts[id].meshes.push(mesh);
    if (o.pick !== false) { mesh.userData.id = id; mesh.userData.rank = rankOf(id); picks.push(mesh); }
    if (o.anchor) parts[id].anchors.push(new THREE.Vector3(...(o.anchor === true ? o.p : o.anchor)));
    return mesh;
  }
  // An invisible, generous tap target. Small parts would be a few pixels wide on a phone otherwise.
  function proxy(id, geo, o = {}) {
    const mesh = place(new THREE.Mesh(geo, proxyMat), o);
    mesh.visible = false;            // never drawn; the raycaster still tests it
    mesh.userData.id = id; mesh.userData.rank = rankOf(id); mesh.userData.proxy = true;
    root.add(mesh);
    picks.push(mesh);
    return mesh;
  }
  // Smooth surface of revolution from a few [radius, y] points (y ascending).
  function lathe(profile, segs = 40, steps = 56) {
    const pts = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(steps);
    for (const p of pts) if (p.x < 0.0006) p.x = 0.0006;
    return G(new THREE.LatheGeometry(pts, segs));
  }
  const tube = (pts, radius, segs = 48, radial = 10) =>
    G(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), segs, radius, radial, false));
  // Squash or stretch a shape sideways (x) and front-to-back (z) by amounts that depend on height.
  // The normals are corrected by hand so the surface stays smooth across the geometry's seam.
  function squash(geo, fn) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const [kx, kz] = fn(pos.getY(i));
      pos.setX(i, pos.getX(i) * kx); pos.setZ(i, pos.getZ(i) * kz);
      n.set(nor.getX(i) / kx, nor.getY(i), nor.getZ(i) / kz).normalize();
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    return geo;
  }
  const sstep = THREE.MathUtils.smoothstep;

  // ---- skin: the outer body surface (head, neck, torso, legs, feet) ----
  const skinMat = shell('skin', 0xb4c0d4, 0.1, 0.8, 1.6, 0.26, 0.9);

  // egg-shaped head: a little narrower toward the chin
  const headGeo = squash(G(new THREE.SphereGeometry(1, 36, 28)), (y) => (y < 0 ? [1 - 0.2 * Math.pow(-y, 1.5), 1 - 0.08 * Math.pow(-y, 1.5)] : [1, 1]));
  add('skin', headGeo, skinMat, { p: [0, 1.64, 0.008], s: [0.098, 0.125, 0.11] });
  // torso and neck in one piece: flat front-to-back at the chest, round at the neck
  add('skin', squash(lathe([
    [0, 0.845], [0.07, 0.85], [0.14, 0.875], [0.172, 0.93], [0.176, 0.97], [0.162, 1.05], [0.146, 1.12],
    [0.152, 1.2], [0.172, 1.29], [0.184, 1.36], [0.182, 1.4], [0.16, 1.436], [0.105, 1.462], [0.066, 1.485],
    [0.054, 1.515], [0.05, 1.56], [0.048, 1.6],
  ], 48, 96), (y) => [1, lerp(0.62, 1, sstep(y, 1.43, 1.5))]), skinMat);
  const legGeo = lathe([
    [0.03, 0.04], [0.036, 0.09], [0.04, 0.16], [0.056, 0.33], [0.058, 0.4], [0.055, 0.46], [0.059, 0.5],
    [0.063, 0.56], [0.074, 0.7], [0.084, 0.84], [0.08, 0.92], [0.06, 0.97], [0, 0.985],
  ], 32, 64);
  for (const sx of [-1, 1]) {
    add('skin', legGeo, skinMat, { p: [0.09 * sx, 0, 0] });
    add('skin', sphere, skinMat, { p: [0.09 * sx, 0.032, 0.045], s: [0.043, 0.032, 0.105] });
  }
  parts.skin.anchors.push(new THREE.Vector3(0.09, 0.72, 0.06), new THREE.Vector3(-0.09, 0.72, 0.06),
    new THREE.Vector3(0.09, 0.28, 0.04), new THREE.Vector3(-0.09, 0.28, 0.04));

  // ---- limbs: the arms, shoulders to hands ----
  const armMat = shell('limbs', 0xc3bcd8, 0.17, 0.8, 1.6, 0.3, 0.9);
  // upper arm, forearm and a flat mitten hand in one piece
  const armGeo = squash(lathe([
    [0, -0.752], [0.018, -0.745], [0.03, -0.715], [0.034, -0.675], [0.03, -0.635], [0.026, -0.6],
    [0.027, -0.55], [0.04, -0.4], [0.043, -0.34], [0.038, -0.29], [0.045, -0.16],
    [0.054, -0.05], [0.056, 0], [0.051, 0.026], [0.036, 0.047], [0.016, 0.057], [0, 0.059],
  ], 28, 88), (y) => { const t = 1 - sstep(y, -0.66, -0.58); return [lerp(1, 0.6, t), lerp(1, 1.2, t)]; });
  const armProxyGeo = G(new THREE.CapsuleGeometry(0.062, 0.66, 4, 12));
  for (const sx of [-1, 1]) {
    const tilt = 0.18 * sx;                      // arms a little away from the body
    const arm = add('limbs', armGeo, armMat, { p: [0.212 * sx, 1.405, 0], r: [0, 0, tilt] });
    const at = (ly) => new THREE.Vector3(0, ly, 0).applyEuler(arm.rotation).add(arm.position);
    proxy('limbs', armProxyGeo, { p: at(-0.34).toArray(), r: [0, 0, tilt] });
    parts.limbs.anchors.push(at(-0.42), at(-0.12));
  }

  // ---- brain: inside the head ----
  const brainMat = solid('brain', 0xb9a4c9);
  const brainGeo = G(new THREE.SphereGeometry(1, 44, 32));
  {                                  // shallow folds, so it reads as a brain and not as two balloons
    const pos = brainGeo.attributes.position, p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const d = 0.05 * Math.sin(9 * p.x + 4 * Math.sin(5 * p.y)) + 0.04 * Math.sin(11 * p.y + 4 * Math.sin(6 * p.z))
        + 0.035 * Math.sin(10 * p.z + 3 * Math.sin(7 * p.x));
      p.multiplyScalar(1 + d);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    brainGeo.computeVertexNormals();
  }
  for (const sx of [-1, 1]) add('brain', brainGeo, brainMat, { p: [0.034 * sx, 1.702, -0.006], s: [0.036 * sx, 0.045, 0.072] });
  add('brain', brainGeo, solid('brain', 0xa892ba), { p: [0, 1.655, -0.05], s: [0.036, 0.02, 0.028] });
  proxy('brain', sphereLo, { p: [0, 1.708, -0.006], s: [0.078, 0.05, 0.09] });
  parts.brain.anchors.push(new THREE.Vector3(0, 1.735, 0), new THREE.Vector3(0.034, 1.725, 0), new THREE.Vector3(-0.034, 1.725, 0));

  // ---- eyes: quiet tones on purpose (a white ball with a black dot looks like a cartoon) ----
  const eyeMat = solid('eyes', 0xc9d6e8, { roughness: 0.35 });
  const irisMat = solid('eyes', 0x4a5873, { roughness: 0.3, userData: { keep: true } });
  for (const sx of [-1, 1]) {
    add('eyes', sphere, eyeMat, { p: [0.036 * sx, 1.648, 0.089], s: [0.0165, 0.0108, 0.013] });
    add('eyes', sphereLo, irisMat, { p: [0.036 * sx, 1.648, 0.0955], s: [0.0086, 0.0086, 0.0082] });
    proxy('eyes', sphereLo, { p: [0.036 * sx, 1.648, 0.094], s: [0.034, 0.03, 0.03] });
    parts.eyes.anchors.push(new THREE.Vector3(0.036 * sx, 1.648, 0.105));
  }

  // ---- senses: nose and the cheek pits (the plan's "nose / cheek area of the face") ----
  const senseMat = solid('senses', 0xcfae78);
  const noseGeo = G(new THREE.SphereGeometry(1, 20, 16));
  {                                  // narrow at the bridge, wider at the tip
    const pos = noseGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + 1) / 2, k = 1 - 0.6 * Math.pow(t, 1.2);
      pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k + 0.25 * (1 - t));
    }
    noseGeo.computeVertexNormals();
  }
  add('senses', noseGeo, senseMat, { p: [0, 1.604, 0.104], s: [0.013, 0.027, 0.016] });
  proxy('senses', sphereLo, { p: [0, 1.586, 0.108], s: [0.03, 0.028, 0.028] });
  parts.senses.anchors.push(new THREE.Vector3(0, 1.59, 0.128));
  for (const sx of [-1, 1]) {
    add('senses', sphereLo, senseMat, { p: [0.043 * sx, 1.598, 0.09], s: [0.0085, 0.0085, 0.006], r: [0, 0.42 * sx, 0] });
    proxy('senses', sphereLo, { p: [0.046 * sx, 1.585, 0.086], s: [0.028, 0.028, 0.026] });
    parts.senses.anchors.push(new THREE.Vector3(0.044 * sx, 1.59, 0.1));
  }

  // ---- ears ----
  const earMat = solid('ears', 0x9cc3c4);
  for (const sx of [-1, 1]) {
    add('ears', sphere, earMat, { p: [0.1 * sx, 1.645, -0.006], s: [0.01, 0.031, 0.02], r: [0, -0.35 * sx, 0.08 * sx] });
    proxy('ears', sphereLo, { p: [0.114 * sx, 1.645, -0.006], s: [0.03, 0.046, 0.036] });
    parts.ears.anchors.push(new THREE.Vector3(0.118 * sx, 1.645, -0.004));
  }

  // ---- throat: windpipe in front, food pipe behind it ----
  const windMat = solid('throat', 0x9bbbd6);
  const foodMat = solid('throat', 0xcf9c92);
  add('throat', tube([[0, 1.548, 0.02], [0, 1.5, 0.022], [0, 1.44, 0.02], [0, 1.395, 0.014]], 0.0125, 24, 12), windMat);
  for (const sx of [-1, 1]) add('throat', tube([[0, 1.4, 0.014], [0.018 * sx, 1.378, 0.01], [0.042 * sx, 1.36, 0.004]], 0.008, 10, 8), windMat);
  add('throat', tube([[0, 1.548, -0.002], [0, 1.5, -0.004], [0.002, 1.42, -0.014], [0.006, 1.32, -0.03], [0.018, 1.25, -0.012], [0.03, 1.225, 0.014]], 0.0075, 40, 8), foodMat);
  add('throat', sphereLo, windMat, { p: [0, 1.548, 0.02], s: [0.0125, 0.0125, 0.0125] });     // round off the open tube ends
  add('throat', sphereLo, foodMat, { p: [0, 1.548, -0.002], s: [0.0075, 0.0075, 0.0075] });
  proxy('throat', G(new THREE.CylinderGeometry(0.046, 0.046, 0.095, 16)), { p: [0, 1.4975, 0.014] });
  parts.throat.anchors.push(new THREE.Vector3(0, 1.495, 0.05), new THREE.Vector3(0, 1.475, 0.05));

  // ---- lungs ----
  // narrower toward the top, like a lung
  const lungGeo = squash(G(new THREE.SphereGeometry(1, 28, 22)), (y) => { const k = 1 - 0.42 * Math.pow((y + 1) / 2, 1.6); return [k, k]; });
  const lungMat = solid('lungs', 0xd3929b);
  for (const sx of [-1, 1]) add('lungs', lungGeo, lungMat, { p: [0.08 * sx, 1.325, 0.004], s: [0.058, 0.1, 0.062], anchor: [0.085 * sx, 1.31, 0.06] });

  // ---- gut: stomach and a coil of intestine in the belly ----
  const gutMat = solid('gut', 0xcd9a70);
  add('gut', sphere, solid('gut', 0xc08a66), { p: [0.04, 1.2, 0.028], s: [0.046, 0.03, 0.032], r: [0, 0, 0.5] });
  {
    const pts = [[0.058, 1.186, 0.03], [0.094, 1.1675, 0.026]];
    for (let i = 0; i < 5; i++) {
      const y = 1.15 - i * 0.035, d = i % 2 ? -1 : 1;
      pts.push([0.075 * d, y, 0.03], [0, y - 0.003, 0.046], [-0.075 * d, y, 0.03]);
      if (i < 4) pts.push([-0.094 * d, y - 0.0175, 0.026]);
    }
    add('gut', tube(pts, 0.0165, 200, 10), gutMat);
    const end = pts[pts.length - 1];
    add('gut', sphereLo, gutMat, { p: end, s: [0.0165, 0.0165, 0.0165] });       // round off the open end
  }
  proxy('gut', sphereLo, { p: [0, 1.098, 0.03], s: [0.112, 0.105, 0.06] });
  parts.gut.anchors.push(new THREE.Vector3(0, 1.08, 0.08), new THREE.Vector3(0, 1.115, 0.08));

  // ---- spine: neck to pelvis, down the back ----
  const spineMat = solid('spine', 0xdfd8c2);
  const spinePts = [[0, 1.548, -0.025], [0, 1.5, -0.03], [0, 1.44, -0.05], [0, 1.34, -0.072], [0, 1.24, -0.068],
    [0, 1.14, -0.05], [0, 1.06, -0.046], [0, 0.99, -0.055], [0, 0.935, -0.066]];
  {
    const curve = new THREE.CatmullRomCurve3(spinePts.map((p) => new THREE.Vector3(...p)));
    const disc = G(new THREE.CylinderGeometry(1, 1, 1, 14));
    const up = new THREE.Vector3(0, 1, 0);
    const N = 24;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const r = lerp(0.0115, 0.0195, Math.pow(u, 0.8));
      add('spine', disc, spineMat, {
        p: curve.getPointAt(u).toArray(), s: [r, (curve.getLength() / N) * 0.68, r * 0.9],
        q: new THREE.Quaternion().setFromUnitVectors(up, curve.getTangentAt(u).multiplyScalar(-1).normalize()),
      });
    }
    add('spine', tube(spinePts, 0.0065, 48, 8), solid('spine', 0xc9c1a8));
    proxy('spine', tube(spinePts, 0.034, 40, 10));
    for (const u of [0.45, 0.35, 0.55, 0.7, 0.2]) parts.spine.anchors.push(curve.getPointAt(u).add(new THREE.Vector3(0, 0, -0.02)));
  }

  // ---- pelvis: the ring at the hips, two hip blades, the tail of the spine, the two hip joints ----
  const pelvisMat = solid('pelvis', 0xc3c9c2);
  add('pelvis', G(new THREE.TorusGeometry(0.084, 0.0125, 10, 44)), pelvisMat, { p: [0, 0.922, -0.002], s: [1, 0.62, 1], r: [Math.PI / 2 + 0.22, 0, 0] });
  for (const sx of [-1, 1]) {
    add('pelvis', sphere, pelvisMat, { p: [0.097 * sx, 0.982, -0.016], s: [0.056, 0.058, 0.011], r: [0.1, -0.85 * sx, -0.3 * sx] });
    add('pelvis', sphereLo, pelvisMat, { p: [0.104 * sx, 0.898, 0.004], s: [0.025, 0.025, 0.025] });
  }
  add('pelvis', G(new THREE.ConeGeometry(0.036, 0.1, 14)), pelvisMat, { p: [0, 0.945, -0.062], s: [1, 1, 0.5], r: [Math.PI + 0.2, 0, 0] });
  proxy('pelvis', sphereLo, { p: [0, 0.95, -0.002], s: [0.152, 0.082, 0.092] });
  parts.pelvis.anchors.push(new THREE.Vector3(0.1, 0.95, 0.05), new THREE.Vector3(-0.1, 0.95, 0.05), new THREE.Vector3(0, 0.915, 0.06));

  // ---- knees: the two bone ends, the hinge between them and the kneecap ----
  const kneeMat = solid('knees', 0xb4cbd8);
  const hinge = G(new THREE.CapsuleGeometry(0.025, 0.034, 6, 14));
  const boneEnd = G(new THREE.CylinderGeometry(0.013, 0.023, 0.085, 14));
  for (const sx of [-1, 1]) {
    const x = 0.09 * sx;
    add('knees', hinge, kneeMat, { p: [x, 0.5, 0.004], r: [0, 0, Math.PI / 2] });
    add('knees', boneEnd, kneeMat, { p: [x, 0.558, 0.002] });
    add('knees', boneEnd, kneeMat, { p: [x, 0.442, 0.002], r: [Math.PI, 0, 0] });
    add('knees', sphereLo, kneeMat, { p: [x, 0.503, 0.036], s: [0.015, 0.019, 0.009] });
    proxy('knees', sphereLo, { p: [x, 0.5, 0.01], s: [0.072, 0.085, 0.072] });
    parts.knees.anchors.push(new THREE.Vector3(x, 0.5, 0.06));
  }

  // ---- cells: one cell with its nucleus, floating beside the figure at chest height ----
  const C = [0.52, 1.32, 0.04];
  add('cells', sphere, shell('cells', 0x9bd8b8, 0.1, 0.6, 1.8, 0.24, 0.8), { p: C, s: [0.11, 0.11, 0.11] });
  add('cells', sphere, solid('cells', 0x5fae8c), { p: [C[0] - 0.014, C[1] - 0.008, C[2]], s: [0.042, 0.042, 0.042] });
  const bitMat = solid('cells', 0xa9d9c0);
  for (const [dx, dy, dz, r] of [[0.052, 0.04, 0.02, 0.014], [0.04, -0.05, -0.02, 0.012], [-0.05, 0.055, 0.01, 0.011], [-0.03, -0.06, 0.035, 0.013], [0.065, -0.005, -0.03, 0.01]]) {
    add('cells', sphereLo, bitMat, { p: [C[0] + dx, C[1] + dy, C[2] + dz], s: [r * 1.5, r, r] , r: [0, 0, dx * 20] });
  }
  proxy('cells', sphereLo, { p: C, s: [0.135, 0.135, 0.135] });
  parts.cells.anchors.push(new THREE.Vector3(...C));

  // ---- floor: a faint pool of light so the figure stands on something ----
  const floorMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x8fa3c8) } }, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG,
    transparent: true, depthWrite: false,
  });
  mats.push(floorMat);
  const floor = new THREE.Mesh(G(new THREE.CircleGeometry(0.62, 48)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.002;
  root.add(floor);

  root.updateMatrixWorld(true);

  // Size of everything that must stay in view: height range and widest reach from the body's axis.
  const box = new THREE.Box3();
  const b = new THREE.Box3();
  for (const id of PART_IDS) for (const m of parts[id].meshes) { b.setFromObject(m); box.union(b); }
  // The cell bubble sits on one side only, so the camera turns about the middle of figure + bubble.
  // That keeps the pair centred in the container from every side.
  const pivotX = (box.min.x + box.max.x) / 2;
  const reach = Math.max(box.max.x - pivotX, Math.hypot(box.max.z, pivotX), Math.hypot(box.min.z, pivotX));
  // Screen-scan area per part (its tap targets), for screenPos.
  for (const id of PART_IDS) {
    const pb = new THREE.Box3();
    for (const m of picks) if (m.userData.id === id) { b.setFromObject(m); pb.union(b); }
    parts[id].box = pb;
  }

  return { root, parts, picks, geos, mats, yMin: box.min.y, yMax: box.max.y, reach, pivotX };
}

// ---------------------------------------------------------------------------------------------
export function createScene(container, opts = {}) {
  const onSelect = typeof opts.onSelect === 'function' ? opts.onSelect : null;
  if (!container || typeof document === 'undefined') return inertScene();

  // --- WebGL, or the inert version ---
  const canvas = document.createElement('canvas');
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true });
  } catch (e) { gl = null; }
  if (!gl) return inertScene();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true }); }
  catch (e) { return inertScene(); }

  // The canvas is laid over the container, so it can never change the container's size
  // (a canvas in normal flow can make its parent grow, which makes the observer fire for ever).
  const madeRelative = getComputedStyle(container).position === 'static';
  if (madeRelative) container.style.position = 'relative';
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;'
    + 'outline:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;cursor:grab';
  container.appendChild(canvas);

  renderer.setClearColor(0x000000, 0);           // transparent: the page's dark background shows through
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.03, 40);
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0xe4ecff, 0x20242e, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);   // rides with the camera, so the back is lit too
  sun.position.set(-0.7, 0.9, 1.2);
  camera.add(sun);
  camera.add(sun.target);
  sun.target.position.set(0, 0, -1);

  const fig = buildFigure();
  scene.add(fig.root);
  const { parts, picks } = fig;

  const accent = new THREE.Color(DEFAULT_ACCENT);
  if (typeof opts.accent === 'string' && opts.accent.trim()) { try { accent.set(opts.accent.trim()); } catch (e) { accent.set(DEFAULT_ACCENT); } }

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.enablePan = false;
  controls.rotateSpeed = 0.85;
  controls.zoomSpeed = 0.9;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = Math.PI / 2;          // never below the floor
  controls.minDistance = MIN_DIST;

  // --- state ---
  let W = 0, H = 0, fit = 4, disposed = false;
  let selectedId = null;
  let ease = null;                               // the camera move in progress, or null
  let raf = 0, lastT = 0, sizeDue = true, dragging = false;
  const homeTarget = new THREE.Vector3(fig.pivotX, (fig.yMin + fig.yMax) / 2, 0);
  const sph = new THREE.Spherical();
  const v3 = new THREE.Vector3();
  const hl = {};
  for (const id of PART_IDS) hl[id] = { sel: 0, dim: 0 };
  let hlDirty = true;

  // Distance at which the whole figure and the cell bubble fit, for the container's shape.
  function fitDistance(aspect) {
    const halfH = (fig.yMax - fig.yMin) / 2;
    const byHeight = (halfH * 1.05) / TAN + 0.18;
    const byWidth = (fig.reach * 1.06) / (TAN * aspect) + 0.12;
    return Math.max(byHeight, byWidth);
  }
  function viewFor(id) {
    camera.getWorldPosition(v3).sub(controls.target);
    sph.setFromVector3(v3);
    const f = id ? FOCUS[id] : null;
    if (!id) return { target: homeTarget.clone(), radius: fit, theta: HOME_THETA, phi: HOME_PHI };
    if (!f) return { target: homeTarget.clone(), radius: fit, theta: sph.theta, phi: THREE.MathUtils.clamp(sph.phi, 1.15, 1.5) };
    const aspect = W / H || 1;
    const radius = THREE.MathUtils.clamp((f.r / (TAN * Math.min(1, aspect))) * 1.2 + f.r, MIN_DIST + 0.1, fit);
    const off = wrapPi(sph.theta - f.pref);
    // Already looking at the right side: stay there. Otherwise swing round to just off-centre.
    const theta = Math.abs(off) <= f.tol ? sph.theta : f.pref + Math.sign(off || 1) * Math.min(f.tol, 0.25);
    return { target: new THREE.Vector3(...f.c), radius, theta, phi: THREE.MathUtils.clamp(sph.phi, 1.2, 1.5) };
  }
  function placeCamera(view) {
    controls.target.copy(view.target);
    sph.set(view.radius, view.phi, view.theta);
    camera.position.setFromSpherical(sph).add(view.target);
    camera.lookAt(view.target);
  }
  function easeTo(view, forId) {
    // Drop any leftover spin from a flick so it can't fight the move.
    controls.enableDamping = false; controls.update(); controls.enableDamping = true;
    camera.getWorldPosition(v3).sub(controls.target);
    sph.setFromVector3(v3);
    ease = {
      t: 0, dur: EASE_MS / 1000, forId,
      t0: controls.target.clone(), t1: view.target,
      r0: sph.radius, r1: view.radius, th0: sph.theta, dth: wrapPi(view.theta - sph.theta), ph0: sph.phi, ph1: view.phi,
    };
    invalidate();
  }

  function applySize() {
    sizeDue = false;
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return false;
    if (w === W && h === H) return true;
    const first = !W;
    W = w; H = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const old = fit;
    fit = fitDistance(w / h);
    controls.maxDistance = fit * 1.2;
    if (first) {
      placeCamera(viewFor(selectedId));
    } else if (ease) {
      const v = viewFor(ease.forId); ease.r1 = v.radius;
    } else {
      // Keep the same framing in the new shape: scale the distance with the fit distance.
      v3.copy(camera.position).sub(controls.target).multiplyScalar(fit / old);
      v3.setLength(THREE.MathUtils.clamp(v3.length(), MIN_DIST, controls.maxDistance));
      camera.position.copy(controls.target).add(v3);
    }
    controls.update();
    return true;
  }

  // --- highlight: the selected part takes the accent colour and glows, the rest dims a little ---
  const tmpC = new THREE.Color();
  function paint() {
    for (const id of PART_IDS) {
      const { sel, dim } = hl[id];
      for (const rec of parts[id].mats) {
        if (rec.kind === 'std') {
          tmpC.copy(rec.base);
          if (!rec.keep) tmpC.lerp(accent, sel);
          rec.m.color.copy(tmpC).multiplyScalar(1 - 0.52 * dim);
          if (!rec.keep) rec.m.emissive.copy(accent).multiplyScalar(0.5 * sel);
        } else {
          const u = rec.m.uniforms;
          u.uColor.value.copy(rec.base).lerp(accent, sel);
          u.uBase.value = lerp(rec.b0, rec.b1, sel) * (1 - 0.35 * dim);
          u.uRim.value = lerp(rec.r0, rec.r1, sel) * (1 - 0.3 * dim);
        }
      }
    }
  }
  function stepHighlight(dt) {
    if (!hlDirty) return false;
    const k = 1 - Math.exp(-dt / 0.085);
    let moving = false;
    for (const id of PART_IDS) {
      const s = hl[id];
      const selT = id === selectedId ? 1 : 0;
      const dimT = selectedId && id !== selectedId ? 1 : 0;
      s.sel += (selT - s.sel) * k; s.dim += (dimT - s.dim) * k;
      if (Math.abs(selT - s.sel) < 0.004) s.sel = selT; else moving = true;
      if (Math.abs(dimT - s.dim) < 0.004) s.dim = dimT; else moving = true;
    }
    paint();
    hlDirty = moving;
    return moving;
  }

  // --- render on demand: frames run only while something is moving ---
  function invalidate() { if (!raf && !disposed) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0;
    if (disposed) return;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
    lastT = t;
    if (sizeDue) applySize();
    if (!W) { lastT = 0; return; }
    let busy = dragging;
    if (ease) {
      ease.t += dt;
      const k = easeInOut(Math.min(1, ease.t / ease.dur));
      controls.target.lerpVectors(ease.t0, ease.t1, k);
      sph.set(lerp(ease.r0, ease.r1, k), lerp(ease.ph0, ease.ph1, k), ease.th0 + ease.dth * k);
      camera.position.setFromSpherical(sph).add(controls.target);
      camera.lookAt(controls.target);
      if (ease.t >= ease.dur) ease = null; else busy = true;
    }
    if (stepHighlight(dt)) busy = true;
    if (controls.update()) busy = true;          // damping still coasting
    renderer.render(scene, camera);
    if (busy) invalidate(); else lastT = 0;
  }

  // --- picking ---
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickAt(x, y) {                        // x, y in CSS px relative to the canvas
    if (!W) return null;
    camera.updateMatrixWorld();
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(picks, false);   // nearest first
    let best = null, bestRank = -1;
    for (const h of hits) {
      const rk = h.object.userData.rank;
      if (rk > bestRank) { best = h.object.userData.id; bestRank = rk; if (rk === 2) break; }
    }
    return best;
  }
  function project(p) {
    v3.copy(p).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H, behind: v3.z > 1 };
  }
  function setSelected(id) {
    if (id === selectedId) return;
    selectedId = id;
    hlDirty = true;
    invalidate();
  }

  let down = null;
  const fingers = new Set();
  function onDown(e) {
    if (e.isPrimary) { fingers.clear(); down = null; }   // a fresh gesture: forget any pointer whose "up" got lost
    fingers.add(e.pointerId);
    if (fingers.size > 1) { if (down) down.multi = true; return; }   // a second finger: this is a pinch, not a tap
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false, multi: false };
  }
  function onMove(e) {
    if (down) {
      if (e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP) down.far = true;
      return;
    }
    if (e.pointerType === 'mouse' && !e.buttons) {     // laptop: show that parts can be clicked
      const r = canvas.getBoundingClientRect();
      canvas.style.cursor = pickAt(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : 'grab';
    }
  }
  function onUp(e) {
    fingers.delete(e.pointerId);
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null;
    if (d.far || d.multi || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP) return;   // a drag never selects
    const r = canvas.getBoundingClientRect();
    const id = pickAt(e.clientX - r.left, e.clientY - r.top);
    if (!id) return;                             // empty space: nothing changes
    setSelected(id);
    easeTo(viewFor(id), id);
    if (onSelect) onSelect(id);
  }
  function onCancel(e) { fingers.delete(e.pointerId); if (down && e.pointerId === down.id) down = null; }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);

  const onStart = () => { ease = null; dragging = true; canvas.style.cursor = 'grabbing'; invalidate(); };   // the user's hand wins over the ease
  const onEnd = () => { dragging = false; canvas.style.cursor = 'grab'; invalidate(); };
  controls.addEventListener('start', onStart);
  controls.addEventListener('end', onEnd);
  controls.addEventListener('change', invalidate);

  const onLost = (e) => { e.preventDefault(); };
  const onRestored = () => { invalidate(); };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  const onVisible = () => { if (!document.hidden) { lastT = 0; invalidate(); } };
  document.addEventListener('visibilitychange', onVisible);

  // Size changes are applied inside the next frame, right before drawing: no flicker, and no
  // "ResizeObserver loop" error because nothing is laid out inside the observer callback.
  let observer = null;
  const queueSize = () => { sizeDue = true; invalidate(); };
  if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(queueSize); observer.observe(container); }
  window.addEventListener('resize', queueSize);

  applySize();
  paint();
  invalidate();

  return {
    ok: true,
    select(id) {
      if (disposed) return;
      if (id == null) id = null; else if (!PART_IDS.includes(id)) return;
      const same = id === selectedId;
      if (same && (id === null || (ease && ease.forId === id))) return;   // already there / on the way
      setSelected(id);
      if (!W) return;                            // not laid out yet: the first size places the camera
      easeTo(viewFor(id), id);
    },
    selected: () => selectedId,
    resize() { if (!disposed) { sizeDue = true; applySize(); invalidate(); } },
    // slack (px, optional, for tests): prefer a point where a tap that far off in any direction still hits.
    screenPos(id, slack = 2) {
      if (disposed || !PART_IDS.includes(id)) return null;
      if (sizeDue) applySize();
      if (!W) return null;
      camera.updateMatrixWorld();
      const cr = canvas.getBoundingClientRect(), pr = container.getBoundingClientRect();
      const ox = cr.left - pr.left, oy = cr.top - pr.top;
      const inside = (x, y) => x >= 3 && y >= 3 && x <= W - 3 && y <= H - 3;
      const m = Math.max(1, +slack || 2);
      const solidHit = (x, y) => inside(x, y) && pickAt(x, y) === id
        && pickAt(x - m, y) === id && pickAt(x + m, y) === id && pickAt(x, y - m) === id && pickAt(x, y + m) === id;
      const out = (x, y, hit) => ({ x: Math.round((x + ox) * 10) / 10, y: Math.round((y + oy) * 10) / 10, hit });
      // 1. the part's own anchor points
      const pts = parts[id].anchors.map(project).filter((p) => !p.behind);
      for (const p of pts) if (solidHit(p.x, p.y)) return out(p.x, p.y, true);
      // 2. scan the part's area on screen, centre outwards, for a point that hits it
      const bx = parts[id].box, corners = [];
      for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) corners.push(project(new THREE.Vector3(x, y, z)));
      if (corners.every((c) => !c.behind)) {
        const x0 = Math.max(3, Math.min(...corners.map((c) => c.x))), x1 = Math.min(W - 3, Math.max(...corners.map((c) => c.x)));
        const y0 = Math.max(3, Math.min(...corners.map((c) => c.y))), y1 = Math.min(H - 3, Math.max(...corners.map((c) => c.y)));
        if (x1 > x0 && y1 > y0) {
          const nx = Math.min(90, Math.max(2, Math.ceil((x1 - x0) / 1.5))), ny = Math.min(140, Math.max(2, Math.ceil((y1 - y0) / 1.5)));
          const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cells = [];
          for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
            const x = lerp(x0, x1, i / nx), y = lerp(y0, y1, j / ny);
            cells.push([x, y, Math.hypot((x - cx) / (x1 - x0), (y - cy) / (y1 - y0))]);
          }
          cells.sort((a, b) => a[2] - b[2]);
          let weak = null;
          for (const [x, y] of cells) {
            if (pickAt(x, y) !== id) continue;
            if (solidHit(x, y)) return out(x, y, true);
            if (!weak) weak = [x, y];
          }
          if (weak) return out(weak[0], weak[1], true);
        }
      }
      // 3. nothing on screen selects it from here
      const p = pts[0] || project(parts[id].anchors[0]);
      return out(p.x, p.y, false);
    },
    // For tests only: the figure's box on screen (CSS px, relative to the container) in the current view.
    _bounds() {
      if (disposed || !W) return null;
      camera.updateMatrixWorld();
      const b = new THREE.Box3();
      let l = Infinity, t = Infinity, r = -Infinity, bt = -Infinity;
      for (const id of PART_IDS) for (const m of parts[id].meshes) {
        b.setFromObject(m);
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          const p = project(new THREE.Vector3(x, y, z));
          l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); bt = Math.max(bt, p.y);
        }
      }
      return { left: l, top: t, right: r, bottom: bt, width: W, height: H };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; ease = null;
      if (observer) observer.disconnect();
      window.removeEventListener('resize', queueSize);
      document.removeEventListener('visibilitychange', onVisible);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.removeEventListener('change', invalidate);
      controls.dispose();
      for (const g of fig.geos) g.dispose();
      for (const m of fig.mats) m.dispose();
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) { /* already gone */ }
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (madeRelative) container.style.position = '';
    },
  };
}
