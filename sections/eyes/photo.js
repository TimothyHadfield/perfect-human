// Eyes: the four changes shown as "what you would see" on a real photo (a fragment shader per demo).
// Photos, licences and the science behind each picture: docs/visual-sources.md.
// Part of sections/eyes.js. Numbers in here drive the pictures and are never printed.

const Q = new URL(import.meta.url).search;
const { drawEye, image, source, beam, NODAL } = await import('./eye.js' + Q);

// A small eye in the corner of each view, over the photo (how the eye itself differs).
function eyeInset(ctx, paint, opts) {
  ctx.canvas2d((g, v, t) => {
    const R = Math.max(26, Math.min(44, v.h * 0.085)), cx = R * 1.5 + 12, cy = v.h - R * 1.25 - 10;
    g.fillStyle = 'rgba(8,10,15,.74)';
    g.beginPath(); g.roundRect(8, cy - R * 1.3, R * 3.7, R * 2.6, 14); g.fill();
    g.save(); g.translate(cx + R * 0.55, cy); g.scale(R, R);
    g.beginPath(); g.rect(-2.05, -1.3, 3.65, 2.6); g.clip();
    paint(g, v, t, 1 / R);
    g.restore();
  }, opts);
}

/* ---------- sharper sight: a denser mosaic of receptors ---------- */
const ACUITY = `
uniform sampler2D uPhoto; uniform vec2 uPhotoSize; uniform float uZoom; uniform vec2 uCenter;
const float CELL_O = 5.0;           // photo pixels per receptor, original
const float CELL_P = 2.0;           // perfect: 2.5 times finer (the notes say ~2-3x)
vec3 seen(vec2 ip, float cell, float scr) {
  vec2 q = ip / cell, a = vec2(1.0, 1.7320508), h = a * 0.5;
  vec2 g1 = mod(q, a) - h, g2 = mod(q - h, a) - h;
  vec2 gv = dot(g1, g1) < dot(g2, g2) ? g1 : g2;
  vec2 c = (q - gv) * cell;                                   // the middle of this receptor
  vec3 col = texture2D(uPhoto, c / uPhotoSize).rgb;           // a receptor reports the light that falls on it: one value
  for (int i = 0; i < 6; i++) {
    float an = float(i) * 1.0471976;
    col += texture2D(uPhoto, (c + vec2(cos(an), sin(an)) * cell * 0.34) / uPhotoSize).rgb;
  }
  col /= 7.0;
  float edge = 0.5 - max(abs(gv.x), dot(abs(gv), normalize(a)));
  float show = smoothstep(5.0, 13.0, cell * scr);             // the mosaic shows once a receptor is big on screen
  return col * (1.0 - show * 0.4 * (1.0 - smoothstep(0.0, 0.08, edge)));
}
void main() {
  vec2 view = kView(), uv = kUv();
  float s = max(view.x / uPhotoSize.x, view.y / uPhotoSize.y) * uZoom;
  vec2 shown = view / (uPhotoSize * s);
  vec2 ip = (clamp(uCenter - shown * 0.5, vec2(0.0), 1.0 - shown) + uv * shown) * uPhotoSize;
  gl_FragColor = vec4(mix(seen(ip, CELL_O, s), seen(ip, CELL_P, s), kSide()), 1.0);
}`;

export async function acuity(ctx) {
  const { clamp } = ctx.kit;
  const center = [0.335, 0.8];
  let zoom = 1.7, size = [1500, 875];
  const sh = ctx.shader({ frag: ACUITY, uniforms: { uZoom: zoom, uCenter: center } });
  ctx.slider({ label: 'Zoom', min: 0, max: 1, value: Math.log(zoom) / Math.log(9), ends: ['Far', 'Close'], onInput: (k) => { zoom = Math.pow(9, k); sh.set('uZoom', zoom); } });
  let last = null;
  ctx.drag(ctx.stage, {                                       // drag the view around
    start: (p) => { last = p; },
    move: (p) => {
      const vw = ctx.split ? ctx.w / 2 : ctx.w, vh = ctx.h, s = Math.max(vw / size[0], vh / size[1]) * zoom;
      center[0] = clamp(center[0] - (p.x - last.x) / (size[0] * s)); center[1] = clamp(center[1] - (p.y - last.y) / (size[1] * s));
      last = p;
    },
  });
  // the eye itself: one pit of sharp sight, or two (one looking ahead, one to the side)
  eyeInset(ctx, (g, v, t, px) => {
    const foveas = v.perfect ? [0, -0.62] : [0];
    drawEye(g, { px, foveas, disc: 0.27, lens: 0.3 });
    for (const a of foveas) {
      const to = image(a), from = source(a, 1.75);
      g.strokeStyle = v.perfect ? ctx.kit.rgba(ctx.accent, 0.95) : 'rgba(255,255,255,.9)'; g.lineWidth = 1.6 * px;
      g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(to[0], to[1]); g.stroke();
    }
  }, { still: true });
  const img = await ctx.image('eyes/valley.jpg');
  if (ctx.dead) return null;
  if (img) size = [img.naturalWidth, img.naturalHeight];
  sh.texture('uPhoto', img);
  ctx.loop((t) => sh.draw(t), { still: true });
  return null;
}

