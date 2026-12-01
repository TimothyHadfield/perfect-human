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
  leg([[-0.15, 0.1], [-0.13, 0.17], [-0.04, 0.185]], 0.016); leg([[-0.04, 0.12], [0.01, 0.19], [0.1, 0.2]], 0.018); leg([[0.06, 0.12], [0.14, 0.2], [0.24, 0.235]], 0.022);      // legs folded back in flight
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
    const z = 1 + 0.12 * st.span(0, 8.4), size = Math.min(v.w, v.h) * lerp(0.46, 0.3, st.span(0, 4)) * z;
    const k = st.span(0, 4.4), x = lerp(v.w * 0.98, v.w * 0.62, k) + Math.sin(t * 1.7) * v.w * 0.02 * (1 - k * 0.6), y = lerp(v.h * 0.16, v.h * 0.36, k) + Math.sin(t * 2.9) * v.h * 0.018 * (1 - 0.5 * k) - Math.sin(k * Math.PI) * v.h * 0.06;
    const el = ctx.layer('bee', String(Math.round(Math.min(v.w, v.h))), Math.round(Math.min(v.w, v.h) * 0.9), Math.round(Math.min(v.w, v.h) * 0.9), v.dpr, (lg) => { const w = Math.min(v.w, v.h) * 0.9; lg.translate(w / 2, w / 2); lg.scale(w * 0.9, w * 0.9); paintBee(lg, ctx.kit); });
    g.save(); g.globalAlpha = 1 - out;
    const sg = g.createRadialGradient(x + size * 0.25, y + size * 0.85, 0, x + size * 0.25, y + size * 0.85, size * 0.6); sg.addColorStop(0, 'rgba(40,20,0,' + 0.4 * smooth(0.3, 1, k) + ')'); sg.addColorStop(1, 'rgba(40,20,0,0)'); g.fillStyle = sg; g.fillRect(x - size, y, size * 2, size * 1.6);
    g.translate(x, y); g.rotate(0.12 + 0.07 * Math.sin(t * 2.1) - 0.16 * (1 - k));
    const wing = (rot, l, w, al) => { for (let i = 0; i < 4; i++) { g.save(); g.translate(-0.05 * size, -0.12 * size); g.rotate(rot + (i - 1.5) * 0.16 + 0.1 * Math.sin(t * 37 + i)); const gr = g.createLinearGradient(0, 0, l * size, 0); gr.addColorStop(0, 'rgba(190,160,110,' + al * 0.9 + ')'); gr.addColorStop(0.6, 'rgba(225,230,240,' + al * 0.55 + ')'); gr.addColorStop(1, 'rgba(255,255,255,' + al * 0.5 + ')'); g.fillStyle = gr; g.beginPath(); g.ellipse(l * size * 0.5, 0, l * size * 0.5, w * size, 0, 0, 6.2832); g.fill(); g.restore(); } };
    wing(-0.75, 0.5, 0.08, 0.28);
    const W = size / 0.9, go = 0.012 + 0.05 * (1 - k); for (let j = 0; j < 7; j++) { g.globalAlpha = (1 - out) / (j + 1); const o = (j / 6 - 0.5) * 2; g.drawImage(el, -W / 2 + o * size * go, -W / 2 - o * size * go * 0.5 + o * size * 0.006, W, W); } g.globalAlpha = 1 - out;   // flight blur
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

  // inside the retina, in 3D: rows of rods going back into the dark, light coming down between them, and
  // behind them either dark pigment (what is missed is swallowed) or a mirror (what is missed comes back)
  const s3 = await ctx.three({ fov: 30, near: 0.1, far: 40, alpha: false });
  if (!s3) return null;
  const { THREE, scene, camera, el } = s3;
  if (!await ctx.body(s3, {}) || ctx.dead) return null;
  scene.environmentIntensity = 0.2; camera.children.forEach((l) => { if (l.isLight) l.intensity *= 0.3; }); scene.background = new THREE.Color(0x0d0409); scene.fog = new THREE.Fog(0x0d0409, 3.2, 8.5);
  const r = rng(6), V = (x, y, z) => new THREE.Vector3(x, y, z), tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; return x; };
  // one rod: a long stack of discs (below), a narrow neck, and the fat living part above
  const profile = [[0, 0], [0.05, 0.008], [0.088, 0.04], [0.1, 0.1], [0.1, 1.2], [0.086, 1.27], [0.05, 1.31], [0.05, 1.36], [0.105, 1.45], [0.128, 1.6], [0.12, 1.85], [0.085, 2.02], [0.05, 2.1], [0.05, 2.25], [0.11, 2.36], [0.15, 2.5], [0.11, 2.66], [0.04, 2.74], [0.03, 3.4]].map((p) => new THREE.Vector2(...p));
  const rodG = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(90), 22);
  const skin = tex(64, 1024, (g, w, h) => { g.fillStyle = '#f0c3b0'; g.fillRect(0, 0, w, h); const yOf = (y) => h * (1 - y); const a = g.createLinearGradient(0, yOf(0.36), 0, h); a.addColorStop(0, '#e58a80'); a.addColorStop(1, '#b2464e'); g.fillStyle = a; g.fillRect(0, yOf(0.38), w, h); g.fillStyle = 'rgba(70,8,22,.45)'; for (let y = yOf(0.375); y < h; y += 6) g.fillRect(0, y, w, 2.2); const q = rng(4); for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(170,70,70,.25)'; g.beginPath(); g.ellipse(q() * w, yOf(0.42 + 0.2 * q()), 2, 9, 0, 0, TAU); g.fill(); } });
  { const p = rodG.attributes.position, u = rodG.attributes.uv; for (let i = 0; i < p.count; i++) u.setY(i, 0.008 + 0.98 * p.getY(i) / 3.4); }
  const rodM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: skin, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.4 });
  const gap = 0.44, cells = []; for (let row = 0; row < 16; row++) for (let i = -14; i <= 14; i++) cells.push([(i + (row % 2 ? 0.5 : 0)) * gap + (r() - 0.5) * 0.05, -row * gap * 0.86 - (row ? 0.12 : 0) + (r() - 0.5) * 0.05, row, i]);
  const rods = new THREE.InstancedMesh(rodG, rodM, cells.length), o = new THREE.Object3D(), col = new THREE.Color(); rods.frustumCulled = false; scene.add(rods);
  cells.forEach(([x, z], i) => { o.position.set(x, 0.05, z); o.rotation.set((r() - 0.5) * 0.03, r() * TAU, (r() - 0.5) * 0.03); o.scale.set(1, 0.97 + 0.06 * r(), 1); o.updateMatrix(); rods.setMatrixAt(i, o.matrix); rods.setColorAt(i, col.setRGB(1, 1, 1)); });
  // what lies behind them
  const floorG = new THREE.PlaneGeometry(16, 12, 90, 70); { const p = floorG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.025 * Math.sin(p.getX(i) * 5.2) * Math.cos(p.getY(i) * 4.4) + 0.012 * (r() - 0.5)); floorG.computeVertexNormals(); }
  const pig = tex(512, 512, (g, w, h) => { g.fillStyle = '#1b0e0a'; g.fillRect(0, 0, w, h); const q = rng(2); for (let i = 0; i < 4200; i++) { g.fillStyle = 'rgba(' + (q() < 0.65 ? '6,3,2' : '104,60,38') + ',.55)'; g.beginPath(); g.ellipse(q() * w, q() * h, 1.5 + 3 * q(), 1 + 1.6 * q(), q() * 3, 0, TAU); g.fill(); } }); pig.repeat.set(5, 4);
  const tap = tex(512, 512, (g, w, h) => { const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#1fb59e'); a.addColorStop(0.5, '#3fd8e0'); a.addColorStop(1, '#2a7fc0'); g.fillStyle = a; g.fillRect(0, 0, w, h); const q = rng(3); for (let i = 0; i < 1100; i++) { g.fillStyle = 'hsla(' + (150 + q() * 60) + ',85%,' + (40 + q() * 40) + '%,.16)'; g.beginPath(); g.ellipse(q() * w, q() * h, 14 + 40 * q(), 2 + 3 * q(), 0.2, 0, TAU); g.fill(); } }); tap.repeat.set(3, 2);
  const floors = [new THREE.MeshStandardMaterial({ map: pig, roughness: 0.95, envMapIntensity: 0.25 }), new THREE.MeshPhysicalMaterial({ map: tap, metalness: 0.85, roughness: 0.22, clearcoat: 1, envMapIntensity: 1.6, emissive: 0x0f6a66, emissiveIntensity: 0.55 })].map((m) => { const f = new THREE.Mesh(floorG, m); f.rotation.x = -Math.PI / 2; f.position.set(0, 0, -2); scene.add(f); return f; });
  const glowT = tex(128, 128, (g) => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(0.16, 'rgba(255,255,255,.7)'); a.addColorStop(0.4, 'rgba(255,255,255,.18)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
  const glowM = () => new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const SUNNY = new THREE.Color(0xffb84a), BACK = new THREE.Color(0x30f0c0), EMBER = new THREE.Color(0xa8452a);
  // each bit of light: where it falls, when, and the rod that catches it (at once, or on the way back)
  const at = (row, i) => cells.findIndex((c) => c[2] === row && c[3] === i);
  const shots = [{ row: 0, i: -1, t0: 6.1 }, { row: 0, i: 2, t0: 6.9, direct: 1 }, { row: 0, i: 0, t0: 7.5 }, { row: 0, i: -4, t0: 7.2 }, { row: 2, i: 1, t0: 6.6 }, { row: 2, i: -3, t0: 7.0 }, { row: 2, i: 4, t0: 7.8 }, { row: 0, i: 3, t0: 8.2 }, { row: 2, i: -1, t0: 8.1, direct: 1 }, { row: 4, i: 3, t0: 6.8 }, { row: 4, i: -5, t0: 7.6 }, { row: 0, i: -3, t0: 8.4 }].map((s) => {
    const c = cells[at(s.row, s.i)], n = cells[at(s.row, s.i + 1)], x = (c[0] + n[0]) / 2, z = c[1] + 0.13, cell = at(s.row, s.direct ? s.i : s.i + 1);
    const mk = (cc) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8), new THREE.MeshBasicMaterial({ color: cc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.renderOrder = 4; scene.add(m); return m; }, sp = () => { const m = new THREE.Sprite(glowM()); m.renderOrder = 6; m.material.depthTest = false; scene.add(m); return m; };
    const hit = s.direct ? 1.0 : 0.72;
    return { ...s, cell, top: V(s.direct ? c[0] + 0.05 : x - 0.05, 3.3, z), low: V(s.direct ? c[0] : x, s.direct ? hit : 0.05, s.direct ? c[1] + 0.11 : z), end: V(n[0] - 0.05, hit, n[1] + 0.1), a: mk(SUNNY), b: mk(BACK), head: sp(), splash: sp(), core: sp(), big: !s.row };
  });
  const up = V(0, 1, 0), d = V(0, 0, 0), join = (m, p, q, op) => { d.copy(q).sub(p); const l = d.length(); m.visible = op > 0.01 && l > 0.01; if (!m.visible) return; m.position.copy(p).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.scale.set(1, l, 1); m.material.opacity = op; };
  const spot = (m, p, c, size, op) => { m.visible = op > 0.01; m.position.copy(p); m.material.color.copy(c); m.material.opacity = op; m.scale.setScalar(size); };
  const lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 3, 1.6); scene.add(l); return l; });
  const cam = ctx.cam3(camera, [{ at: 5.6, pos: [0.9, 2.6, 5.4], look: [0, 1.5, -0.6] }, { at: 7.4, pos: [0.35, 1.45, 3.7], look: [0.08, 0.76, -0.3] }, { at: 10.2, pos: [-0.25, 1.3, 3.35], look: [0.05, 0.7, -0.3] }, { at: 11.6, pos: [-0.3, 1.2, 2.9], look: [0.05, 0.74, -0.3] }], { yaw: 0.9, low: -0.4 });
  const pt = V(0, 0, 0), lit = new Map();
  ctx.loop(() => {
    const t = st.t, k = Math.min(st.span(5.4, 6.4), 1 - st.span(10.4, 11.6)); el.style.opacity = k; el.style.visibility = k > 0.005 ? '' : 'hidden'; if (k <= 0.005) return;
    s3.sides((i, a) => {
      cam.apply(t, a); floors[0].visible = !i; floors[1].visible = !!i; lit.clear(); lamps.forEach((l) => { l.intensity = 0; });
      shots.forEach((s, j) => {
        const q = t - s.t0, D = 1.0, down = Math.min(1, Math.max(0, q / D)), e = q - D, gone = Math.exp(-Math.max(0, e - 1.2) * 1.1);
        pt.copy(s.top).lerp(s.low, down); join(s.a, s.top, pt, q < 0 ? 0 : 0.6 * (e > 0 ? (i || s.direct ? 0.75 * gone : 0.5 * Math.exp(-e * 1.4)) : 1));
        let head = q > 0 && e < 0 ? 1 : 0; spot(s.head, pt, SUNNY, s.big ? 0.34 : 0.28, head);
        s.b.visible = s.splash.visible = s.core.visible = false;
        if (e < 0) return;
        let fire = -1;
        if (s.direct) fire = e;
        else if (i) { const u = Math.min(1, e / 0.75); pt.copy(s.low).lerp(s.end, u); join(s.b, s.low, pt, 0.85 * gone); if (u < 1) spot(s.head, pt, BACK, 0.36, 1); spot(s.splash, s.low, BACK, 0.75, 0.95 * Math.exp(-e * 2.4)); if (u >= 1) fire = e - 0.75; if (j < 2) { lamps[j].position.copy(pt); lamps[j].color.copy(BACK); lamps[j].intensity = 1.6 * Math.exp(-e * 0.9); } }
        else spot(s.splash, s.low, EMBER, 0.42 * Math.exp(-e * 0.9) + 0.05, 0.8 * Math.exp(-e * 2.2));        // swallowed: an ember that goes out
        if (fire >= 0) { const f = smooth(0, 0.15, fire) * Math.exp(-fire * 0.55), cc = s.direct ? SUNNY : BACK; lit.set(s.cell, [f, cc]); pt.copy(s.direct ? s.low : s.end); spot(s.core, pt, cc, 0.95, 0.75 * f); }
      });
      cells.forEach(([, , row], j) => { const f = lit.get(j), dim = Math.pow(0.82, row); col.setRGB(dim, dim, dim); if (f) { col.lerp(f[1], 0.7 * f[0]).multiplyScalar(1 + 2.4 * f[0]); } rods.setColorAt(j, col); }); rods.instanceColor.needsUpdate = true;
    });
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
  { float warm = clamp((under.r + under.g * 0.5 - under.b * 1.5) * 2.2, 0.0, 1.0), lu = kLuma(under); under = mix(under, lu * vec3(0.3, 0.85, 1.05) + vec3(0.0, 0.07, 0.12), smoothstep(-0.05, 0.3, uLine) * (0.5 + 0.5 * warm)); }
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
  const gl = makeGlobe(THREE, ctx, { bare: true }); scene.add(gl.group); gl.rec.visible = gl.pit.visible = false; gl.fibers.forEach((f) => { f.visible = false; });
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
