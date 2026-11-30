// Builds assets/model/human.glb from BodyParts3D OBJ files. Dev-time only; the site has no build step.
//
//   node build-model.mjs --raw <folder> [--out <folder>] [--list] [--only <id>]
//
// <folder> holds the unzipped BodyParts3D archives (see docs/model-plan.md for the download steps):
//   <folder>/partof/partof_BP3D_4.0_obj_99/FJ*.obj   (release 4.0, PART-OF tree)
//   <folder>/isa/isa_BP3D_4.0_obj_99/FJ*.obj         (release 4.0, IS-A tree)
//   <folder>/v3/lungs/FMA73*.obj                      (release 3.0: the five lung lobes, which 4.0 lacks)
//   <folder>/partof-index.tsv, <folder>/isa-index.tsv (written by index-parts.mjs)
//
// What it does, one group of meshes at a time (so memory stays small):
//   1. picks the element files of a group by their anatomical name (table GROUPS below)
//   2. reads them, turns millimetres / z-up into metres / y-up facing +z, feet on y = 0
//   3. welds, simplifies to the group's triangle budget (meshoptimizer), drops unused vertices
//   4. writes one glTF node per group with extras { role, id, sub }; js/scene.js reads those
//   5. per site part id, also writes a very low-poly "pick" mesh used only for tap hit-testing
// Then the whole file is quantized and meshopt-compressed (EXT_meshopt_compression).
// Normals are not stored: scene.js computes them after loading (smaller file).
//
// Source: BodyParts3D, (c) The Database Center for Life Science, licensed under CC Attribution 4.0 International.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const RAW = argOf('raw');
const OUT = path.join(path.resolve(argOf('out') || path.join(HERE, '../../assets/model')), 'x');   // --out <folder>
const LIST = args.includes('--list');
const ONLY = argOf('only');
if (!RAW) { console.error('usage: node build-model.mjs --raw <folder> [--out folder] [--list] [--only id]'); process.exit(1); }

// ---------------------------------------------------------------------------------------------
// Coordinates. BodyParts3D: millimetres, x = the body's left, y = back (front is negative), z = up,
// lowest point of the skin at z = -78.11. Site: metres, y up, the figure faces +z, feet on y = 0.
// ---------------------------------------------------------------------------------------------
const Z_FLOOR = -78.1112;
const Y_MID = -100;                  // front-to-back middle of the trunk
const toSite = (x, y, z, out, o) => { out[o] = x * 0.001; out[o + 1] = (z - Z_FLOOR) * 0.001; out[o + 2] = -(y - Y_MID) * 0.001; };

// The knee: the ends of the thigh and shin bones around the joint (metres above the floor).
const KNEE_LO = 0.375, KNEE_HI = 0.545;

