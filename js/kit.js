// The Perfect Human: the shared kit every section's visuals are built from, so 13 sections look and
// behave like one site. Contract and examples: docs/sections-plan.md.
//
// 2026-11-30, Tim: "very realistic and detailed visuals showing the changes this perfect human has
// rather than the original human ... animations, demonstrations, interactable things".
//
// A demo never creates its own animation loop, canvas, WebGL context or event listener. It asks the
// scope the frame hands it (ctx.loop, ctx.canvas2d, ctx.shader, ctx.three, ctx.on, ctx.slider ...), and
// the frame disposes the scope when the visitor moves on. That is what keeps 45 demos from leaking.

import { fetchModel } from './again.js';

/* ---------- small maths ---------- */
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const ease = {
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
};
// Seeded random numbers (xorshift32): the same drawing on every visit and in every test run.
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// A polyline you can travel along: track(points).at(s) -> [x, y] at distance s from the start (clamped).
export function track(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const len = cum[cum.length - 1];
  return {
    len, points,
    at(s, out = [0, 0]) {
      if (s <= 0) { out[0] = points[0][0]; out[1] = points[0][1]; return out; }
      if (s >= len) { const p = points[points.length - 1]; out[0] = p[0]; out[1] = p[1]; return out; }
      let i = 1;
      while (cum[i] < s) i++;
      const k = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = points[i - 1], b = points[i];
      out[0] = a[0] + (b[0] - a[0]) * k; out[1] = a[1] + (b[1] - a[1]) * k;
      return out;
    },
  };
}
// A smooth closed (or open) curve through points, as a Path2D (Catmull-Rom, drawn as Béziers).
export function spline(points, closed = true, tension = 0.5) {
  const p = new Path2D(), n = points.length;
  const pt = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  p.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = pt(i - 1), p1 = pt(i), p2 = pt(i + 1), p3 = pt(i + 2), k = tension / 3;
    p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k, p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
  }
  if (closed) p.closePath();
  return p;
}
// The same curve as plain points (for hit tests and for keeping things inside a shape).
export function splinePoints(points, closed = true, per = 8, tension = 0.5) {
  const out = [], n = points.length;
  const pt = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = pt(i - 1), p1 = pt(i), p2 = pt(i + 1), p3 = pt(i + 2), k = tension / 3;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k], c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    for (let j = 0; j < per; j++) {
      const t = j / per, u = 1 - t;
      out.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]);
    }
  }
  if (!closed) out.push(points[n - 1].slice());
  return out;
}
export function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/* ---------- colour and type tokens (read from css/style.css, never hard-coded twice) ---------- */
export function tokens() {
  const s = getComputedStyle(document.documentElement);
  const v = (n, d) => s.getPropertyValue(n).trim() || d;
  return {
    bg: v('--bg', '#0f1117'), panel: v('--panel', '#1a1e2b'), raised: v('--raised', '#232838'),
    text: v('--text', '#e8ebf2'), muted: v('--muted', '#9aa3b5'), accent: v('--accent', '#56c7b0'),
    stage: v('--stage', '#07090d'),
  };
}
// '#56c7b0' + 0.5 -> 'rgba(86,199,176,0.5)'
export function rgba(hex, a = 1) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export const font = (px, weight = 400) => `${weight} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

/* ---------- one animation loop for the whole site ---------- */
const loops = new Set();
let raf = 0, last = 0;
const live = { gl: 0, listeners: 0, canvases: 0, observers: 0, scopes: 0, ticks: 0 };
const STILL_FRAMES = 2;

const wants = (l) => !l.paused && (!l.still() || l.dirty > 0) && (!l.gate || l.gate());
function shouldRun() {
  if (typeof document !== 'undefined' && document.hidden) return false;
  for (const l of loops) if (wants(l)) return true;
  return false;
}
function tick(now) {
  raf = 0;
  const t = now / 1000;
  const dt = last ? Math.min(0.05, Math.max(0, t - last)) : 1 / 60;   // a stalled tab never jumps the animation
  last = t;
  live.ticks++;
  for (const l of [...loops]) {
    if (!loops.has(l) || !wants(l)) continue;
    const still = l.still();
    if (still) l.dirty--; else l.time += dt;
    try { l.fn(l.time, still ? 0 : dt); } catch (e) { console.error('section visual failed', e); loops.delete(l); }
    l.frames++;
  }
  // A visual may have asked for another frame while drawing (invalidate): never book a second one.
  if (raf) return;
  if (shouldRun()) raf = requestAnimationFrame(tick);
  else last = 0;
}
function kick() { if (!raf && shouldRun()) raf = requestAnimationFrame(tick); }
if (typeof document !== 'undefined') {
  // "pause when hidden": a tab in the background draws nothing.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else kick();
  });
}
// Draws one frame right now, without moving time on (the frame copies the picture before it swaps screens).
export const drawNow = () => { for (const l of [...loops]) if (!l.paused) try { l.fn(l.time, 0); } catch { /* a failed visual has nothing to copy */ } };
// For the tests: what is still alive. After a section closes every count must be 0.
export const stats = () => ({ loops: loops.size, running: !!raf, ...live });

/* ---------- controls (styled in css/sections.css) ---------- */
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// A segmented choice with a sliding thumb: the Original | Perfect switch and every stepper.
export function segmented(parent, { label = '', options, value = 0, onChange }) {
  const el = h('div', 'k-seg');
  el.setAttribute('role', 'group');
  if (label) el.setAttribute('aria-label', label);
  el.style.setProperty('--n', options.length);
  el.appendChild(h('i', 'k-seg-thumb'));
  const btns = options.map((o, i) => {
    const b = h('button', 'k-seg-btn', o);
    b.type = 'button';
    b.dataset.i = i;
    el.appendChild(b);
    return b;
  });
  let cur = -1;
  const set = (i, tell) => {
    i = clamp(i | 0, 0, options.length - 1);
    if (i === cur) return;
    cur = i;
    el.style.setProperty('--i', i);
    btns.forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
    if (tell && onChange) onChange(i);
  };
  const click = (e) => { const b = e.target.closest('.k-seg-btn'); if (b) set(+b.dataset.i, true); };
  el.addEventListener('click', click);
  set(value, false);
  parent.appendChild(el);
  return { el, set: (i) => set(i, false), get value() { return cur; }, destroy() { el.removeEventListener('click', click); el.remove(); } };
}

function slider(parent, { label, min = 0, max = 1, step = 'any', value = 0, ends, ticks, onInput }) {
  const el = h('label', 'k-slider');
  el.appendChild(h('span', 'k-label', label));
  const box = h('span', 'k-range');
  const input = h('input');
  input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
  input.setAttribute('aria-label', label);
  box.appendChild(input);
  const marks = h('span', 'k-marks');
  if (ends) { marks.appendChild(h('i', 'k-end', ends[0])); marks.appendChild(h('i', 'k-end k-end-r', ends[1])); }
  for (const t of ticks || []) {
    const m = h('i', 'k-tick', t.label);
    m.style.left = (100 * (t.at - min) / (max - min)) + '%';
    marks.appendChild(m);
  }
  box.appendChild(marks);
  el.appendChild(box);
  const paint = () => input.style.setProperty('--p', (100 * (input.value - min) / (max - min)) + '%');
  const on = () => { paint(); if (onInput) onInput(+input.value); };
  input.addEventListener('input', on);
  paint();
  parent.appendChild(el);
  return { el, input, get value() { return +input.value; }, set(v) { input.value = v; paint(); }, destroy() { input.removeEventListener('input', on); el.remove(); } };
}

function toggle(parent, { label, value = false, onChange }) {
  const el = h('button', 'k-toggle');
  el.type = 'button';
  el.setAttribute('role', 'switch');
  el.appendChild(h('span', 'k-label', label));
  el.appendChild(h('i', 'k-knob'));
  let on = !!value;
  const paint = () => el.setAttribute('aria-checked', on ? 'true' : 'false');
  const click = () => { on = !on; paint(); if (onChange) onChange(on); };
  el.addEventListener('click', click);
  paint();
  parent.appendChild(el);
  return { el, get value() { return on; }, set(v) { on = !!v; paint(); }, destroy() { el.removeEventListener('click', click); el.remove(); } };
}

/* ---------- stories: camera keyframes ---------- */
// A value that moves through keyframes [{ at, v: [numbers] }] without stopping at each one and without
// overshooting (monotone cubic; the ends are at rest). Two equal keys in a row hold still.
function keyed(keys) {
  const n = keys.length, dims = keys[0].v.length;
  const m = keys.map(() => new Array(dims).fill(0));
  for (let d = 0; d < dims; d++) {
    const s = [];
    for (let i = 0; i < n - 1; i++) s.push((keys[i + 1].v[d] - keys[i].v[d]) / Math.max(1e-6, keys[i + 1].at - keys[i].at));
    for (let i = 1; i < n - 1; i++) {
      const a = s[i - 1], b = s[i];
      m[i][d] = a * b <= 0 ? 0 : 3 * a * b / (a + b + (Math.abs(a) > Math.abs(b) ? b : a));
      const lim = 3 * Math.min(Math.abs(a), Math.abs(b));
      m[i][d] = clamp(m[i][d], -lim, lim);
    }
  }
  return (t, out = []) => {
    let i = 0;
    while (i < n - 1 && t >= keys[i + 1].at) i++;
    if (i >= n - 1 || t <= keys[0].at) { const k = t <= keys[0].at ? 0 : n - 1; for (let d = 0; d < dims; d++) out[d] = keys[k].v[d]; return out; }
    const a = keys[i], b = keys[i + 1], L = b.at - a.at, x = (t - a.at) / L, x2 = x * x, x3 = x2 * x;
    for (let d = 0; d < dims; d++) out[d] = (2 * x3 - 3 * x2 + 1) * a.v[d] + (x3 - 2 * x2 + x) * L * m[i][d] + (-2 * x3 + 3 * x2) * b.v[d] + (x3 - x2) * L * m[i + 1][d];
    return out;
  };
}

// The real anatomical model, as plain arrays per piece ('eyes.sclera'): metres, y up, z to the front,
// +x = the body's left. Kept for the visit, because several screens use the same pieces.
const bodyCache = new Map();
const BODY_LOOK = {
  'brain.cortex': [0xdcaaa2, 0.5, 0.3], 'brain.cerebellum': [0xcf958c, 0.5, 0.3], 'brain.stem': [0xe0c2ad, 0.5, 0.3],
  'eyes.sclera': [0xe6e0d8, 0.3, 0.6], 'eyes.iris': [0x4d7396, 0.35, 0], 'eyes.cornea': [0xffffff, 0.05, 1, 0.22],
  'senses.nose': [0xcdd3d3, 0.55, 0.2], 'ears.ear': [0xdcb9a4, 0.6, 0], 'throat.cartilage': [0xcfd8d8, 0.5, 0.2],
  'throat.windpipe': [0xdcbcb0, 0.5, 0.2], 'throat.foodpipe': [0xba746a, 0.5, 0.3], 'lungs.lobes': [0xdc969b, 0.5, 0.25],
  'lungs.airways': [0xeadbd3, 0.5, 0], 'gut.stomach': [0xd39186, 0.45, 0.4], 'gut.small': [0xdba28d, 0.45, 0.4],
  'gut.large': [0xbb8475, 0.45, 0.4], 'spine.disc': [0xaebdc6, 0.5, 0], 'skull.bone': [0xe3dac6, 0.6, 0],
  'skull.teeth': [0xf4f1e8, 0.3, 0], 'ribs.bone': [0xe3dac6, 0.6, 0], 'ribs.cartilage': [0xb9c6ca, 0.5, 0],
  'girdle.bone': [0xe3dac6, 0.6, 0], 'organs.heart': [0xa0504e, 0.5, 0.3], 'organs.liver': [0x85503f, 0.5, 0.3],
  skin: [0xd2a58c, 0.62, 0],
};
// A .glb is a header, a JSON chunk and a binary chunk. Rewriting the JSON so its scene lists only the
// wanted nodes makes the loader build those meshes and nothing else. null = this file has none of them.
function glbSubset(buf, want) {
  const dv = new DataView(buf), jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
  const key = (n) => (n.extras && n.extras.role !== 'pick' ? n.extras.id + '.' + n.extras.sub : '');
  const hit = (k) => k && want.some((w) => (k === w || k.startsWith(w + '.')) && !bodyCache.has(k));
  const list = json.nodes.map((n, i) => (hit(key(n)) ? i : -1)).filter((i) => i >= 0);
  if (!list.length) return null;
  json.scenes[json.scene || 0].nodes = list;
  let text = JSON.stringify(json);
  while (text.length % 4) text += ' ';
  const jb = new TextEncoder().encode(text), rest = new Uint8Array(buf, 20 + jl);
  const out = new Uint8Array(20 + jb.length + rest.length), ov = new DataView(out.buffer);
  ov.setUint32(0, 0x46546c67, true); ov.setUint32(4, 2, true); ov.setUint32(8, out.length, true);
  ov.setUint32(12, jb.length, true); ov.setUint32(16, 0x4e4f534a, true);
  out.set(jb, 20); out.set(rest, 20 + jb.length);
  return out.buffer;
}
const bodyKeys = (want) => [...bodyCache.keys()].filter((k) => want.some((w) => k === w || k.startsWith(w + '.')));
// Let the browser paint and handle taps before the next heavy step (a timer covers a hidden tab).
export const breathe = () => new Promise((r) => { let t = 0; const go = () => { clearTimeout(t); setTimeout(r, 0); }; t = setTimeout(r, 120); requestAnimationFrame(go); });
// The soft room light behind every real-body screen is drawn once with four small shaders. Asking the driver for them all
// in one go made the page wait (measured in Skin: 0.55 s in headless WebKit), so they are built in the background first,
// with the same settings PMREMGenerator.fromScene will use. Anything missed is simply built there, as before.
async function warmEnvironment(THREE, renderer, pm, room, gone) {
  let rt = null, box = null, plane = null, back = null;
  try {
    pm._setSize(256);
    rt = pm._allocateTargets();
    box = new THREE.BoxGeometry(); plane = new THREE.PlaneGeometry(1, 1);
    back = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false });
    const cam = new THREE.PerspectiveCamera(90, 1, 0.1, 100), was = renderer.getRenderTarget(), tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt);
    const mats = [...renderer.compile(room, cam), ...renderer.compile(new THREE.Mesh(box, back), cam), ...renderer.compile(new THREE.Mesh(plane, pm._blurMaterial), cam)];
    renderer.setRenderTarget(was); renderer.toneMapping = tone;
    const done = (m) => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); };
    for (const t0 = performance.now(); !gone() && performance.now() - t0 < 4000 && !mats.every(done);) await new Promise((r) => setTimeout(r, 16));
    await breathe();
  } catch { /* fromScene builds what it needs */ }
  return () => { for (const o of [rt, box, plane, back]) if (o) o.dispose(); };   // after fromScene: a material let go takes its shader along
}
async function loadBodyParts(THREE, want, gone) {
  if (want.every((w) => bodyKeys([w]).length)) return true;
  const here = new URL(import.meta.url), v = here.searchParams.get('v') || '';
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('../vendor/GLTFLoader.js'), import('../vendor/meshopt_decoder.module.js')]);
  let slice = performance.now();
  for (const name of ['human.glb', 'lungs.glb']) {
    if (want.every((w) => bodyKeys([w]).length)) break;
    const url = new URL('../assets/model/' + name, here);
    if (v) url.searchParams.set('v', v);              // the address js/scene.js used: it comes from the browser's cache
    const sub = glbSubset(await fetchModel(url, gone), want);
    if (!sub) continue;
    await breathe();
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(sub, '');
    gltf.scene.updateMatrixWorld(true);
    await breathe();
    const p = new THREE.Vector3();
    const found = [];
    gltf.scene.traverse((o) => { if (o.isMesh && o.userData && o.userData.id) found.push(o); });
    for (const o of found) {
      if (performance.now() - slice > 40) { await breathe(); slice = performance.now(); }
      const src = o.geometry.attributes.position, shade = o.geometry.attributes.color;
      const pos = new Float32Array(src.count * 3), ao = new Float32Array(src.count);
      for (let i = 0; i < src.count; i++) {
        p.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        ao[i] = shade ? shade.getX(i) : 1;            // baked shade: 0 = deep in a fold, 1 = in the open
      }
      bodyCache.set(o.userData.id + '.' + o.userData.sub, { pos, idx: Uint32Array.from(o.geometry.index.array), ao });
      o.geometry.dispose();
    }
  }
  return want.every((w) => bodyKeys([w]).length);
}
// A geometry from one piece. keep(x, y, z) on each triangle's centre cuts it down (a head out of the whole
// skin); move(p) may shift each kept vertex; floor = how dark the deepest fold gets.
function bodyGeometry(THREE, part, { keep = null, move = null, floor = 0.32 } = {}) {
  const { pos, idx, ao } = part;
  const map = new Int32Array(pos.length / 3).fill(-1), P = [], C = [], I = [], q = [0, 0, 0];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    if (keep && !keep((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3)) continue;
    for (let j = 0; j < 3; j++) {
      const k = idx[i + j];
      if (map[k] < 0) {
        map[k] = P.length / 3;
        q[0] = pos[k * 3]; q[1] = pos[k * 3 + 1]; q[2] = pos[k * 3 + 2];
        if (move) move(q);
        P.push(q[0], q[1], q[2]);
        const f = floor + (1 - floor) * Math.pow(ao[k], 1.25);
        C.push(f, f, f);
      }
      I.push(map[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

const ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z"/></svg>',
};

/* ---------- WebGL: one full-screen shader (photo simulations) ---------- */
// Every fragment shader gets this in front of it. vUv has its origin at the top left, like an image.
export const GLSL = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;      // canvas size in device px
uniform float uTime;    // seconds
uniform float uMix;     // 0 = original ... 1 = perfect (eased when the visitor flips the switch)
uniform float uSplit;   // 1 = both sides at once: left half original, right half perfect
float kSide() { return uSplit > 0.5 ? step(0.5, vUv.x) : uMix; }                        // which side this pixel shows
vec2 kUv() { return uSplit > 0.5 ? vec2(fract(vUv.x * 2.0), vUv.y) : vUv; }              // 0..1 inside its own view
vec2 kView() { return uSplit > 0.5 ? vec2(uRes.x * 0.5, uRes.y) : uRes; }                // px size of one view
// object-fit: cover. uv 0..1 in the view -> 0..1 in an image of size img, keeping the point "focus" in sight.
vec2 kCover(vec2 uv, vec2 img, vec2 focus) {
  vec2 v = kView();
  float s = max(v.x / img.x, v.y / img.y);
  vec2 shown = v / (img * s);
  return clamp(focus - shown * 0.5, vec2(0.0), 1.0 - shown) + uv * shown;
}
float kHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float kNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(kHash(i), kHash(i + vec2(1.0, 0.0)), f.x), mix(kHash(i + vec2(0.0, 1.0)), kHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float kFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * kNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float kLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
const VERT = 'attribute vec2 p; varying vec2 vUv; void main() { vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }';

/* ---------- the scope: everything one mounted demo owns ---------- */
export function createScope({ stage, controls, side = 'original', split = false, reducedMotion = false, asset = (p) => p }) {
  const undo = [];            // disposers, run in reverse
  const mine = new Set();     // this scope's loops
  const fitters = [];         // (w, h) => void, run when the stage changes size
  let dead = false, pending = 0, tween = null;
  live.scopes++;

  const scope = {
    stage, controls, split, reducedMotion, asset,
    side,                                   // 'original' | 'perfect' (the frame keeps it current)
    mix: side === 'perfect' ? 1 : 0,        // 0..1, eased; draw from this for a smooth change of sides
    w: stage.clientWidth, h: stage.clientHeight,
    kit: { TAU, clamp, lerp, smooth, ease, rng, track, spline, splinePoints, inPolygon, tokens, rgba, font, GLSL },
    get dead() { return dead; },
    get pending() { return pending; },
    get frames() { let n = 0; for (const l of mine) n += l.frames; return n; },
  };

  /* -- loops -- */
  // fn(t, dt): t = seconds this demo has been running, dt = seconds since the last frame.
  // With reduced motion the loop is "still": it draws now and again after every invalidate().
  // A still picture is drawn twice (STILL_FRAMES): Safari's engine shows a WebGL canvas one draw late
  // when nothing else is moving, so a single draw left the old picture on screen (measured 2026-11-30).
  // While the story is paused every loop is still too: its picture depends on the story's time, so drawing it again
  // only costs battery. A visual with a movement of its own (it uses t, and goes on while paused) says { alive: true },
  // or gives a function that says when. { still: false } = never still (a change of sides).
  scope.loop = (fn, { still, stillAt = 0, gate = null, alive = false } = {}) => {
    const rests = () => reducedMotion || (!!scope.storyState && !scope.storyState.playing && !(typeof alive === 'function' ? alive() : alive));
    const l = { fn, gate, time: stillAt, still: still === undefined ? rests : () => still, dirty: STILL_FRAMES, paused: false, frames: 0 };
    loops.add(l); mine.add(l); kick();
    return { stop() { loops.delete(l); mine.delete(l); }, invalidate() { l.dirty = STILL_FRAMES; kick(); } };
  };
  scope.invalidate = () => { for (const l of mine) l.dirty = STILL_FRAMES; kick(); };
  scope.pause = () => { for (const l of mine) l.paused = true; };
  scope.resume = () => { for (const l of mine) l.paused = false; kick(); };

  /* -- sides -- */
  scope.setSide = (s) => {
    scope.side = s;
    const to = s === 'perfect' ? 1 : 0;
    if (tween) { tween.stop(); tween = null; }
    if (reducedMotion || scope.split) { scope.mix = to; scope.invalidate(); return; }
    const from = scope.mix, t0 = performance.now(); let k = 0;
    tween = scope.loop(() => {
      k = Math.min(1, (performance.now() - t0) / 380);   // by the clock: a slow frame never drags the change of sides out
      scope.mix = lerp(from, to, ease.inOut(k));
      scope.invalidate();
      if (k >= 1 && tween) { const tw = tween; tween = null; tw.stop(); }
    }, { still: false });
  };

  /* -- listeners -- */
  scope.on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts); live.listeners++;
    let off = false;
    const stop = () => { if (off) return; off = true; target.removeEventListener(type, fn, opts); live.listeners--; };
    undo.push(stop);
    return stop;
  };
  // Pointer drag on an element. Handlers get {x, y} in CSS px relative to the element. "Drags follow the finger."
  scope.drag = (el, { start, move, end }) => {
    let id = null;
    const pos = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; };
    scope.on(el, 'pointerdown', (e) => {
      if (id !== null) return;
      if (start && start(pos(e), e) === false) return;
      id = e.pointerId;
      try { el.setPointerCapture(id); } catch { /* an old browser: the drag still works inside the element */ }
      e.preventDefault();
      scope.invalidate();
    });
    scope.on(el, 'pointermove', (e) => { if (e.pointerId === id) { if (move) move(pos(e), e); scope.invalidate(); } });
    const done = (e) => { if (e.pointerId !== id) return; id = null; if (end) end(pos(e), e); scope.invalidate(); };
    scope.on(el, 'pointerup', done);
    scope.on(el, 'pointercancel', done);
  };

  /* -- canvases -- */
  // A 2D canvas that fills the stage, sharp on every screen. Draw in CSS px: cv.w by cv.h.
  scope.canvas = ({ maxDpr = 3 } = {}) => {
    const el = h('canvas', 'k-canvas');
    const g = el.getContext('2d');
    const cv = { el, g, w: 0, h: 0, dpr: 1 };
    const fit = (w, hh) => {
      cv.dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      cv.w = w; cv.h = hh;
      const pw = Math.max(1, Math.round(w * cv.dpr)), ph = Math.max(1, Math.round(hh * cv.dpr));
      if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
    };
    fit(scope.w, scope.h);
    fitters.push(fit);
    stage.appendChild(el); live.canvases++;
    undo.push(() => { el.width = el.height = 0; el.remove(); live.canvases--; });   // 0x0 frees the bitmap at once on iOS
    return cv;
  };

  // The usual 2D demo in one call: a canvas, a loop, both sides side by side when the stage is wide
  // (scope.split) and a cross-fade when the visitor flips the switch.
  //   draw(g, view, t, dt)   view = { w, h, perfect: bool, side: 'original'|'perfect', i: 0|1 }
  // draw() works in its own box (0,0)-(view.w,view.h) and is called once per visible side.
  // { still: true } for a picture that only changes when the visitor does something: it is then drawn
  // once, and again after every control, drag, side switch or resize (saves the battery).
  scope.canvas2d = (draw, { maxDpr = 3, stillAt = 0, still, alive } = {}) => {
    const cv = scope.canvas({ maxDpr });
    let back = null;   // second bitmap, only while two sides cross-fade
    const one = (g, x, w, hh, i, t, dt) => {
      g.save();
      g.beginPath(); g.rect(x, 0, w, hh); g.clip();
      g.translate(x, 0);
      draw(g, { w, h: hh, perfect: i === 1, side: i ? 'perfect' : 'original', i, dpr: cv.dpr }, t, dt);
      g.restore();
    };
    const lp = scope.loop((t, dt) => {
      const g = cv.g, w = cv.w, hh = cv.h;
      g.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
      g.clearRect(0, 0, w, hh);
      if (scope.split) { one(g, 0, w / 2, hh, 0, t, dt); one(g, w / 2, w / 2, hh, 1, t, dt); return; }
      const m = scope.mix;
      if (m <= 0.001 || m >= 0.999) { one(g, 0, w, hh, m > 0.5 ? 1 : 0, t, dt); back = null; return; }
      one(g, 0, w, hh, 0, t, dt);
      if (!back) back = document.createElement('canvas');
      if (back.width !== cv.el.width || back.height !== cv.el.height) { back.width = cv.el.width; back.height = cv.el.height; }
      const bg = back.getContext('2d');
      bg.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
      bg.clearRect(0, 0, w, hh);
      one(bg, 0, w, hh, 1, t, dt);
      g.save(); g.globalAlpha = m; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.restore();
    }, still == null ? { stillAt, alive } : { stillAt, still });
    return { cv, loop: lp };
  };

  // Paint that never changes (anatomy, a background) belongs in a layer: painted once into its own
  // bitmap and copied every frame, which is many times cheaper than painting gradients again.
  //   const el = ctx.layer('eye' + view.i, `${w}x${h}@${dpr}`, w, h, dpr, (lg) => { ...paint in CSS px... });
  //   g.drawImage(el, x, y, el.width / dpr, el.height / dpr);
  // It is painted again only when `stamp` changes (a new size). Freed with the demo.
  const layerMap = new Map();
  scope.layer = (key, stamp, w, h, dpr, paint) => {
    let c = layerMap.get(key);
    if (!c) { c = { el: document.createElement('canvas'), stamp: null }; layerMap.set(key, c); }
    if (c.stamp !== stamp) {
      c.stamp = stamp;
      c.el.width = Math.max(1, Math.round(w * dpr)); c.el.height = Math.max(1, Math.round(h * dpr));
      const lg = c.el.getContext('2d');
      lg.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(lg);
    }
    return c.el;
  };
  undo.push(() => { for (const c of layerMap.values()) c.el.width = c.el.height = 0; layerMap.clear(); });

  // A photo for a simulation. Resolves to an <img> (decoded), or null if it cannot load.
  scope.image = (path) => {
    pending++;
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      const done = (ok) => { pending--; resolve(ok && !dead ? img : null); scope.invalidate(); };
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = asset(path);
    });
  };

  // One fragment shader over the whole stage. frag = GLSL after the kit's prelude (see GLSL above).
  //   const sh = ctx.shader({ frag, uniforms: { uZoom: 1 } });
  //   sh.texture('uPhoto', img);  sh.set('uZoom', 2);  ctx.loop((t) => sh.draw(t));
  // sh.ok is false when WebGL is missing; then nothing is drawn and nothing throws.
  scope.shader = ({ frag, uniforms = {}, maxDpr = 2 } = {}) => {
    const el = h('canvas', 'k-canvas');
    stage.appendChild(el); live.canvases++;
    const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default' };
    let gl = null;
    try { gl = el.getContext('webgl2', attrs) || el.getContext('webgl', attrs); } catch { gl = null; }
    const values = { ...uniforms };
    const sh = { el, ok: false, set(n, v) { values[n] = v; }, texture() {}, draw() {} };
    undo.push(() => { el.remove(); live.canvases--; });
    if (!gl) { stage.dataset.nogl = '1'; return sh; }
    live.gl++; scope.gl = true;
    const two = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const compile = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      made.push(s);
      return s;
    };
    let prog = null, buf = null, linked = false;
    const texs = [], made = [];
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, GLSL + frag));
      gl.bindAttribLocation(prog, 0, 'p');
      gl.linkProgram(prog);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      sh.ok = true;
      // The driver builds the program in the background. Asking whether it worked makes the page wait for it,
      // so that is asked only once it says it is done (or straight away where a browser cannot say).
      const par = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now();
      const finish = () => {
        linked = true;
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
          sh.ok = false;
          console.error('section visual: link: ' + gl.getProgramInfoLog(prog) + made.map((m) => gl.getShaderInfoLog(m)).join(' '));
        } else gl.useProgram(prog);
      };
      const look = () => {
        if (dead) return;
        if (par && !gl.isContextLost() && performance.now() - t0 < 8000 && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) { setTimeout(look, 16); return; }
        finish(); pending--; scope.invalidate();
      };
      pending++;
      setTimeout(look, par ? 0 : 60);
    } catch (e) { console.error('section visual: ' + (e.message || e)); }
    const locs = new Map();
    const loc = (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(prog, n)); return locs.get(n); };
    // An image as a texture; also sets <name>Size (vec2, its pixel size).
    sh.texture = (name, img) => {
      if (!sh.ok || !img) return;
      const unit = texs.length;
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (two) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      texs.push(tex);
      values[name] = { unit };
      values[name + 'Size'] = [img.naturalWidth || img.width, img.naturalHeight || img.height];
    };
    sh.draw = (t = 0) => {
      if (!sh.ok || !linked || gl.isContextLost()) return;
      gl.viewport(0, 0, el.width, el.height);
      values.uRes = [el.width, el.height]; values.uTime = t; values.uMix = scope.mix; values.uSplit = scope.split ? 1 : 0;
      for (const n in values) {
        const v = values[n], l = loc(n);
        if (l === null) continue;
        if (typeof v === 'number') gl.uniform1f(l, v);
        else if (typeof v === 'boolean') gl.uniform1f(l, v ? 1 : 0);
        else if (v && typeof v.unit === 'number') gl.uniform1i(l, v.unit);
        else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
        else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
        else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const fit = (w, hh) => {
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(hh * dpr));
      if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
    };
    fit(scope.w, scope.h);
    fitters.push(fit);
    // iOS drops WebGL contexts in the background; when one comes back the frame mounts the demo again.
    scope.on(el, 'webglcontextlost', (e) => e.preventDefault());
    scope.on(el, 'webglcontextrestored', () => { if (scope.onContextRestored) scope.onContextRestored(); });
    undo.push(() => {
      for (const t of texs) gl.deleteTexture(t);
      if (buf) gl.deleteBuffer(buf);
      if (prog) gl.deleteProgram(prog);
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();   // free the context now, not at garbage collection
      el.width = el.height = 1;
      live.gl--;
    });
    return sh;
  };

  // A small three.js stage (three is vendored; the import map names it "three"). Resolves to null when
  // WebGL is missing or the visitor has already moved on.
  //   const s3 = await ctx.three({ fov: 35 });  s3.scene.add(mesh);  ctx.loop(() => s3.render());
  scope.three = async ({ fov = 35, near = 0.1, far = 100, maxDpr = 2, alpha = true, antialias = true } = {}) => {
    pending++;
    let THREE = null, renderer = null;
    try {
      THREE = await import('three');
      if (!dead) renderer = new THREE.WebGLRenderer({ antialias, alpha, powerPreference: 'default' });
    } catch { renderer = null; }
    pending--;
    if (!renderer || dead) { if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } else if (!dead) stage.dataset.nogl = '1'; return null; }
    renderer.debug.checkShaderErrors = false;            // asking for the log makes the page wait for every shader
    live.gl++; live.canvases++; scope.gl = true;
    const el = renderer.domElement;
    el.className = 'k-canvas';
    stage.appendChild(el);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, Math.max(0.01, scope.w / Math.max(1, scope.h)), near, far);
    const fit = (w, hh) => {
      renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
      renderer.setSize(Math.max(1, w), Math.max(1, hh), false);
      camera.aspect = Math.max(0.01, w / Math.max(1, hh));
      camera.updateProjectionMatrix();
    };
    fit(scope.w, scope.h);
    fitters.push(fit);
    scope.on(el, 'webglcontextrestored', () => { if (scope.onContextRestored) scope.onContextRestored(); });
    undo.push(() => {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        for (const m of [].concat(o.material || [])) {
          for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose();
          m.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      el.remove();
      live.gl--; live.canvases--;
    });
    // Draws each visible side: one view on a phone, Original | Perfect side by side on a wide stage, and a
    // soft wipe between the two while the switch is being flipped. draw(i, aspect) sets the scene (and the
    // camera) up for side i (0 original, 1 perfect); the helper renders it into its box.
    // The first picture waits for its shaders, built in the background: until then the page stays free to move.
    let warm = 0;                                          // 0 not asked, 1 building, 2 ready
    const ready = () => {
      if (warm === 2) return true;
      if (warm === 1) return false;
      warm = 1; pending++;
      const mats = [...renderer.compile(scene, camera)], t0 = performance.now();
      const look = () => {
        if (dead) return;
        const done = performance.now() - t0 > 8000 || mats.every((m) => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); });
        if (!done) { setTimeout(look, 16); return; }
        warm = 2; pending--; scope.invalidate();
      };
      setTimeout(look, 0);
      return false;
    };
    const sides = (draw) => {
      if (warm !== 2) { draw(scope.split || scope.mix <= 0.5 ? 0 : 1, scope.w / scope.h); if (!ready()) return; }
      const w = scope.w, hh = scope.h, m = scope.mix;
      const one = (i, vx, vw, sx, sw) => {
        renderer.setViewport(vx, 0, vw, hh); renderer.setScissor(sx, 0, sw, hh);
        camera.aspect = vw / hh; draw(i, vw / hh); camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      };
      renderer.setScissorTest(true);
      if (scope.split) { one(0, 0, w / 2, 0, w / 2); one(1, w / 2, w / 2, w / 2, w / 2); }
      else if (m <= 0.001 || m >= 0.999) one(m > 0.5 ? 1 : 0, 0, w, 0, w);
      else { one(0, 0, w, w * m, w * (1 - m)); one(1, 0, w, 0, w * m); }
      renderer.setScissorTest(false);
    };
    return { THREE, renderer, scene, camera, el, render: () => { if (ready()) renderer.render(scene, camera); }, sides };
  };

  // The real anatomical model in a ctx.three stage, lit like the body page. Resolves to null if it cannot load.
  //   const body = await ctx.body(s3, { show: ['eyes', 'brain.cortex'], ghost: ['skin'] });
  // show: solid pieces, ghost: see-through shells that glow at their outline. Each is a list of names
  // ('eyes' = every piece of it, 'eyes.iris' = one), or { name: { color, rough, coat, opacity, gain, keep(x,y,z),
  // move(p), floor } }. Returns { group, mesh: { 'eyes.iris': Mesh }, box(name), data: { name: { pos, idx, ao } } }.
  // Metres: y up, feet at 0, z to the front, +x = the body's left. lights: false = only the meshes.
  scope.body = async (s3, { show = [], ghost = [], lights = true } = {}) => {
    const { THREE, scene, camera, renderer } = s3;
    const norm = (l) => (Array.isArray(l) ? Object.fromEntries(l.map((k) => [k, {}])) : l);
    const S = norm(show), G = norm(ghost), want = [...Object.keys(S), ...Object.keys(G)];
    pending++;
    let ok = false, Room = null;
    try {
      ok = !want.length || await loadBodyParts(THREE, want, () => dead);
      if (lights) ({ RoomEnvironment: Room } = await import('../vendor/RoomEnvironment.js'));
    } catch (e) { ok = false; if (!dead) console.error('section visual: ' + (e.message || e)); }
    pending--;
    if (!ok && !dead) stage.dataset.nogl = '1';          // a note instead of an empty stage
    if (!ok || dead) return null;
    // The heavy steps come one per frame, so the page can paint and answer a tap between them.
    pending++;
    const alive = async () => { await breathe(); if (dead) pending--; return !dead; };
    if (lights) {
      if (!await alive()) return null;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
      const pm = new THREE.PMREMGenerator(renderer), room = new Room();
      const warmed = await warmEnvironment(THREE, renderer, pm, room, () => dead);
      if (dead) { warmed(); pm.dispose(); pending--; return null; }
      const rt = pm.fromScene(room, 0.04);
      scene.environment = rt.texture; scene.environmentIntensity = 0.5;
      room.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      pm.dispose(); warmed();
      undo.push(() => rt.dispose());
      scene.add(camera);
      for (const [c, p, x, y, z] of [[0xfff4e6, 1.85, -0.75, 0.95, 1.1], [0xcfe0ff, 0.45, 1, 0.1, 0.8], [0xdfe8ff, 1.4, 0.25, 0.7, -1.6]]) {
        const l = new THREE.DirectionalLight(c, p);
        l.position.set(x, y, z); l.target.position.set(0, 0, -1); camera.add(l); camera.add(l.target);
      }
    }
    const group = new THREE.Group(), mesh = {}, data = {};
    const look = (k) => BODY_LOOK[k] || BODY_LOOK[k.split('.')[0]] || [0xe2d6bd, 0.6, 0];
    for (const [set, solid] of [[S, true], [G, false]]) for (const [name, o] of Object.entries(set)) for (const k of bodyKeys([name])) {
      if (!await alive()) return null;
      data[k] = bodyCache.get(k);
      const geo = bodyGeometry(THREE, data[k], o), [color, rough, coat, op] = look(k);
      const mat = solid
        ? new THREE.MeshPhysicalMaterial({ color: o.color ?? color, roughness: o.rough ?? rough, clearcoat: o.coat ?? coat, clearcoatRoughness: 0.35, vertexColors: true, transparent: (o.opacity ?? op) != null, opacity: o.opacity ?? op ?? 1, depthWrite: (o.opacity ?? op) == null })
        : new THREE.ShaderMaterial({
          transparent: true, depthWrite: false,
          uniforms: { uColor: { value: new THREE.Color(o.color ?? 0xc2cde2) }, uGain: { value: o.gain ?? 0.74 }, uBase: { value: o.base ?? 0.06 }, uPower: { value: o.power ?? 1.9 } },
          vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
          fragmentShader: 'uniform vec3 uColor; uniform float uGain, uBase, uPower; varying vec3 vN; varying vec3 vV; void main() { vec3 n = normalize(vN), v = normalize(vV); float rim = pow(1.0 - abs(dot(n, v)), uPower); float sp = pow(max(dot(n, normalize(normalize(vec3(-0.45, 0.65, 0.6)) + v)), 0.0), 48.0) * 0.4 * uGain; gl_FragColor = vec4(uColor * (0.84 + 0.16 * n.y) + sp, clamp(uBase + uGain * rim + sp, 0.0, 1.0)); }',
        });
      const me = new THREE.Mesh(geo, mat);
      if (!solid) me.renderOrder = 900;
      mesh[k] = me; group.add(me);
    }
    pending--;
    scene.add(group);
    const box = (name) => { const b = new THREE.Box3(); for (const k in mesh) if (k === name || k.startsWith(name + '.')) { mesh[k].geometry.computeBoundingBox(); b.union(mesh[k].geometry.boundingBox); } return b; };
    return { group, mesh, data, box };
  };

  // Camera keyframes in story seconds. They glide through the keys; two equal keys in a row hold still.
  // 2D: { at, x, y, zoom } where (x, y) is the point to centre, as a share of the view (0.5, 0.5 = the middle).
  //   const cam = ctx.cam2d([...]);  g.save(); cam.apply(g, view, st.t); ...draw in 0..view.w, 0..view.h...; g.restore();
  scope.cam2d = (keys) => {
    const f = keyed(keys.map((k) => ({ at: k.at, v: [k.x ?? 0.5, k.y ?? 0.5, Math.log(k.zoom ?? 1)] }))), v = [];
    const at = (t) => { f(t, v); return { x: v[0], y: v[1], zoom: Math.exp(v[2]) }; };
    return {
      at,
      apply(g, view, t) { const c = at(t); g.translate(view.w / 2, view.h / 2); g.scale(c.zoom, c.zoom); g.translate(-c.x * view.w, -c.y * view.h); return c; },
      point(view, t, px, py) { const c = at(t); return [view.w / 2 + (px - c.x * view.w) * c.zoom, view.h / 2 + (py - c.y * view.h) * c.zoom]; },
    };
  };
  // 3D: { at, pos: [x,y,z], look: [x,y,z], fov }. Frame each key for a square view: a narrower view (a phone)
  // widens the lens so nothing at the sides is lost. The same hands as on the body: left drag or one finger turns
  // the view, right drag (middle, Shift or Ctrl) or two fingers move it, wheel or pinch zooms towards the pointer.
  // It stays where he leaves it, added to the story's own camera; a double click or tap, or Replay, brings it back.
  // All cameras of a screen share one set of hands. A view that does not hold up all round passes its own limit,
  // in radians: { yaw } to each side of the story or [from, to], { pitch } up and down from it, { low, high } the steepest ever.
  //   const cam = ctx.cam3(s3.camera, [...]);  cam.apply(st.t, aspect);
  const STEEP = 85 * Math.PI / 180;
  let shared = null;
  const hands = () => {
    if (shared) return shared;
    // yaw, pitch: the turn. m: how far the middle of the view is moved, in the world, in half heights of the
    // picture. zoom: how far off (1 = as the story says). cam: the camera that drew last, whose limits count.
    const o = shared = { yaw: 0, pitch: 0, m: [0, 0, 0], zoom: 1, held: false, cam: null, get x() { return along(0); }, get y() { return -along(1); } };
    const along = (k) => (o.cam ? -(o.m[0] * o.cam.ax[k][0] + o.m[1] * o.cam.ax[k][1] + o.m[2] * o.cam.ax[k][2]) : 0);
    const pts = new Map();
    let mode = null, last = null, tap = null, still = null, back = null;
    const spot = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height || 1 }; };
    const grip = () => { const p = [...pts.values()]; return p.length < 2 ? p[0] : { ...p[0], x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.max(12, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) }; };
    const halt = () => { if (back) { const b = back; back = null; b.stop(); } };
    const slide = (dx, dy) => {
      if (!o.cam) return;
      const [r, u] = o.cam.ax, n = [0, 1, 2].map((c) => o.m[c] - dx * r[c] + dy * u[c]), l = Math.hypot(...n), k = l > 1.5 ? 1.5 / l : 1;
      for (let c = 0; c < 3; c++) o.m[c] = n[c] * k;
    };
    const turnBy = (dx, dy) => {
      const c = o.cam;
      o.yaw = c ? c.side(c.side(o.yaw) - dx) : o.yaw - dx;
      o.pitch = c ? c.tip(c.tip(o.pitch) + dy) : o.pitch + dy;
    };
    const zoomBy = (f, p) => {                           // the spot under the pointer stays where it is, in either half
      const z = clamp(o.zoom * f, 0.35, 1.5), w = scope.split ? p.w / 2 : p.w;
      const mx = ((p.x % w) - w / 2) * 2 / p.h, my = (p.y - p.h / 2) * 2 / p.h;
      slide(-mx * (o.zoom - z), -my * (o.zoom - z));
      o.zoom = z;
    };
    o.reset = (soft = false) => {
      halt();
      const zero = () => { o.yaw = o.pitch = 0; o.m.fill(0); o.zoom = 1; scope.invalidate(); };
      if (!soft || reducedMotion) { zero(); return; }
      const free = !o.cam || o.cam.lim.right - o.cam.lim.left > 99;
      const from = { yaw: free ? Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw)) : o.cam.side(o.yaw), pitch: o.cam ? o.cam.tip(o.pitch) : o.pitch, m: [...o.m], zoom: o.zoom }, t0 = performance.now();
      back = scope.loop(() => {
        const k = Math.min(1, (performance.now() - t0) / 400), e = 1 - ease.inOut(k);
        o.yaw = from.yaw * e; o.pitch = from.pitch * e; o.zoom = Math.exp(Math.log(from.zoom) * e);
        for (let c = 0; c < 3; c++) o.m[c] = from.m[c] * e;
        scope.invalidate();
        if (k >= 1) { halt(); zero(); }
      }, { still: false });
    };
    scope.on(stage, 'pointerdown', (e) => {
      halt();
      if (e.isPrimary) pts.clear();
      pts.set(e.pointerId, spot(e));
      if (pts.size > 2) return;
      still = pts.size === 1 && e.button === 0 ? spot(e) : null;
      mode = pts.size === 2 ? 'pinch' : e.pointerType === 'mouse' && (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey) ? 'move' : 'turn';
      last = grip(); o.held = true;
      try { stage.setPointerCapture(e.pointerId); } catch { /* an old browser: the drag still works inside the element */ }
      e.preventDefault();
      scope.invalidate();
    });
    scope.on(stage, 'pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, spot(e));
      const p = grip();
      if (still && Math.hypot(p.x - still.x, p.y - still.y) > 8) still = null;
      if (mode === 'turn') turnBy((p.x - last.x) * 0.008, (p.y - last.y) * 0.006);
      else { slide((p.x - last.x) * 2 / p.h * o.zoom, (p.y - last.y) * 2 / p.h * o.zoom); if (mode === 'pinch' && pts.size === 2) zoomBy(last.d / p.d, p); }
      last = p;
      scope.invalidate();
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return;
      last = grip();
      if (pts.size === 1) mode = 'turn';
      else if (!pts.size) {
        o.held = false;
        const p = e.type === 'pointerup' && still ? { ...still, at: e.timeStamp } : null;
        if (p && tap && p.at - tap.at < 400 && Math.hypot(p.x - tap.x, p.y - tap.y) < 30) { tap = null; o.reset(true); }
        else tap = p;
      }
      scope.invalidate();
    };
    scope.on(stage, 'pointerup', up);
    scope.on(stage, 'pointercancel', up);
    scope.on(stage, 'wheel', (e) => {
      e.preventDefault();
      halt();
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
      zoomBy(Math.exp(clamp(px * (e.ctrlKey && Math.abs(px) < 50 ? 0.01 : 0.0018), -0.6, 0.6)), spot(e));
      scope.invalidate();
    }, { passive: false });
    scope.on(stage, 'contextmenu', (e) => e.preventDefault());
    scope.on(stage, 'mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    window.__cam3 = o;                                   // for headless tests
    undo.push(() => { if (window.__cam3 === o) window.__cam3 = null; });
    return o;
  };
  // A camera that does not listen itself (turn: false) stands still, unless its screen copies another camera's
  // turn into it: then it moves and zooms along with that one too.
  const ZERO = [0, 0, 0];
  const linked = () => {
    const own = { yaw: 0, pitch: 0 };
    let on = false;
    return {
      get yaw() { return own.yaw; }, set yaw(a) { own.yaw = a; on = true; },
      get pitch() { return own.pitch; }, set pitch(a) { own.pitch = a; on = true; },
      get on() { return on; }, get m() { return on && shared ? shared.m : ZERO; }, get zoom() { return on && shared ? shared.zoom : 1; },
    };
  };
  scope.cam3 = (camera, keys, { turn = true, yaw = Infinity, pitch = Infinity, low = -STEEP, high = STEEP } = {}) => {
    const f = keyed(keys.map((k) => ({ at: k.at, v: [...k.pos, ...k.look, Math.log(k.fov ?? camera.fov)] }))), v = [];
    const o = turn ? hands() : linked();
    let base = 0;
    const [left, right] = Array.isArray(yaw) ? yaw : [-yaw, yaw];
    const me = {
      lim: { left, right, pitch, low, high }, ax: [[1, 0, 0], [0, 1, 0]],
      // the part of a turn up or down this camera takes: never past its limits, never less than the story itself asks
      side: (a) => clamp(a, left, right),
      tip: (a) => clamp(clamp(a, -pitch, pitch), Math.min(0, low - base), Math.max(0, high - base)),
    };
    return {
      turn: o,
      apply(t, aspect = camera.aspect) {
        f(t, v);
        const dx = v[0] - v[3], dy = v[1] - v[4], dz = v[2] - v[5], r = Math.hypot(dx, dy, dz) || 1e-6;
        base = Math.asin(clamp(dy / r, -1, 1));
        const th = Math.atan2(dx, dz) + me.side(o.yaw), ph = clamp(base + me.tip(o.pitch), -1.55, 1.55), d = r * o.zoom;
        const tan = Math.tan(Math.exp(v[6]) * Math.PI / 360) * Math.max(1, 1 / aspect), k = r * tan;
        const x = v[3] + o.m[0] * k, y = v[4] + o.m[1] * k, z = v[5] + o.m[2] * k;
        const st = Math.sin(th), ct = Math.cos(th), sp = Math.sin(ph), cp = Math.cos(ph);
        me.ax[0][0] = ct; me.ax[0][1] = 0; me.ax[0][2] = -st;
        me.ax[1][0] = -st * sp; me.ax[1][1] = cp; me.ax[1][2] = -ct * sp;
        if (turn || o.on) shared && (shared.cam = me);
        camera.position.set(x + d * st * cp, y + d * sp, z + d * ct * cp);
        camera.fov = Math.atan(tan) * 360 / Math.PI;
        camera.aspect = aspect;
        camera.lookAt(x, y, z);
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      },
    };
  };

  /* -- the story: one clock for both sides, with its beats in the control row (docs/story-plan.md) -- */
  // Call it BEFORE ctx.canvas2d / ctx.loop, so a frame draws the moment the clock has just reached.
  // Draw as a pure function of st.t: then pausing, seeking and the stills are exact.
  scope.story = (beats, { hold = 1.2, still = 0, veil = true } = {}) => {
    const starts = []; let total = 0;
    for (const b of beats) { starts.push(total); total += b.s; }
    const MAX = total - 1e-4;
    let c = reducedMotion ? clamp(still, 0, MAX) : 0;      // the clock: 0 .. total + hold (st.t stops at total)
    let on = !reducedMotion, wait = 0, looped = false;
    const el = h('div', 'k-story'), btn = h('button', 'k-play'), row = h('div', 'k-beats'), dim = h('i', 'k-veil');
    btn.type = 'button';
    el.append(btn, row);
    const segs = beats.map((b, i) => {
      const s = h('button', 'k-beat' + (b.turn ? ' turn' : ''));
      s.type = 'button'; s.style.flexGrow = Math.max(2.2, b.s);
      const bar = h('i', 'k-beat-bar'), fill = h('i', 'k-beat-fill');
      bar.append(fill); s.append(bar, h('span', 'k-beat-name', b.label));
      s.addEventListener('click', () => { st.seek(i); });
      row.append(s);
      return { el: s, fill };
    });
    const st = {
      beats, total, starts, still, seed: 0,
      get t() { return Math.min(c, total); },
      get beat() { let i = beats.length - 1; while (i > 0 && c < starts[i]) i--; return i; },
      get k() { const i = st.beat; return clamp((c - starts[i]) / beats[i].s); },
      get playing() { return on; },
      at: (i, e = ease.inOut) => e(clamp((c - starts[i]) / beats[i].s)),
      span: (a, b, e = ease.inOut) => e(clamp((Math.min(c, total) - a) / Math.max(1e-6, b - a))),
      seek(i) { i = clamp(i | 0, 0, beats.length - 1); st.go(starts[i] + (reducedMotion && !on ? 0.6 * beats[i].s : 0)); },
      go(t) { c = clamp(t, 0, total); wait = 0; looped = false; paint(); scope.invalidate(); },
      pause() { on = false; paint(); scope.invalidate(); },
      play() { on = true; wait = 0; if (c >= total) { c = 0; st.seed++; if (shared) shared.reset(); } paint(); scope.invalidate(); kick(); },   // Replay also brings the view back
      hold(sec) { wait = Math.max(wait, sec); },
    };
    let shown = null;
    const paint = () => {
      if (shown !== on) { shown = on; btn.innerHTML = on ? ICONS.pause : ICONS.play; btn.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
      const now = st.beat;
      segs.forEach((s, i) => {
        s.fill.style.transform = `scaleX(${clamp((c - starts[i]) / beats[i].s).toFixed(4)})`;
        if (s.now !== (i === now)) { s.now = i === now; if (s.now) s.el.setAttribute('aria-current', 'true'); else s.el.removeAttribute('aria-current'); }
      });
      el.style.setProperty('--all', clamp(c / total).toFixed(4));
      // the loop's seam: the picture dips to the stage colour and comes back, so nothing jumps
      const v = !veil || !on ? 0 : Math.max(smooth(total + hold - 0.4, total + hold, c), looped ? 1 - smooth(0, 0.45, c) : 0);
      if (dim.v !== v) { dim.v = v; dim.style.opacity = v; }
    };
    btn.addEventListener('click', () => (on ? st.pause() : st.play()));
    controls.prepend(el);
    stage.appendChild(dim);
    scope.loop((t, dt) => {
      if (!on || !(scope.settled || reducedMotion)) return;
      if (wait > 0) { wait -= dt; return; }
      c += dt;
      if (c >= total + hold) { c = 0; st.seed++; looped = true; }
      paint();
      if (reducedMotion) scope.invalidate();
    }, { still: false, gate: () => on });
    paint();
    undo.push(() => { el.remove(); dim.remove(); });
    scope.storyState = st;
    return st;
  };
  // The one experiment button, at the right of the control row. Returns { el, set(label), enabled(bool) }.
  scope.action = ({ label, onPress }) => {
    const b = h('button', 'k-action', label);
    b.type = 'button';
    scope.on(b, 'click', () => { if (onPress) onPress(); scope.invalidate(); });
    controls.append(b);
    undo.push(() => b.remove());
    return { el: b, set(s) { b.textContent = s; }, enabled(v) { b.disabled = !v; } };
  };

  /* -- controls: they go into the frame's control area and redraw the demo when used -- */
  const control = (make) => (o) => {
    const user = o.onInput || o.onChange;
    const wrap = (v) => { if (user) user(v); scope.invalidate(); };
    const c = make(o.parent || controls, { ...o, onInput: wrap, onChange: wrap });
    undo.push(() => c.destroy());
    return c;
  };
  scope.slider = control(slider);      // { label, min, max, step, value, ends: ['Near', 'Far'], ticks: [{ at, label }], onInput(v) }
  scope.stepper = control(segmented);  // { label, options: ['A', 'B'], value: 0, onChange(i) }
  scope.toggle = control(toggle);      // { label, value: false, onChange(on) }

  // A colour key in a corner of the stage: ctx.legend([{ color: '#78e8ff', label: 'Fresh air' }]).
  // Returns { set(items) }. Labels are 1-3 words. It sits top left (one view) or on the middle line
  // (both sides at once); { at: 'bottom' } keeps it at the bottom in both.
  scope.legend = (items, { at = 'corner' } = {}) => {
    const el = h('ul', 'k-legend k-legend-' + at);
    const set = (list) => {
      el.replaceChildren(...list.map((it) => {
        const li = h('li', '', it.label);
        const dot = h('i');
        dot.style.background = it.color;
        li.prepend(dot);
        return li;
      }));
    };
    set(items);
    stage.appendChild(el);
    undo.push(() => el.remove());
    return { el, set };
  };
  // A small tag in a corner of the stage (for example "Slow motion"). Returns { set(text) }; '' hides it.
  scope.tag = (text, { at = 'top' } = {}) => {
    const el = h('p', 'k-tag k-tag-' + at, text);
    el.hidden = !text;
    stage.appendChild(el);
    undo.push(() => el.remove());
    return { el, set(s) { el.textContent = s; el.hidden = !s; } };
  };

  /* -- called by the frame -- */
  scope.fit = (w, hh) => {
    if (dead || w < 1 || hh < 1) return;
    scope.w = w; scope.h = hh;
    for (const f of fitters) f(w, hh);
    scope.invalidate();
  };
  scope.dispose = () => {
    if (dead) return;
    dead = true;
    for (const l of mine) loops.delete(l);
    mine.clear();
    while (undo.length) { try { undo.pop()(); } catch (e) { console.error(e); } }
    live.scopes--;
  };
  return scope;
}
