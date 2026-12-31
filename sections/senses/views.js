// Extra senses: three of the changes told as "what you would sense" (a fragment shader per story).
// The scenes are made in code (no photos). The science behind each picture: docs/visual-sources.md.
// Part of sections/senses.js. Numbers in here drive the pictures and are never printed.
// One shader paints both sides, so whatever differs between the two bodies comes in as a pair (0 = original, 1 = perfect).

const Q = new URL(import.meta.url).search;
const { label, panel } = await import('./draw.js' + Q);
const { reachArm, HAND } = await import('./arm.js' + Q);

const SHAPES = `
float ell(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return (length(q) - 1.0) * min(r.x, r.y); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float seg(vec2 p, vec2 a, vec2 b, float r0, float r1) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(r0, r1, h); }
// A hand and forearm seen from the back. h: x across, y toward the fingertips, the middle of the palm at 0.
// grip: 0 = open, 1 = closed.
float hand(vec2 h, float grip) {
  float d = ell(h, vec2(0.0), vec2(0.215, 0.25));
  d = smin(d, seg(h, vec2(0.0, -0.18), vec2(0.0, -7.0), 0.165, 0.3), 0.1);
  for (int i = 0; i < 4; i++) {
    float f = float(i) - 1.5;
    float an = f * (0.16 - 0.08 * grip) + 0.03;
    float len = (0.42 - 0.035 * (f + 0.5) * (f + 0.5)) * (1.0 - 0.5 * grip);
    vec2 a = vec2(f * 0.108, 0.19 - 0.02 * abs(f));
    d = smin(d, seg(h, a, a + vec2(sin(an), cos(an)) * len, 0.054, 0.04), 0.03);
  }
  vec2 ta = vec2(-0.19, -0.1);
  return smin(d, seg(h, ta, ta + vec2(-0.2 + 0.1 * grip, 0.23) * (1.0 - 0.3 * grip), 0.07, 0.048), 0.05);
}
// p in the hand's own frame: it reaches in from "from" and its palm is at "at"
vec2 handFrame(vec2 p, vec2 at, vec2 from, float size) {
  vec2 dir = normalize(at - from), q = p - at;
  return vec2(dot(q, vec2(dir.y, -dir.x)), dot(q, dir)) / size;
}`;