/* ---------- a fourth (UV) cone, and polarization ---------- */
const UV = `
uniform sampler2D uA; uniform vec2 uASize; uniform sampler2D uB; uniform vec2 uBSize; uniform float uMode;
void main() {
  vec2 uv = kUv();
  float side = kSide();
  vec3 col;
  if (uMode < 0.5) {
    // Many flowers carry a pattern only UV eyes see: the inner part of each petal soaks UV up, the tips throw it back.
    vec2 f = vec2(0.49, 0.42);
    vec2 p = kCover(uv, uASize, f);
    vec3 c = texture2D(uA, p).rgb;
    float petal = smoothstep(0.22, 0.5, min(c.r, c.g) - c.b);
    vec2 d = (p - f) * vec2(uASize.x / uASize.y, 1.0);
    float r = length(d) + 0.022 * sin(atan(d.y, d.x) * 13.0);
    float inner = 1.0 - smoothstep(0.27, 0.36, r);
    vec3 tips = c * vec3(0.92, 0.88, 1.35) + vec3(0.2, 0.1, 0.5);
    vec3 soaked = c * vec3(0.5, 0.14, 0.38) + vec3(0.13, 0.0, 0.22);
    col = mix(c, mix(c, mix(tips, soaked, inner), petal), side);
  } else {
    // Under water, light scattered between the eye and the scene lays a bright veil over it. That veil is
    // polarized, so an eye that reads polarization can tell it apart from the scene.
    vec2 p = kCover(uv, uBSize, vec2(0.3, 0.62));
    vec3 w = texture2D(uB, p).rgb;
    float veil = clamp(0.36 + 0.24 * kFbm(p * 3.0 + vec2(uTime * 0.04, uTime * 0.015)) + 0.22 * (1.0 - p.y), 0.0, 0.8);
    vec3 hazy = mix(w, vec3(0.56, 0.8, 0.88), veil);
    vec3 clear = clamp((w - 0.05) * 1.22, 0.0, 1.0);
    clear = mix(vec3(kLuma(clear)), clear, 1.18);
    col = mix(hazy, clear, side);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export async function uv(ctx) {
  const sh = ctx.shader({ frag: UV, uniforms: { uMode: 0 } });
  ctx.stepper({ label: 'What it adds', options: ['UV', 'Polarization'], value: 0, onChange: (i) => sh.set('uMode', i) });
  const [a, b] = await Promise.all([ctx.image('eyes/flower.jpg'), ctx.image('eyes/shallows.jpg')]);
  if (ctx.dead) return null;
  sh.texture('uA', a); sh.texture('uB', b);
  ctx.loop((t) => sh.draw(t));
  return null;
}

/* ---------- night vision ---------- */
const NIGHT = `
uniform sampler2D uPhoto; uniform vec2 uPhotoSize; uniform float uLight;
void main() {
  vec2 p = kCover(kUv(), uPhotoSize, vec2(0.34, 0.7));
  vec2 px = 1.0 / uPhotoSize;
  vec3 c = texture2D(uPhoto, p).rgb;
  vec3 soft = (texture2D(uPhoto, p + px * vec2(3.0, 1.0)).rgb + texture2D(uPhoto, p + px * vec2(-1.0, 3.0)).rgb
             + texture2D(uPhoto, p + px * vec2(-3.0, -1.0)).rgb + texture2D(uPhoto, p + px * vec2(1.0, -3.0)).rgb) * 0.25;
  float L = uLight;
  float grain = kHash(floor(p * uPhotoSize * 0.7) + floor(uTime * 12.0) * 17.3) - 0.5;
  // original: in the dark only the rods work. Colour goes, fine detail goes, and little light is caught.
  vec3 o = pow(mix(soft, c, smoothstep(0.0, 0.55, L)), vec3(0.62)) * 1.25;
  o = mix(vec3(kLuma(o)) * vec3(0.72, 0.9, 1.12), o, smoothstep(0.12, 0.7, L));
  o = o * mix(0.17, 1.0, L) + grain * 0.06 * (1.0 - L);
  // perfect: a mirror behind a rod-heavy retina gives the light a second pass, and colour stays on
  vec3 q = pow(c, vec3(0.62)) * 1.25 * mix(0.66, 1.0, L) + grain * 0.022 * (1.0 - L);
  gl_FragColor = vec4(clamp(mix(o, q, kSide()), 0.0, 1.0), 1.0);
}`;

export async function night(ctx) {
  let light = 0.06;
  const sh = ctx.shader({ frag: NIGHT, uniforms: { uLight: light } });
  ctx.slider({ label: 'Light', min: 0, max: 1, value: light, ends: ['Night', 'Day'], onInput: (v) => { light = v; sh.set('uLight', v); } });
  // the eye itself: light that slips through the retina is thrown back for a second pass (the mirror layer)
  eyeInset(ctx, (g, v, t, px) => {
    drawEye(g, { px, tapetum: v.perfect, disc: 0.27, lens: 0.25, pupil: 0.3 });
    const to = image(0), k = ctx.reducedMotion ? 0.6 : (t * 0.55) % 1;
    beam(g, source(0, 1.7), to, 0.26, '255,244,214', px, 0.9);
    if (v.perfect) {
      const back = [NODAL + 0.25, 0];
      g.strokeStyle = `rgba(140,255,235,${0.9 * (1 - k)})`; g.lineWidth = 2.2 * px;
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(to[0], to[1]);
        g.lineTo(to[0] + (back[0] - to[0]) * k, s * 0.2 * k); g.stroke();
      }
      g.fillStyle = 'rgba(160,255,240,.9)'; g.beginPath(); g.arc(to[0], to[1], 0.05, 0, 6.2832); g.fill();
    }
  });
  const img = await ctx.image('eyes/clearing.jpg');
  if (ctx.dead) return null;
  sh.texture('uPhoto', img);
  ctx.loop((t) => sh.draw(t));
  return null;
}

/* ---------- underwater focus ---------- */
const WATER = `
uniform sampler2D uPhoto; uniform vec2 uPhotoSize; uniform float uDive;
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide();
  float line = mix(0.88, 0.1, uDive) + 0.011 * sin(uv.x * 9.0 * asp + uTime * 1.3) + 0.006 * sin(uv.x * 23.0 * asp - uTime * 2.1);
  vec3 col;
  if (uv.y < line) {
    // above the water: sky, soft clouds, the far sea just over the waterline. Both eyes are sharp in air.
    float up = (line - uv.y);
    vec3 sky = mix(vec3(0.74, 0.87, 0.96), vec3(0.2, 0.47, 0.84), smoothstep(0.0, 0.8, up));
    float cl = smoothstep(0.5, 0.78, kFbm(vec2(uv.x * asp * 2.2 + uTime * 0.01, up * 6.0)));
    sky = mix(sky, vec3(1.0), cl * 0.7 * smoothstep(0.05, 0.3, up));
    float sea = 1.0 - smoothstep(0.0, 0.07, up);
    float glint = smoothstep(0.72, 0.95, kNoise(vec2(uv.x * asp * 90.0, up * 500.0 + uTime * 1.5)));
    col = mix(sky, vec3(0.06, 0.28, 0.42) + glint * 0.5, sea);
  } else {
    // under it: the cornea loses its power in water. Original: everything smears. Perfect: the lens makes up for it.
    vec2 p = kCover(uv, uPhotoSize, vec2(0.5, 0.5));
    float rad = 13.0 * (1.0 - side);
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 20; i++) {
      float fi = float(i), an = fi * 2.39996;
      acc += texture2D(uPhoto, p + vec2(cos(an), sin(an)) * sqrt((fi + 0.5) / 20.0) * rad / uPhotoSize).rgb;
    }
    col = acc / 20.0;
    float depth = uv.y - line;
    float ca = kNoise(vec2(uv.x * asp * 7.0 + uTime * 0.25, depth * 9.0 - uTime * 0.35)) * kNoise(vec2(uv.x * asp * 11.0 - uTime * 0.2, depth * 13.0));
    col += vec3(0.5, 0.6, 0.55) * smoothstep(0.3, 0.75, ca) * 0.22 * exp(-depth * 2.5);     // light ripples near the surface
    col = mix(col, vec3(0.04, 0.3, 0.42), 0.12);
    col *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.035, depth));                              // the dark band right under the surface
  }
  col += vec3(0.9, 1.0, 1.0) * (1.0 - smoothstep(0.0, 0.006, abs(uv.y - line))) * 0.6;       // the waterline
  gl_FragColor = vec4(col, 1.0);
}`;

export async function underwater(ctx) {
  let dive = 0.68;
  const sh = ctx.shader({ frag: WATER, uniforms: { uDive: dive } });
  const sl = ctx.slider({ label: 'Dive', min: 0, max: 1, value: dive, ends: ['Air', 'Water'], onInput: (v) => { dive = v; sh.set('uDive', v); } });
  const grab = (p) => { dive = ctx.kit.clamp(1 - (p.y / p.h - 0.1) / 0.78); sh.set('uDive', dive); sl.set(dive); };   // drag the waterline itself
  ctx.drag(ctx.stage, { start: grab, move: grab });
  const img = await ctx.image('eyes/reef.jpg');
  if (ctx.dead) return null;
  sh.texture('uPhoto', img);
  ctx.loop((t) => sh.draw(t));
  return null;
}
