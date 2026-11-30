// The Perfect Human: the shared kit every section's visuals are built from, so 13 sections look and
// behave like one site. Contract and examples: docs/sections-plan.md.
//
// 2026-11-30, Tim: "very realistic and detailed visuals showing the changes this perfect human has
// rather than the original human ... animations, demonstrations, interactable things".
//
// A demo never creates its own animation loop, canvas, WebGL context or event listener. It asks the
// scope the frame hands it (ctx.loop, ctx.canvas2d, ctx.shader, ctx.three, ctx.on, ctx.slider ...), and
// the frame disposes the scope when the visitor moves on. That is what keeps 45 demos from leaking.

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

const wants = (l) => !l.paused && (!l.still || l.dirty > 0);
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
    if (l.still) l.dirty--; else l.time += dt;
    try { l.fn(l.time, l.still ? 0 : dt); } catch (e) { console.error('section visual failed', e); loops.delete(l); }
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
  scope.loop = (fn, { still = reducedMotion, stillAt = 0 } = {}) => {
    const l = { fn, time: stillAt, still, dirty: STILL_FRAMES, paused: false, frames: 0 };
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
  scope.canvas2d = (draw, { maxDpr = 3, stillAt = 0, still } = {}) => {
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
    }, still == null ? { stillAt } : { stillAt, still });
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
    live.gl++;
    const two = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const compile = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    let prog = null, buf = null;
    const texs = [];
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, GLSL + frag));
      gl.bindAttribLocation(prog, 0, 'p');
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      sh.ok = true;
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
      if (!sh.ok || gl.isContextLost()) return;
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
    live.gl++; live.canvases++;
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
    return { THREE, renderer, scene, camera, el, render: () => renderer.render(scene, camera) };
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