/* ---------- infrared: a warm animal, the moon goes in, and a hand reaches for it ---------- */
const INFRARED = SHAPES + `
uniform vec2 uPrey0; uniform vec2 uPrey1;   // the animal's feet: x and y, 0..1 in the view
uniform vec2 uStep;                         // phase of its scurry
uniform vec3 uHand0; uniform vec3 uHand1;   // the palm: x, y (0..1 in the view) and its size
uniform float uDark;                        // 0 = moonlight ... 1 = the moon is behind cloud
uniform float uZoom; uniform vec2 uCam;
const float HORIZON = 0.4;

// A mouse in side view. q: x forward, y up, its feet on y = 0. Returns the distance to its outline.
float mouse(vec2 q, float stp) {
  float hop = 0.5 + 0.5 * sin(stp);
  float body = smin(ell(q, vec2(-0.08, 0.25), vec2(0.36, 0.235)), ell(q, vec2(0.17, 0.22), vec2(0.3, 0.195)), 0.1);
  float head = smin(ell(q, vec2(0.46, 0.2), vec2(0.17, 0.135)), ell(q, vec2(0.61, 0.15), vec2(0.1, 0.066)), 0.07);
  float ear = ell(q, vec2(0.36, 0.385), vec2(0.095, 0.115));
  float tx = clamp(q.x, -1.08, -0.3);
  float ty = 0.1 + 0.075 * sin(tx * 5.0 + 0.6 + 0.5 * sin(stp * 0.5)) * smoothstep(-0.3, -0.85, tx);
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
float rock(vec2 p, vec2 c, vec2 r) { return ell(p, c, r) + (kFbm(p * 16.0 + c * 7.0) - 0.5) * 0.022; }
void main() {
  vec2 sv = kUv(), view = kView();
  vec2 uv = uCam + (sv - 0.5) / uZoom;
  float asp = view.x / view.y, side = kSide(), px = 1.0 / (view.y * uZoom);
  vec2 p = vec2((uv.x - 0.5) * asp, uv.y);
  vec2 moonAt = vec2(0.27 * asp, 0.13), moonDir = normalize(vec2(0.55, -0.8));
  float lightK = 1.0 - 0.86 * uDark;

  // the night sky; a bank of cloud drifts over the moon
  vec3 col = mix(vec3(0.012, 0.018, 0.042), vec3(0.04, 0.056, 0.095), pow(clamp(uv.y / HORIZON, 0.0, 1.0), 2.0));
  float md = length(p - moonAt);
  col += vec3(0.75, 0.8, 0.9) * 0.02 / (md * 6.0 + 0.12) * lightK;
  vec2 sg = floor(p * 170.0);
  float star = step(0.9935, kHash(sg)) * (0.55 + 0.45 * sin(uTime * 1.7 + kHash(sg + 9.0) * 40.0));
  col += vec3(0.8, 0.85, 1.0) * star * 0.55 * smoothstep(0.05, 0.12, md);
  float moon = smoothstep(0.036 + px, 0.036 - px, md);
  col = mix(col, vec3(0.86, 0.88, 0.8) * (0.82 + 0.18 * kFbm(p * 60.0)), moon);
  float bank = smoothstep(0.3, 0.75, kFbm(p * vec2(2.0, 5.0) + vec2(uTime * 0.01 - uDark * 0.5, 0.0)) + 0.9 * uDark - 0.35);
  col = mix(col, vec3(0.03, 0.036, 0.05) + vec3(0.07, 0.075, 0.09) * exp(-md * 5.0) * (1.0 - 0.6 * uDark), bank * (0.25 + 0.75 * uDark));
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
    col = mix(gr * (0.3 + 1.25 * lightK), vec3(0.018, 0.028, 0.042), exp(-gy * 16.0));
    heat = 0.17 + 0.1 * tex + 0.05 * smoothstep(0.55, 0.95, blades);
  }
  // two rocks, still a little warm from the day
  for (int i = 0; i < 2; i++) {
    vec2 c = i == 0 ? vec2(-0.3 * asp, land + 0.2) : vec2(0.37 * asp, land + 0.1);
    vec2 r = i == 0 ? vec2(0.125, 0.075) : vec2(0.07, 0.042);
    float d = rock(p, c, r);
    float lit = clamp(dot(normalize(p - c), moonDir), 0.0, 1.0);
    vec3 rc = vec3(0.022, 0.026, 0.032) + vec3(0.11, 0.125, 0.15) * lit * (0.5 + kFbm(p * 30.0)) * lightK;
    // it sits in the grass: its foot fades into the blades instead of ending on a line
    float foot = 1.0 - smoothstep(c.y + r.y * 0.08, c.y + r.y * 0.55, p.y + 0.012 * (kNoise(vec2(p.x * 190.0, 3.0)) - 0.5));
    col *= 1.0 - 0.35 * lightK * smoothstep(0.05, -0.01, ell(p, c + vec2(-0.03, r.y * 0.45), r * vec2(1.1, 0.35)));
    col = mix(col, rc, smoothstep(px, -px, d) * foot);
    heat = mix(heat, 0.44, smoothstep(0.03, -0.03, d) * foot);
  }

  // the animal (it runs to the left)
  vec2 prey = mix(uPrey0, uPrey1, side);
  float stp = mix(uStep.x, uStep.y, side);
  vec2 feetAt = vec2((prey.x - 0.5) * asp, prey.y);
  float s = mix(0.07, 0.15, smoothstep(HORIZON + 0.1, 0.95, prey.y));
  vec2 q = (p - feetAt) / s;
  q = vec2(-q.x, -q.y - 0.02 * abs(sin(stp)));
  float d = mouse(q, stp);
  col *= 1.0 - 0.6 * lightK * smoothstep(0.5, 0.0, length(vec2(q.x * 0.55, (q.y + 0.02) * 3.0)));      // its moon shadow
  float rim = clamp((mouse(q + vec2(-moonDir.x, -moonDir.y) * 0.05, stp) - d) / 0.05, 0.0, 1.0);
  vec3 fur = vec3(0.06, 0.052, 0.046) * (0.2 + 0.8 * lightK) + vec3(0.36, 0.38, 0.42) * rim * rim * lightK;
  fur += vec3(0.5, 0.52, 0.5) * lightK * smoothstep(0.02, 0.006, length(q - vec2(0.5, 0.235)));          // the eye catches the moon
  col = mix(col, fur, smoothstep(px / s, -px / s, d) * (0.12 + 0.88 * lightK));
  // The pit organ is a pinhole camera with few receptors: a soft, coarse picture.
  heat = mix(heat, warmth(q), smoothstep(0.15, -0.09, d));

  // the reaching hand is the real arm, drawn over this picture (arm.js); here only its shadow on the ground
  vec3 H = mix(uHand0, uHand1, side);
  col *= 1.0 - 0.4 * lightK * smoothstep(0.75 * H.z, 0.0, length(p - vec2((H.x - 0.5) * asp + 0.02, H.y + 0.015)));

  col = 1.0 - exp(-col * vec3(3.3, 3.6, 4.1));                                                // eyes used to the dark: moonlight is enough to see by
  col += (kHash(sv * view + fract(uTime) * 61.0) - 0.5) * 0.02;                               // the grain of seeing in the dark
  heat += (kNoise(sv * view / 5.0 + vec2(uTime * 3.1, uTime * 2.3)) - 0.5) * 0.05;
  vec3 seen = mix(col, heatColour(heat), 0.9 * smoothstep(0.08, 0.5, heat));
  col = mix(col, seen, side);
  col *= 1.0 - 0.3 * dot(sv - 0.5, sv - 0.5);
  gl_FragColor = vec4(col, 1.0);
}`;

