// Eyes: the four changes told on real photos (a fragment shader per story).
// Photos, licences and the science behind each picture: docs/visual-sources.md.
// Part of sections/eyes.js. Numbers in here drive the pictures and are never printed.

const Q = new URL(import.meta.url).search;
const { makeGlobe, lightCone } = await import('./globe.js' + Q);

// eased keyframes: [[at, v...], ...] -> values at t
const track = (kit, keys, t) => {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], x = kit.clamp((t - a[0]) / (b[0] - a[0])), k = x * x * x * (x * (6 * x - 15) + 10);
  return a.slice(1).map((v, j) => kit.lerp(v, b[j + 1], k));
};

/* ---------- sharper sight: a denser mosaic of receptors ---------- */
const ACUITY = `
uniform sampler2D uPhoto; uniform vec2 uPhotoSize; uniform sampler2D uHare; uniform vec2 uHareSize;
uniform float uZoom, uPush; uniform vec2 uCenter;
const vec2 AT = vec2(0.40, 0.835);        // where in the field the animal sits
const float K = 0.115;                    // field pixels per animal-photo pixel
vec3 world(vec2 ip) {
  vec3 far = texture2D(uPhoto, ip / uPhotoSize).rgb;
  vec2 h = ((ip - AT * uPhotoSize) / K + vec2(0.64, 0.5) * uHareSize) / uHareSize;
  float grow = smoothstep(3.5, 8.5, uZoom);
  vec2 d = (h - vec2(0.64, 0.5)) / mix(vec2(0.34, 0.2), vec2(1.15, 1.05), grow);
  vec2 e = smoothstep(vec2(0.0), vec2(0.22), h) * smoothstep(vec2(1.0), vec2(0.8, 0.78), h);
  float m = (1.0 - smoothstep(0.45, 1.0, length(d))) * e.x * e.y;
  vec3 near = texture2D(uHare, clamp(h, 0.0, 1.0)).rgb;
  return mix(far, mix(near * vec3(0.66, 0.72, 0.6), near, grow), m);
}
vec3 seen(vec2 ip, float cell, float scr) {
  vec2 q = ip / cell, a = vec2(1.0, 1.7320508), h = a * 0.5;
  vec2 g1 = mod(q, a) - h, g2 = mod(q - h, a) - h;
  vec2 gv = dot(g1, g1) < dot(g2, g2) ? g1 : g2;
  vec2 c = (q - gv) * cell;                                   // the middle of this receptor
  vec3 col = world(c);                                        // a receptor reports the light that falls on it: one value
  for (int i = 0; i < 6; i++) { float an = float(i) * 1.0471976; col += world(c + vec2(cos(an), sin(an)) * cell * 0.34); }
  col /= 7.0;
  float edge = 0.5 - max(abs(gv.x), dot(abs(gv), normalize(a)));
  float show = smoothstep(9.0, 26.0, cell * scr);             // the mosaic shows once a receptor is big on screen
  float dome = 1.0 - dot(gv, gv) * 1.5 + 0.34 * dot(gv, normalize(vec2(-0.6, -0.8)));
  float spec = exp(-dot(gv - vec2(-0.13, -0.17), gv - vec2(-0.13, -0.17)) * 90.0);
  vec3 lit = (col * dome + spec * 0.13) * smoothstep(0.0, 0.09, edge);
  return mix(col, mix(col * 0.3, lit, smoothstep(-0.02, 0.05, edge)), show);
}
void main() {
  vec2 view = kView(), uv = kUv();
  float s = max(view.x / uPhotoSize.x, view.y / uPhotoSize.y) * uZoom;
  vec2 shown = view / (uPhotoSize * s);
  vec2 ip = (clamp(uCenter - shown * 0.5, vec2(0.0), 1.0 - shown) + uv * shown) * uPhotoSize;
  float cell = 2.1;
  vec3 col = mix(seen(ip, cell, s), seen(ip, cell / 2.5, s), kSide());
  vec2 q = uv - 0.5; col *= 1.0 - 0.5 * dot(q, q);
  gl_FragColor = vec4(col, 1.0);
}`;

