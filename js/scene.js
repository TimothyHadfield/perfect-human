// js/scene.js : the 3D figure for The Perfect Human.
//
// 2026-11-29, Tim: "Just build the repository with the simple 3D human design that you can
// select the specific parts of the body and it will talk to you about it."
// 2026-11-30, Tim, after seeing the first figure (a mannequin made of spheres and tubes):
// "i really don't like the 3D design of the human. Is there a way to make it look much much better?
// I suspect just putting more effore into making it entirely custome by hand won't be enough to
// satisfy me."
//   -> the figure is now a real anatomical model: meshes made from medical data by anatomists
//      (BodyParts3D, see assets/model/LICENSE.txt and docs/model-plan.md), loaded from
//      assets/model/*.glb. Nothing anatomical is hand-made any more. Only the "one cell" bubble
//      beside the body is still built here, because a cell is not part of that data set.
//
// Contract (docs/v1-plan.md, "Scene module contract"), unchanged:
//   createScene(containerEl, { onSelect, accent }) -> { select, selected, resize, screenPos, dispose, ok }
//   - select(id) highlights + eases the camera, and never calls onSelect. null clears.
//   - a tap on a part highlights it, eases to it and calls onSelect(id).
//   - a tap on empty space does nothing; a drag never selects.
//   - without WebGL nothing is drawn, nothing throws, and ok is false.
//   - screenPos(id) -> { x, y, hit } in CSS px relative to the container. (x, y) is a point where a tap
//     selects that id in the CURRENT camera view; hit is false when no such point is on screen (for
//     example the spine while it is hidden behind the lungs): call select(id) first, wait for the
//     ease (about 0.7 s), then ask again. Returns null when ok is false or the model is still loading.
// One addition, because the model is a download now:
//   - ready: a Promise that resolves true once the model is on screen, or false if it could not be
//     loaded. In the false case ok turns false too and the canvas is removed, exactly as without WebGL.
//     Until then select() is remembered and applied when the model arrives.
//
// Which anatomy belongs to which id: docs/model-plan.md. The rest of the skeleton (skull, ribs,
// shoulder blades) and the heart and liver are context: drawn quietly, never selectable.

import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

export const PART_IDS = [
  'brain', 'eyes', 'senses', 'ears', 'throat', 'lungs', 'gut',
  'spine', 'pelvis', 'knees', 'limbs', 'skin', 'cells',
];

// The model files sit next to the site and carry the same build stamp as this module.
const HERE = new URL(import.meta.url);
const STAMP = HERE.searchParams.get('v');
const MODEL_FILES = ['human.glb', 'lungs.glb'];
const modelUrl = (name) => { const u = new URL('../assets/model/' + name, HERE); if (STAMP) u.searchParams.set('v', STAMP); return u.href; };

const DEFAULT_ACCENT = '#56c7b0';
const FOV = 32;                      // narrow lens: less distortion on a standing figure
const TAN = Math.tan((FOV / 2) * Math.PI / 180);
const HOME_THETA = 0.3;              // a slight three-quarter turn so the figure reads as 3D
const HOME_PHI = 1.44;               // a touch above eye level
const EASE_MS = 620;                 // design-taste rule 9: "Visible motion instead of teleportation"
const TAP_SLOP = 6;                  // px a pointer may move and still count as a tap
const MIN_DIST = 0.42;
const FIT_FILL = 0.965;             // the whole figure takes at most this share of the container, from any side

// Picking order: organs and small parts first (nearest of them wins), then arms and legs, then skin.
// So an inner part always beats the shell it sits in, and skin is always last.
const rankOf = (id) => (id === 'skin' ? 0 : id === 'limbs' ? 1 : 2);