// ---------------------------------------------------------------------------------------------
// Groups. role: 'part' = belongs to a selectable site id; 'ctx' = context anatomy (not selectable).
// name: regex on the element's English name. tris: triangle budget after simplifying.
// clip: keep only the part of the mesh inside [lo, hi] metres above the floor.
// ---------------------------------------------------------------------------------------------
const LONG_LEG = /^(left|right) (femur|tibia|fibula)$/i;
const GROUPS = [
  // brain
  { role: 'part', id: 'brain', sub: 'cortex', tris: 30000, name: /gyrus$|occipital lobe$|parietal lobule$|^(left|right) insula$/i },
  { role: 'part', id: 'brain', sub: 'cerebellum', tris: 7000, name: /^cerebellum$/i },
  { role: 'part', id: 'brain', sub: 'stem', tris: 3000, name: /^(pons|medulla oblongata|midbrain)$/i },
  // eyes
  { role: 'part', id: 'eyes', sub: 'sclera', tris: 2400, name: /^(left|right) sclera$/i },
  { role: 'part', id: 'eyes', sub: 'iris', tris: 900, name: /^(left|right) iris$/i },
  { role: 'part', id: 'eyes', sub: 'cornea', tris: 700, name: /^(left|right) cornea$/i },
  // extra senses: the outer nose (the page's "nose / cheek area of the face")
  { role: 'part', id: 'senses', sub: 'nose', tris: 2600, name: /nasal cartilage$|alar cartilage$|^(left|right) nasal bone$/i },
  // ears
  { role: 'part', id: 'ears', sub: 'ear', tris: 2900, name: /^external ear$/i },
  // throat: voice box, windpipe, food pipe
  { role: 'part', id: 'throat', sub: 'cartilage', tris: 5000, name: /^(thyroid cartilage|cricoid cartilage|epiglottis|hyoid bone)$|arytenoid cartilage$/i },
  { role: 'part', id: 'throat', sub: 'windpipe', tris: 2400, name: /^trachea$/i },
  { role: 'part', id: 'throat', sub: 'foodpipe', tris: 600, name: /^esophagus$/i },
  // lungs: lobes from release 3.0, airways from 4.0
  { role: 'part', id: 'lungs', sub: 'lobes', tris: 16000, out: 'lungs', v3: ['FMA7333', 'FMA7383', 'FMA7337', 'FMA7370', 'FMA7371'] },
  { role: 'part', id: 'lungs', sub: 'airways', tris: 11000, name: /bronchial tree$|main bronchus( proper)?$/i },
  // gut
  { role: 'part', id: 'gut', sub: 'stomach', tris: 1800, name: /^stomach$/i },
  { role: 'part', id: 'gut', sub: 'small', tris: 16000, name: /^duodenum$|part of (ileum|jejunum)$|^ileocecal junction$/i },
  { role: 'part', id: 'gut', sub: 'large', tris: 12000, name: /^(ascending|transverse|descending|sigmoid) colon$|^rectum$|^appendix$|^c(a)?ecum$/i },
  // spine (the sacrum goes with the pelvis)
  { role: 'part', id: 'spine', sub: 'bone', tris: 32000, name: /^(atlas|axis)$|^\w+ (cervical|thoracic|lumbar) vertebra$/i },
  { role: 'part', id: 'spine', sub: 'disc', tris: 5000, name: /^intervertebral disk/i },
  // pelvis
  { role: 'part', id: 'pelvis', sub: 'bone', tris: 11000, name: /^(left|right) hip bone$|^sacrum$|^coccyx$/i },
  // knees: kneecaps plus the bone ends around the joint
  { role: 'part', id: 'knees', sub: 'bone', tris: 5000, name: new RegExp(`${LONG_LEG.source}|^(left|right) patella$`, 'i'), clip: [KNEE_LO, KNEE_HI], clipOnly: LONG_LEG },
  // arms and legs: the long bones (outside the knee), hands and feet
  { role: 'part', id: 'limbs', sub: 'leg', tris: 9000, name: LONG_LEG, clipOut: [KNEE_LO, KNEE_HI] },
  { role: 'part', id: 'limbs', sub: 'arm', tris: 9000, name: /^(left|right) (humerus|radius|ulna)$/i },
  { role: 'part', id: 'limbs', sub: 'hand', tris: 9000, name: /metacarpal bone$|phalanx of (left|right) (\w+ finger|thumb)$|^(left|right) (capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetral)$/i },
  { role: 'part', id: 'limbs', sub: 'foot', tris: 8000, name: /metatarsal bone$|phalanx of (left|right) (\w+ )?toe$|^(left|right) (calcaneus|cuboid bone|talus)$|cuneiform bone$|^navicular bone of (left|right) foot$/i },
  // skin (the source body is a nude man; the groin is smoothed over, see smoothGroin)
  { role: 'part', id: 'skin', sub: 'skin', tris: 40000, name: /^skin$/i, smoothGroin: true },
  // context: the rest of the skeleton
  { role: 'ctx', id: 'skull', sub: 'bone', tris: 24000, name: /^(frontal bone|occipital bone|sphenoid bone|mandible)$|^(left|right) (parietal|temporal|zygomatic) bone$|^(left|right) maxilla$/i },
  { role: 'ctx', id: 'skull', sub: 'teeth', tris: 5000, name: /tooth$/i },
  { role: 'ctx', id: 'ribs', sub: 'bone', tris: 27000, name: / rib$|^manubrium$|^body of sternum$|^xiphoid process$/i },
  { role: 'ctx', id: 'ribs', sub: 'cartilage', tris: 4000, name: /costal cartilage$/i },
  { role: 'ctx', id: 'girdle', sub: 'bone', tris: 9000, name: /^(left|right) (clavicle|scapula)$/i },
  // context: the two big organs that fill the trunk between lungs and gut
  { role: 'ctx', id: 'organs', sub: 'heart', tris: 7000, name: /^wall of (ventricle|left atrium|right atrium)$/i },
  { role: 'ctx', id: 'organs', sub: 'liver', tris: 7000, name: /^hepatovenous segment|^caudate lobe of liver$/i },
];