export async function infrared(ctx) {
  const { clamp, lerp, smooth, TAU, track, splinePoints, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Night', s: 3 }, { label: 'Dark', s: 3.2 }, { label: 'Strike', s: 2.6, turn: true }, { label: 'Caught', s: 2.6 }], { hold: 1.4, still: 10.9 });
  const run = track(splinePoints([[1.08, 0.6], [0.88, 0.63], [0.72, 0.7], [0.6, 0.76], [0.5, 0.8], [0.42, 0.84]], false, 10));
  const flee = track(splinePoints([[0.42, 0.84], [0.34, 0.81], [0.26, 0.75], [0.2, 0.7], [0.17, 0.66]], false, 8));
  const REST = [0.62, 1.3], SEEN = [0.72, 0.73], P = [[0, 0], [0, 0]], H = [[0, 0, 0.3], [0, 0, 0.3]], step = [0, 0], cam = [0.5, 0.5], press = [0, 0];
  let dark = 0, zoom = 1;
  const sh = ctx.shader({ frag: INFRARED, uniforms: { uPrey0: P[0], uPrey1: P[1], uStep: step, uHand0: H[0], uHand1: H[1], uDark: 0, uZoom: 1, uCam: cam } });
  // everything below is a pure function of the story's time
  function frame() {
    const T = st.t;
    const along = run.len * (0.45 * st.span(0, 2.8) + 0.55 * st.span(3.6, 7.2));
    run.at(along, P[1]);
    const bolt = st.span(8.25, 10.9, ease.out);                 // the original's hand lands on bare ground and the animal bolts
    if (bolt > 0) flee.at(flee.len * bolt, P[0]); else { P[0][0] = P[1][0]; P[0][1] = P[1][1]; }
    step[1] = along * 70; step[0] = (along + flee.len * bolt) * 70;
    const reach = 0.42 * st.span(6.0, 7.4) + 0.58 * st.span(7.7, 8.2, ease.in);
    const goal = [SEEN, [P[1][0] + 0.012, P[1][1] - 0.025]];     // where it was last seen | where its heat is now
    for (let i = 0; i < 2; i++) {
      const lift = i ? 0 : 0.5 * st.span(9.3, 10.6);            // the empty hand comes back
      H[i][0] = lerp(REST[0], goal[i][0], reach - lift * 0.4); H[i][1] = lerp(REST[1], goal[i][1], reach - lift * 0.4); H[i][2] = lerp(0.36, 0.2, reach);
      press[i] = st.span(8.0, 8.5) * (i ? 1 : 1 - st.span(9.3, 10.2));
    }
    const push = st.span(5.6, 7.8) - st.span(9.1, 10.8);       // in for the strike, back out for what came of it
    cam[0] = lerp(0.5, 0.56, push); cam[1] = lerp(0.5, 0.7, push);
    dark = st.span(3.0, 4.6) - 0.8 * st.span(8.9, 10.4);        // the cloud passes: the moon shows who has it
    zoom = 1 + 0.5 * push;
    sh.set('uPrey0', P[0]); sh.set('uPrey1', P[1]); sh.set('uStep', step); sh.set('uHand0', H[0]); sh.set('uHand1', H[1]);
    sh.set('uDark', dark); sh.set('uZoom', zoom); sh.set('uCam', cam);
  }
  ctx.loop((t) => { frame(); sh.draw(t); }, { alive: true });   // stars, clouds and grain go on while the story is paused

  // How it is sensed: heat warms a thin membrane, and TRPA1 channels in its nerve endings open.
  ctx.canvas2d((g, v, t) => {
    if (!v.perfect) return;
    const warm = 0.22 + 0.78 * smooth(0.6, 0.84, run.at(run.len * (0.45 * st.span(0, 2.8) + 0.55 * st.span(3.6, 7.2)))[1]);
    const big = v.w > 560, iw = clamp(v.w * 0.42, 150, 250), ih = Math.round(iw * 0.56), ix = 10, iy = ctx.split ? 36 : 10;      // below the side's name when both sides show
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
  }, { alive: true });
  // the hand that strikes: the body's own arm, cool in moonlight for the eye, glowing in the heat picture
  const arm = await reachArm(ctx);
  if (arm) ctx.loop(() => arm.frame((i, a) => {
    const lit = 1 - 0.86 * dark, m = 0.05 + 0.5 * lit, f = 0.05 + 0.12 * lit;
    return { x: (H[i][0] - 0.5) * a, y: H[i][1], fromX: 0.12 * a, fromY: 1.9, unit: HAND * H[i][2] * (1 - 0.06 * press[i]), dip: 0.3 + 0.25 * press[i],
      cx: (cam[0] - 0.5) * a, cy: cam[1], zoom, heat: i ? 0.92 : 0, key: [0.8 * m, 0.88 * m, m], fill: [0.75 * f, 0.85 * f, f] };
  }));
  return null;
}

/* ---------- magnetoreception: a walk to a far hut, the fog comes down, and only one of them holds the line ---------- */
const FOV = 0.95;                 // how much of the world the view takes in, up and down (radians)
const MAGNETIC = `
uniform vec2 uYaw; uniform float uPitch;
uniform vec2 uPos0; uniform vec2 uPos1;      // where each walker has got to
uniform vec2 uNear;                          // how much closer the hut looks
uniform float uFog;
const float FOV = 0.95;
const float DIP = 1.13;           // how steeply the planet's field dips into the ground here
float ridge(float az, float r, float off) { return kFbm(vec2(cos(az), sin(az)) * r + off); }
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide(), px = FOV / view.y;
  float az = mix(uYaw.x, uYaw.y, side) + (uv.x - 0.5) * asp * FOV, el = (0.5 - uv.y) * FOV + uPitch;
  vec3 d = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  vec3 haze = vec3(0.66, 0.69, 0.72), fogCol = vec3(0.7, 0.72, 0.74);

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
  // the hut they are walking to, due north, a lamp in its window
  float closer = mix(uNear.x, uNear.y, side);
  vec2 L = vec2(mod(az + 3.14159265, 6.2831853) - 3.14159265, el + 0.014) / closer;
  float walls = max(abs(L.x) - 0.03, abs(L.y - 0.012) - 0.012);
  float roof = max(0.024 - L.y, abs(L.x) - 0.037 * (1.0 - (L.y - 0.024) / 0.024));
  float hp = px / closer;
  vec3 hut = mix(vec3(0.3, 0.29, 0.27) * (0.8 + 0.4 * kNoise(L * 900.0)), vec3(0.13, 0.13, 0.15), smoothstep(hp, -hp, roof));
  // seen from close: courses of stone, roof slates, a door, a chimney, and the lamp behind a four-pane window
  float seen = smoothstep(1.6, 4.0, closer);
  hut *= 1.0 - 0.2 * seen * smoothstep(0.4, 0.5, abs(fract(L.y * 300.0) - 0.5)) * step(0.0, roof);
  hut *= 1.0 - 0.16 * seen * smoothstep(0.4, 0.5, abs(fract(L.x * 150.0 + floor(L.y * 300.0) * 0.5) - 0.5)) * step(0.0, roof);
  float door = max(abs(L.x + 0.013) - 0.0052, abs(L.y - 0.0085) - 0.0085);
  hut = mix(hut, vec3(0.16, 0.11, 0.08) * (0.8 + 0.4 * step(0.5, fract(L.x * 520.0))), smoothstep(hp, -hp, door));
  float pane = max(abs(L.x - 0.012), abs(L.y - 0.013)) - 0.0048;
  vec3 lamp = vec3(1.0, 0.78, 0.42) * (1.0 + 0.5 * seen * exp(-dot(L - vec2(0.012, 0.012), L - vec2(0.012, 0.012)) / 0.00001));
  lamp *= 1.0 - 0.75 * seen * smoothstep(0.0005, 0.0002, min(abs(L.x - 0.012), abs(L.y - 0.013)));
  hut = mix(hut, vec3(0.2, 0.17, 0.14), smoothstep(hp, -hp, pane - 0.0009) * seen);
  hut = mix(hut, lamp, smoothstep(hp, -hp, pane));
  hut = mix(hut, haze, 0.35 / closer);
  float chimney = max(abs(L.x + 0.02) - 0.004, abs(L.y - 0.042) - 0.008);
  col = mix(col, vec3(0.2, 0.19, 0.18), smoothstep(hp, -hp, chimney) * (1.0 - 0.35 / closer));
  col = mix(col, hut, smoothstep(hp, -hp, min(walls, roof)));
  col += vec3(1.0, 0.7, 0.35) * (0.18 + 0.2 * seen) * exp(-dot(L - vec2(0.012, 0.013), L - vec2(0.012, 0.013)) / 0.0002);
  col = mix(col, fogCol, 0.97 * uFog);

  // the moor underfoot, sliding by as they walk
  float edge = -0.012 + 0.012 * (ridge(az, 9.0, 21.0) - 0.5);
  if (el < edge + px) {
    float dist = 1.7 / tan(max(-el, 0.004));
    vec2 w = dist * vec2(sin(az), cos(az)) + mix(uPos0, uPos1, side);
    vec3 gr = mix(vec3(0.2, 0.21, 0.12), vec3(0.33, 0.31, 0.18), kFbm(w * 0.07));
    gr = mix(gr, vec3(0.2, 0.15, 0.15), smoothstep(0.5, 0.68, kFbm(w * 0.33 + 7.0)));       // patches of heather
    gr *= 0.74 + 0.4 * kNoise(w * 1.6) * kNoise(w * 5.0 + 3.0);
    vec2 cell = floor(w / 5.0), cc = fract(w / 5.0) - 0.5 - (vec2(kHash(cell + 2.0), kHash(cell + 7.0)) - 0.5) * 0.6;
    float st = length(cc * vec2(1.0, 1.5)) - (0.03 + 0.07 * kHash(cell + 13.0));
    if (kHash(cell) > 0.62) gr = mix(gr, vec3(0.36, 0.37, 0.36) * (0.7 + 0.5 * kNoise(w * 3.0)), smoothstep(0.012, -0.012, st));   // a stone
    gr = mix(gr, haze * 0.86, 1.0 - exp(-dist / 230.0));
    gr = mix(gr, fogCol, uFog * (1.0 - exp(-dist / 11.0)));
    col = mix(col, gr, smoothstep(px, -px, el - edge));
  }

  // What a bird may see (the radical-pair idea): a faint pattern fixed to the field's direction,
  // the same at both ends of the field line, with a band where the view crosses the field at right angles.
  // It is a sense, not light: fog does not hide it.
  vec3 b = vec3(0.0, -sin(DIP), cos(DIP));
  float c = dot(d, b);
  float veil = 0.9 * smoothstep(0.74, 0.985, abs(c)) + 0.62 * exp(-c * c / 0.011);
  veil *= 0.84 + 0.16 * kNoise(vec2(az * 3.0, el * 3.0) + uTime * 0.3);
  col = mix(col, col * 0.55 + vec3(0.2, 0.8, 0.69) * 0.64, veil * 0.7 * side);

  col *= 1.0 - 0.32 * dot(uv - 0.5, uv - 0.5);
  col += (kHash(uv * view + 3.0) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`;

export function magnetic(ctx) {
  const { clamp, smooth, TAU } = ctx.kit;
  const st = ctx.story([{ label: 'Set out', s: 3 }, { label: 'Fog', s: 3, turn: true }, { label: 'Blind', s: 4.6 }, { label: 'Clear', s: 3.2 }], { hold: 1.6, still: 13.2 });
  const TOTAL = 13.8, PACE = 2.6;
  // Which way each walker faces. Without a cue a walker drifts round without knowing it; with the field in
  // view every small drift is seen against the band and put right.
  const facing = (i, T) => (i ? 0.1 * Math.sin(1.25 * T) * smooth(3.4, 5, T) * (1 - smooth(10.4, 11.6, T)) : 2.55 * smooth(4.2, 10.6, T) + 0.03 * Math.sin(1.1 * T));
  const trail = (i, T) => {                                    // the ground covered so far, step by step
    const pts = [[0, 0]];
    let x = 0, y = 0;
    for (let s = 0; s < T; s += 0.1) { const a = facing(i, s + 0.05), d = Math.min(0.1, T - s) * PACE; x += Math.sin(a) * d; y += Math.cos(a) * d; pts.push([x, y]); }
    return pts;
  };
  const yaw = [0, 0], pos = [[0, 0], [0, 0]], closer = [1, 1];
  const sh = ctx.shader({ frag: MAGNETIC, uniforms: { uYaw: yaw, uPitch: 0.1, uPos0: pos[0], uPos1: pos[1], uNear: closer, uFog: 0 } });
  const fog = () => st.span(3, 5.4) - st.span(10.4, 12.6);
  const near = (T) => 1 / (1 - T / (TOTAL * 1.165));           // the hut grows as the distance to it shrinks: the walk ends at its door
  ctx.loop((t) => {
    const T = st.t;
    for (let i = 0; i < 2; i++) { const tr = trail(i, T), e = tr[tr.length - 1]; yaw[i] = facing(i, T); pos[i][0] = e[0]; pos[i][1] = e[1]; }
    closer[0] = 1; closer[1] = near(T);
    sh.set('uYaw', yaw); sh.set('uPos0', pos[0]); sh.set('uPos1', pos[1]); sh.set('uNear', closer);
    sh.set('uPitch', 0.1 + 0.006 * Math.sin(T * 10.5)); sh.set('uFog', fog());
    sh.draw(t);
  }, { alive: true });                                         // the fog drifts on while the story is paused
  ctx.canvas2d((g, v, t) => {
    const T = st.t, i = v.i, a = facing(i, T);
    // the walk seen from above: the hut at the top, the start at the bottom
    const m = clamp(v.w * 0.3, 96, 150), mx = 10, my = v.h - m - 10, far = PACE * TOTAL * 1.12, k = (m - 26) / far;
    panel(g, mx, my, m, m, 12, 0.78);
    const X = (x) => mx + m / 2 + x * k, Y = (y) => my + m - 13 - y * k;
    g.fillStyle = '#d8d2c4'; g.fillRect(X(0) - 5, Y(far) + 1, 10, 7);
    g.beginPath(); g.moveTo(X(0) - 7, Y(far) + 1); g.lineTo(X(0), Y(far) - 5); g.lineTo(X(0) + 7, Y(far) + 1); g.fillStyle = '#8f8a82'; g.fill();
    g.fillStyle = '#ffc56b'; g.fillRect(X(0) + 1, Y(far) + 3, 2.5, 2.5);
    g.setLineDash([2, 4]); g.strokeStyle = 'rgba(232,235,242,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(far) + 10); g.stroke(); g.setLineDash([]);
    const tr = trail(i, T), e = tr[tr.length - 1];
    g.strokeStyle = v.perfect ? ctx.accent : '#e8ebf2'; g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); tr.forEach((p, n) => (n ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke();
    g.save(); g.translate(X(e[0]), Y(e[1])); g.rotate(a);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 4.5); g.lineTo(0, 2); g.lineTo(-4.5, 4.5); g.fill();
    g.restore();
    if (!v.perfect) return;
    // where the field dips into the ground: the way north
    const turn = ((-a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    const x = v.w / 2 + turn / FOV * v.h, y = Math.max(34, (0.5 + 0.1 / FOV) * v.h - (0.05 + 0.05 * near(T)) / FOV * v.h);
    if (x < 34 || x > v.w - 34 || y < 30) return;
    panel(g, x - 29, y - 24, 58, 22, 11, 0.7);
    label(g, ctx.kit, 'North', x, y - 13, { size: 12, color: '#e8ebf2', align: 'center', weight: 600 });
  });
  return null;
}

/* ---------- electroreception: a hand sweeps the sea floor; a fish lies buried, and its body gives off a field ---------- */
const ELECTRIC = SHAPES + `
uniform vec3 uHand0; uniform vec3 uHand1;    // the palm: x, y (view units: x right, y down, the view is 1 high, origin in the middle) and how hard it presses
uniform vec2 uLair; uniform vec2 uFish;      // where the fish lies buried, and where the flushed one has got to
uniform float uTurn0; uniform float uTurn;
uniform float uOut; uniform float uPuff; uniform float uShow;
uniform float uZoom; uniform vec2 uCam;
float web(vec2 p) { return 1.0 - abs(2.0 * kNoise(p) - 1.0); }
float reach(float r) { return 1.0 / (1.0 + pow(r / 0.21, 3.0)); }          // how the field fades with distance (shown wider than life)
vec2 turned(vec2 f, float a) { float cs = cos(a), sn = sin(a); return vec2(f.x * cs + f.y * sn, -f.x * sn + f.y * cs); }
// A flatfish from above: one smooth leaf of a body, a fringe of fin down each side, a fan of a tail.
float fishHalf(float x) { float u = clamp((x - 0.004) / 0.118, -1.0, 1.0); return 0.066 * pow(max(0.0, 1.0 - u * u), 0.62) * (1.0 - 0.12 * u); }
float fishBody(vec2 q) { return max(abs(q.y) - fishHalf(q.x), abs(q.x - 0.004) - 0.1178); }
float fishFins(vec2 q) { float m = smoothstep(-0.112, -0.065, q.x) * smoothstep(0.09, 0.035, q.x); return max(abs(q.y) - fishHalf(q.x) - 0.019 * m, abs(q.x - 0.004) - 0.1178); }
float fishTail(vec2 q) { float t = mix(0.013, 0.05, smoothstep(-0.122, -0.2, q.x)); return max(max(abs(q.y) - t, length(vec2((q.x + 0.15) * 0.9, q.y)) - 0.062), q.x + 0.1); }
float flatfish(vec2 q) { return min(fishFins(q), fishTail(q)); }
void main() {
  vec2 uv = kUv(), view = kView();
  float asp = view.x / view.y, side = kSide(), px = 1.0 / (view.y * uZoom);
  vec2 p = uCam + vec2((uv.x - 0.5) * asp, uv.y - 0.5) / uZoom;
  float outK = uOut * side;
  vec2 fishAt = mix(uLair, uFish, side);

  // the fish: x runs along it, the head at +x. Buried, it is only a dent in the ripples.
  vec2 q = turned(p - fishAt, mix(uTurn0, uTurn, side));
  q.y += 0.012 * sin(q.x * 30.0 - uTime * 14.0) * outK * smoothstep(0.02, -0.2, q.x);
  float fishD = flatfish(q);
  float lairD = flatfish(turned(p - uLair, uTurn0));
  float over = smoothstep(0.012, -0.03, lairD);

  // sand ripples, lit from one side
  vec2 w = p * 7.0;
  float warp = kFbm(w * 0.35) * 3.0;
  float ph = (w.y * 0.94 + w.x * 0.34 + warp) * 5.2;
  float lit = cos(ph) * (1.0 - 0.8 * over);
  float grain = kHash(floor(uv * view / 1.5));
  vec3 sand = vec3(0.74, 0.66, 0.5) * (0.8 + 0.12 * lit + 0.1 * (grain - 0.5) + 0.16 * (kFbm(w * 0.8 + 4.0) - 0.5));
  sand *= 1.0 - 0.13 * smoothstep(0.014, 0.0, abs(lairD + 0.004)) + 0.05 * over * (kNoise(p * 80.0) - 0.3);     // the faint rim of its body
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
  // the fish itself, once it is out of the sand: mottled like the sea floor, darker at its fringe of fins
  sand *= 1.0 - 0.3 * outK * smoothstep(0.03, -0.02, flatfish(q - vec2(0.012, 0.018)));
  vec3 fc = mix(vec3(0.6, 0.51, 0.37), vec3(0.8, 0.71, 0.53), kFbm(q * 34.0)) * (0.74 + 0.26 * smoothstep(0.0, -0.03, fishD));
  fc = mix(fc, vec3(0.44, 0.36, 0.25), 0.8 * smoothstep(0.7, 0.8, kNoise(q * 80.0)));
  // its skin: ringed spots like pebbles, a side line that arches over the gill, and the gill cover's edge
  vec2 sq = q * 30.0, si = floor(sq), sf = fract(sq) - 0.5;
  float sr = length(sf - (vec2(kHash(si), kHash(si + 7.0)) - 0.5) * 0.5);
  fc = mix(fc, vec3(0.3, 0.23, 0.15), step(0.6, kHash(si + 3.0)) * smoothstep(0.2, 0.15, sr) * (0.5 + 0.5 * smoothstep(0.04, 0.1, sr)));
  fc *= 1.0 - 0.22 * smoothstep(0.0035, 0.0, abs(q.y + 0.004 - 0.018 * exp(-pow((q.x - 0.045) / 0.03, 2.0)))) * step(-0.1, q.x) * step(q.x, 0.085);
  fc *= 1.0 - 0.28 * smoothstep(0.004, 0.0, abs(length(q - vec2(0.03, 0.0)) - 0.047)) * step(0.05, q.x);
  // the fins and the tail: thinner, paler, with fine rays
  float finK = max(smoothstep(-0.003, 0.004, fishBody(q)), smoothstep(-0.1, -0.115, q.x));
  float rays = 0.5 + 0.5 * sin((q.x * 0.55 + abs(q.y) * (q.x < -0.1 ? 0.25 : 1.0)) * 560.0 + (q.x < -0.1 ? q.y * 900.0 / (0.3 + abs(q.x + 0.1) * 30.0) : 0.0));
  fc = mix(fc, vec3(0.62, 0.54, 0.4) * (0.72 + 0.34 * rays), finK * 0.9);
  fc *= 1.0 - 0.25 * smoothstep(0.004, 0.0, abs(fishBody(q))) * step(-0.1, q.x);
  sand = mix(sand, fc, outK * smoothstep(px, -px, fishD));
  for (int i = 0; i < 2; i++) {                                                                               // its two eyes poke out
    vec2 e = q - (i == 0 ? vec2(0.072, -0.017) : vec2(0.064, 0.021));
    sand = mix(sand, vec3(0.12, 0.1, 0.08), smoothstep(0.0075, 0.0055, length(e)));
    sand = mix(sand, vec3(0.85), smoothstep(0.0025, 0.0012, length(e - vec2(0.002, -0.002))));
  }
  // light through the waves above
  vec2 cq = p * 4.4; float tt = uTime * 0.35;
  vec2 wq = cq + 0.7 * vec2(kNoise(cq * 0.7 + tt), kNoise(cq * 0.7 - tt + 9.0));
  float ca = pow(web(wq * 1.3 + vec2(tt * 0.6, 0.0)) * web(wq * 1.9 - vec2(0.0, tt * 0.5) + 4.0), 2.4);
  vec3 col = sand * vec3(0.5, 0.8, 0.86) * (0.74 + 0.85 * ca);
  // the sand it throws up as it bolts
  float puff = uPuff * side;
  float cloud = puff * smoothstep(0.3, 0.0, length(p - uLair) - 0.1 * kFbm(p * 9.0 + uTime * 0.2)) * (0.45 + 0.9 * kFbm((p - uLair) * 11.0 + vec2(0.0, -uTime * 0.25)));
  col = mix(col, vec3(0.5, 0.56, 0.5) * (0.8 + 0.5 * ca), clamp(cloud, 0.0, 0.92));
  col *= 1.0 - 0.5 * dot(p, p);

  // The field of the fish: a weak battery made by its gills and mouth, so the lines loop from head to tail
  // and beat with its breathing. It reaches the hand only close by.
  vec3 H = mix(uHand0, uHand1, side);
  float hdist = length(p - H.xy);
  vec2 dp = q - vec2(0.04, 0.0);
  float r = length(dp) + 0.0001, ct = dp.x / r, st2 = 1.0 - ct * ct;
  float beat = 0.5 + 0.5 * sin(uTime * 4.6);
  float lines = 1.0 - smoothstep(0.0, 0.13, abs(fract(log(st2 / r + 0.00001) * 1.55 - 0.1 * beat) - 0.5));
  float close = max(smoothstep(0.4, 0.1, hdist), uShow);
  float fld = (0.85 * lines + 0.22) * reach(r) * close * (0.72 + 0.28 * beat) * smoothstep(0.0, 0.06, st2) * smoothstep(0.01, 0.035, r);
  vec3 glow = vec3(0.36, 1.0, 0.9);
  col += side * glow * (fld * 0.95 + 0.3 * smoothstep(0.012, -0.03, fishD) * close * reach(r)) * (1.0 - 0.8 * clamp(cloud, 0.0, 1.0));

  // the hand's shadow on the sand, soft, and closer under it as it presses down
  vec2 from = vec2(-0.3 * asp, 1.6);
  float size = 0.2 * (1.0 - 0.07 * H.z);
  // (the hand itself is the real arm, drawn over this picture: arm.js)
  vec2 hs = handFrame(p - vec2(0.03, 0.045) * (1.0 - 0.85 * H.z), H.xy, from, size);
  col *= 1.0 - 0.4 * smoothstep(0.2, -0.12, hand(hs, 0.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export async function electric(ctx) {
  const { lerp, track, splinePoints, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Search', s: 5 }, { label: 'Found', s: 3.2, turn: true }, { label: 'Flushed out', s: 3.4 }], { hold: 1.5, still: 10.4 });
  const aspect = () => (ctx.split ? ctx.w / 2 : ctx.w) / Math.max(1, ctx.h);
  const H = [[0, 0, 0], [0, 0, 0]], lair = [0, 0], fishAt = [0, 0], cam = [0, 0];
  let zoom = 1, felt = 0;
  const sh = ctx.shader({ frag: ELECTRIC, uniforms: { uHand0: H[0], uHand1: H[1], uLair: lair, uFish: fishAt, uTurn0: 0.55, uTurn: 0.55, uOut: 0, uPuff: 0, uShow: 0, uZoom: 1, uCam: cam } });
  let made = 0, sweep = null, away = null;
  ctx.loop((t) => {
    const T = st.t, a = aspect();
    if (Math.abs(a - made) > 0.002) {                           // the paths, laid out for this shape of view
      made = a;
      sweep = track(splinePoints([[-0.2 * a, 0.8], [-0.3 * a, 0.28], [-0.24 * a, -0.18], [-0.02 * a, -0.34], [0.2 * a, -0.27], [0.21 * a, -0.08], [0.14 * a, 0.14], [0.0, 0.3], [-0.12 * a, 0.4]], false, 10));
      away = track(splinePoints([[0.13 * a, -0.06], [0.13 * a + 0.1, -0.1], [0.27 * a, -0.2], [0.29 * a, -0.29], [0.2 * a, -0.34]], false, 10));
    }
    lair[0] = 0.13 * a; lair[1] = -0.06;
    // the same sweep for both hands, slowing as it nears the place
    const d = (s) => sweep.len * (0.69 * ease.inOut(Math.min(1, s / 5)) + 0.31 * ease.inOut(Math.max(0, Math.min(1, (s - 5.2) / 6))));
    sweep.at(d(T), H[0]); H[0][2] = 0;
    // the perfect hand feels the field, stops, and comes down on the spot
    const stay = st.span(4.5, 6.2), pos = sweep.at(d(Math.min(T, 4.9)));
    H[1][0] = lerp(pos[0], lair[0] - 0.035, stay); H[1][1] = lerp(pos[1], lair[1] + 0.085, stay);
    H[1][2] = st.span(7.0, 8.0, ease.in) - 0.7 * st.span(8.25, 9.2);
    const go = st.span(8.15, 11.3, ease.out), e = away.at(away.len * go), e2 = away.at(Math.min(away.len, away.len * go + 0.02));
    fishAt[0] = e[0]; fishAt[1] = e[1];
    const push = st.span(4.4, 6.2) - 0.75 * st.span(8.3, 10);
    cam[0] = lair[0] * push; cam[1] = lair[1] * push;
    sh.set('uHand0', H[0]); sh.set('uHand1', H[1]); sh.set('uLair', lair); sh.set('uFish', fishAt);
    sh.set('uTurn', go > 0 ? Math.atan2(e2[1] - e[1], e2[0] - e[0]) : 0.55);
    sh.set('uOut', st.span(8.1, 8.45)); sh.set('uPuff', st.span(8.0, 8.4) * (1 - st.span(8.7, 10.6)));
    zoom = 1 + 0.55 * push;
    felt = (0.75 + 0.25 * Math.sin(t * 4.6)) / (1 + (Math.hypot(H[1][0] - fishAt[0], H[1][1] - fishAt[1]) / 0.21) ** 3);     // how strongly the field reaches the hand
    sh.set('uShow', st.span(5.4, 6.4) * (1 - st.span(8.6, 10))); sh.set('uZoom', zoom); sh.set('uCam', cam);
    sh.draw(t);
  }, { alive: true });                                         // the water and the fish's pulse go on while the story is paused
  // the hand: the body's own arm, in the green light of shallow water; the perfect one glows where it feels the field
  const arm = await reachArm(ctx);
  if (arm) ctx.loop(() => arm.frame((i, a) => ({
    x: H[i][0], y: H[i][1], fromX: -0.3 * a, fromY: 1.6, unit: HAND * 0.2 * (1 - 0.07 * H[i][2]), dip: 0.12 + 0.3 * H[i][2],
    cx: cam[0], cy: cam[1], zoom, key: [0.72, 0.86, 0.84], fill: [0.36, 0.5, 0.52], glow: i ? [0.08 * felt, 0.3 * felt, 0.26 * felt] : [0, 0, 0],
  })), { alive: true });
  return null;
}
