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
//   - a tap on empty space does nothing (two taps in a row: back to the whole figure); a drag never selects.
//   - 2026-12-01, Tim: "It's also hard to drag around the 3D visual. Make it have like a right click drag and a
//     left click drag so you can easily zoom in and have any angle on whatever part of the body you want."
//     Left drag or one finger turns the view about the point grabbed; right drag (also middle, Shift or Ctrl)
//     or two fingers move it; wheel or pinch zooms towards the pointer.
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
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { again } from './again.js';
import { gridSteps, rayGrid } from './touch-grid.js';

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
const MIN_DIST = 0.42;               // how near a picked part is framed (a hand may go closer)
const CLEAR = 0.035;                 // the camera stays this far (m) off the skin, so it can never end up inside
const NEAR = 0.05, NEAR_MIN = 0.01;  // the near plane, and how far in it comes for a close-up
const ZOOM_TAU = 0.07;               // s: how quickly a wheel zoom glides to where it is going
const SPIN_TAU = 0.11;               // s: how quickly a flick runs out
const DOUBLE_MS = 350;               // two taps on empty space within this go back to the whole figure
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
  const camera = new THREE.PerspectiveCamera(FOV, 1, NEAR, 40);
  scene.add(camera);
  // Light: a soft studio room all around (reflections and fill), a key light from the upper left,
  // a weak fill from the right and a rim light from behind. They ride with the camera, so the
  // back is lit as well as the front.
  // The room's light is a picture drawn on the graphics chip and kept only there: when a phone takes its
  // graphics memory back it is gone, so it is made again when the canvas comes back (see onRestored).
  let envRT = null, plain = null;
  function makeRoomLight() {
    if (envRT) envRT.dispose();
    envRT = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      envRT = pmrem.fromScene(room, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.5;
      room.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      pmrem.dispose();
    } catch (e) { if (!plain) scene.add(plain = new THREE.HemisphereLight(0xe4ecff, 0x20242e, 1.2)); }
  }
  makeRoomLight();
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

  // The camera stands at target + radius along the direction (theta, phi), upright. phi runs from 0
  // (straight down from above) to PI (straight up from below). target is always on the line of sight.
  const cam = { target: new THREE.Vector3(0, 0.86, 0), radius: 4, theta: HOME_THETA, phi: HOME_PHI };
  const back = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const facing = (q) => q.setFromEuler(euler.set(cam.phi - Math.PI / 2, cam.theta, 0));
  // Put the three.js camera where cam says (no lookAt: straight up and straight down work too).
  function aim() {
    facing(camera.quaternion);
    back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    camera.position.copy(cam.target).addScaledVector(back, cam.radius);
    const near = THREE.MathUtils.clamp(0.6 * bodyGap(camera.position), NEAR_MIN, NEAR);
    if (Math.abs(near - camera.near) > 1e-5) { camera.near = near; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }

  // --- state ---
  let fig = null;                                // the figure, once the model has loaded
  let failed = false;                            // the model could not be loaded
  let W = 0, H = 0, fit = 4, disposed = false;
  let selectedId = null;
  let ease = null;                               // the camera move in progress, or null
  let raf = 0, lastT = 0, sizeDue = true;
  const homeTarget = new THREE.Vector3(0, 0.86, 0);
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
    for (const phi of [0.45, 0.95, 1.2, HOME_PHI, Math.PI / 2]) {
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
    const f = id ? FOCUS[id] : null;
    if (!id) return { target: homeTarget.clone(), radius: fit, theta: HOME_THETA, phi: HOME_PHI };
    if (!f || !fig) return { target: homeTarget.clone(), radius: fit, theta: cam.theta, phi: THREE.MathUtils.clamp(cam.phi, 1.15, 1.5) };
    const off = wrapPi(cam.theta - f.pref);
    // Already looking at the right side: stay there. Otherwise swing round to just off-centre.
    const theta = Math.abs(off) <= f.tol ? cam.theta : f.pref + Math.sign(off || 1) * Math.min(f.tol, 0.25);
    if (f.home) return { target: homeTarget.clone(), radius: fit, theta, phi: THREE.MathUtils.clamp(cam.phi, 1.2, 1.5) };
    const bx = fig.parts[id].view, c = bx.getCenter(new THREE.Vector3());
    const r = Math.max(f.r, 0.5 * (bx.max.y - bx.min.y) * 1.12);
    const aspect = W / H || 1;
    const radius = THREE.MathUtils.clamp((r / (TAN * Math.min(1, aspect))) * 1.12 + r, MIN_DIST + 0.1, fit);
    return { target: c, radius, theta, phi: THREE.MathUtils.clamp(cam.phi, 1.2, 1.5) };
  }
  function placeCamera(view) {
    cam.target.copy(view.target); cam.radius = view.radius; cam.theta = view.theta; cam.phi = view.phi;
    aim();
  }
  function easeTo(view, forId) {
    stopMotion();                                // any leftover spin or zoom must not fight the move
    ease = {
      t: 0, dur: EASE_MS / 1000, forId,
      t0: cam.target.clone(), t1: view.target,
      r0: cam.radius, r1: view.radius, th0: cam.theta, dth: wrapPi(view.theta - cam.theta), ph0: cam.phi, ph1: view.phi,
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
    if (first || !fig) {
      placeCamera(viewFor(selectedId));
    } else if (ease) {
      const vw = viewFor(ease.forId); ease.r1 = vw.radius;
    } else {
      // Keep the same framing in the new shape: scale the distance with the fit distance.
      cam.radius = Math.min(cam.radius * fit / old, fit * 1.2);
      aim();
    }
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
    let busy = false;
    if (ease) {
      ease.t += dt;
      const k = easeInOut(Math.min(1, ease.t / ease.dur));
      cam.target.lerpVectors(ease.t0, ease.t1, k);
      cam.radius = lerp(ease.r0, ease.r1, k); cam.phi = lerp(ease.ph0, ease.ph1, k); cam.theta = ease.th0 + ease.dth * k;
      aim();
      if (ease.t >= ease.dur) ease = null; else busy = true;
    }
    if (stepHighlight(dt)) busy = true;
    if (stepMotion(dt)) busy = true;             // a zoom still gliding, a flick still coasting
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

  // --- how far a spot is from the body -------------------------------------------------------------
  // A coarse grid of distances to the skin (2 cm cells, negative inside), worked out once when the page is
  // idle, so that turning, moving and zooming can never take the camera into or through the body.
  let field = null, fieldTimer = 0, fieldWork = null;
  // In slices of a few milliseconds, so the page never stalls for it. all = finish it now (tests).
  function buildField(all) {
    if (field || !fig || disposed) return;
    if (!fieldWork) fieldWork = fieldSteps();
    const t0 = performance.now();
    let ms = 0;
    while (!field && (all || ms < 6)) { fieldWork.next(); ms = performance.now() - t0; }
    if (!field) { clearTimeout(fieldTimer); fieldTimer = setTimeout(buildField, 4); } else { fieldWork = null; gridTimer = setTimeout(buildGrids, 4); }
  }
  // The triangles of every big piece, sorted into a coarse grid (js/touch-grid.js), so a finger's spot on the body
  // is found at once: testing all 280,000 took 30 to 50 ms at every new touch. Also in slices, after the field;
  // a piece that is not sorted yet is tested the slow way.
  const grids = new Map();                        // geometry -> grid
  let gridTimer = 0, gridWork = null;
  function* allGrids() {
    const here = new THREE.Matrix4();              // the anatomy lies in world metres; the cell's small pieces do not
    for (const r of fig.recs) {
      const g = r.mesh.geometry;
      if (!g.index || g.index.count < 900 || grids.has(g) || !r.mesh.matrixWorld.equals(here)) continue;
      grids.set(g, yield* gridSteps(g.attributes.position.array, g.index.array));
    }
  }
  function buildGrids(all) {
    if (!fig || disposed) return;
    if (!gridWork) gridWork = allGrids();
    clearTimeout(gridTimer);
    const t0 = performance.now();
    while (all === true || performance.now() - t0 < 6) if (gridWork.next().done) return;
    gridTimer = setTimeout(buildGrids, 4);
  }
  function* fieldSteps() {
    const h = 0.02, pad = 0.12;
    const geo = fig.recs.find((r) => r.unit === 'skin').mesh.geometry, pos = geo.attributes.position.array, idx = geo.index.array;
    const bx = fig.recs.find((r) => r.unit === 'skin').box, o = bx.min.clone().subScalar(pad);
    const nx = Math.ceil((bx.max.x - o.x + pad) / h), ny = Math.ceil((bx.max.y - o.y + pad) / h), nz = Math.ceil((bx.max.z - o.z + pad) / h), n = nx * ny * nz;
    const near = new Float32Array(n * 3), d2 = new Float32Array(n).fill(1e9);
    // 1. seed: points spread over every triangle, kept by the cell they fall in
    const put = (i, x, y, z, cx, cy, cz) => { const d = (cx - x) ** 2 + (cy - y) ** 2 + (cz - z) ** 2; if (d < d2[i]) { d2[i] = d; near[i * 3] = x; near[i * 3 + 1] = y; near[i * 3 + 2] = z; } };
    for (let t = 0; t < idx.length; t += 3) {
      if (t % 1500 === 0) yield;
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const e = Math.max(Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]), Math.hypot(pos[a] - pos[c], pos[a + 1] - pos[c + 1], pos[a + 2] - pos[c + 2]), Math.hypot(pos[b] - pos[c], pos[b + 1] - pos[c + 1], pos[b + 2] - pos[c + 2]));
      const m = Math.max(1, Math.ceil(e / (h * 0.5)));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
        const u = i / m, v = j / m, w = 1 - u - v;
        const x = pos[a] * w + pos[b] * u + pos[c] * v, y = pos[a + 1] * w + pos[b + 1] * u + pos[c + 1] * v, z = pos[a + 2] * w + pos[b + 2] * u + pos[c + 2] * v;
        const ix = Math.floor((x - o.x) / h), iy = Math.floor((y - o.y) / h), iz = Math.floor((z - o.z) / h);
        put((iz * ny + iy) * nx + ix, x, y, z, o.x + (ix + 0.5) * h, o.y + (iy + 0.5) * h, o.z + (iz + 0.5) * h);
      }
    }
    const wall = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (d2[i] < 1e8) wall[i] = 1;
    // 2. spread: every cell takes the nearest point its neighbours know (two sweeps, there and back)
    const relax = (x, y, z, dx, dy, dz) => {
      const X = x + dx, Y = y + dy, Z = z + dz;
      if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) return;
      const k = (Z * ny + Y) * nx + X;
      if (d2[k] < 1e8) put((z * ny + y) * nx + x, near[k * 3], near[k * 3 + 1], near[k * 3 + 2], o.x + (x + 0.5) * h, o.y + (y + 0.5) * h, o.z + (z + 0.5) * h);
    };
    for (const s of [1, -1]) for (let k = 0; k < n; k++) {
      if (k % 2000 === 0) yield;
      const i = s > 0 ? k : n - 1 - k, x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
      relax(x, y, z, -s, 0, 0); relax(x, y, z, 0, -s, 0); relax(x, y, z, 0, 0, -s);
      relax(x, y, z, -s, -s, 0); relax(x, y, z, -s, 0, -s); relax(x, y, z, 0, -s, -s); relax(x, y, z, -s, -s, -s);
      relax(x, y, z, s, -s, 0); relax(x, y, z, s, 0, -s); relax(x, y, z, 0, s, -s);
    }
    // 3. inside or outside: whatever the open air cannot reach is inside
    const out = new Uint8Array(n), stack = [0];
    out[0] = 1;
    let steps = 0;
    while (stack.length) {
      if (++steps % 10000 === 0) yield;
      const i = stack.pop(), x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
      const go = (ok, k) => { if (ok && !out[k] && !wall[k]) { out[k] = 1; stack.push(k); } };
      go(x > 0, i - 1); go(x < nx - 1, i + 1); go(y > 0, i - nx); go(y < ny - 1, i + nx); go(z > 0, i - nx * ny); go(z < nz - 1, i + nx * ny);
    }
    const dist = new Float32Array(n);
    for (let i = 0; i < n; i++) dist[i] = out[i] || wall[i] ? Math.sqrt(d2[i]) : -Math.sqrt(d2[i]);
    field = { h, o, nx, ny, nz, dist };
  }
  // Metres from p to the nearest skin (or to the cell bubble); negative inside.
  function bodyGap(p) {
    if (!field) return Infinity;
    const { h, o, nx, ny, nz, dist } = field;
    const gx = (p.x - o.x) / h - 0.5, gy = (p.y - o.y) / h - 0.5, gz = (p.z - o.z) / h - 0.5;
    const x = THREE.MathUtils.clamp(gx, 0, nx - 1.001), y = THREE.MathUtils.clamp(gy, 0, ny - 1.001), z = THREE.MathUtils.clamp(gz, 0, nz - 1.001);
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, at = (a, b, c) => dist[(c * ny + b) * nx + a];
    const lo = lerp(lerp(at(i, j, k), at(i + 1, j, k), u), lerp(at(i, j + 1, k), at(i + 1, j + 1, k), u), v);
    const hi = lerp(lerp(at(i, j, k + 1), at(i + 1, j, k + 1), u), lerp(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v);
    const cell = Math.hypot(p.x - CELL.c[0], p.y - CELL.c[1], p.z - CELL.c[2]) - CELL.r * 1.1;
    return Math.min(lerp(lo, hi, w) + h * Math.hypot(gx - x, gy - y, gz - z), cell);
  }
  // The first distance >= d from `from` along `dir` where the camera has room.
  const probe = new THREE.Vector3();
  function roomFrom(from, dir, d) {
    for (let i = 0; i < 400; i++) {
      const g = bodyGap(probe.copy(from).addScaledVector(dir, d));
      if (g >= CLEAR) return d;
      d += Math.max(0.0015, CLEAR - g > 0.02 ? 0.006 : (CLEAR - g) * 0.5);
    }
    return d;
  }

  // --- the point of the body under a spot of the canvas: the nearest piece that can be seen, and where there
  //     is only glass (the skin, the cell's membrane), that ---
  function nearest(meshes, slow) {                // how far along the raycaster's ray the first of these is, or Infinity
    const { origin: o, direction: d } = raycaster.ray, rest = [];
    let t = Infinity;
    for (const m of meshes) {
      const g = slow ? null : grids.get(m.geometry);
      if (g) t = Math.min(t, rayGrid(g, o.x, o.y, o.z, d.x, d.y, d.z, t)); else rest.push(m);
    }
    const hit = raycaster.intersectObjects(rest, false)[0];
    return hit ? Math.min(t, hit.distance) : t;
  }
  function surfaceAt(x, y, slow = false) {
    if (!W || !fig) return null;
    camera.updateMatrixWorld();
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const inner = [], glass = [];
    for (const r of fig.recs) if (r.kind === 'shell') glass.push(r.mesh); else if ((r.op === undefined ? r.op0 : r.op) >= GHOST) inner.push(r.mesh);
    let t = nearest(inner, slow);
    if (t === Infinity) t = nearest(glass, slow);
    return t < Infinity ? raycaster.ray.at(t, new THREE.Vector3()) : null;
  }
  // A point straight under (x, y) as deep as what is being looked at.
  const depthOf = (p) => v3.copy(camera.position).sub(p).dot(back);
  function planeAt(x, y, depth) {
    const k = 2 * depth * TAN / H;
    return new THREE.Vector3((x - W / 2) * k, (H / 2 - y) * k, -depth).applyQuaternion(camera.quaternion).add(camera.position);
  }

  // --- moving the camera ---
  const FAR = 1.2;                               // farthest out: this many times the whole-figure distance
  const pos = new THREE.Vector3(), q = new THREE.Quaternion();
  let spin = null;                               // the turn under the finger, and its run-out after letting go
  let zoom = null;                               // a wheel zoom still gliding: { at, left }
  let lastPivot = null;
  const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function stopMotion() { spin = null; zoom = null; }
  const moving = () => !!zoom || (!!spin && (!spin.held || Math.abs(spin.dNow - spin.want) > 1e-4));
  // Stand at p, looking the same way, with whatever is at `point` as the thing looked at.
  function standAt(p, point) {
    facing(q); back.set(0, 0, 1).applyQuaternion(q);
    if (point) cam.radius = Math.max(0.02, v3.copy(p).sub(point).dot(back));
    cam.target.copy(p).addScaledVector(back, -cam.radius);
    aim();
  }
  // Never lose the body: the middle of the view stays on it (a push outside is taken back, sideways only).
  function keepOnBody(wasOut) {
    const b = fig.box, t = cam.target, c = v3.copy(t).clamp(b.min, b.max).sub(t), d = c.length();
    if (d > wasOut + 1e-6) { t.addScaledVector(c, (d - wasOut) / d); aim(); }
  }
  const outBy = () => v3.copy(cam.target).clamp(fig.box.min, fig.box.max).distanceTo(cam.target);

  function startTurn(x, y) {
    zoom = null; ease = null;
    let p;
    // With the whole figure in view it turns on its own axis; closer in, it turns about what you grab.
    if (cam.radius > 0.8 * fit && cam.target.distanceTo(homeTarget) < 0.25) p = homeTarget.clone();
    else {
      p = surfaceAt(x, y);
      if (!p && selectedId && FOCUS[selectedId] && !FOCUS[selectedId].home) {
        const c = fig.parts[selectedId].view.getCenter(new THREE.Vector3()), s = project(c);
        if (!s.behind && s.x > 0 && s.x < W && s.y > 0 && s.y < H) p = c;
      }
      if (!p) p = surfaceAt(W / 2, H / 2) || cam.target.clone();
    }
    lastPivot = p;
    const L = camera.position.clone().sub(p), d = L.length();
    facing(q);
    spin = { p, L: L.divideScalar(d || 1).applyQuaternion(q.clone().invert()), d, dNow: d, want: d, vx: 0, vy: 0, t: 0, held: true };
  }
  function applyTurn() {
    facing(q);
    pos.copy(spin.L).applyQuaternion(q);
    standAt(v3.copy(pos).multiplyScalar(spin.dNow).add(spin.p).clone(), spin.p);
  }
  function turn(dx, dy) {                        // px; the pivot keeps its place on the screen exactly
    const k = Math.PI / THREE.MathUtils.clamp(W, 360, 560);
    cam.theta -= dx * k;
    cam.phi = THREE.MathUtils.clamp(cam.phi - dy * k, 0, Math.PI);
    facing(q);
    spin.want = roomFrom(spin.p, pos.copy(spin.L).applyQuaternion(q), spin.d);
    applyTurn();
  }
  function moveBy(dx, dy, at) {                  // px; the point grabbed stays under the hand
    const was = outBy(), gap = bodyGap(camera.position);
    const k = 2 * Math.max(0.02, depthOf(at)) * TAN / H;
    pos.set(-dx * k, dy * k, 0).applyQuaternion(camera.quaternion).add(camera.position);
    standAt(pos.clone(), null);
    keepOnBody(was);
    if (bodyGap(camera.position) < Math.min(CLEAR, gap)) { const d = roomFrom(camera.position.clone(), back.clone(), 0); cam.radius += d; aim(); }
  }
  function zoomBy(f, at) {                       // f < 1 = closer; the point `at` keeps its place on the screen
    const was = outBy(), from = camera.position.clone(), gap = bodyGap(from), arm = from.clone().sub(at), d0 = arm.length();
    let g = f, stop = false;
    const put = (k) => pos.copy(arm).multiplyScalar(k).add(at);
    if (f < 1) {
      const ok = (k) => d0 * k >= CLEAR && (bodyGap(put(k)) >= CLEAR || bodyGap(pos) >= gap);
      if (!ok(g)) { let a = g, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } g = b; stop = true; }
    } else {
      const far = fit * FAR, over = (k) => put(k).distanceTo(homeTarget) > far;
      if (over(g)) { let a = 1, b = g; if (over(1)) b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (over(m)) b = m; else a = m; } g = a; stop = true; }
      else if (bodyGap(put(g)) < Math.min(CLEAR, gap)) g = roomFrom(at, arm.clone().divideScalar(d0), d0 * g) / d0;
    }
    standAt(put(g).clone(), at);
    if (f > 1) keepOnBody(Math.max(0, was * 0.9 - 0.002));       // on the way out the figure comes back to the middle
    return !stop;
  }
  function stepMotion(dt) {
    if (zoom) {
      const step = zoom.left * (1 - Math.exp(-dt / ZOOM_TAU));
      zoom.left -= step;
      if (!zoomBy(Math.exp(step), zoom.at) || Math.abs(zoom.left) < 0.001) zoom = null;
    }
    if (spin) {
      if (!spin.held) {
        turn(spin.vx * dt, spin.vy * dt);
        const k = Math.exp(-dt / SPIN_TAU); spin.vx *= k; spin.vy *= k;
      }
      if (Math.abs(spin.want - spin.dNow) > 1e-4) {
        spin.dNow = lerp(spin.want, spin.dNow, Math.exp(-dt / 0.05));
        if (Math.abs(spin.want - spin.dNow) <= 1e-4) spin.dNow = spin.want;
        applyTurn();
      } else if (!spin.held && Math.hypot(spin.vx, spin.vy) < 4) spin = null;
    }
    return moving();
  }

  // --- the hands: left drag / one finger turns, right drag / two fingers move, wheel / pinch zooms ---
  let down = null;                               // the press that may become a tap
  let hold = null;                               // { mode: 'turn' | 'move' | 'pinch', ... } while the body is held
  let lastEmpty = null;                          // the last tap on empty space (two in a row go home)
  let menuOff = 0;                               // no context menu until then (a right drag may end outside the canvas)
  const pts = new Map();                         // pointers on the canvas: id -> { x, y }
  const spotOf = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function grip() {                              // two fingers: their middle and how far apart they are
    const [a, b] = [...pts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  function grab(mode, x, y) {
    if (mode === 'turn') { startTurn(x, y); hold = { mode, x, y, t: performance.now() }; }
    else {
      stopMotion(); ease = null;
      hold = { mode, x, y, at: surfaceAt(x, y) || planeAt(x, y, cam.radius) };
      if (mode === 'pinch') hold.d = grip().d;
    }
    canvas.style.cursor = mode === 'move' ? 'move' : 'grabbing';
    invalidate();
  }
  function letGo() {
    if (hold && hold.mode === 'turn' && spin) {
      spin.held = false;
      if (calm.matches || performance.now() - spin.t > 70) spin.vx = spin.vy = 0;   // the hand had stopped: no run-out
    }
    hold = null;
    canvas.style.cursor = 'grab';
    invalidate();
  }
  function onDown(e) {
    if (!fig || !W) return;
    if (!field) buildField();                    // the first touch comes early: get on with it
    if (e.isPrimary) { pts.clear(); down = null; if (hold) letGo(); }   // a fresh gesture: forget any pointer whose "up" got lost
    const p = spotOf(e);
    pts.set(e.pointerId, p);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* gone already, or a test's made-up pointer */ }
    if (pts.size === 2) { if (down) down.multi = true; grab('pinch', grip().x, grip().y); return; }   // a second finger: not a tap
    if (pts.size > 2) return;
    const mouse = e.pointerType === 'mouse', other = mouse && e.button !== 0;
    if (!other) down = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false, multi: false };
    if (zoom || spin || ease) { stopMotion(); ease = null; }                // the hand stops whatever was still moving
    hold = { mode: 'wait', as: other || (mouse && (e.shiftKey || e.ctrlKey || e.metaKey)) ? 'move' : 'turn', x: p.x, y: p.y };
    if (other) menuOff = Infinity;
  }
  function onMove(e) {
    const p = spotOf(e);
    if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP) down.far = true;
    if (!pts.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = pickAt(p.x, p.y) ? 'pointer' : 'grab';   // laptop: show that parts can be clicked
      return;
    }
    if (e.pointerType === 'mouse' && !e.buttons) { onCancel(e); return; }   // the button came up somewhere we could not see
    pts.set(e.pointerId, p);
    if (!hold) return;
    if (hold.mode === 'wait') {
      if (Math.hypot(p.x - hold.x, p.y - hold.y) < 3) return;   // nothing turns under a still finger
      const { as, x, y } = hold;
      grab(as, x, y);
      hold.x = p.x; hold.y = p.y; hold.t = performance.now();
      if (hold.mode === 'move') moveBy(p.x - x, p.y - y, hold.at); else turn(p.x - x, p.y - y);
      invalidate();
      return;
    }
    if (hold.mode === 'pinch') {
      if (pts.size !== 2) return;
      const g = grip();
      zoomBy(hold.d / g.d, hold.at);
      moveBy(g.x - hold.x, g.y - hold.y, hold.at);
      hold.x = g.x; hold.y = g.y; hold.d = g.d;
    } else {
      const dx = p.x - hold.x, dy = p.y - hold.y;
      hold.x = p.x; hold.y = p.y;
      if (hold.mode === 'move') moveBy(dx, dy, hold.at);
      else if (spin) {
        const t = performance.now(), dt = Math.max(4, t - hold.t) / 1000;
        hold.t = t; spin.t = t;
        const k = 1 - Math.exp(-dt / 0.04);
        spin.vx = THREE.MathUtils.clamp(lerp(spin.vx, dx / dt, k), -1500, 1500); spin.vy = THREE.MathUtils.clamp(lerp(spin.vy, dy / dt, k), -1500, 1500);
        turn(dx, dy);
      }
    }
    invalidate();
  }
  function release(e) {
    if (!pts.delete(e.pointerId)) return;
    if (e.pointerType === 'mouse') menuOff = performance.now() + 150;
    if (pts.size === 1 && hold && hold.mode === 'pinch') {     // one finger left: it goes on turning
      const p = [...pts.values()][0];
      hold = null; hold = { mode: 'wait', as: 'turn', x: p.x, y: p.y };
      canvas.style.cursor = 'grab';
    } else if (pts.size === 2) grab('pinch', grip().x, grip().y);
    else if (!pts.size) letGo();
  }
  function onUp(e) {
    release(e);
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null;
    if (d.far || d.multi || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP) return;   // a drag never selects
    const p = spotOf(e), id = pickAt(p.x, p.y);
    if (!id) {                                   // empty space: nothing changes, unless it is tapped twice
      const t = performance.now(), twice = lastEmpty && t - lastEmpty.t < DOUBLE_MS && Math.hypot(p.x - lastEmpty.x, p.y - lastEmpty.y) < 30;
      lastEmpty = twice ? null : { t, x: p.x, y: p.y };
      if (twice) easeTo(viewFor(null), null);
      return;
    }
    lastEmpty = null;
    setSelected(id);
    easeTo(viewFor(id), id);
    if (onSelect) onSelect(id);
  }
  function onCancel(e) { release(e); if (down && e.pointerId === down.id) down = null; }
  function onWheel(e) {
    e.preventDefault();
    if (!fig || !W || !e.deltaY) return;
    if (!field) buildField();                    // the first touch comes early: get on with it
    const p = spotOf(e), px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    // A trackpad pinch arrives as Ctrl + wheel in small steps; a wheel notch is about 100.
    const by = THREE.MathUtils.clamp(px * (e.ctrlKey && Math.abs(px) < 50 ? 0.01 : 0.0018), -0.6, 0.6);
    if (hold) { if (hold.mode !== 'move') return; hold = { ...hold, mode: 'wait', as: 'move', x: p.x, y: p.y }; }
    ease = null; spin = null;
    if (!zoom || Math.hypot(p.x - zoom.x, p.y - zoom.y) > 3) zoom = { at: surfaceAt(p.x, p.y) || planeAt(p.x, p.y, cam.radius), left: zoom ? zoom.left : 0, x: p.x, y: p.y };
    zoom.left = THREE.MathUtils.clamp((Math.sign(by) === Math.sign(zoom.left) ? zoom.left : 0) + by, -1.6, 1.6);
    if (calm.matches) { zoomBy(Math.exp(zoom.left), zoom.at); zoom = null; }
    invalidate();
  }
  const still = (e) => { e.preventDefault(); };
  const noMenu = (e) => { if (e.target === canvas || performance.now() < menuOff) e.preventDefault(); };
  const noScroll = (e) => { if (e.button === 1) e.preventDefault(); };       // the middle button must not start auto-scroll
  const wired = [
    [canvas, 'pointerdown', onDown], [canvas, 'pointermove', onMove], [canvas, 'pointerup', onUp], [canvas, 'pointercancel', onCancel],
    [canvas, 'wheel', onWheel, { passive: false }], [window, 'contextmenu', noMenu, true], [canvas, 'mousedown', noScroll],
    [canvas, 'gesturestart', still, { passive: false }], [canvas, 'gesturechange', still, { passive: false }], [canvas, 'dragstart', still],
  ];
  for (const [el, type, fn, o] of wired) el.addEventListener(type, fn, o);

  const onLost = (e) => { e.preventDefault(); };
  const onRestored = () => { makeRoomLight(); invalidate(); };   // three.js has already started afresh: its listener is older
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
    clearTimeout(fieldTimer); clearTimeout(gridTimer); stopMotion(); pts.clear(); hold = down = null;
    for (const [el, type, fn, o] of wired) el.removeEventListener(type, fn, o);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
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
  const ready = Promise.all(urls.map((u) => again(() => loader.loadAsync(u), () => disposed))).then((gltfs) => {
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
    fieldTimer = setTimeout(buildField, 600);    // or from the first touch, whichever comes first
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
    _idle() { return !raf && !ease && !hlDirty && !moving(); },
    // For screenshots only: put the camera on a given side at once. theta 0 = front, PI = back.
    _view(theta, phi) {
      if (disposed || !fig || !W) return;
      ease = null;
      stopMotion();
      cam.theta = theta; if (typeof phi === 'number') cam.phi = THREE.MathUtils.clamp(phi, 0, Math.PI);
      aim(); invalidate();
    },
    // For tests and screenshots only: the point of the body under a spot of the container, where a point is on
    // screen, where the camera is, and a direct placement of it.
    // (slow: every triangle, without the grids. _grids: finishes the sorting, returns how many pieces are sorted.)
    _hit(x, y, slow) { const p = surfaceAt(x, y, slow); return p ? p.toArray() : null; },
    _grids() { buildGrids(true); return grids.size; },
    _project(p) { camera.updateMatrixWorld(); return project(new THREE.Vector3(...p)); },
    _cam() { return { pos: camera.position.toArray(), target: cam.target.toArray(), radius: cam.radius, theta: cam.theta, phi: cam.phi, gap: bodyGap(camera.position), pivot: lastPivot ? lastPivot.toArray() : null, near: camera.near, fit }; },
    _place(target, radius, theta, phi) { ease = null; stopMotion(); buildField(true); placeCamera({ target: new THREE.Vector3(...target), radius, theta, phi }); invalidate(); },
    rest(on) {
      if (disposed || resting === !!on) return;
      resting = !!on;
      if (resting) { stopMotion(); pts.clear(); hold = down = null; if (raf) cancelAnimationFrame(raf); raf = 0; } else { lastT = 0; invalidate(); }
    },
    dispose,
  };
}