// Triangle budget of each part's hit-test mesh (never drawn).
const PICK_TRIS = { brain: 500, eyes: 160, senses: 120, ears: 200, throat: 300, lungs: 700, gut: 700, spine: 900, pelvis: 600, knees: 400, limbs: 1600, skin: 2400 };

// ---------------------------------------------------------------------------------------------
// The element table: file id -> { path, name }. PART-OF first, IS-A fills in what it lacks.
// ---------------------------------------------------------------------------------------------
function loadIndex() {
  const out = new Map();
  for (const tree of ['partof', 'isa']) {
    const tsv = path.join(RAW, `${tree}-index.tsv`);
    const dir = path.join(RAW, tree, `${tree}_BP3D_4.0_obj_99`);
    if (!existsSync(tsv)) { console.error('missing ' + tsv + ' (run index-parts.mjs first)'); process.exit(1); }
    for (const line of readFileSync(tsv, 'utf8').split('\n').slice(1)) {
      const c = line.split('\t');
      if (!c[0] || !c[2] || out.has(c[0])) continue;
      out.set(c[0], { file: c[0], path: path.join(dir, c[0] + '.obj'), name: c[2], bounds: c.slice(3, 9).map((v) => Math.round(+v)).join(','), tris: +c[11] });
    }
  }
  return out;
}
const INDEX = loadIndex();

function filesOf(group) {
  if (group.v3) return group.v3.map((f) => ({ file: f, path: path.join(RAW, 'v3', 'lungs', f + '.obj'), name: f, tris: 0 }));
  const seen = new Set(), out = [];
  for (const e of INDEX.values()) {
    if (!group.name.test(e.name)) continue;
    const key = e.name.toLowerCase() + '|' + e.bounds;      // the same element can sit in the archive twice
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Mesh helpers. A mesh is { pos: Float32Array (xyz), idx: Uint32Array }.
// ---------------------------------------------------------------------------------------------
function readObj(file) {
  const text = readFileSync(file, 'latin1');
  const pos = [], idx = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    let j = text.indexOf('\n', i);
    if (j < 0) j = n;
    const c0 = text.charCodeAt(i), c1 = text.charCodeAt(i + 1);
    if (c0 === 118 && c1 === 32) {                 // "v x y z"
      const p = text.slice(i + 2, j).trim().split(/\s+/);
      pos.push(+p[0], +p[1], +p[2]);
    } else if (c0 === 102 && c1 === 32) {          // "f a//a b//b c//c ..." (fan for polygons)
      const p = text.slice(i + 2, j).trim().split(/\s+/).map((t) => parseInt(t, 10) - 1);
      for (let k = 1; k + 1 < p.length; k++) idx.push(p[0], p[k], p[k + 1]);
    }
    i = j + 1;
  }
  const out = new Float32Array(pos.length);
  for (let k = 0; k < pos.length; k += 3) toSite(pos[k], pos[k + 1], pos[k + 2], out, k);
  return { pos: out, idx: Uint32Array.from(idx) };
}

function merge(meshes) {
  let nv = 0, ni = 0;
  for (const m of meshes) { nv += m.pos.length / 3; ni += m.idx.length; }
  const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const m of meshes) {
    pos.set(m.pos, ov * 3);
    for (let k = 0; k < m.idx.length; k++) idx[oi + k] = m.idx[k] + ov;
    ov += m.pos.length / 3; oi += m.idx.length;
  }
  return { pos, idx };
}

// Joins vertices that sit on the same spot (0.02 mm grid) and drops unused ones and empty triangles.
function weld(m) {
  const map = new Map(), remap = new Uint32Array(m.pos.length / 3), pos = [];
  const used = new Uint8Array(m.pos.length / 3);
  for (let k = 0; k < m.idx.length; k++) used[m.idx[k]] = 1;
  for (let v = 0; v < remap.length; v++) {
    if (!used[v]) continue;
    const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2];
    const key = Math.round(x * 50000) + ',' + Math.round(y * 50000) + ',' + Math.round(z * 50000);
    let id = map.get(key);
    if (id === undefined) { id = pos.length / 3; map.set(key, id); pos.push(x, y, z); }
    remap[v] = id;
  }
  const idx = [];
  for (let k = 0; k < m.idx.length; k += 3) {
    const a = remap[m.idx[k]], b = remap[m.idx[k + 1]], c = remap[m.idx[k + 2]];
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}

