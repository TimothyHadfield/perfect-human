// Extra senses: three of the changes shown as "what you would sense" (a fragment shader per demo).
// The scenes are made in code (no photos). The science behind each picture: docs/visual-sources.md.
// Part of sections/senses.js. Numbers in here drive the pictures and are never printed.

const Q = new URL(import.meta.url).search;
const { label, panel } = await import('./draw.js' + Q);

/* ---------- infrared: a warm animal in the dark, and its heat picture laid over the view ---------- */
const INFRARED = `
uniform vec2 uPrey;      // the animal's feet: x and y, 0..1 in the view
uniform float uFace;     // 1 = facing right, -1 = facing left
uniform float uStep;     // phase of its scurry
const float HORIZON = 0.4;

float ell(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return (length(q) - 1.0) * min(r.x, r.y); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// A mouse in side view. q: x forward, y up, its feet on y = 0. Returns the distance to its outline.
float mouse(vec2 q) {
  float hop = 0.5 + 0.5 * sin(uStep);
  float body = smin(ell(q, vec2(-0.08, 0.25), vec2(0.36, 0.235)), ell(q, vec2(0.17, 0.22), vec2(0.3, 0.195)), 0.1);
  float head = smin(ell(q, vec2(0.46, 0.2), vec2(0.17, 0.135)), ell(q, vec2(0.61, 0.15), vec2(0.1, 0.066)), 0.07);
  float ear = ell(q, vec2(0.36, 0.385), vec2(0.095, 0.115));
  float tx = clamp(q.x, -1.08, -0.3);
  float ty = 0.1 + 0.075 * sin(tx * 5.0 + 0.6 + 0.5 * sin(uStep * 0.5)) * smoothstep(-0.3, -0.85, tx);
  float tail = length(q - vec2(tx, ty)) - mix(0.036, 0.011, smoothstep(-0.3, -1.08, tx));
  float feet = min(ell(q, vec2(0.3 + 0.05 * hop, 0.03), vec2(0.085, 0.036)), ell(q, vec2(-0.22 - 0.05 * hop, 0.035), vec2(0.105, 0.042)));
  float d = smin(smin(body, head, 0.08), ear, 0.025);
  return min(d, min(tail, feet));
}
// How warm its surface is, 0..1: thin ears and the eye are warmest, the wet nose is cool, fur holds heat in.
float warmth(vec2 q) {
  float w = 0.72 + 0.12 * exp(-dot(q - vec2(0.05, 0.25), q - vec2(0.05, 0.25)) / 0.08);
  w += 0.2 * exp(-dot(q - vec2(0.36, 0.4), q - vec2(0.36, 0.4)) / 0.012);
  w += 0.26 * exp(-dot(q - vec2(0.5, 0.235), q - vec2(0.5, 0.235)) / 0.004);
  w -= 0.34 * exp(-dot(q - vec2(0.69, 0.15), q - vec2(0.69, 0.15)) / 0.006);
  return mix(w, 0.6, smoothstep(-0.36, -0.52, q.x));
}
vec3 heatColour(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.0, 0.0, 0.06), vec3(0.3, 0.0, 0.5), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.86, 0.1, 0.34), smoothstep(0.25, 0.5, t));
  c = mix(c, vec3(1.0, 0.55, 0.05), smoothstep(0.5, 0.72, t));
  c = mix(c, vec3(1.0, 0.9, 0.32), smoothstep(0.72, 0.9, t));
  return mix(c, vec3(1.0, 1.0, 0.92), smoothstep(0.9, 1.0, t));
}
float rock(vec2 p, vec2 c, vec2 r) {
  float d = ell(p, c, r) + (kFbm(p * 16.0 + c * 7.0) - 0.5) * 0.022;
  return max(d, p.y - (c.y + r.y * 0.38));
}
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide(), px = 1.0 / view.y;
  vec2 p = vec2((uv.x - 0.5) * asp, uv.y);
  vec2 moonAt = vec2(0.27 * asp, 0.13), moonDir = normalize(vec2(0.55, -0.8));

  // the night sky
  vec3 col = mix(vec3(0.012, 0.018, 0.042), vec3(0.04, 0.056, 0.095), pow(clamp(uv.y / HORIZON, 0.0, 1.0), 2.0));
  float md = length(p - moonAt);
  col += vec3(0.75, 0.8, 0.9) * 0.02 / (md * 6.0 + 0.12);
  col += vec3(0.05, 0.06, 0.08) * smoothstep(0.35, 0.8, kFbm(p * vec2(2.2, 6.0) + vec2(uTime * 0.008, 0.0))) * (0.3 + 0.7 * exp(-md * 3.0));
  vec2 sg = floor(p * 170.0);
  float star = step(0.9935, kHash(sg)) * (0.55 + 0.45 * sin(uTime * 1.7 + kHash(sg + 9.0) * 40.0));
  col += vec3(0.8, 0.85, 1.0) * star * 0.55 * smoothstep(0.05, 0.12, md);
  float moon = smoothstep(0.036 + px, 0.036 - px, md);
  col = mix(col, vec3(0.86, 0.88, 0.8) * (0.82 + 0.18 * kFbm(p * 60.0)), moon);
  float heat = 0.02;

  // the far trees, then open ground
  float land = HORIZON + 0.012 * sin(p.x * 3.0 + 1.0);
  float tree = land - 0.03 - 0.055 * kFbm(vec2(p.x * 5.0, 3.0)) - 0.02 * abs(sin(p.x * 64.0 + 4.0 * kNoise(vec2(p.x * 18.0, 1.0)))) * kNoise(vec2(p.x * 9.0, 7.0));
  if (uv.y > tree) { col = vec3(0.007, 0.011, 0.012); heat = 0.2; }
  float tex = 0.0;
  if (uv.y > land) {
    float gy = uv.y - land, z = 0.12 / (gy + 0.012);
    tex = kFbm(vec2(p.x * z * 6.0, z * 6.0));
    float blades = kNoise(vec2(p.x * 230.0 / (0.4 + gy), uv.y * 46.0));
    vec3 gr = vec3(0.016, 0.027, 0.026) * (0.45 + 1.1 * tex);
    gr += vec3(0.018, 0.028, 0.032) * smoothstep(0.55, 0.95, blades) * smoothstep(0.0, 0.3, gy);
    gr += vec3(0.02, 0.026, 0.03) * exp(-pow((p.x - moonAt.x) * 2.6, 2.0)) * tex;        // a little moonlight on the grass
    col = mix(gr, vec3(0.018, 0.028, 0.042), exp(-gy * 16.0));
    heat = 0.2 + 0.07 * tex;
  }
  // two rocks, still a little warm from the day
  for (int i = 0; i < 2; i++) {
    vec2 c = i == 0 ? vec2(-0.3 * asp, land + 0.2) : vec2(0.37 * asp, land + 0.1);
    vec2 r = i == 0 ? vec2(0.125, 0.075) : vec2(0.07, 0.042);
    float d = rock(p, c, r);
    float lit = clamp(dot(normalize(p - c), moonDir), 0.0, 1.0);
    vec3 rc = vec3(0.022, 0.026, 0.032) + vec3(0.075, 0.085, 0.1) * lit * (0.5 + kFbm(p * 30.0));
    col = mix(col, rc, smoothstep(px, -px, d));
    heat = mix(heat, 0.44, smoothstep(0.03, -0.03, d));
  }

  // the animal
  vec2 feetAt = vec2((uPrey.x - 0.5) * asp, uPrey.y);
  float s = mix(0.052, 0.125, smoothstep(HORIZON + 0.1, 0.95, uPrey.y));
  vec2 q = (p - feetAt) / s;
  q = vec2(q.x * uFace, -q.y - 0.02 * abs(sin(uStep)));
  float d = mouse(q);
  col *= 1.0 - 0.45 * smoothstep(0.5, 0.0, length(vec2(q.x * 0.55, (q.y + 0.02) * 3.0)));     // its faint moon shadow
  float rim = clamp((mouse(q + vec2(moonDir.x * uFace, -moonDir.y) * 0.05) - d) / 0.05, 0.0, 1.0);
  vec3 fur = vec3(0.03, 0.028, 0.027) + vec3(0.06, 0.065, 0.075) * rim * rim;
  fur += vec3(0.5, 0.52, 0.5) * smoothstep(0.02, 0.006, length(q - vec2(0.5, 0.235)));          // the eye catches the moon
  col = mix(col, fur, smoothstep(px / s, -px / s, d));
  // The pit organ is a pinhole camera with few receptors: a soft, coarse picture.
  heat = mix(heat, warmth(q), smoothstep(0.15, -0.09, d));

  col += (kHash(uv * view + fract(uTime) * 61.0) - 0.5) * 0.012;                              // the grain of seeing in the dark
  heat += (kNoise(uv * view / 5.0 + vec2(uTime * 3.1, uTime * 2.3)) - 0.5) * 0.05;
  vec3 seen = mix(col, heatColour(heat), 0.9 * smoothstep(0.08, 0.5, heat));
  col = mix(col, seen, side);
  col *= 1.0 - 0.3 * dot(uv - 0.5, uv - 0.5);
  gl_FragColor = vec4(col, 1.0);
}`;