export async function acuity(ctx) {
  const st = ctx.story([{ label: 'Field', s: 3 }, { label: 'Dive', s: 4, turn: true }, { label: 'Cells', s: 3.4 }, { label: 'Seen', s: 3 }], { hold: 1, still: 7.4 });
  const sh = ctx.shader({ frag: ACUITY, uniforms: { uZoom: 2, uPush: 0, uCenter: [0.4, 0.7] } });
  const [far, hare] = await Promise.all([ctx.image('eyes/vista.jpg'), ctx.image('eyes/hare.jpg')]);
  if (ctx.dead) return null;
  sh.texture('uPhoto', far); sh.texture('uHare', hare);
  ctx.loop(() => {
    const [lz, x, y] = track(ctx.kit, [[-1, 0.0, 0.42, 0.5], [2, 0.4, 0.41, 0.6], [6.4, 2.4, 0.405, 0.835], [7.6, 2.4, 0.405, 0.835], [9.2, 3.2, 0.39, 0.83], [9.8, 3.2, 0.39, 0.83], [12, 2.16, 0.4, 0.835]], st.t), aim = ctx.kit.smooth(0.4, 1.5, lz);
    sh.set('uZoom', Math.exp(lz)); sh.set('uCenter', [ctx.kit.lerp(x, st.t > 7.5 ? x : 0.4, aim), ctx.kit.lerp(y, st.t > 7.5 ? y : 0.835, aim)]); sh.draw(st.t);
  });
  return null;
}

/* ---------- a fourth (UV) cone, and polarization ---------- */
const UV = `
uniform sampler2D uA; uniform vec2 uASize; uniform sampler2D uB; uniform vec2 uBSize; uniform float uPond, uSpread, uZoom, uClear;
vec3 flower(vec2 uv, float side) {
  vec2 f = vec2(0.49, 0.42);
  vec2 p = f + (kCover(uv, uASize, f) - f) / uZoom;
  vec3 c = texture2D(uA, p).rgb;
  // Many flowers carry a pattern only UV eyes see: the inner part of each petal soaks UV up, the tips throw it back.
  float petal = smoothstep(0.08, 0.36, min(c.r, c.g) - c.b);
  vec2 d = (p - f) * vec2(uASize.x / uASize.y, 1.0);
  float r = length(d) + 0.022 * sin(atan(d.y, d.x) * 13.0);
  float inner = 1.0 - smoothstep(0.27, 0.36, r);
  vec3 tips = mix(c, kLuma(c) * vec3(1.16, 1.0, 1.42), 0.72);
  vec3 soaked = c * vec3(0.5, 0.14, 0.38) + vec3(0.13, 0.0, 0.22);
  float front = uSpread * 1.25 + 0.03 * kFbm(p * 14.0), on = smoothstep(front, front - 0.14, r) * 0.68 + 0.32;
  float rim = exp(-pow((r - front) * 16.0, 2.0)) * smoothstep(0.0, 0.1, uSpread) * (1.0 - smoothstep(0.75, 1.0, uSpread));
  vec3 o = mix(c, mix(tips, soaked, inner), petal * on) + vec3(0.55, 0.35, 0.95) * rim * (0.3 + petal);
  float lum = kLuma(c);
  vec3 bg = mix(c, c * vec3(0.86, 0.84, 1.12), 0.8 * on);
  return mix(c, mix(bg, o, max(petal, rim)), side);
}
vec3 pond(vec2 uv, float side) {
  // Light thrown off the water's surface is polarized, so an eye that reads polarization can take it away.
  vec2 p = kCover(uv, uBSize, vec2(0.3, 0.62));
  vec2 w = vec2(kFbm(p * vec2(9.0, 26.0) + vec2(uTime * 0.25, uTime * 0.5)), kFbm(p * vec2(11.0, 30.0) - vec2(uTime * 0.2, 0.0))) - 0.5;
  vec3 deep = texture2D(uB, p + w * vec2(0.010, 0.006)).rgb;
  float sky = clamp(0.5 + 0.35 * (1.0 - p.y) + 0.5 * (w.x + w.y), 0.0, 1.0);
  float spark = smoothstep(0.63, 0.82, kFbm(p * vec2(26.0, 80.0) + vec2(-uTime * 0.5, uTime * 1.1)));
  vec3 glare = mix(deep * 0.75, vec3(0.8, 0.9, 0.98), sky * 0.8) + spark * 0.6;
  vec3 clear = clamp((deep - 0.04) * 1.24, 0.0, 1.0); clear = mix(vec3(kLuma(clear)), clear, 1.2);
  float k = smoothstep(uv.x * 0.55 + uv.y * 0.2 + 0.1, uv.x * 0.55 + uv.y * 0.2 - 0.12, uClear * 1.0 - 0.02 + w.x * 0.1);
  return mix(glare, clear, side * (1.0 - k * 0.0) * smoothstep(0.0, 1.0, uClear * 1.6 - uv.x * 0.45 + w.x * 0.3));
}
void main() {
  vec2 uv = kUv(); float side = kSide();
  float n = kFbm(uv * 4.0) * 0.5 + 0.25, m = smoothstep(n - 0.2, n + 0.2, uPond * 1.5 - 0.25);
  vec3 col = m < 0.999 ? flower(uv, side) : vec3(0.0);
  if (m > 0.001) col = mix(col, pond(uv, side), m);
  vec2 q = uv - 0.5; gl_FragColor = vec4(col * (1.0 - 0.45 * dot(q, q)), 1.0);
}`;