// Keeps the part of the mesh with lo <= y <= hi (inside = true) or outside that band (inside = false).
// Triangles that cross a cut plane are split on it, so the cut is a clean line.
function clipBand(m, lo, hi, inside) {
  let cur = m;
  const half = (mesh, yCut, keepAbove) => {
    const pos = Array.from(mesh.pos), idx = [];
    const cache = new Map();
    const side = (v) => (pos[v * 3 + 1] - yCut) * (keepAbove ? 1 : -1);        // >= 0 means keep
    const cut = (a, b) => {
      const key = a < b ? a + '_' + b : b + '_' + a;
      let v = cache.get(key);
      if (v === undefined) {
        const ya = pos[a * 3 + 1], yb = pos[b * 3 + 1], t = (yCut - ya) / (yb - ya);
        v = pos.length / 3;
        pos.push(pos[a * 3] + (pos[b * 3] - pos[a * 3]) * t, yCut, pos[a * 3 + 2] + (pos[b * 3 + 2] - pos[a * 3 + 2]) * t);
        cache.set(key, v);
      }
      return v;
    };
    for (let k = 0; k < mesh.idx.length; k += 3) {
      const t = [mesh.idx[k], mesh.idx[k + 1], mesh.idx[k + 2]];
      const s = t.map((v) => side(v) >= 0);
      const n = s[0] + s[1] + s[2];
      if (n === 3) { idx.push(t[0], t[1], t[2]); continue; }
      if (n === 0) continue;
      for (let r = 0; r < 3; r++) {                // rotate so the odd vertex comes first
        const a = t[r], b = t[(r + 1) % 3], c = t[(r + 2) % 3];
        const sa = s[r], sb = s[(r + 1) % 3], sc = s[(r + 2) % 3];
        if (n === 1 && sa) { idx.push(a, cut(a, b), cut(a, c)); break; }
        if (n === 2 && !sa) { const ab = cut(a, b), ac = cut(a, c); idx.push(ab, b, c, ab, c, ac); break; }
        void sb; void sc;
      }
    }
    return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
  };
  if (inside) { cur = half(cur, lo, true); cur = half(cur, hi, false); return weld(cur); }
  return weld(merge([half(m, lo, false), half(m, hi, true)]));
}

function simplify(m, targetTris, maxError = 0.02) {
  if (m.idx.length / 3 <= targetTris) return m;
  let [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, Math.floor(targetTris) * 3, maxError);
  if (idx.length / 3 > targetTris * 1.6) {
    // Many tiny separate pieces: the careful simplifier cannot go further. Allow more error, then
    // as a last step the "sloppy" one (it may merge pieces, which is fine at this size).
    [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, Math.floor(targetTris) * 3, maxError * 4);
  }
  return weld({ pos: m.pos, idx });
}
function simplifySloppy(m, targetTris) {
  if (m.idx.length / 3 <= targetTris) return m;
  const [idx] = MeshoptSimplifier.simplifySloppy(m.idx, m.pos, 3, Math.floor(targetTris) * 3, 0.2);
  return weld({ pos: m.pos, idx });
}