// ---------------------------------------------------------------------------------------------
// The look. Natural, muted colours; bone is ivory, cartilage a cool grey, organs soft and slightly
// wet (clear coat). op = how solid a mesh is drawn when nothing is picked (1 = solid).
// ---------------------------------------------------------------------------------------------
const BONE = { color: 0xe2d6bd, rough: 0.6 };
const LOOK = {
  'brain.cortex': { color: 0xdcaaa2, rough: 0.5, coat: 0.3 },
  'brain.cerebellum': { color: 0xcf958c, rough: 0.5, coat: 0.3 },
  'brain.stem': { color: 0xe0c2ad, rough: 0.5, coat: 0.3 },
  'eyes.sclera': { color: 0xe6e0d8, rough: 0.3, coat: 0.6 },
  'eyes.iris': { color: 0x4d7396, rough: 0.35 },
  'eyes.cornea': { color: 0xffffff, rough: 0.05, coat: 1, op: 0.22 },
  'senses.nose': { color: 0xcdd3d3, rough: 0.55, coat: 0.2 },
  'ears.ear': { color: 0xdcb9a4, rough: 0.6 },
  'throat.cartilage': { color: 0xcfd8d8, rough: 0.5, coat: 0.2 },
  'throat.windpipe': { color: 0xdcbcb0, rough: 0.5, coat: 0.2 },
  'throat.foodpipe': { color: 0xba746a, rough: 0.5, coat: 0.3 },
  'lungs.lobes': { color: 0xdc969b, rough: 0.5, coat: 0.25 },
  'lungs.airways': { color: 0xeadbd3, rough: 0.5 },
  'gut.stomach': { color: 0xd39186, rough: 0.45, coat: 0.4 },
  'gut.small': { color: 0xdba28d, rough: 0.45, coat: 0.4 },
  'gut.large': { color: 0xbb8475, rough: 0.45, coat: 0.4 },
  'spine.bone': BONE,
  'spine.disc': { color: 0xaebdc6, rough: 0.5 },
  'pelvis.bone': BONE,
  'knees.bone': BONE,
  'limbs.leg': BONE, 'limbs.arm': BONE, 'limbs.hand': BONE, 'limbs.foot': BONE,
  // context
  'skull.bone': { color: 0xe3dac6, rough: 0.6, op: 0.4 },
  'skull.teeth': { color: 0xf4f1e8, rough: 0.3, op: 0.75 },
  'ribs.bone': { color: 0xe3dac6, rough: 0.6, op: 0.62 },
  'ribs.cartilage': { color: 0xb9c6ca, rough: 0.5, op: 0.5 },
  'girdle.bone': { color: 0xe3dac6, rough: 0.6, op: 0.62 },
  'organs.heart': { color: 0xa0504e, rough: 0.5, coat: 0.3 },
  'organs.liver': { color: 0x85503f, rough: 0.5, coat: 0.3 },
};
// When a part is picked, whatever lies in front of it turns see-through (value = how solid it stays).
const SEE_THROUGH = {
  brain: { 'ctx:skull': 0.3, eyes: 0.34 },       // the eyes too: bare eyeballs under a faded skull stare
  throat: { eyes: 0.34, 'ctx:ribs': 0.14, 'ctx:girdle': 0.2 },
  lungs: { eyes: 0.34, 'ctx:ribs': 0.1, 'ctx:girdle': 0.14, 'ctx:organs': 0.22 },
  gut: { eyes: 0.34, 'ctx:ribs': 0.14, 'ctx:organs': 0.14 },
  spine: { 'ctx:ribs': 0.3, 'ctx:girdle': 0.3 },
  pelvis: { gut: 0.12, 'ctx:organs': 0.3 },
  limbs: { eyes: 0.34 }, skin: { eyes: 0.34 }, cells: { eyes: 0.34 },   // bare eyeballs under a dimmed skull stare
};
// Where the camera goes for each part: preferred side (theta 0 = front, PI = back), how far off that
// side the view may already be before the camera swings round, and a floor for the framing radius.
const FOCUS = {
  brain:  { pref: 0, tol: 2.6, r: 0.12 },
  eyes:   { pref: 0, tol: 0.7, r: 0.11 },
  senses: { pref: 0, tol: 0.7, r: 0.11 },
  ears:   { pref: 0, tol: 1.9, r: 0.13 },
  throat: { pref: 0, tol: 1.1, r: 0.17 },
  lungs:  { pref: 0, tol: 0.9, r: 0.22 },
  gut:    { pref: 0, tol: 0.9, r: 0.22 },
  spine:  { pref: Math.PI, tol: 0.7, r: 0.4 },
  pelvis: { pref: 0, tol: 1.1, r: 0.2 },
  knees:  { pref: 0, tol: 1.0, r: 0.2 },
  limbs:  { pref: 0, tol: 1.0, r: 9, home: true },      // arms and legs: the whole figure
  skin:   null,                                            // whole figure, from wherever the camera already is
  cells:  { pref: 0.3, tol: 0.9, r: 0.19 },
};
const AO_FLOOR = 0.3, AO_CURVE = 1.25;                     // how dark the baked shade gets in the deepest folds, and how fast
const CELL = { c: [0.5, 1.4, 0.02], r: 0.105 };            // the "one cell" bubble, beside the body at chest height