// a bee, painted hair by hair: facing left, body length 1, middle at 0,0
function paintBee(g, kit) {
  const r = kit.rng(8), { TAU } = kit;
  const blob = (x, y, rx, ry, rot, stops) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const gr = g.createRadialGradient(-0.25, -0.4, 0.05, 0, 0, 1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
  const leg = (pts, w) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#1c120a'; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); g.strokeStyle = 'rgba(190,130,70,.35)'; g.lineWidth = w * 0.3; g.stroke(); };
  leg([[-0.16, 0.12], [-0.22, 0.24], [-0.16, 0.33]], 0.022); leg([[-0.05, 0.14], [-0.03, 0.29], [0.04, 0.37]], 0.026); leg([[0.06, 0.13], [0.17, 0.27], [0.21, 0.4]], 0.036);
  blob(0.185, 0.335, 0.05, 0.065, -0.3, ['#ffd45c', '#e09a1c', '#8a5208']);                       // a full pollen basket
  g.save(); g.translate(0.24, 0.05); g.rotate(0.24);                                              // abdomen, banded
  g.beginPath(); g.ellipse(0, 0, 0.29, 0.145, 0, 0, TAU); g.save(); g.clip();
  for (let i = 0; i < 6; i++) { const x = -0.28 + i * 0.1; const gr = g.createLinearGradient(0, -0.15, 0, 0.15); gr.addColorStop(0, '#f0b050'); gr.addColorStop(0.35, '#b86e1c'); gr.addColorStop(1, '#3c1c06'); g.fillStyle = gr; g.fillRect(x, -0.2, 0.1, 0.4); const d = g.createLinearGradient(x + 0.03, 0, x + 0.1, 0); d.addColorStop(0, 'rgba(24,12,4,0)'); d.addColorStop(0.4, 'rgba(24,12,4,.95)'); d.addColorStop(1, 'rgba(12,6,2,1)'); g.fillStyle = d; g.fillRect(x + 0.03, -0.2, 0.07, 0.4); }
  const sh = g.createLinearGradient(0, -0.15, 0, 0.15); sh.addColorStop(0, 'rgba(255,240,200,.28)'); sh.addColorStop(0.28, 'rgba(255,240,200,.06)'); sh.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = sh; g.fillRect(-0.3, -0.2, 0.6, 0.4); g.restore();
  for (let i = 0; i < 900; i++) { const a = r() * TAU, k = Math.sqrt(r()), x = Math.cos(a) * 0.29 * k, y = Math.sin(a) * 0.145 * k; g.strokeStyle = 'rgba(255,220,150,' + (0.1 + 0.25 * r()) + ')'; g.lineWidth = 0.0025; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.03, y + 0.006 - 0.02 * r()); g.stroke(); }
  g.restore();
  blob(-0.07, -0.02, 0.175, 0.165, 0, ['#7a4a1c', '#4a2a10', '#1c0e04']);                         // thorax
  for (let i = 0; i < 2600; i++) { const a = r() * TAU, k = Math.sqrt(r()), x = -0.07 + Math.cos(a) * 0.17 * k, y = -0.02 + Math.sin(a) * 0.16 * k, up = 0.5 - y * 2.6; g.strokeStyle = 'hsla(' + (32 + r() * 10) + ',' + (60 + r() * 25) + '%,' + (18 + 46 * Math.max(0, up) * (0.6 + 0.5 * r())) + '%,.75)'; g.lineWidth = 0.0035; const l = 0.02 + 0.03 * r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l + 0.012, y + Math.sin(a) * l); g.stroke(); }
  blob(-0.27, 0.035, 0.085, 0.105, 0.2, ['#5a3a1c', '#2c1a0c', '#0e0703']);                       // head, eye, feelers
  blob(-0.29, 0.015, 0.038, 0.072, 0.25, ['#8a6a58', '#2a1812', '#080403']);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-0.303, -0.015, 0.008, 0.02, 0.3, 0, TAU); g.fill();
  for (let i = 0; i < 420; i++) { const a = r() * TAU, x = -0.255 + Math.cos(a) * 0.07, y = 0.02 + Math.sin(a) * 0.09; g.strokeStyle = 'hsla(36,60%,' + (30 + 30 * r()) + '%,.6)'; g.lineWidth = 0.003; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 0.025, y + Math.sin(a) * 0.025); g.stroke(); }
  leg([[-0.33, -0.02], [-0.39, -0.08], [-0.46, -0.04]], 0.013); leg([[-0.32, 0.0], [-0.36, -0.1], [-0.42, -0.11]], 0.012);
}