// The skin of the source body shows a man's genitals. The site is about body parts in general and
// the skin is drawn as a glass shell, so that area is flattened onto a smooth front, like a shop
// mannequin: every skin point in the groin that sticks out further than the cap is pulled back onto
// it, what stuck out is removed, and the opening is closed with a patch on the cap.
// The cap follows the body surface that lies behind: in the middle it runs from the lower belly back
// to between the legs (table CAP: height above the floor -> how far forward), and toward the sides
// it rises to the front of the thighs.
const CAP = [[0.795, 0.000], [0.81, 0.010], [0.82, 0.018], [0.83, 0.028], [0.84, 0.048], [0.85, 0.066], [0.86, 0.078], [0.875, 0.084]];
function smoothGroin(m) {
  const n = m.pos.length / 3, moved = new Uint8Array(n);
  const capMid = (y) => {
    if (y <= CAP[0][0]) return CAP[0][1];
    for (let k = 1; k < CAP.length; k++) if (y <= CAP[k][0]) { const [y0, z0] = CAP[k - 1], [y1, z1] = CAP[k]; return z0 + (z1 - z0) * (y - y0) / (y1 - y0); }
    return CAP[CAP.length - 1][1];
  };
  for (let v = 0; v < n; v++) {
    const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2];
    if (Math.abs(x) >= 0.04 || y <= 0.762 || y >= 0.885) continue;
    const mid = capMid(y), cap = mid + (Math.max(mid, 0.052) - mid) * (x / 0.04) ** 2;
    if (z <= cap) continue;
    m.pos[v * 3 + 2] = cap;
    if (y < 0.795) m.pos[v * 3 + 1] = 0.795 - (0.795 - y) * 0.25;      // what hung below is drawn up
    moved[v] = 1;
  }
  // What stuck out is removed altogether (every face whose three corners were pulled back), and the
  // opening that leaves is closed with a plain patch lying on the cap. Leaving the flattened faces in
  // place instead made a loose flap that showed through the glass skin as a dark shard.
  const idx = [], edges = new Set(), key = (a, b) => a * n + b;
  for (let k = 0; k < m.idx.length; k += 3) {
    const a = m.idx[k], b = m.idx[k + 1], c = m.idx[k + 2];
    if (moved[a] && moved[b] && moved[c]) continue;
    idx.push(a, b, c);
    edges.add(key(a, b)); edges.add(key(b, c)); edges.add(key(c, a));
  }
  const next = new Map();                          // rim of the opening, walked the way the patch faces
  for (let k = 0; k < idx.length; k += 3) {
    for (const [a, b] of [[idx[k], idx[k + 1]], [idx[k + 1], idx[k + 2]], [idx[k + 2], idx[k]]]) {
      if (moved[a] && moved[b] && !edges.has(key(b, a))) next.set(b, a);
    }
  }
  const pos = Array.from(m.pos), seen = new Set(), soft = [];
  let patches = 0;
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let v = start;
    while (v !== undefined && !seen.has(v)) { seen.add(v); loop.push(v); v = next.get(v); }
    if (v !== start || loop.length < 3) continue;  // not a closed ring
    let cx = 0, cy = 0, cz = 0;
    for (const i of loop) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; }
    cx /= loop.length; cy /= loop.length; cz /= loop.length;
    // rings of new points from the rim in to the middle, so the patch can be evened out afterwards
    const RINGS = 5, L = loop.length;
    let ring = loop;
    for (let r = 1; r < RINGS; r++) {
      const inner = [];
      for (const i of loop) {
        const t = r / RINGS;
        inner.push(pos.length / 3);
        pos.push(pos[i * 3] + (cx - pos[i * 3]) * t, pos[i * 3 + 1] + (cy - pos[i * 3 + 1]) * t, pos[i * 3 + 2] + (cz - pos[i * 3 + 2]) * t);
        soft.push(inner[inner.length - 1]);
      }
      for (let i = 0; i < L; i++) {
        const a = ring[i], b = ring[(i + 1) % L], a2 = inner[i], b2 = inner[(i + 1) % L];
        idx.push(a, b, b2, a, b2, a2);
      }
      ring = inner;
    }
    const ci = pos.length / 3;
    pos.push(cx, cy, cz);
    soft.push(ci);
    for (let i = 0; i < L; i++) idx.push(ring[i], ring[(i + 1) % L], ci);
    patches++;
  }
  // Even out the patch and the pulled-back skin around it: each of those points moves to the middle
  // of its neighbours, over and over, while the untouched skin around stays put.
  for (let v = 0; v < n; v++) if (moved[v]) soft.push(v);
  const softSet = new Set(soft), near = new Map(soft.map((v) => [v, new Set()]));
  for (let k = 0; k < idx.length; k += 3) {
    const t = [idx[k], idx[k + 1], idx[k + 2]];
    for (const a of t) if (softSet.has(a)) for (const b of t) if (b !== a) near.get(a).add(b);
  }
  for (let it = 0; it < 40; it++) {
    const upd = [];
    for (const [v, nb] of near) {
      if (!nb.size) continue;
      let x = 0, y = 0, z = 0;
      for (const b of nb) { x += pos[b * 3]; y += pos[b * 3 + 1]; z += pos[b * 3 + 2]; }
      upd.push(v, x / nb.size, y / nb.size, z / nb.size);
    }
    for (let k = 0; k < upd.length; k += 4) { const v = upd[k]; pos[v * 3] = upd[k + 1]; pos[v * 3 + 1] = upd[k + 2]; pos[v * 3 + 2] = upd[k + 3]; }
  }
  console.log(`  groin: ${moved.reduce((s, x) => s + x, 0)} points pulled back, ${(m.idx.length - idx.length) / 3 + [...seen].length} faces changed, ${patches} opening(s) closed`);
  return weld({ pos: Float32Array.from(pos), idx: Uint32Array.from(idx) });
}