// See-through shell (skin, cell membrane): nearly clear face-on, brighter toward the silhouette,
// with one soft highlight so it reads as glass rather than as a flat tint.
const SHELL_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const SHELL_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uBase;
  uniform float uRim;
  uniform float uPower;
  uniform float uGloss;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(vV);
    float f = 1.0 - abs(dot(n, v));
    float rim = pow(f, uPower);
    vec3 h = normalize(normalize(vec3(-0.45, 0.65, 0.6)) + v);
    float spec = pow(max(dot(n, h), 0.0), 48.0) * uGloss;
    float top = 0.84 + 0.16 * n.y;
    float a = clamp(uBase + uRim * rim + spec, 0.0, 1.0);
    gl_FragColor = vec4(uColor * top + vec3(spec), a);
    #include <colorspace_fragment>
  }`;
// Floor: a faint pool of light with a soft shadow where the figure stands.
const FLOOR_VERT = /* glsl */`
  varying vec2 vP;
  void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FLOOR_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uR;
  uniform vec4 uFeet;                // x1, z1, x2, z2 of the two feet (floor plane)
  varying vec2 vP;
  float blob(vec2 p, vec2 c, vec2 s) { vec2 d = (p - c) / s; return exp(-dot(d, d)); }
  void main() {
    float d = length(vP) / uR;
    float glow = 0.2 * pow(clamp(1.0 - d, 0.0, 1.0), 1.6);
    float sh = blob(vP, uFeet.xy, vec2(0.07, 0.12)) + blob(vP, uFeet.zw, vec2(0.07, 0.12)) + 0.55 * blob(vP, 0.5 * (uFeet.xy + uFeet.zw), vec2(0.26, 0.16));
    gl_FragColor = vec4(uColor, glow * (1.0 - 0.85 * clamp(sh, 0.0, 1.0)));
    #include <colorspace_fragment>
  }`;

const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const lerp = (a, b, k) => a + (b - a) * k;
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// What the page gets when WebGL is missing: same API, draws nothing, never throws.
function inertScene() {
  let sel = null;
  return {
    ok: false,
    ready: Promise.resolve(false),
    select(id) { if (id == null) sel = null; else if (PART_IDS.includes(id)) sel = id; },
    selected: () => sel,
    resize() {},
    screenPos: () => null,
    dispose() {},
  };
}

// ---------------------------------------------------------------------------------------------
// The figure, built from the loaded model files. Units are metres, y is up, feet on y = 0, the
// figure faces +z. Every drawn mesh becomes a record { unit, mesh, pre, mat, kind, ... }; a "unit"
// is what highlights and fades together: a site part id, or 'ctx:<name>' for context anatomy.
// ---------------------------------------------------------------------------------------------
function buildFigure(gltfs) {
  const root = new THREE.Group();
  const geos = [], mats = [];
  const recs = [];                   // drawn meshes
  const picks = [];                  // everything a tap can land on (never drawn)
  const parts = {};                  // id -> { anchors: [Vector3], box: Box3 (tap targets), view: Box3 (drawn) }
  for (const id of PART_IDS) parts[id] = { anchors: [], box: new THREE.Box3(), view: new THREE.Box3() };
  const G = (g) => { geos.push(g); return g; };
  const M = (m) => { mats.push(m); return m; };

  // Depth-only. Marked transparent so it is drawn in the same (ordered) pass as the pieces it belongs to.
  const preMat = M(new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const proxyMat = M(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

  // A lit, solid-looking piece. It can still be faded: then a depth-only copy ("pre") is drawn first,
  // so only its front-most surface shows and nothing sorts wrongly inside it.
  function solid(unit, key, geo, extra = {}) {
    const L = { ...(LOOK[key] || BONE), ...extra };
    const mat = M(new THREE.MeshPhysicalMaterial({
      color: L.color, roughness: L.rough ?? 0.55, metalness: 0, clearcoat: L.coat || 0, clearcoatRoughness: 0.35,
      transparent: true, opacity: L.op ?? 1, vertexColors: !!geo.attributes.color,
    }));
    const mesh = new THREE.Mesh(geo, mat);
    const pre = new THREE.Mesh(geo, preMat);
    pre.visible = false;
    root.add(pre, mesh);
    const box = new THREE.Box3().setFromBufferAttribute(geo.attributes.position);
    const rec = { kind: 'solid', unit, key, mesh, pre, mat, base: new THREE.Color(L.color), op0: L.op ?? 1, keep: !!L.keep, center: box.getCenter(new THREE.Vector3()), box };
    recs.push(rec);
    return rec;
  }
  function shell(unit, geo, o) {
    const uniforms = {
      uColor: { value: new THREE.Color(o.color) }, uBase: { value: o.base }, uRim: { value: o.rim },
      uPower: { value: o.power }, uGloss: { value: o.gloss ?? 0.5 },
    };
    const mat = M(new THREE.ShaderMaterial({ uniforms, vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, transparent: true, depthWrite: false }));
    const mesh = new THREE.Mesh(geo, mat);
    const pre = new THREE.Mesh(geo, preMat);
    pre.renderOrder = 900 + (o.order || 0); mesh.renderOrder = 901 + (o.order || 0);       // shells are drawn last
    root.add(pre, mesh);
    const box = new THREE.Box3().setFromBufferAttribute(geo.attributes.position);
    const rec = { kind: 'shell', unit, mesh, pre, mat, base: new THREE.Color(o.color), b0: o.base, r0: o.rim, b1: o.selBase, r1: o.selRim, center: box.getCenter(new THREE.Vector3()), box };
    recs.push(rec);
    return rec;
  }
  function pickable(id, geo, o = {}) {
    const mesh = new THREE.Mesh(geo, proxyMat);
    if (o.p) mesh.position.copy(o.p);
    if (o.s) mesh.scale.copy(o.s);
    if (o.q) mesh.quaternion.copy(o.q);
    mesh.visible = false;            // never drawn; the raycaster still tests it
    mesh.userData.id = id; mesh.userData.rank = rankOf(id);
    mesh.userData.front = !!o.front;   // only counts when seen from the front half (never through the back of the head)
    root.add(mesh);
    picks.push(mesh);
    return mesh;
  }

  // ---- the model files: every mesh node carries extras { role, id, sub } ----
  // The files store positions as small integers plus a node transform. Bake them into plain world
  // coordinates here, so boxes, hit-testing and shading all work in metres.
  const srcs = [];
  for (const g of gltfs) {
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (o.isMesh && o.userData && o.userData.role) srcs.push(o); });
  }
  const v = new THREE.Vector3();
  const bake = (o) => {
    const src = o.geometry.attributes.position, out = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) { v.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
    const geo = G(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
    geo.setIndex(o.geometry.index);
    // Baked shade (red channel of the file's vertex colour: 0 = tucked away in a fold, 1 = in the open).
    // Used as a grey vertex colour, it darkens folds, grooves and the gaps between bones.
    const shade = o.geometry.attributes.color;
    if (shade && o.userData.role !== 'pick') {
      const c = new Uint8Array(src.count * 3);
      for (let i = 0; i < src.count; i++) { const f = Math.round(255 * (AO_FLOOR + (1 - AO_FLOOR) * Math.pow(shade.getX(i), AO_CURVE))); c[i * 3] = f; c[i * 3 + 1] = f; c[i * 3 + 2] = f; }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
    }
    return geo;
  };
  const pickGeo = {};
  let triangles = 0;
  for (const o of srcs) {
    const { role, id, sub } = o.userData;
    const geo = bake(o);
    if (role === 'pick') { if (PART_IDS.includes(id)) pickGeo[id] = geo; continue; }
    geo.computeVertexNormals();
    triangles += geo.index.count / 3;
    if (role === 'part' && id === 'skin') {
      const r = shell('skin', geo, { color: 0xc2cde2, base: 0.085, rim: 0.74, power: 1.9, selBase: 0.3, selRim: 0.85, gloss: 0.45 });
      parts.skin.view.union(r.box);
    } else if (role === 'part' && PART_IDS.includes(id)) {
      const r = solid(id, `${id}.${sub}`, geo);
      parts[id].view.union(r.box);
    } else if (role === 'ctx') {
      solid('ctx:' + id, `${id}.${sub}`, geo);
    }
    o.geometry.dispose();
  }
  for (const id of PART_IDS) if (id !== 'cells' && parts[id].view.isEmpty()) throw new Error('model has no meshes for ' + id);

  // ---- tap targets ----
  const sphereLo = G(new THREE.SphereGeometry(1, 14, 10));
  const sideBox = (geo, sign) => {                 // box of the vertices on the body's left (+1) or right (-1)
    const p = geo.attributes.position, b = new THREE.Box3();
    for (let i = 0; i < p.count; i++) if (p.getX(i) * sign > 0) b.expandByPoint(v.fromBufferAttribute(p, i));
    return b;
  };
  const drawnGeo = (key) => recs.find((r) => r.key === key).mesh.geometry;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const id of PART_IDS) if (pickGeo[id]) pickable(id, pickGeo[id], { front: id === 'eyes' || id === 'senses' });
  // Small parts get generous invisible targets: they are only a few pixels wide on a phone.
  for (const sx of [-1, 1]) {
    const eye = sideBox(drawnGeo('eyes.sclera'), sx).getCenter(V());
    pickable('eyes', sphereLo, { p: eye.clone().add(V(0, 0, 0.01)), s: V(0.033, 0.034, 0.03), front: true });
    parts.eyes.anchors.push(eye.clone().add(V(0, 0, 0.012)));
    const earB = sideBox(drawnGeo('ears.ear'), sx), ear = earB.getCenter(V());
    pickable('ears', sphereLo, { p: ear.clone().add(V(0.008 * sx, 0, 0)), s: V(0.03, 0.044, 0.034) });
    parts.ears.anchors.push(ear.clone().add(V(0.016 * sx, 0, 0)));
    const knee = sideBox(drawnGeo('knees.bone'), sx).getCenter(V());
    pickable('knees', sphereLo, { p: knee, s: V(0.07, 0.092, 0.07) });
    parts.knees.anchors.push(knee.clone().add(V(0, 0, 0.05)));
  }
  const noseB = new THREE.Box3().setFromBufferAttribute(drawnGeo('senses.nose').attributes.position), nose = noseB.getCenter(V());
  pickable('senses', sphereLo, { p: nose.clone().add(V(0, -0.004, 0.004)), s: V(0.028, 0.036, 0.03), front: true });
  parts.senses.anchors.push(V(nose.x, nose.y - 0.008, noseB.max.z));
  {
    // throat: a sleeve around the voice box and the windpipe in the neck
    const b = new THREE.Box3().setFromBufferAttribute(drawnGeo('throat.cartilage').attributes.position)
      .union(new THREE.Box3().setFromBufferAttribute(drawnGeo('throat.windpipe').attributes.position));
    const y0 = Math.max(b.min.y, b.max.y - 0.125), c = b.getCenter(V());
    pickable('throat', G(new THREE.CylinderGeometry(0.04, 0.04, b.max.y - y0, 14)), { p: V(c.x, (b.max.y + y0) / 2, c.z + 0.004) });
    parts.throat.anchors.push(V(c.x, lerp(y0, b.max.y, 0.6), b.max.z), V(c.x, lerp(y0, b.max.y, 0.35), b.max.z));
  }
  {
    // arms and legs: a soft sleeve along each limb's bones (the bones themselves are finger-thin)
    const limb = (keys, sign, radius) => {
      const pts = [];
      for (const key of keys) {
        const p = drawnGeo(key).attributes.position;
        for (let i = 0; i < p.count; i += 3) if (p.getX(i) * sign > 0) pts.push(V().fromBufferAttribute(p, i));
      }
      pts.sort((a, b) => a.y - b.y);
      const n = 7, mids = [];
      for (let k = 0; k < n; k++) {
        const part = pts.slice(Math.floor((k * pts.length) / n), Math.floor(((k + 1) * pts.length) / n));
        const c = V(); for (const q of part) c.add(q); mids.push(c.multiplyScalar(1 / Math.max(1, part.length)));
      }
      pickable('limbs', G(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mids), 20, radius, 8, false)));
      parts.limbs.anchors.push(mids[2].clone(), mids[4].clone());
    };
    for (const sx of [-1, 1]) { limb(['limbs.arm', 'limbs.hand'], sx, 0.042); limb(['limbs.leg', 'limbs.foot'], sx, 0.056); }
  }

  // ---- cells: one cell, floating beside the figure at chest height ----
  buildCell();
  function buildCell() {
    const C = V(...CELL.c), R = CELL.r;
    const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    const wobble = (geo, amp, f) => {            // a soft, irregular outline: cells are not perfect balls
      const p = geo.attributes.position, q = V();
      for (let i = 0; i < p.count; i++) {
        q.fromBufferAttribute(p, i);
        const d = 1 + amp * (Math.sin(f * q.x + 1.3) * Math.cos(f * q.y + 0.4) + 0.6 * Math.sin(f * 1.7 * q.z + 2.1) * Math.sin(f * 0.8 * q.x));
        q.multiplyScalar(d); p.setXYZ(i, q.x, q.y, q.z);
      }
      geo.computeVertexNormals();
      return geo;
    };
    const at = (rec, p, s, e) => {
      for (const m of [rec.mesh, rec.pre]) { m.position.copy(p); if (s) m.scale.copy(s); if (e) m.rotation.set(e[0], e[1], e[2]); }
      rec.center.copy(p); rec.box.setFromCenterAndSize(p, V(1, 1, 1).multiplyScalar(2 * Math.max(s ? s.x : 1, s ? s.y : 1, s ? s.z : 1)));
      return rec;
    };
    // membrane
    const mem = shell('cells', wobble(G(new THREE.SphereGeometry(1, 48, 32)), 0.035, 2.4), { color: 0xb9c4ea, base: 0.07, rim: 0.62, power: 2.1, selBase: 0.2, selRim: 0.8, gloss: 0.5, order: 4 });
    at(mem, C, V(R, R, R));
    // nucleus: a see-through envelope with the nucleolus inside
    const nucP = C.clone().add(V(-0.012, -0.006, 0));
    at(solid('cells', 'cell.nucleus', wobble(G(new THREE.SphereGeometry(1, 32, 22)), 0.03, 3.1), { color: 0x8b7fc4, rough: 0.4, coat: 0.5, op: 0.78 }), nucP, V(R * 0.4, R * 0.38, R * 0.4));
    at(solid('cells', 'cell.nucleolus', sphereLo, { color: 0x5b4b9a, rough: 0.5 }), nucP.clone().add(V(0.008, 0.006, 0.004)), V(R * 0.15, R * 0.15, R * 0.15));
    // endoplasmic reticulum: folded sheets hugging the nucleus
    const erMat = { color: 0xb59bd1, rough: 0.5, coat: 0.3 };
    for (let k = 0; k < 4; k++) {
      const r = R * (0.5 + 0.07 * k);
      const arc = Math.PI * (0.75 - 0.08 * k), turn = [0.5 + 0.12 * k, 0.35 - 0.3 * k, 2.2 + 0.5 * k];
      at(solid('cells', 'cell.er', G(new THREE.TorusGeometry(r, R * 0.022, 8, 40, arc)), erMat), nucP, V(1, 1, 1.9), turn);
      for (const a of [0, arc]) at(solid('cells', 'cell.er', G(new THREE.SphereGeometry(R * 0.022, 8, 6).translate(r * Math.cos(a), r * Math.sin(a), 0)), erMat), nucP, V(1, 1, 1.9), turn);   // rounded ends
    }
    // mitochondria
    const mito = G(new THREE.CapsuleGeometry(R * 0.07, R * 0.17, 6, 14));
    for (const [dx, dy, dz, a, b] of [[0.6, 0.38, 0.2, 0.4, 1.1], [0.45, -0.52, -0.2, 1.9, 0.3], [-0.55, 0.52, 0.15, 2.6, 0.9], [-0.42, -0.6, 0.3, 0.9, 2.0], [0.7, -0.08, -0.35, 1.4, 1.5], [-0.72, 0.02, -0.3, 0.2, 0.5], [0.1, 0.72, -0.2, 1.2, 0.2]]) {
      at(solid('cells', 'cell.mito', mito, { color: 0xe39a78, rough: 0.45, coat: 0.4 }), C.clone().add(V(dx * R, dy * R, dz * R)), null, [a, b, 0.3]);
    }
    // small vesicles
    for (let k = 0; k < 11; k++) {
      const d = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(R * (0.55 + 0.25 * rnd()));
      const s = R * (0.035 + 0.03 * rnd());
      at(solid('cells', 'cell.vesicle', sphereLo, { color: k % 3 ? 0xe9d9a6 : 0xa9d0e8, rough: 0.35, coat: 0.5 }), C.clone().add(d), V(s, s, s));
    }
    parts.cells.view.setFromCenterAndSize(C, V(2 * R, 2 * R, 2 * R).multiplyScalar(1.05));
    pickable('cells', sphereLo, { p: C, s: V(R * 1.2, R * 1.2, R * 1.2) });
    parts.cells.anchors.push(C.clone());
  }

  // ---- floor: a faint pool of light and a soft shadow under the feet ----
  const footGeo = drawnGeo('limbs.foot');
  const fl = sideBox(footGeo, 1).getCenter(V()), fr = sideBox(footGeo, -1).getCenter(V());
  const floorMat = M(new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x93a6cc) }, uR: { value: 0.78 }, uFeet: { value: new THREE.Vector4(fl.x, -fl.z, fr.x, -fr.z) } },
    vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, depthWrite: false,
  }));
  const floor = new THREE.Mesh(G(new THREE.CircleGeometry(0.78, 56)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.004;
  floor.renderOrder = -5;
  root.add(floor);

  root.updateMatrixWorld(true);

  // ---- measurements ----
  const box = new THREE.Box3();
  for (const id of PART_IDS) box.union(parts[id].view);
  // The cell bubble sits on one side only, so the camera turns about the middle of figure + bubble.
  // That keeps the pair centred in the container from every side.
  const pivotX = (box.min.x + box.max.x) / 2;
  // Screen-scan area per part (its tap targets) and a few surface points to try first, for screenPos.
  const b = new THREE.Box3();
  for (const m of picks) { b.setFromObject(m); parts[m.userData.id].box.union(b); }
  for (const id of PART_IDS) {
    const geo = pickGeo[id];
    if (!geo) continue;
    const p = geo.attributes.position, step = Math.max(1, Math.floor(p.count / 28));
    for (let i = 0; i < p.count; i += step) parts[id].anchors.push(V().fromBufferAttribute(p, i));
  }

  return { root, recs, parts, picks, geos, mats, triangles, box, yMin: box.min.y, yMax: box.max.y, pivotX };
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
    + 'outline:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;cursor:grab;'
    + 'opacity:0;transition:opacity .35s ease';     // fades in once the model is there
  container.appendChild(canvas);

  renderer.setClearColor(0x000000, 0);           // transparent: the page's dark background shows through
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 40);
  scene.add(camera);
  // Light: a soft studio room all around (reflections and fill), a key light from the upper left,
  // a weak fill from the right and a rim light from behind. They ride with the camera, so the
  // back is lit as well as the front.
  let envRT = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    envRT = pmrem.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.5;
    room.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    pmrem.dispose();
  } catch (e) { scene.add(new THREE.HemisphereLight(0xe4ecff, 0x20242e, 1.2)); }
  const light = (color, power, x, y, z) => {
    const l = new THREE.DirectionalLight(color, power);
    l.position.set(x, y, z); camera.add(l); camera.add(l.target); l.target.position.set(0, 0, -1);
    return l;
  };
  light(0xfff4e6, 1.85, -0.75, 0.95, 1.1);       // key, slightly warm
  light(0xcfe0ff, 0.45, 1.0, 0.1, 0.8);          // fill, slightly cool
  light(0xdfe8ff, 1.4, 0.25, 0.7, -1.6);         // rim, from behind
  // No real-time shadows: tried 2026-11-30 (a 2048 px shadow map on the key light), it made no
  // visible difference at this scale and doubled the work per frame. The depth in folds and gaps
  // comes from shade baked into the model instead (see bake() below and tools/model/build-model.mjs).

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
  let fig = null;                                // the figure, once the model has loaded
  let failed = false;                            // the model could not be loaded
  let W = 0, H = 0, fit = 4, disposed = false;
  let selectedId = null;
  let ease = null;                               // the camera move in progress, or null
  let raf = 0, lastT = 0, sizeDue = true, dragging = false;
  const homeTarget = new THREE.Vector3(0, 0.86, 0);
  const sph = new THREE.Spherical();
  const v3 = new THREE.Vector3();
  const units = new Map();                       // unit -> { sel, dim, fade } (each 0..1, animated)
  let hlDirty = true;
  const stats = { loadMs: 0, buildMs: 0, frames: 0, frameMs: 0, lastFrameMs: 0 };

  // Distance at which the whole figure and the cell bubble fit, for the container's shape, from every
  // side the controls allow (turned all the way round, tipped as far as it goes). Worked out from the
  // corners of every part's box: a corner at (a across, b up, c towards the camera) needs d >= c + |a| / (tan * aspect).
  let fitPts = null;
  function fitDistance(aspect) {
    if (!fig) return 4;
    if (!fitPts) {
      fitPts = [];
      const cx = fig.pivotX, cy = (fig.yMin + fig.yMax) / 2;
      for (const id of PART_IDS) {
        const b = fig.parts[id].view;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) fitPts.push(x - cx, y - cy, z);
      }
    }
    const kx = TAN * aspect * FIT_FILL, ky = TAN * FIT_FILL;
    let d = 0;
    for (const phi of [controls.minPolarAngle, 0.95, 1.2, HOME_PHI, Math.PI / 2]) {
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let i = 0; i < 24; i++) {
        const th = (i / 24) * Math.PI * 2, st = Math.sin(th), ct = Math.cos(th);
        for (let k = 0; k < fitPts.length; k += 3) {
          const x = fitPts[k], y = fitPts[k + 1], z = fitPts[k + 2];
          const a = x * ct - z * st, b = -x * cp * st + y * sp - z * cp * ct, c = x * sp * st + y * cp + z * sp * ct;
          d = Math.max(d, c + Math.abs(a) / kx, c + Math.abs(b) / ky);
        }
      }
    }
    return d;
  }
  function viewFor(id) {
    camera.getWorldPosition(v3).sub(controls.target);
    sph.setFromVector3(v3);
    const f = id ? FOCUS[id] : null;
    if (!id) return { target: homeTarget.clone(), radius: fit, theta: HOME_THETA, phi: HOME_PHI };
    if (!f || !fig) return { target: homeTarget.clone(), radius: fit, theta: sph.theta, phi: THREE.MathUtils.clamp(sph.phi, 1.15, 1.5) };
    const off = wrapPi(sph.theta - f.pref);
    // Already looking at the right side: stay there. Otherwise swing round to just off-centre.
    const theta = Math.abs(off) <= f.tol ? sph.theta : f.pref + Math.sign(off || 1) * Math.min(f.tol, 0.25);
    if (f.home) return { target: homeTarget.clone(), radius: fit, theta, phi: THREE.MathUtils.clamp(sph.phi, 1.2, 1.5) };
    const bx = fig.parts[id].view, c = bx.getCenter(new THREE.Vector3());
    const r = Math.max(f.r, 0.5 * (bx.max.y - bx.min.y) * 1.12);
    const aspect = W / H || 1;
    const radius = THREE.MathUtils.clamp((r / (TAN * Math.min(1, aspect))) * 1.12 + r, MIN_DIST + 0.1, fit);
    return { target: c, radius, theta, phi: THREE.MathUtils.clamp(sph.phi, 1.2, 1.5) };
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
    if (first || !fig) {
      placeCamera(viewFor(selectedId));
    } else if (ease) {
      const vw = viewFor(ease.forId); ease.r1 = vw.radius;
    } else {
      // Keep the same framing in the new shape: scale the distance with the fit distance.
      v3.copy(camera.position).sub(controls.target).multiplyScalar(fit / old);
      v3.setLength(THREE.MathUtils.clamp(v3.length(), MIN_DIST, controls.maxDistance));
      camera.position.copy(controls.target).add(v3);
    }
    controls.update();
    return true;
  }

  // --- highlight: the selected part takes the accent colour and glows, the rest dims, and whatever
  //     stands in front of the selected part turns see-through ---
  const tmpC = new THREE.Color(), grey = new THREE.Color();
  const selC = accent.clone().multiplyScalar(0.72);    // lit surfaces brighten it back up to the accent
  const GHOST = 0.27;
  function paint() {
    if (!fig) return;
    for (const rec of fig.recs) {
      const u = units.get(rec.unit);
      if (rec.kind === 'solid') {
        tmpC.copy(rec.base);
        const l = 0.3 * tmpC.r + 0.59 * tmpC.g + 0.11 * tmpC.b;
        // dimmed: greyer and darker (a piece that is faded out of the way is quiet already, so less so)
        tmpC.lerp(grey.setRGB(l, l, l), 0.4 * u.dim).multiplyScalar(1 - 0.64 * u.dim * (1 - 0.6 * u.fade));
        // selected: the accent colour, keeping a trace of its own shade so its pieces stay readable
        tmpC.lerp(selC, (rec.unit === 'cells' ? 0.62 : 0.9) * u.sel);
        rec.mat.color.copy(tmpC);
        rec.mat.emissive.copy(accent).multiplyScalar(0.17 * u.sel);
        // how solid: its own value, less when it is in the way of the selected part
        rec.op = lerp(rec.op0, Math.min(rec.op0, u.fadeTo), u.fade);
        const see = rec.op < 0.995;
        // Nearly gone ("ghost"): drawn as a faint veil that hides nothing behind it.
        const ghost = rec.op < GHOST;
        rec.mat.opacity = see ? rec.op : 1;
        rec.mat.depthWrite = !see;
        rec.pre.visible = see && !ghost;
        rec.see = see;
        if (!see) { rec.mesh.renderOrder = 0; }
      } else {
        const un = rec.mat.uniforms;
        un.uColor.value.copy(rec.base).lerp(accent, u.sel);
        un.uBase.value = lerp(rec.b0, rec.b1, u.sel) * (1 - 0.45 * u.dim);
        un.uRim.value = lerp(rec.r0, rec.r1, u.sel) * (1 - 0.3 * u.dim);
      }
    }
  }
  // See-through pieces are drawn after the solid ones, far ones first.
  const seeList = [];
  function orderSeeThrough() {
    if (!fig) return;
    seeList.length = 0;
    for (const rec of fig.recs) if (rec.kind === 'solid' && rec.see) { rec.d = rec.center.distanceToSquared(camera.position); seeList.push(rec); }
    seeList.sort((a, b) => b.d - a.d);
    for (let i = 0; i < seeList.length; i++) { seeList[i].pre.renderOrder = 10 + 2 * i; seeList[i].mesh.renderOrder = 11 + 2 * i; }
  }
  function stepHighlight(dt) {
    if (!hlDirty || !fig) return false;
    const k = 1 - Math.exp(-dt / 0.085);
    let moving = false;
    const through = (selectedId && SEE_THROUGH[selectedId]) || null;
    for (const [name, s] of units) {
      const selT = name === selectedId ? 1 : 0;
      const dimT = selectedId && name !== selectedId ? 1 : 0;
      const fadeT = through && through[name] !== undefined ? 1 : 0;
      if (fadeT) s.fadeTo = through[name];
      for (const [key, target] of [['sel', selT], ['dim', dimT], ['fade', fadeT]]) {
        s[key] += (target - s[key]) * k;
        if (Math.abs(target - s[key]) < 0.004) s[key] = target; else moving = true;
      }
    }
    paint();
    hlDirty = moving;
    return moving;
  }

  // --- render on demand: frames run only while something is moving ---
  let resting = false;                            // a section covers the body: nothing here is drawn
  function invalidate() { if (!raf && !disposed && !resting) raf = requestAnimationFrame(frame); }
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
    orderSeeThrough();
    const t0 = performance.now();
    renderer.render(scene, camera);
    stats.lastFrameMs = performance.now() - t0; stats.frameMs += stats.lastFrameMs; stats.frames++;
    if (busy) invalidate(); else lastT = 0;
  }

  // --- picking ---
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickAt(x, y) {                        // x, y in CSS px relative to the canvas
    if (!W || !fig) return null;
    camera.updateMatrixWorld();
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(fig.picks, false);   // nearest first
    let best = null, bestRank = -1;
    for (const h of hits) {
      if (h.object.userData.front && raycaster.ray.direction.z > 0.3) continue;   // eyes and nose: not from behind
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

  function dispose() {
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
    if (fig) { for (const g of fig.geos) g.dispose(); for (const m of fig.mats) m.dispose(); }
    if (envRT) envRT.dispose();
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch (e) { /* already gone */ }
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    if (madeRelative) container.style.position = '';
  }

  // --- the model: downloaded and unpacked after the page is already showing ---
  const tLoad = performance.now();
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const urls = Array.isArray(opts.models) && opts.models.length ? opts.models : MODEL_FILES.map(modelUrl);
  const ready = Promise.all(urls.map((u) => loader.loadAsync(u))).then((gltfs) => {
    if (disposed) return false;
    stats.loadMs = performance.now() - tLoad;
    const tBuild = performance.now();
    fig = buildFigure(gltfs);
    for (const rec of fig.recs) if (!units.has(rec.unit)) units.set(rec.unit, { sel: 0, dim: 0, fade: 0, fadeTo: 1 });
    scene.add(fig.root);
    homeTarget.set(fig.pivotX, (fig.yMin + fig.yMax) / 2, 0);
    stats.buildMs = performance.now() - tBuild;
    stats.triangles = fig.triangles;
    // First view: straight to where it belongs (no ease from nowhere), the canvas fades in instead.
    W = 0; H = 0; sizeDue = true;
    if (applySize()) placeCamera(viewFor(selectedId));
    // Start with the highlight already settled on a remembered pick.
    for (const [name, s] of units) {
      s.sel = name === selectedId ? 1 : 0; s.dim = selectedId && name !== selectedId ? 1 : 0;
      const through = (selectedId && SEE_THROUGH[selectedId]) || null;
      s.fade = through && through[name] !== undefined ? 1 : 0; if (s.fade) s.fadeTo = through[name];
    }
    hlDirty = true;
    paint();
    canvas.style.opacity = '1';
    invalidate();
    return true;
  }).catch((err) => {
    // No model, no figure: behave exactly like a device without WebGL.
    if (!disposed) { failed = true; try { console.warn('3D model could not be loaded:', err && err.message ? err.message : err); } catch (e) { /* no console */ } dispose(); }
    return false;
  });

  applySize();
  invalidate();

  return {
    get ok() { return !failed; },
    ready,
    select(id) {
      if (disposed) { if (failed) selectedId = id == null ? null : (PART_IDS.includes(id) ? id : selectedId); return; }
      if (id == null) id = null; else if (!PART_IDS.includes(id)) return;
      const same = id === selectedId;
      if (same && (id === null || (ease && ease.forId === id))) return;   // already there / on the way
      setSelected(id);
      if (!W || !fig) return;                    // not laid out or not loaded yet: applied when it is
      easeTo(viewFor(id), id);
    },
    selected: () => selectedId,
    resize() { if (!disposed) { sizeDue = true; applySize(); invalidate(); } },
    // slack (px, optional, for tests): prefer a point where a tap that far off in any direction still hits.
    screenPos(id, slack = 2) {
      if (disposed || !fig || !PART_IDS.includes(id)) return null;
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
      const part = fig.parts[id];
      // 1. the part's own anchor points
      const pts = part.anchors.map(project).filter((p) => !p.behind);
      for (const p of pts) if (solidHit(p.x, p.y)) return out(p.x, p.y, true);
      // 2. scan the part's area on screen, centre outwards, for a point that hits it
      const bx = part.box, corners = [];
      for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) corners.push(project(new THREE.Vector3(x, y, z)));
      if (corners.every((c) => !c.behind)) {
        const x0 = Math.max(3, Math.min(...corners.map((c) => c.x))), x1 = Math.min(W - 3, Math.max(...corners.map((c) => c.x)));
        const y0 = Math.max(3, Math.min(...corners.map((c) => c.y))), y1 = Math.min(H - 3, Math.max(...corners.map((c) => c.y)));
        if (x1 > x0 && y1 > y0) {
          const nx = Math.min(48, Math.max(2, Math.ceil((x1 - x0) / 2))), ny = Math.min(64, Math.max(2, Math.ceil((y1 - y0) / 2)));
          const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cells = [];
          for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
            const x = Math.round(lerp(x0, x1, i / nx)), y = Math.round(lerp(y0, y1, j / ny));   // whole pixels: a tap lands on one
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
      const p = pts[0] || project(part.anchors[0]);
      return out(p.x, p.y, false);
    },
    // For tests only: the figure's box on screen (CSS px, relative to the container) in the current view.
    _bounds() {
      if (disposed || !W || !fig) return null;
      camera.updateMatrixWorld();
      let l = Infinity, t = Infinity, r = -Infinity, bt = -Infinity;
      for (const id of PART_IDS) {
        const b = fig.parts[id].view;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          const p = project(new THREE.Vector3(x, y, z));
          l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); bt = Math.max(bt, p.y);
        }
      }
      return { left: l, top: t, right: r, bottom: bt, width: W, height: H };
    },
    // For tests and measurements only: load time, triangle count, time spent drawing.
    _stats() {
      const info = renderer.info.render;
      return { ...stats, avgFrameMs: stats.frames ? stats.frameMs / stats.frames : 0, drawnTriangles: info.triangles, calls: info.calls, loaded: !!fig };
    },
    // For tests only: how a unit is drawn right now. name = a part id or 'ctx:skull' | 'ctx:ribs' | 'ctx:girdle' | 'ctx:organs'.
    // sel / dim / fade run 0..1; solid = how solid its most see-through piece is (1 = fully solid).
    _unit(name) {
      const u = units.get(name);
      if (!u || !fig) return null;
      let solid = 1;
      for (const rec of fig.recs) if (rec.unit === name && rec.kind === 'solid') solid = Math.min(solid, rec.op === undefined ? rec.op0 : rec.op);
      return { sel: u.sel, dim: u.dim, fade: u.fade, solid };
    },
    // For tests only: true when nothing is moving (no ease, no fade, no frame waiting to be drawn).
    _idle() { return !raf && !ease && !hlDirty; },
    // For screenshots only: put the camera on a given side at once. theta 0 = front, PI = back.
    _view(theta, phi) {
      if (disposed || !fig || !W) return;
      ease = null;
      camera.getWorldPosition(v3).sub(controls.target); sph.setFromVector3(v3);
      sph.theta = theta; if (typeof phi === 'number') sph.phi = phi;
      camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target);
      controls.update(); invalidate();
    },
    rest(on) {
      if (disposed || resting === !!on) return;
      resting = !!on;
      if (resting) { if (raf) cancelAnimationFrame(raf); raf = 0; } else { lastT = 0; invalidate(); }
    },
    dispose,
  };
}