export async function uv(ctx) {
  const { lerp, smooth } = ctx.kit;
  const st = ctx.story([{ label: 'Bee', s: 3.6 }, { label: 'UV', s: 4, turn: true }, { label: 'Water', s: 2.8 }, { label: 'Clear', s: 3.6 }], { hold: 0.8, still: 6.6 });
  const sh = ctx.shader({ frag: UV, uniforms: { uPond: 0, uSpread: 0, uZoom: 1, uClear: 0 } });
  const [a, b] = await Promise.all([ctx.image('eyes/flower.jpg'), ctx.image('eyes/shallows.jpg')]);
  if (ctx.dead) return null;
  sh.texture('uA', a); sh.texture('uB', b);
  ctx.loop(() => {
    sh.set('uZoom', lerp(1.02, 1.2, st.span(0, 8.4))); sh.set('uSpread', st.span(3.3, 6.2)); sh.set('uPond', st.span(7.6, 9.8, (x) => x)); sh.set('uClear', st.span(9.8, 12.2)); sh.draw(st.t);
  });
  ctx.canvas2d((g, v) => {
    const t = st.t, out = st.span(7.6, 9); if (out >= 1) return;
    const z = 1 + 0.12 * st.span(0, 8.4), size = Math.min(v.w, v.h) * lerp(0.62, 0.42, st.span(0, 4)) * z;
    const k = st.span(0, 4.4), x = lerp(v.w * 0.98, v.w * 0.62, k) + Math.sin(t * 1.7) * v.w * 0.02 * (1 - k * 0.6), y = lerp(v.h * 0.16, v.h * 0.36, k) + Math.sin(t * 2.9) * v.h * 0.018 * (1 - 0.5 * k) - Math.sin(k * Math.PI) * v.h * 0.06;
    const el = ctx.layer('bee', String(Math.round(Math.min(v.w, v.h))), Math.round(Math.min(v.w, v.h) * 0.9), Math.round(Math.min(v.w, v.h) * 0.9), v.dpr, (lg) => { const w = Math.min(v.w, v.h) * 0.9; lg.translate(w / 2, w / 2); lg.scale(w * 0.9, w * 0.9); paintBee(lg, ctx.kit); });
    g.save(); g.globalAlpha = 1 - out;
    const sg = g.createRadialGradient(x + size * 0.25, y + size * 0.85, 0, x + size * 0.25, y + size * 0.85, size * 0.6); sg.addColorStop(0, 'rgba(40,20,0,' + 0.4 * smooth(0.3, 1, k) + ')'); sg.addColorStop(1, 'rgba(40,20,0,0)'); g.fillStyle = sg; g.fillRect(x - size, y, size * 2, size * 1.6);
    g.translate(x, y); g.rotate(0.12 + 0.07 * Math.sin(t * 2.1) - 0.16 * (1 - k));
    const wing = (rot, l, w, al) => { for (let i = 0; i < 4; i++) { g.save(); g.translate(-0.05 * size, -0.12 * size); g.rotate(rot + (i - 1.5) * 0.16 + 0.1 * Math.sin(t * 37 + i)); const gr = g.createLinearGradient(0, 0, l * size, 0); gr.addColorStop(0, 'rgba(190,160,110,' + al * 0.9 + ')'); gr.addColorStop(0.6, 'rgba(225,230,240,' + al * 0.55 + ')'); gr.addColorStop(1, 'rgba(255,255,255,' + al * 0.5 + ')'); g.fillStyle = gr; g.beginPath(); g.ellipse(l * size * 0.5, 0, l * size * 0.5, w * size, 0, 0, 6.2832); g.fill(); g.restore(); } };
    wing(-0.75, 0.5, 0.08, 0.28);
    const W = size / 0.9; g.drawImage(el, -W / 2, -W / 2, W, W);
    wing(-1.15, 0.62, 0.11, 0.34);
    g.restore();
  });
  return null;
}