const boundsOf = (m) => {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let k = 0; k < m.pos.length; k += 3) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], m.pos[k + a]); b[a + 3] = Math.max(b[a + 3], m.pos[k + a]); }
  return b;
};

// ---------------------------------------------------------------------------------------------
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;

// Two output files, because the two sources carry different licences (see assets/model/LICENSE.txt):
//   human.glb = release 4.0 (CC BY 4.0); lungs.glb = the lung lobes of release 3.0 (CC BY-SA 2.1 Japan).
const docs = new Map();
function docFor(key) {
  if (!docs.has(key)) { const doc = new Document(); doc.createBuffer(); docs.set(key, { doc, scene: doc.createScene(key) }); }
  return docs.get(key);
}
const report = [];
const built = [];                // { g: group, out: its finished mesh }
const byId = new Map();          // site part id -> meshes (for the pick mesh)
const outOf = new Map();         // site part id -> output file of its pick mesh

function addNode(name, extras, m, key = 'human') {
  const { doc, scene } = docFor(key);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(m.pos))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(m.idx));
  if (m.ao) {
    // The baked shade rides in the red channel of the vertex colour; the other channels stay 255
    // (constant bytes cost next to nothing once compressed).
    const col = new Uint8Array(m.ao.length * 4).fill(255);
    for (let v = 0; v < m.ao.length; v++) col[v * 4] = m.ao[v];
    prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setNormalized(true).setArray(col));
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setExtras(extras));
}