export function infrared(ctx) {
  const { clamp, lerp, smooth, TAU } = ctx.kit;
  const prey = [0.5, 0.76];
  let face = 1, manual = false, step = 0, lastT = -1, warm = 0.5;
  const sh = ctx.shader({ frag: INFRARED, uniforms: { uPrey: prey, uFace: 1, uStep: 0 } });
  const lead = (p) => {
    const vw = ctx.split ? p.w / 2 : p.w, x = clamp((ctx.split ? p.x % vw : p.x) / vw, 0.1, 0.9);
    if (Math.abs(x - prey[0]) > 0.004) face = x > prey[0] ? 1 : -1;
    step += Math.abs(x - prey[0]) * 60;
    prey[0] = x; prey[1] = clamp(p.y / p.h + 0.04, 0.56, 0.94);
  };
  ctx.drag(ctx.stage, { start: (p) => { manual = true; lead(p); }, move: lead });
  ctx.loop((t, dt) => {
    if (!manual) {                                            // it scurries about by itself until the visitor takes it
      const u = 0.45 * t + 0.5 * Math.sin(0.9 * t) + 0.5;
      prey[0] = 0.5 + 0.3 * Math.sin(u); prey[1] = 0.77 + 0.06 * Math.sin(0.37 * t + 1);
      const sp = Math.cos(u) * (0.45 + 0.45 * Math.cos(0.9 * t));
      face = sp >= 0 ? 1 : -1;
      step = t * 9 * clamp(Math.abs(sp) * 2.2, 0.15, 1) + 2 * Math.sin(0.9 * t);
    }
    sh.set('uPrey', prey); sh.set('uFace', face); sh.set('uStep', step);
    sh.draw(t);
  }, { stillAt: 1.2 });

  // How it is sensed: heat warms a thin membrane, and TRPA1 channels in its nerve endings open.
  ctx.canvas2d((g, v, t, dt) => {
    if (!v.perfect) return;
    if (t !== lastT) { lastT = t; warm = lerp(warm, 0.3 + 0.7 * smooth(0.56, 0.94, prey[1]), dt ? Math.min(1, dt * 5) : 1); }
    const big = v.w > 560, iw = clamp(v.w * 0.42, 150, 250), ih = Math.round(iw * 0.56), ix = 10, iy = v.h - ih - 10;
    panel(g, ix, iy, iw, ih, 12, 0.82);
    g.save(); g.beginPath(); g.roundRect(ix, iy, iw, ih, 12); g.clip();
    const my = iy + ih * 0.56, th = ih * 0.11, fs = big ? 12 : 10.5;
    // heat arriving from above
    g.lineCap = 'round'; g.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const x = ix + iw * (0.1 + 0.8 * i / 6), a = (0.25 + 0.75 * warm) * (0.5 + 0.5 * Math.sin(i * 1.7));
      g.strokeStyle = `rgba(255,${150 - 40 * warm | 0},70,${0.25 + 0.6 * a})`;
      g.beginPath();
      for (let k = 0; k <= 14; k++) { const y = iy + 18 + (my - th - 22 - iy) * k / 14, xx = x + Math.sin(k * 0.9 - t * 6 + i) * 3; if (k) g.lineTo(xx, y); else g.moveTo(xx, y); }
      g.stroke();
    }
    // the membrane: two rows of fat molecules, and the warmth it has soaked up
    const glow = g.createLinearGradient(0, my - th * 2.4, 0, my + th * 2.4);
    glow.addColorStop(0, 'rgba(255,120,60,0)'); glow.addColorStop(0.5, `rgba(255,120,60,${0.1 + 0.3 * warm})`); glow.addColorStop(1, 'rgba(255,120,60,0)');
    g.fillStyle = glow; g.fillRect(ix, my - th * 2.4, iw, th * 4.8);
    const chans = [0.24, 0.5, 0.76].map((k) => ix + iw * k), cw = iw * 0.036;
    g.strokeStyle = 'rgba(214,190,150,.5)'; g.lineWidth = 1;
    for (let x = ix + 4; x < ix + iw - 2; x += 6.5) {
      if (chans.some((c) => Math.abs(x - c) < cw * 2.3)) continue;
      g.beginPath(); g.moveTo(x, my - th + 3); g.lineTo(x, my + th - 3); g.stroke();
      g.fillStyle = '#d9c39a';
      g.beginPath(); g.arc(x, my - th, 2.5, 0, TAU); g.fill();
      g.beginPath(); g.arc(x, my + th, 2.5, 0, TAU); g.fill();
    }
    // the channels: each a pair of proteins through the membrane; warmth pulls them apart and charge flows in
    chans.forEach((x, i) => {
      const open = clamp(warm * 2.3 - 0.45 - i * 0.48);
      const gap = 1 + open * cw * 0.95;
      for (const s of [-1, 1]) {
        const pg = g.createLinearGradient(x + s * gap, 0, x + s * (gap + cw), 0);
        pg.addColorStop(0, '#b9a0de'); pg.addColorStop(1, '#6f5a9a');
        g.fillStyle = pg; g.beginPath(); g.roundRect(Math.min(x + s * gap, x + s * (gap + cw)), my - th * 1.7, cw, th * 3.4, cw * 0.45); g.fill();
      }
      for (let k = 0; k < 4; k++) {
        const f = (t * (0.5 + 0.5 * open) + k / 4 + i * 0.13) % 1, y = lerp(my - th * 2.6, my + th * 3.3, f);
        g.fillStyle = ctx.kit.rgba(ctx.accent, open * Math.sin(f * Math.PI));
        g.beginPath(); g.arc(x + Math.sin(k * 2.4 + f * 5) * gap * 0.3, y, 2.1, 0, TAU); g.fill();
      }
    });
    g.restore();
    label(g, ctx.kit, 'Heat', ix + 10, iy + 11, { size: fs, color: '#ffa25e', weight: 600 });
    label(g, ctx.kit, 'TRPA1 channel', ix + iw / 2, iy + ih - 10, { size: fs, color: '#cdb8ee', align: 'center', weight: 600 });
  }, { stillAt: 1.2 });
  return null;
}