/* ---------- night vision ---------- */
const NIGHT = `
uniform sampler2D uPhoto; uniform vec2 uPhotoSize; uniform sampler2D uDeer; uniform vec2 uDeerSize; uniform float uLight, uZoom; uniform vec2 uAt;
vec3 scene(vec2 p) {
  return texture2D(uPhoto, p).rgb;
}
void main() {
  vec2 uv = kUv(), f = uAt;
  vec2 p = f + (kCover(uv, uPhotoSize, f) - f) / uZoom;
  vec2 px = 1.0 / uPhotoSize;
  vec3 c = pow(scene(p), vec3(0.72)) * 1.15, soft = vec3(0.0);
  for (int i = 0; i < 12; i++) { float fi = float(i), an = fi * 2.39996; soft += scene(p + px * vec2(cos(an), sin(an)) * sqrt((fi + 0.5) / 12.0) * 9.0); }
  soft = pow(soft / 12.0, vec3(0.56));
  float L = uLight;
  float grain = kHash(floor(uv * kView() * 0.5) + floor(uTime * 8.0) * 17.3) - 0.5;
  // original: in the dark only the rods work. Color goes, fine detail goes, and little light is caught.
  vec3 o = mix(soft, c, smoothstep(0.1, 0.8, L));
  o = mix(vec3(kLuma(o)) * vec3(0.62, 0.82, 1.15), o, smoothstep(0.2, 0.8, L));
  o = o * mix(0.6, 1.0, pow(L, 0.8)) + grain * 0.09 * (1.0 - L);
  // perfect: a mirror behind a rod-heavy retina gives the light a second pass, and color stays on
  vec3 q = mix(pow(c, vec3(0.7)) * vec3(0.74, 0.92, 1.0) * 0.86, c, L) + grain * 0.018 * (1.0 - L);
  // dusk itself: the last low sun warms the scene for a moment before the light goes
  float warm = L * (1.0 - L) * 4.0;
  vec3 tint = mix(vec3(1.0), vec3(1.25, 0.92, 0.66), warm * 0.7);
  vec3 col = mix(o, q, kSide()) * tint;
  vec2 d = uv - 0.5; col *= 1.0 - 0.6 * dot(d, d);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export async function night(ctx) {
  const { lerp, rng, smooth, TAU } = ctx.kit;
  const st = ctx.story([{ label: 'Dusk', s: 3.6 }, { label: 'Dark', s: 2.6 }, { label: 'Mirror', s: 5, turn: true }, { label: 'Seen', s: 3.4 }], { hold: 0.8, still: 5.2 });
  const sh = ctx.shader({ frag: NIGHT, uniforms: { uLight: 1, uZoom: 1, uAt: [0.34, 0.66] } });
  const img = await ctx.image('eyes/clearing.jpg');
  if (ctx.dead) return null;
  sh.texture('uPhoto', img);
  ctx.loop(() => { sh.set('uLight', 1 - st.span(-0.8, 3.6)); sh.set('uZoom', track(ctx.kit, [[0, 1.02], [6, 1.7], [9, 1.9], [14.6, 2.15]], st.t)[0]); sh.draw(st.t); });

  // inside the retina: rods in rows, drawn from back to front so the far ones are dim and soft
  const rods = (g, w, h, perfect) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1c0e16'); bg.addColorStop(0.6, '#2c1018'); bg.addColorStop(1, '#0c0608'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const r = rng(6), base = h * 0.8, u = Math.max(w, h * 0.9) / 13;
    for (let row = 0; row < 5; row++) {
      const k = row / 4, rw = u * lerp(0.34, 0.8, k), n = Math.ceil(w / rw) + 2, top = lerp(h * 0.3, h * 0.12, k), y1 = lerp(base - h * 0.03, base + h * 0.012, k), off = r() * rw;
      for (let i = -1; i < n; i++) {
        const x = i * rw + off + (r() - 0.5) * rw * 0.1, ww = rw * (0.74 + 0.1 * r()), y0 = top + (r() - 0.5) * h * 0.05, li = lerp(0.28, 1, k) * (0.85 + 0.2 * r());
        const gr = g.createLinearGradient(x, 0, x + ww, 0); const c = (a, b, d) => 'rgb(' + [a, b, d].map((v) => Math.round(v * li)).join(',') + ')';
        gr.addColorStop(0, c(70, 24, 40)); gr.addColorStop(0.3, c(226, 140, 128)); gr.addColorStop(0.55, c(168, 78, 84)); gr.addColorStop(1, c(46, 14, 28));
        g.fillStyle = gr; g.beginPath(); g.roundRect(x, y0, ww, y1 - y0, ww * 0.5); g.fill();
        g.strokeStyle = 'rgba(60,10,26,' + 0.32 * k + ')'; g.lineWidth = Math.max(0.5, h * 0.0016); for (let y = y0 + h * 0.2; y < y1 - ww * 0.4; y += h * 0.0085) { g.beginPath(); g.moveTo(x + 1, y); g.quadraticCurveTo(x + ww / 2, y + ww * 0.09, x + ww - 1, y); g.stroke(); }
        const b = g.createRadialGradient(x + ww * 0.4, y0 + h * 0.1, 0, x + ww / 2, y0 + h * 0.1, ww * 0.75); b.addColorStop(0, c(255, 190, 170)); b.addColorStop(1, 'rgba(120,40,60,0)'); g.fillStyle = b; g.fillRect(x - ww * 0.2, y0, ww * 1.4, h * 0.2);
      }
      g.fillStyle = 'rgba(20,6,14,' + 0.2 * (1 - k) + ')'; g.fillRect(0, 0, w, h);
    }
    if (perfect) {                                // the mirror: stacked shining plates
      const m = g.createLinearGradient(0, base, 0, h); m.addColorStop(0, '#dffff2'); m.addColorStop(0.08, '#4fe0c0'); m.addColorStop(0.3, '#1a8fa0'); m.addColorStop(0.7, '#173f72'); m.addColorStop(1, '#0a1428'); g.fillStyle = m; g.fillRect(0, base, w, h - base);
      for (let i = 0; i < 260; i++) { const x = r() * w, y = base + r() * r() * (h - base), l = w * (0.03 + 0.07 * r()); g.fillStyle = 'hsla(' + (150 + r() * 60) + ',85%,' + (55 + r() * 30) + '%,' + (0.1 + 0.2 * r()) + ')'; g.beginPath(); g.ellipse(x, y, l, h * 0.004, 0, 0, TAU); g.fill(); }
      const gl = g.createLinearGradient(0, base - h * 0.22, 0, base); gl.addColorStop(0, 'rgba(120,255,220,0)'); gl.addColorStop(1, 'rgba(120,255,220,.28)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.fillRect(0, base - h * 0.22, w, h * 0.22); g.globalCompositeOperation = 'source-over';
    } else {                                      // dark pigment: what is missed is swallowed
      const m = g.createLinearGradient(0, base, 0, h); m.addColorStop(0, '#3a1d14'); m.addColorStop(0.25, '#1a0c08'); m.addColorStop(1, '#050303'); g.fillStyle = m; g.fillRect(0, base, w, h - base);
      for (let i = 0; i < 900; i++) { const x = r() * w, y = base + r() * r() * (h - base) - h * 0.01; g.fillStyle = 'rgba(' + (r() < 0.6 ? '10,5,4' : '96,54,34') + ',.5)'; g.beginPath(); g.ellipse(x, y, h * 0.011 * (0.4 + r()), h * 0.006, r() * 3, 0, TAU); g.fill(); }
    }
    const vg = g.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.56); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,2,6,.85)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  };
  const r = rng(21), N = 26, ray = Array.from({ length: N }, (_, i) => ({ x: 0.06 + 0.88 * ((i * 0.618) % 1), t0: 6.3 + r() * 3.1, d: (r() - 0.5) * 0.1, stop: r() < 0.16 ? 0.32 + 0.3 * r() : 0, back: 0.25 + 0.4 * r() }));
  ctx.canvas2d((g, v) => {
    const t = st.t, k = Math.min(st.span(5.6, 7), 1 - st.span(10.4, 11.8)); if (k <= 0.001) return;
    const el = ctx.layer('rods' + v.i, v.w + 'x' + v.h, v.w, v.h, v.dpr, (lg) => rods(lg, v.w, v.h, v.i));
    const cx = v.w / 2, cy = v.h * 0.5, R = Math.hypot(v.w, v.h) * 0.55 * k, z = 1 + 0.12 * (1 - st.span(5.6, 9));
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
    g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy); g.drawImage(el, 0, 0, v.w, v.h);
    g.globalCompositeOperation = 'lighter';
    const base = 0.8, sp = 1.0, X = (x) => x * v.w, Y = (y) => y * v.h;
    const spot = (x, y, rad, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(' + c + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    const streak = (x0, y0, x1, y1, c, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(1, 'rgba(' + c + ',' + a + ')'); g.strokeStyle = gr; g.lineCap = 'round'; g.lineWidth = v.h * 0.016; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.globalAlpha = 1; g.lineWidth = v.h * 0.006; g.stroke(); };
    const caught = (x, y, age, c) => { if (age < 0) return; const a = Math.exp(-age * 1.5) * smooth(0, 0.12, age); spot(x, y, v.h * 0.15, c, 0.26 * a); g.fillStyle = 'rgba(' + c + ',' + 0.5 * a + ')'; g.beginPath(); g.roundRect(x - v.h * 0.02, y - v.h * 0.12, v.h * 0.04, v.h * 0.24, v.h * 0.02); g.fill(); };
    for (const p of ray) {
      const q = t - p.t0; if (q < 0) continue;
      const end = p.stop || base, y = q * sp - 0.1, at = (yy) => X(p.x + p.d * yy);
      if (y < end) { streak(at(y - 0.2), Y(y - 0.2), at(y), Y(y), '255,232,170', 1); spot(at(y), Y(y), v.h * 0.05, '255,226,150', 0.6); } else if (p.stop) caught(at(end), Y(end), (y - end) / sp, '255,200,120');
      else {
        const e = y - base;
        if (v.perfect) {
          const yb = base - e, dst = base - p.back, xb = (yy) => at(base) + X((base - yy) * p.d * 1.6);
          spot(at(base), Y(base), v.h * 0.14, '150,255,225', 0.8 * Math.exp(-e * 6));
          if (yb > dst) { streak(xb(Math.min(base, yb + 0.18)), Y(Math.min(base, yb + 0.18)), xb(yb), Y(yb), '130,255,225', 1); spot(xb(yb), Y(yb), v.h * 0.05, '130,255,220', 0.6); } else caught(xb(dst), Y(dst), (dst - yb) / sp, '110,255,215');
        } else spot(at(base), Y(base + Math.min(0.05, e * 0.3)), v.h * 0.06, '190,110,60', 0.5 * Math.exp(-e * 5));
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.restore();
    if (k < 0.98) { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 18 * (1 - k); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); }
  });
  return null;
}

/* ---------- underwater focus ---------- */
const WATER = `
uniform sampler2D uPhoto; uniform vec2 uPhotoSize; uniform sampler2D uSky; uniform vec2 uSkySize; uniform float uLine, uFocus, uZoom, uFoc;
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide();
  float line = uLine + 0.016 * sin(uv.x * 5.0 * asp + uTime * 1.5) + 0.007 * sin(uv.x * 15.0 * asp - uTime * 2.3);
  vec2 f = vec2(0.5, 0.55);
  float rad = mix(26.0, 26.0 * (1.0 - uFocus), side);
  vec3 under = vec3(0.0);
  vec2 p = f + (kCover(uv, uPhotoSize, f) - f) / uZoom;
  p += 0.0035 * vec2(sin(p.y * 22.0 + uTime * 1.1), cos(p.x * 19.0 + uTime * 0.9));
  for (int i = 0; i < 30; i++) {
    float fi = float(i), an = fi * 2.39996;
    under += texture2D(uPhoto, p + vec2(cos(an), sin(an)) * sqrt((fi + 0.5) / 30.0) * rad / uPhotoSize).rgb;
  }
  under /= 30.0;
  float depth = uv.y - line;
  float ca = kNoise(vec2(uv.x * asp * 7.0 + uTime * 0.25, depth * 9.0 - uTime * 0.35)) * kNoise(vec2(uv.x * asp * 11.0 - uTime * 0.2, depth * 13.0));
  under += vec3(0.5, 0.65, 0.6) * smoothstep(0.3, 0.75, ca) * 0.25 * exp(-depth * 2.2);
  float ray = kFbm(vec2((uv.x + uv.y * 0.35) * asp * 6.0, uTime * 0.2)); under += vec3(0.25, 0.4, 0.42) * smoothstep(0.45, 0.8, ray) * (1.0 - uv.y) * 0.55;
  vec3 col = under;
  float edge = fwidth1(depth);
  if (depth < 0.02) {
    vec3 sky = texture2D(uSky, kCover(uv * vec2(1.0, 0.8) + vec2(0.0, 0.2 + 0.35 * (0.6 - uLine)), uSkySize, vec2(0.5, 0.6))).rgb;
    float up = -depth, sea = 1.0 - smoothstep(0.05, 0.09, up);
    float gl = kFbm(vec2(uv.x * asp * 26.0, up * 160.0 + uTime * 1.6));
    vec3 water = mix(vec3(0.05, 0.3, 0.4), vec3(0.5, 0.75, 0.85), smoothstep(0.35, 0.8, gl));
    sky = mix(sky, water, sea);
    col = mix(sky, under, smoothstep(-0.002, 0.002, depth));
  }
  // the bright bent skin of the water against the eye
  float men = exp(-abs(depth) * 110.0), men2 = exp(-abs(depth - 0.018) * 60.0);
  col = col + vec3(0.75, 0.95, 1.0) * men * 0.75 + vec3(0.3, 0.6, 0.6) * men2 * 0.3;
  // bubbles swept past on the way down
  vec2 b = uv * vec2(asp, 1.0) * 7.0 + vec2(0.0, uTime * 2.2); vec2 id = floor(b), q = fract(b) - 0.5 - 0.3 * (vec2(kHash(id), kHash(id + 7.7)) - 0.5);
  float rr = 0.05 + 0.16 * kHash(id + 3.1), d = length(q) / rr, on = step(0.55, kHash(id + 1.3)) * uFoc * smoothstep(0.0, 0.1, depth);
  float bub = (smoothstep(0.7, 1.0, d) * smoothstep(1.06, 0.98, d) * 0.6 + exp(-dot(q / rr + 0.35, q / rr + 0.35) * 22.0) * 0.9) * on;
  col += vec3(0.8, 0.95, 1.0) * bub;
  vec2 c = uv - 0.5; gl_FragColor = vec4(col * (1.0 - 0.55 * dot(c, c)), 1.0);
}`.replace('float edge = fwidth1(depth);', '');

export async function underwater(ctx) {
  const { lerp } = ctx.kit;
  const st = ctx.story([{ label: 'Air', s: 2.6 }, { label: 'Dive', s: 3.2 }, { label: 'Focus', s: 3.4, turn: true }, { label: 'Reef', s: 4 }], { hold: 0.8, still: 9.2 });
  const sh = ctx.shader({ frag: WATER, uniforms: { uLine: 0.6, uFocus: 0, uZoom: 1.3, uFoc: 0 } });
  const [img, sky] = await Promise.all([ctx.image('eyes/reef.jpg'), ctx.image('eyes/sky.jpg')]);
  if (ctx.dead) return null;
  sh.texture('uPhoto', img); sh.texture('uSky', sky);
  const sharp = () => st.span(6.2, 7.7);
  ctx.loop(() => { sh.set('uLine', track(ctx.kit, [[0, 0.74], [1.4, 0.68], [5, -0.12], [14, -0.16]], st.t)[0]); sh.set('uFocus', 0.55 + 0.45 * sharp()); sh.set('uZoom', track(ctx.kit, [[0, 1.02], [5.6, 1.04], [13.4, 1.42]], st.t)[0]); sh.set('uFoc', st.span(2.4, 3.6) * (1 - st.span(4.6, 6.4))); sh.draw(st.t); });
  // the eye doing it: in water the light meets behind the retina, unless the lens squeezes round
  const s3 = await ctx.three({ fov: 28, near: 0.1, far: 60 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  if (!await ctx.body(s3, {}) || ctx.dead) return null;
  const gl = makeGlobe(THREE, ctx); scene.add(gl.group); gl.rec.visible = gl.pit.visible = false; gl.fibers.forEach((f) => { f.visible = false; });
  const cones = [0, 1, 2].map(() => { const c = lightCone(THREE, 0xffe6a0); gl.group.add(c.mesh); return c; });
  const cam = ctx.cam3(camera, [{ at: 4.4, pos: [9, 1.4, 7], look: [0, 0, 0.9] }, { at: 6.4, pos: [5.6, 0.6, 2.3], look: [0, 0, 0.05] }, { at: 8.6, pos: [5.4, 0.5, 1.9], look: [0, 0, 0] }, { at: 10.6, pos: [5.6, 0.6, 5.6], look: [0, 0, 1.6] }]);
  ctx.loop(() => s3.sides((i, a) => {
    const t = st.t, in_ = st.span(4.4, 6), out = st.span(8.6, 10.2); gl.group.visible = in_ > 0.01 && out < 0.99;
    cam.apply(t, a); gl.group.scale.setScalar(lerp(0.001, 1, in_) * (1 - out)); gl.group.rotation.y = 0.5 * (1 - in_);
    const k = i ? sharp() : 0.08 * sharp(), miss = 1 - k, r = 0.2, zf = -0.89 - 0.95 * miss, rr = Math.max(0.012, r * (-0.88 - zf) / (0.6 - zf)), on = st.span(5, 6);
    gl.setLens(0.1 + 1.1 * k, k);
    cones[0].set([0, 0, 5], 0.02, [0, 0, 0.6], r, 0.22 * on); cones[1].set([0, 0, 0.6], r, [0, 0, -0.88], rr, 0.42 * on); cones[2].set([0, 0, -0.88], rr, [0, 0, zf], 0.004, 0.16 * on * miss);
  }));
  return null;
}