// ---------------------------------------------------------------------------------------------
// Baked shade ("ambient occlusion"): how much of the open sky each point of a surface can see.
// Folds, gaps between bones and the grooves of the brain see less of it and come out darker, which
// is what makes a model look solid instead of flat. It is worked out once here and stored per
// vertex (0 = fully tucked away, 255 = fully open), so it costs the phone nothing.
// The meshes of one unit (for example all of the gut) shade each other; different units do not,
// because the site fades units in and out.
// ---------------------------------------------------------------------------------------------
const AO_DIRS = (() => {             // 40 directions spread evenly over the sphere
  const out = [], n = 40, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = ga * i; out.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  return out;
})();
function vertexNormals(m) {
  const nor = new Float32Array(m.pos.length);
  for (let k = 0; k < m.idx.length; k += 3) {
    const a = m.idx[k] * 3, b = m.idx[k + 1] * 3, c = m.idx[k + 2] * 3;
    const ux = m.pos[b] - m.pos[a], uy = m.pos[b + 1] - m.pos[a + 1], uz = m.pos[b + 2] - m.pos[a + 2];
    const vx = m.pos[c] - m.pos[a], vy = m.pos[c + 1] - m.pos[a + 1], vz = m.pos[c + 2] - m.pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;      // length = twice the area
    for (const v of [a, b, c]) { nor[v] += nx; nor[v + 1] += ny; nor[v + 2] += nz; }
  }
  for (let v = 0; v < nor.length; v += 3) {
    const l = Math.hypot(nor[v], nor[v + 1], nor[v + 2]) || 1;
    nor[v] /= l; nor[v + 1] /= l; nor[v + 2] /= l;
  }
  return nor;
}
function bakeAO(meshes) {
  // 1. a grid of small boxes ("voxels") marking where the unit's surfaces are
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const m of meshes) { const mb = boundsOf(m); for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], mb[a]); b[a + 3] = Math.max(b[a + 3], mb[a + 3]); } }
  const h = Math.min(0.0035, Math.max(0.001, Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 220));
  const nx = Math.ceil((b[3] - b[0]) / h) + 3, ny = Math.ceil((b[4] - b[1]) / h) + 3, nz = Math.ceil((b[5] - b[2]) / h) + 3;
  const grid = new Uint8Array(nx * ny * nz);
  const ox = b[0] - h, oy = b[1] - h, oz = b[2] - h;
  const mark = (x, y, z) => { grid[Math.floor((x - ox) / h) + nx * (Math.floor((y - oy) / h) + ny * Math.floor((z - oz) / h))] = 1; };
  for (const m of meshes) {
    const p = m.pos;
    for (let k = 0; k < m.idx.length; k += 3) {
      const a = m.idx[k] * 3, bb = m.idx[k + 1] * 3, c = m.idx[k + 2] * 3;
      const e = Math.max(Math.hypot(p[bb] - p[a], p[bb + 1] - p[a + 1], p[bb + 2] - p[a + 2]), Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]), Math.hypot(p[c] - p[bb], p[c + 1] - p[bb + 1], p[c + 2] - p[bb + 2]));
      const n = Math.max(1, Math.ceil(e / (0.6 * h)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const s = i / n, t = j / n;
        mark(p[a] + (p[bb] - p[a]) * s + (p[c] - p[a]) * t, p[a + 1] + (p[bb + 1] - p[a + 1]) * s + (p[c + 1] - p[a + 1]) * t, p[a + 2] + (p[bb + 2] - p[a + 2]) * s + (p[c + 2] - p[a + 2]) * t);
      }
    }
  }
  // 2. from every vertex, short rays into the half of space its surface faces; count what they hit
  const STEPS = 16;
  for (const m of meshes) {
    const nv = m.pos.length / 3, nor = vertexNormals(m), ao = new Float32Array(nv);
    for (let v = 0; v < nv; v++) {
      const n0 = nor[v * 3], n1 = nor[v * 3 + 1], n2 = nor[v * 3 + 2];
      const sx = m.pos[v * 3] + n0 * 1.6 * h, sy = m.pos[v * 3 + 1] + n1 * 1.6 * h, sz = m.pos[v * 3 + 2] + n2 * 1.6 * h;
      let occ = 0, sum = 0;
      for (const d of AO_DIRS) {
        const c = d[0] * n0 + d[1] * n1 + d[2] * n2;
        if (c < 0.2) continue;
        sum += c;
        for (let k = 1; k <= STEPS; k++) {
          const gx = Math.floor((sx + d[0] * k * h - ox) / h), gy = Math.floor((sy + d[1] * k * h - oy) / h), gz = Math.floor((sz + d[2] * k * h - oz) / h);
          if (gx < 0 || gy < 0 || gz < 0 || gx >= nx || gy >= ny || gz >= nz) break;
          if (grid[gx + nx * (gy + ny * gz)]) { occ += c * (1 - (k - 1) / STEPS); break; }
        }
      }
      ao[v] = sum ? 1 - occ / sum : 1;
    }
    // 3. smooth it a little over the surface (the voxel grid is coarse)
    const acc = new Float32Array(nv), cnt = new Uint16Array(nv);
    for (let pass = 0; pass < 2; pass++) {
      acc.fill(0); cnt.fill(0);
      for (let k = 0; k < m.idx.length; k += 3) {
        const t = [m.idx[k], m.idx[k + 1], m.idx[k + 2]];
        for (let r = 0; r < 3; r++) { acc[t[r]] += ao[t[(r + 1) % 3]] + ao[t[(r + 2) % 3]]; cnt[t[r]] += 2; }
      }
      for (let v = 0; v < nv; v++) if (cnt[v]) ao[v] = 0.5 * ao[v] + 0.5 * acc[v] / cnt[v];
    }
    m.ao = new Uint8Array(nv);
    for (let v = 0; v < nv; v++) m.ao[v] = Math.round(255 * Math.min(1, Math.max(0, ao[v])));
  }
}
const NO_AO = new Set(['part:skin', 'part:eyes']);     // the skin is a glass shell; the eye is clear over its iris