/* ---------- magnetoreception: a land with nothing to steer by, and the field laid over it ---------- */
const FOV = 0.95;                 // how much of the world the view takes in, up and down (radians)
const MAGNETIC = `
uniform float uYaw; uniform float uPitch;
const float FOV = 0.95;
const float DIP = 1.13;           // how steeply the planet's field dips into the ground here
float ridge(float az, float r, float off) { return kFbm(vec2(cos(az), sin(az)) * r + off); }
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide(), px = FOV / view.y;
  float az = uYaw + (uv.x - 0.5) * asp * FOV, el = (0.5 - uv.y) * FOV + uPitch;
  vec3 d = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  vec3 haze = vec3(0.66, 0.69, 0.72);

  // an overcast sky: no sun to steer by
  vec2 sp = d.xz / (max(d.y, 0.0) + 0.2);
  float cl = 0.68 * kFbm(sp * 1.25 + vec2(uTime * 0.012, 0.0)) + 0.32 * kFbm(sp * 3.3 + 5.0);
  vec3 col = mix(vec3(0.4, 0.43, 0.49), vec3(0.74, 0.76, 0.78), smoothstep(0.25, 0.78, cl));
  col = mix(col, haze, 0.85 * exp(-max(el, 0.0) * 5.0));

  // hills, far to near, each paler with distance
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float h = (0.075 - 0.027 * f) + (0.085 - 0.018 * f) * (ridge(az, 1.5 + 1.4 * f, 3.7 * f + 1.0) - 0.45) * 2.0;
    float rough = kNoise(vec2(az * (40.0 + 30.0 * f), el * 120.0 + f * 9.0));
    vec3 hc = mix(haze * 0.93, vec3(0.2, 0.23, 0.2), (f + 1.0) / 5.4) * (0.94 + 0.12 * rough);
    hc = mix(hc, hc * 0.86, smoothstep(0.0, 0.05, h - el));
    col = mix(col, hc, smoothstep(px, -px, el - h));
  }
  // the moor underfoot
  float edge = -0.012 + 0.012 * (ridge(az, 9.0, 21.0) - 0.5);
  if (el < edge + px) {
    float dist = 1.7 / tan(max(-el, 0.004));
    vec2 w = dist * vec2(sin(az), cos(az));
    vec3 gr = mix(vec3(0.2, 0.21, 0.12), vec3(0.33, 0.31, 0.18), kFbm(w * 0.07));
    gr = mix(gr, vec3(0.2, 0.15, 0.15), smoothstep(0.5, 0.68, kFbm(w * 0.33 + 7.0)));       // patches of heather
    gr *= 0.74 + 0.4 * kNoise(w * 1.6) * kNoise(w * 5.0 + 3.0);
    vec2 cell = floor(w / 5.0), cc = fract(w / 5.0) - 0.5 - (vec2(kHash(cell + 2.0), kHash(cell + 7.0)) - 0.5) * 0.6;
    float st = length(cc * vec2(1.0, 1.5)) - (0.03 + 0.07 * kHash(cell + 13.0));
    if (kHash(cell) > 0.62) gr = mix(gr, vec3(0.36, 0.37, 0.36) * (0.7 + 0.5 * kNoise(w * 3.0)), smoothstep(0.012, -0.012, st));   // a stone
    gr = mix(gr, haze * 0.86, 1.0 - exp(-dist / 230.0));
    col = mix(col, gr, smoothstep(px, -px, el - edge));
  }

  // What a bird may see (the radical-pair idea): a faint pattern fixed to the field's direction,
  // the same at both ends of the field line, with a band where the view crosses the field at right angles.
  vec3 b = vec3(0.0, -sin(DIP), cos(DIP));
  float c = dot(d, b);
  float veil = 0.9 * smoothstep(0.74, 0.985, abs(c)) + 0.62 * exp(-c * c / 0.011);
  veil *= 0.84 + 0.16 * kNoise(vec2(az * 3.0, el * 3.0) + uTime * 0.3);
  col = mix(col, col * 0.55 + vec3(0.2, 0.8, 0.69) * 0.64, veil * 0.66 * side);

  col *= 1.0 - 0.32 * dot(uv - 0.5, uv - 0.5);
  col += (kHash(uv * view + 3.0) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`;