for (const g of GROUPS) {
  if (ONLY && g.id !== ONLY) continue;
  const files = filesOf(g);
  const label = `${g.role}:${g.id}.${g.sub}`;
  if (!files.length) { console.error(`NO FILES for ${label}`); process.exitCode = 1; continue; }
  if (LIST) {
    console.log(`${label}  ${files.length} files, ${files.reduce((s, f) => s + f.tris, 0)} tris raw -> ${g.tris}`);
    console.log('    ' + [...new Set(files.map((f) => f.name))].join('; '));
    continue;
  }
  const meshes = [];
  for (const f of files) {
    if (!existsSync(f.path)) { console.error(`missing file ${f.path}`); process.exit(1); }
    let m = readObj(f.path);
    if (g.clip && (!g.clipOnly || g.clipOnly.test(f.name))) m = clipBand(m, g.clip[0], g.clip[1], true);
    if (g.clipOut) m = clipBand(m, g.clipOut[0], g.clipOut[1], false);
    meshes.push(m);
  }
  let raw = weld(merge(meshes));
  if (g.smoothGroin) raw = smoothGroin(raw);
  const out = simplify(raw, g.tris, g.err);
  built.push({ g, out });
  if (g.role === 'part') {
    if (!byId.has(g.id)) byId.set(g.id, []);
    byId.get(g.id).push(g.sub === 'airways' ? null : out);
    if (g.out) outOf.set(g.id, g.out);
  }
  const b = boundsOf(out).map((v) => v.toFixed(3));
  report.push({ label, files: files.length, raw: raw.idx.length / 3, tris: out.idx.length / 3, verts: out.pos.length / 3, bounds: `${b[0]},${b[1]},${b[2]} .. ${b[3]},${b[4]},${b[5]}` });
  console.log(`${label.padEnd(24)} ${String(files.length).padStart(3)} files  ${String(raw.idx.length / 3).padStart(7)} -> ${String(out.idx.length / 3).padStart(6)} tris  y ${b[1]}..${b[4]}`);
}
if (LIST) process.exit(process.exitCode || 0);

// Baked shade, one unit at a time, then the nodes.
{
  const units = new Map();
  for (const e of built) { const u = `${e.g.role}:${e.g.id}`; if (!units.has(u)) units.set(u, []); units.get(u).push(e.out); }
  for (const [u, meshes] of units) if (!NO_AO.has(u)) bakeAO(meshes);
  for (const { g, out } of built) addNode(`${g.role}_${g.id}_${g.sub}`, { role: g.role, id: g.id, sub: g.sub }, out, g.out);
}

// Hit-test meshes: one per site id, very low-poly, never drawn.
let pickTris = 0;
for (const [id, list] of byId) {
  const src = weld(merge(list.filter(Boolean)));
  let m = simplify(src, PICK_TRIS[id] || 400, 0.08);
  if (m.idx.length / 3 > (PICK_TRIS[id] || 400) * 2) m = simplifySloppy(src, (PICK_TRIS[id] || 400) * 1.5);
  addNode(`pick_${id}`, { role: 'pick', id }, m, outOf.get(id));
  pickTris += m.idx.length / 3;
  console.log(`pick:${id.padEnd(8)} ${String(src.idx.length / 3).padStart(7)} -> ${String(m.idx.length / 3).padStart(5)} tris`);
}

const CREDIT = {
  human: 'BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution 4.0 International',
  lungs: 'BodyParts3D, Copyright (c) The Database Center for Life Science licensed by CC Attribution-Share Alike 2.1 Japan',
};
const OUT_DIR = path.dirname(OUT);
mkdirSync(OUT_DIR, { recursive: true });
const sizes = {};
let bytes = 0;
for (const [key, { doc }] of docs) {
  doc.getRoot().getAsset().copyright = CREDIT[key];
  doc.getRoot().getAsset().generator = 'perfect-human tools/model/build-model.mjs';
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(
    reorder({ encoder: MeshoptEncoder, level: 'high' }),
    quantize({ quantizePosition: 14, quantizationVolume: 'mesh' }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const file = path.join(OUT_DIR, key + '.glb');
  writeFileSync(file, await io.writeBinary(doc));
  sizes[key + '.glb'] = statSync(file).size;
  bytes += sizes[key + '.glb'];
  console.log(`${file}  ${(sizes[key + '.glb'] / 1024).toFixed(0)} KB`);
}

const drawn = report.reduce((s, r) => s + r.tris, 0);
console.log(`\n${report.length} drawn meshes, ${drawn} triangles, ${report.reduce((s, r) => s + r.verts, 0)} vertices; pick meshes ${pickTris} triangles; ${(bytes / 1024).toFixed(0)} KB in all`);
writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), triangles: drawn, pickTriangles: pickTris, bytes, files: sizes, groups: report }, null, 1) + '\n');