export function magnetic(ctx) {
  const { clamp, TAU } = ctx.kit;
  let yaw = 0.5, pitch = 0.13, manual = false, last = null;
  const sh = ctx.shader({ frag: MAGNETIC, uniforms: { uYaw: yaw, uPitch: pitch } });
  ctx.drag(ctx.stage, {                                         // drag to look around
    start: (p) => { manual = true; last = p; },
    move: (p) => {
      yaw -= (p.x - last.x) / p.h * FOV; pitch = clamp(pitch + (p.y - last.y) / p.h * FOV, -0.42, 0.95);
      last = p;
    },
  });
  const auto = (t) => { if (!manual) yaw = 0.42 + 0.62 * Math.sin(t * 0.21 + 0.2); };
  ctx.loop((t) => { auto(t); sh.set('uYaw', yaw); sh.set('uPitch', pitch); sh.draw(t); }, { stillAt: 1 });
  // where the field dips into the ground: the way north
  ctx.canvas2d((g, v, t) => {
    if (!v.perfect) return;
    auto(t);
    const turn = ((-yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    const x = v.w / 2 + turn / FOV * v.h, y = (0.5 + pitch / FOV) * v.h;
    if (x < 34 || x > v.w - 34 || y < 40 || y > v.h - 12) return;
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y - 22); g.stroke();
    panel(g, x - 29, y - 46, 58, 22, 11, 0.7);
    label(g, ctx.kit, 'North', x, y - 35, { size: 12, color: '#e8ebf2', align: 'center', weight: 600 });
  }, { stillAt: 1 });
  return null;
}

/* ---------- electroreception: a fish under the sand, and the field its body gives off ---------- */
const ELECTRIC = `
uniform vec2 uProbe; uniform vec2 uFish; uniform float uTurn;      // view units: x right, y down, the view is 1 high, origin in the middle
float ell(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return (length(q) - 1.0) * min(r.x, r.y); }
float web(vec2 p) { return 1.0 - abs(2.0 * kNoise(p) - 1.0); }
float reach(float r) { return 1.0 / (1.0 + pow(r / 0.21, 3.0)); }          // how the field fades with distance (shown wider than life)
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide(), px = 1.0 / view.y;
  vec2 p = vec2((uv.x - 0.5) * asp, uv.y - 0.5);

  // the fish, lying flat under a skin of sand: x runs along it, the head at +x
  vec2 f = p - uFish; float cs = cos(uTurn), sn = sin(uTurn);
  vec2 q = vec2(f.x * cs + f.y * sn, -f.x * sn + f.y * cs);
  float fishD = min(ell(q, vec2(0.0), vec2(0.118, 0.074)), max(ell(q, vec2(-0.15, 0.0), vec2(0.06, 0.05)), -ell(q, vec2(-0.215, 0.0), vec2(0.03, 0.045))));
  float over = smoothstep(0.012, -0.03, fishD);

  // sand ripples, lit from one side
  vec2 w = p * 7.0;
  float warp = kFbm(w * 0.35) * 3.0;
  float ph = (w.y * 0.94 + w.x * 0.34 + warp) * 5.2;
  float lit = cos(ph) * (1.0 - 0.8 * over);
  float grain = kHash(floor(uv * view / 1.5));
  vec3 sand = vec3(0.74, 0.66, 0.5) * (0.8 + 0.12 * lit + 0.1 * (grain - 0.5) + 0.16 * (kFbm(w * 0.8 + 4.0) - 0.5));
  sand *= 1.0 - 0.13 * smoothstep(0.014, 0.0, abs(fishD + 0.004)) + 0.05 * over * (kNoise(q * 80.0) - 0.3);     // the faint rim of its body
  for (int i = 0; i < 2; i++) {                                                                               // its two eyes poke out
    vec2 e = q - (i == 0 ? vec2(0.072, -0.017) : vec2(0.064, 0.021));
    sand = mix(sand, vec3(0.12, 0.1, 0.08), smoothstep(0.0075, 0.0055, length(e)));
    sand = mix(sand, vec3(0.85), smoothstep(0.0025, 0.0012, length(e - vec2(0.002, -0.002))));
  }
  // pebbles and bits of shell
  vec2 gq = p * 9.0, id = floor(gq), cc = fract(gq) - 0.5;
  if (kHash(id + 3.1) > 0.7) {
    vec2 o = cc - (vec2(kHash(id + 11.0), kHash(id + 23.0)) - 0.5) * 0.5;
    float rr = 0.05 + 0.13 * kHash(id + 31.0);
    float pd = length(o * vec2(1.0, 1.0 + 0.6 * kHash(id + 41.0))) - rr;
    sand *= 1.0 - 0.35 * smoothstep(0.05, -0.02, length((o - vec2(0.03, 0.04)) * vec2(1.0, 1.0 + 0.6 * kHash(id + 41.0))) - rr) * (1.0 - over);
    vec3 pc = mix(vec3(0.34, 0.32, 0.3), vec3(0.86, 0.82, 0.76), kHash(id + 51.0)) * (0.78 - 1.6 * (o.x + o.y));
    sand = mix(sand, pc, smoothstep(0.012, -0.012, pd) * (1.0 - over));
  }
  // light through the waves above
  vec2 cq = p * 4.4; float tt = uTime * 0.35;
  vec2 wq = cq + 0.7 * vec2(kNoise(cq * 0.7 + tt), kNoise(cq * 0.7 - tt + 9.0));
  float ca = pow(web(wq * 1.3 + vec2(tt * 0.6, 0.0)) * web(wq * 1.9 - vec2(0.0, tt * 0.5) + 4.0), 2.4);
  vec3 col = sand * vec3(0.5, 0.8, 0.86) * (0.74 + 0.85 * ca);
  col *= 1.0 - 0.5 * dot(p, p);

  // the hand: its shadow and a ring
  float hd = length(p - uProbe);
  col *= 1.0 - 0.3 * smoothstep(0.085, 0.035, length(p - uProbe - vec2(0.014, 0.02)));

  // The field of the fish: a weak battery made by its gills and mouth, so the lines loop from head to tail
  // and beat with its breathing. It reaches the hand only close by.
  vec2 dp = q - vec2(0.04, 0.0);
  float r = length(dp) + 0.0001, ct = dp.x / r, st2 = 1.0 - ct * ct;
  float beat = 0.5 + 0.5 * sin(uTime * 4.6);
  float lines = 1.0 - smoothstep(0.0, 0.13, abs(fract(log(st2 / r + 0.00001) * 1.55 - 0.1 * beat) - 0.5));
  float close = smoothstep(0.34, 0.07, hd);
  float fld = (0.85 * lines + 0.22) * reach(r) * close * (0.72 + 0.28 * beat) * smoothstep(0.0, 0.06, st2) * smoothstep(0.01, 0.035, r);
  vec3 glow = vec3(0.36, 1.0, 0.9);
  col += side * glow * (fld * 0.95 + 0.3 * over * close * reach(r));

  // the ring, and on the perfect hand the pores that feel the field
  col = mix(col, vec3(0.95), 0.55 * smoothstep(0.0045, 0.0015, abs(hd - 0.052)));
  for (int i = 0; i < 10; i++) {
    float an = float(i) * 0.6283185;
    vec2 pp = uProbe + 0.052 * vec2(cos(an), sin(an));
    vec2 pf = pp - uFish;
    float felt = reach(length(pf)) * (0.75 + 0.25 * beat);
    float dot1 = smoothstep(0.0105, 0.0075, length(p - pp));
    col = mix(col, mix(vec3(0.1, 0.16, 0.18), glow, felt), dot1 * side);
    col += side * glow * felt * 0.5 * smoothstep(0.03, 0.0, length(p - pp));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function electric(ctx) {
  const { clamp } = ctx.kit;
  const probe = [0, 0], fishAt = [0.16, -0.1];
  let manual = false;
  const sh = ctx.shader({ frag: ELECTRIC, uniforms: { uProbe: probe, uFish: fishAt, uTurn: 0.55 } });
  const aspect = () => (ctx.split ? ctx.w / 2 : ctx.w) / Math.max(1, ctx.h);
  const at = (p) => {
    const vw = ctx.split ? p.w / 2 : p.w, asp = vw / p.h;
    probe[0] = (clamp((ctx.split ? p.x % vw : p.x) / vw) - 0.5) * asp; probe[1] = clamp(p.y / p.h) - 0.5;
  };
  ctx.drag(ctx.stage, { start: (p) => { manual = true; at(p); }, move: at });
  ctx.on(ctx.stage, 'pointermove', (e) => {                     // a mouse only has to hover
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const r = ctx.stage.getBoundingClientRect();
    manual = true; at({ x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }); ctx.invalidate();
  });
  ctx.loop((t) => {
    const asp = aspect();
    fishAt[0] = 0.17 * asp;
    if (!manual) {                                              // the hand sweeps the sea floor by itself until the visitor moves it
      probe[0] = fishAt[0] + 0.3 * asp * Math.sin(0.5 * t + 0.33) - 0.14 * asp;
      probe[1] = fishAt[1] + 0.3 * Math.sin(0.8 * t + 0.25) + 0.02;
    }
    sh.set('uProbe', probe); sh.set('uFish', fishAt);
    sh.draw(t);
  });
  return null;
}
