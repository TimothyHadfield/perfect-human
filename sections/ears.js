// Ears: hearing a place by its echoes, and ears that shed heat (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word; the mechanisms are drawn as the science has them
// (sources and the values that only drive a picture: docs/visual-sources.md).

const Q = new URL(import.meta.url).search;
const M = await import('./throat/model.js' + Q);      // the site's real body model and the shared 3D helpers

function label(g, kit, s, x, y, { size = 12, color = '#c9d1e0', align = 'left', weight = 500 } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(6,8,12,.8)'; g.lineJoin = 'round'; g.strokeText(s, x, y);
  g.fillStyle = color; g.fillText(s, x, y);
}

/* ================= 1. echolocation ================= */
// A courtyard in the dark, from where the listener stands. Nothing is lit: a surface shows only when
// its echo has come back, nearest first. Metres; the listener's head is at (0, 1.6, 0) facing -z.
const V = 4;             // metres of the scene heard per second: sound slowed about 43 times, there and back
const SPAN = 3.4;        // seconds until the far wall's echo is back
const moth = (t) => [1.0 + 0.5 * Math.sin(t * 0.9), 1.6 + 0.18 * Math.sin(t * 1.7), -5.3 + 0.4 * Math.cos(t * 0.7)];
// What sends an echo back, for the two ear traces and the sound: [x, z, strength, only fine hearing finds it]
const THINGS = [[-0.9, -3.3, 0.5, 0], [1.6, -3, 0.8, 0], [-2.6, -2.5, 1, 0], [-2.6, -5, 1, 0], [-2.6, -7.5, 0.9, 0], [-2.6, -10, 0.8, 0],
  [-1.2, -9.6, 0.8, 0], [2.3, -6, 1, 0], [0, -12, 1.8, 0], [0.2, -7, 0.6, 1]];
// The story: stand and click, walk on clicking, meet a wire fence across the way.
const CLICKS = [0.3, 3.2, 5, 6.9, 8.6, 10.6, 12.2];       // story seconds
const STRIDE = 1.1;                                       // walking speed, metres a second
const FENCE = 6.72;                                       // metres walked when the body meets the wires at z = -7
const gait = (x) => (x < 0 ? 0 : x < 0.8 ? x * x / 1.6 : x - 0.4);
const HIT = 3 + 0.4 + FENCE / STRIDE;                     // the story second the Original walks into them

const ECHO_FRAG = `
uniform vec2 uYaw;     // the head's turn (Original, Perfect)
uniform vec2 uZ;       // how far each listener has walked
uniform vec4 uBob;     // each head's sway and bob as it walks: x, y (Original), x, y (Perfect)
uniform vec2 uFelt;    // the Original has walked into the wires: they are felt, not heard (glow, flash)
uniform float uA;      // seconds since the last click
uniform float uB;      // ... and since the one before
uniform vec3 uMoth;
const float V = 4.0;
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdCyl(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y - h * 0.5) - h * 0.5); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdCap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// Everything that stands in the courtyard (the ground and the walls are pn, and found exactly below).
// fine = 1: the things as they are; each is skipped while the ray is still off from it.
// fine = 0: what coarse hearing makes of them: swollen, melted together, nothing small or thin.
float things(vec3 p, float fine) {
  float d = 1e3;
  if (fine > 0.5) {
    float off = abs(p.x + 2.6) - 0.5;                                              // four columns and their beam
    if (off > 0.5) d = min(d, off);
    else {
      float ci = clamp(floor((-p.z - 1.25) / 2.5), 0.0, 3.0);
      vec3 q = p - vec3(-2.6, 0.0, -2.5 - 2.5 * ci);
      float col = sdCyl(q, 0.25, 3.2) + 0.012 * cos(atan(q.z, q.x) * 14.0);
      col = min(col, min(sdBox(q - vec3(0.0, 0.1, 0.0), vec3(0.34, 0.1, 0.34)), sdBox(q - vec3(0.0, 3.1, 0.0), vec3(0.33, 0.1, 0.33))));
      d = min(d, min(col, sdBox(p - vec3(-2.6, 3.4, -6.25), vec3(0.36, 0.18, 5.2))));
    }
    vec3 tp = p - vec3(2.3, 0.0, -6.0);                                            // a tree
    off = length(tp - vec3(0.1, 2.3, 0.0)) - 2.4;
    if (off > 0.4) d = min(d, off);
    else {
      float crown = length(tp - vec3(0.1, 3.2, 0.0)) - 1.2;
      crown += 0.16 * sin(tp.x * 6.0 + 1.0) * sin(tp.y * 6.5) * sin(tp.z * 6.0 + 2.0) + 0.05 * sin(tp.x * 19.0) * sin(tp.y * 17.0 + 1.0) * sin(tp.z * 18.0);
      float tree = min(sdCap(tp, vec3(0.0), vec3(0.05, 2.3, 0.0), 0.16), sdCap(tp, vec3(0.03, 1.5, 0.0), vec3(0.6, 2.4, 0.2), 0.06));
      d = min(d, min(tree, crown * 0.6));
    }
    vec3 bp = p - vec3(1.6, 0.0, -3.0);                                            // a bench
    off = length(bp - vec3(0.0, 0.5, -0.05)) - 0.95;
    if (off > 0.3) d = min(d, off);
    else {
      float bench = sdBox(bp - vec3(0.0, 0.44, 0.0), vec3(0.75, 0.035, 0.2));
      bench = min(bench, sdBox(vec3(abs(bp.x) - 0.62, bp.y - 0.2, abs(bp.z) - 0.15), vec3(0.03, 0.2, 0.03)));
      bench = min(bench, sdBox(bp - vec3(0.0, 0.8, -0.2), vec3(0.75, 0.13, 0.02)));
      d = min(d, min(bench, sdBox(vec3(abs(bp.x) - 0.62, bp.y - 0.6, bp.z + 0.2), vec3(0.03, 0.2, 0.02))));
    }
    d = min(d, length(p - vec3(-0.9, 0.2, -3.3)) - 0.2);                           // a ball
    vec3 hp = p - vec3(-1.2, 0.0, -9.6);                                           // someone standing
    off = length(hp - vec3(0.0, 0.9, 0.0)) - 1.0;
    if (off > 0.3) d = min(d, off);
    else {
      vec3 lp = vec3(abs(hp.x), hp.y, hp.z);
      float man = smin(sdCap(hp, vec3(0.0, 0.95, 0.0), vec3(0.0, 1.38, 0.0), 0.17), length(hp - vec3(0.0, 1.66, 0.0)) - 0.105, 0.05);
      man = smin(man, sdCap(lp, vec3(0.09, 0.0, 0.0), vec3(0.1, 0.92, 0.0), 0.075), 0.04);
      d = min(d, smin(man, sdCap(lp, vec3(0.23, 1.38, 0.0), vec3(0.27, 0.85, 0.03), 0.05), 0.04));
    }
    off = sdBox(p - vec3(1.25, 0.75, -7.0), vec3(2.87, 0.78, 0.03));               // a fence of thin wire, across the way
    if (off > 0.25) d = min(d, off);
    else {
      float bar = max(length(vec2(mod(clamp(p.x, -1.6, 4.1) + 1.6, 0.3) - 0.15, p.z + 7.0)) - 0.012, p.y - 1.5);
      float rail = min(length(vec2(p.y - 1.5, p.z + 7.0)), length(vec2(p.y - 0.25, p.z + 7.0))) - 0.014;
      d = min(d, max(min(bar, rail), max(-1.6 - p.x, p.x - 4.1)));
    }
    vec3 mp = p - uMoth;                                                           // a moth on the wing
    if (length(mp) > 0.3) d = min(d, length(mp) - 0.2);
    else {
      vec3 wr = vec3(0.04, 0.005, 0.03), wq = vec3(abs(mp.x) - 0.045, mp.y - abs(mp.x) * 0.9 * sin(uTime * 34.0), mp.z);
      float k0 = length(wq / wr), k1 = length(wq / (wr * wr));
      d = min(d, min(sdCap(mp, vec3(0.0, 0.0, -0.025), vec3(0.0, 0.0, 0.025), 0.011), k0 * (k0 - 1.0) / max(k1, 0.001)));
    }
    return d;
  }
  float ci = clamp(floor((-p.z - 1.25) / 2.5), 0.0, 3.0);
  d = min(sdCyl(p - vec3(-2.6, 0.0, -2.5 - 2.5 * ci), 0.35, 3.2), sdBox(p - vec3(-2.6, 3.4, -6.25), vec3(0.36, 0.18, 5.2)) - 0.1);
  vec3 tp = p - vec3(2.3, 0.0, -6.0);
  d = smin(d, smin(sdCap(tp, vec3(0.0), vec3(0.05, 2.3, 0.0), 0.26), length(tp - vec3(0.1, 3.2, 0.0)) - 1.2, 0.5), 0.5);
  d = smin(d, sdBox(p - vec3(1.6, 0.3, -3.0), vec3(0.7, 0.2, 0.15)) - 0.14, 0.5);
  d = smin(d, length(p - vec3(-0.9, 0.2, -3.3)) - 0.25, 0.5);
  vec3 hp = p - vec3(-1.2, 0.0, -9.6);
  d = smin(d, smin(sdCap(hp, vec3(0.0, 0.15, 0.0), vec3(0.0, 1.35, 0.0), 0.26), length(hp - vec3(0.0, 1.66, 0.0)) - 0.2, 0.3), 0.5);
  return d;
}
vec3 normalAt(vec3 p, float fine) {
  vec2 e = vec2(mix(0.03, 0.003, fine), -mix(0.03, 0.003, fine));
  return normalize(e.xyy * things(p + e.xyy, fine) + e.yyx * things(p + e.yyx, fine) + e.yxy * things(p + e.yxy, fine) + e.xxx * things(p + e.xxx, fine));
}
// How bright a place at distance d is now: nothing until its echo is back, a bright edge as it arrives,
// then a fading memory.
float heard(float d, float tau) {
  float a = uA * V - d, b = uB * V - d;
  return (a > 0.0 ? 1.5 * exp(-a * 2.4) + exp(-a / tau) : 0.0) + (b > 0.0 ? exp(-b / tau) : 0.0);
}
vec3 view(vec3 ro, vec3 rd, float fine, vec2 px) {
  // the ground, the wall along the left, the off wall with its arched doorway
  float end = 40.0;
  vec3 pn = vec3(0.0);
  if (rd.y < 0.0) { end = -ro.y / rd.y; pn = vec3(0.0, 1.0, 0.0); }
  if (rd.x < 0.0) { float tt = (-4.6 - ro.x) / rd.x; if (tt < end && ro.y + rd.y * tt < 4.2) { end = tt; pn = vec3(1.0, 0.0, 0.0); } }
  if (rd.z < 0.0) {
    float tt = (-12.05 - ro.z) / rd.z;
    vec3 q = ro + rd * tt;
    bool door = abs(q.x) < 0.75 && (q.y < 2.1 || length(q.xy - vec2(0.0, 2.1)) < 0.75);
    if (tt < end && q.y < 4.2 && !door) { end = tt; pn = vec3(0.0, 0.0, 1.0); }
  }
  float t = 0.02, d = 1.0, close = 1e3, tc = 0.0;
  bool hit = false;
  for (int i = 0; i < 40; i++) {
    d = things(ro + rd * t, fine);
    if (d / t < close) { close = d / t; tc = t; }
    if (d < 0.0015 * t + 0.0005) { hit = true; break; }
    t += d * 0.92;
    if (t > end) break;
  }
  if (!hit && t < end && d < 0.02 * t) hit = true;          // ran out of steps right at a surface
  bool wall = !hit && end < 39.0;
  if (wall) t = end;
  vec3 p = ro + rd * t;
  if (fine > 0.5) {
    if (!hit && !wall) return vec3(0.0);
    vec3 n = hit ? normalAt(p, 1.0) : pn;
    float face = max(dot(n, -rd), 0.0);
    vec3 q = p + n * 0.1;
    float ao = hit ? clamp(min(things(q, 1.0), q.y) / 0.1, 0.0, 1.0) : clamp(things(q, 1.0) / 0.3, 0.0, 1.0);
    float grain = 0.8 + 0.2 * kNoise(p.xz * 9.0 + p.y * 7.0);
    float lines = 1.0;
    if (wall && pn.y > 0.5) { vec2 g = abs(fract(p.xz / 0.8) - 0.5); lines = smoothstep(0.0, 0.02 + 0.005 * t, 0.5 - max(g.x, g.y)); }          // paving
    if (wall && pn.y < 0.5) { vec2 c = pn.z > 0.5 ? p.xy : p.zy; vec2 g = abs(fract(vec2(c.x / 0.6 + step(1.0, mod(c.y / 0.3, 2.0)) * 0.5, c.y / 0.3)) - 0.5); lines = smoothstep(0.0, 0.06, 0.5 - max(g.x, g.y)); }   // blocks
    float b = (0.2 + 0.8 * pow(face, 1.4)) * (0.3 + 0.7 * ao) * grain * (0.5 + 0.5 * lines) * 1.6 / (1.0 + 0.012 * t * t);
    float a = uA * V - t, edge = a > 0.0 ? exp(-a * 2.4) : 0.0;
    return mix(vec3(0.16, 0.7, 1.0), vec3(0.8, 1.0, 1.0), edge) * b * heard(t, 1.9 * V);
  }
  // coarse hearing: a rough size and a rough place, only for what is big and near
  float b = 0.0;
  if (hit || wall) { vec3 n = hit ? normalAt(p, 0.0) : pn; b = (0.25 + 0.75 * max(dot(n, -rd), 0.0)) * 2.6 / (1.0 + 0.05 * t * t) * heard(t, 1.3 * V); }
  if (!hit) b += 1.3 * exp(-close * 26.0) / (1.0 + 0.05 * tc * tc) * heard(tc, 1.3 * V);       // a blur around each thing
  b *= 0.6 + 0.8 * kNoise(px / 11.0 + floor(uTime * 7.0) * 3.7);
  return vec3(0.46, 0.58, 0.8) * b;
}
void main() {
  vec2 uv = kUv(), vw = kView();
  vec2 p = (uv - 0.5) * 2.0; p.x *= vw.x / vw.y; p.y = -p.y;
  float s = kSide(), yaw = mix(uYaw.x, uYaw.y, s);
  float cy = cos(yaw), sy = sin(yaw);
  vec3 f = normalize(vec3(sy, -0.07, -cy)), r = vec3(cy, 0.0, sy), u = cross(r, f);
  vec2 bob = mix(uBob.xy, uBob.zw, s);
  vec3 ro = vec3(bob.x, 1.6 + bob.y, -mix(uZ.x, uZ.y, s)), rd = normalize(f * 1.12 + r * p.x + u * p.y);
  vec3 c = vec3(0.0);
  if (s < 0.995) c += view(ro, rd, 0.0, uv * vw) * (1.0 - s);
  if (s > 0.005) c += view(ro, rd, 1.0, uv * vw) * s;
  if (uFelt.x > 0.01 && s < 0.995 && rd.z < 0.0) {
    // touch finds what the click did not: the wires, where the body met them, still shaking
    vec3 q = ro + rd * ((-7.0 - ro.z) / rd.z);
    float shake = 0.014 * sin(q.y * 9.0 + uTime * 46.0) * uFelt.y;
    float wire = smoothstep(0.02, 0.004, abs(mod(q.x + shake + 1.6, 0.3) - 0.15)) * step(q.y, 1.5) + smoothstep(0.02, 0.004, abs(q.y - 1.5));
    c += vec3(1.0, 0.86, 0.7) * wire * step(0.0, q.y) * exp(-length(q.xy - vec2(ro.x, 1.2)) * 1.5) * uFelt.x * (1.0 - s) * 1.8;
    c += vec3(0.6, 0.1, 0.05) * uFelt.y * (1.0 - s) * (0.4 + dot(p, p) * 0.5);
  }
  c = 1.0 - exp(-c * 1.5);
  c += vec3(0.012, 0.014, 0.022);
  gl_FragColor = vec4(c, 1.0);
}`;

function echo(ctx) {
  const kit = ctx.kit, { clamp, smooth } = kit;
  const st = M.story(ctx, [{ label: 'Click', s: 3 }, { label: 'Walk', s: 4 }, { label: 'Fence', s: 3, turn: true }, { label: 'Stopped', s: 3.4 }], { hold: 1, still: 9.9 });
  const sh = ctx.shader({ frag: ECHO_FRAG, uniforms: { uYaw: [0, 0], uZ: [0, 0], uBob: [0, 0, 0, 0], uFelt: [0, 0], uA: 99, uB: 99, uMoth: [0, 0, 0] }, maxDpr: 1.25 });
  const over = ctx.canvas();
  let turn = 0, sound = true, moved = 0, from = null, audio = null, tap = -1;

  // Where each listener is at story second t: metres walked, and how fast (0..1).
  // The Original walks on into the wires. The Perfect hears them, slows and stops short.
  function walked(t, perfect) {
    const s = STRIDE * gait(t - 3);
    if (perfect) return s < 5.2 ? s : 5.2 + 0.9 * (1 - Math.exp(-(s - 5.2) / 0.9));
    return t < HIT ? s : FENCE - 0.3 * (1 - Math.exp(-(t - HIT) * 5));
  }
  const head = (t, perfect) => {
    const z = walked(t, perfect), v = clamp((z - walked(t - 0.1, perfect)) / (0.1 * STRIDE), 0, 1), step = z / 0.72 * Math.PI;
    const jolt = !perfect && t > HIT ? Math.exp(-(t - HIT) * 4) : 0;
    return { z, x: 0.025 * Math.sin(step) * v + 0.05 * jolt * Math.sin((t - HIT) * 38), y: 0.03 * Math.abs(Math.sin(step)) * v - 0.05 * jolt, jolt };
  };
  const lastClicks = (t) => {
    let a = -99, b = -99;
    for (const c of tap >= 0 ? [...CLICKS, tap] : CLICKS) if (c <= t) { if (c > a) { b = a; a = c; } else if (c > b) b = c; }
    return [t - a, t - b];
  };

  // Sound: made only when the visitor clicks, and switched off by the "Sound" switch.
  function makeAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ac = new AC(), out = ac.createGain();
    out.gain.value = 0.9; out.connect(ac.destination);
    const click = (perfect) => {
      // Original: a tongue click. Perfect: a short falling chirp, as bats and dolphins use (theirs is far above our hearing).
      const len = 0.012, n = Math.floor(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const tt = i / ac.sampleRate;
        ph += 2 * Math.PI * (perfect ? 9000 - 5000 * tt / len : 2600) / ac.sampleRate;
        d[i] = Math.sin(ph) * Math.exp(-tt / (perfect ? 0.0018 : 0.003)) * Math.min(1, i / 8);
      }
      return buf;
    };
    return { ac, out, clicks: [click(false), click(true)] };
  }
  function play(buf, when, gain, pan, cut) {
    const { ac, out } = audio, src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = cut; g.gain.value = gain;
    src.connect(lp); lp.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(out); } else g.connect(out);
    src.start(when);
  }
  // what answers a click from where this listener stands: [to the right, ahead, strength]
  const things = (perfect, z) => {
    const m = moth(st.t), list = perfect ? [...THINGS, [m[0], m[2], 0.3, 1]] : THINGS.filter((o) => !o[3]);
    return list.map((o) => [o[0], -o[1] - z, o[2]]).filter((o) => perfect || Math.hypot(o[0], o[1]) < 8);
  };
  const yawOf = (t, perfect) => turn + (perfect ? -0.42 * (smooth(10, 11, t) - smooth(11.5, 12.8, t)) : 0);
  function ping(perfect) {
    try {
      if (!audio) audio = makeAudio();
      if (!audio) return;
      if (audio.ac.state === 'suspended') audio.ac.resume();
      const at = audio.ac.currentTime + 0.02, buf = audio.clicks[perfect ? 1 : 0], yaw = yawOf(st.t, perfect);
      play(buf, at, 0.8, 0, 16000);
      // each echo, slowed to arrive as the picture paints it; from the side it came from
      for (const [x, z, s] of things(perfect, walked(st.t, perfect))) {
        const d = Math.hypot(x, z);
        play(buf, at + d / V, clamp(s * (perfect ? 2.4 : 1.1) / (1 + d), 0, 0.7), Math.sin(Math.atan2(x, z) - yaw), perfect ? 9000 - d * 300 : 2200 - d * 120);
      }
    } catch { /* no sound on this device: the picture still works */ }
  }
  // The experiment: click when you choose, and hear and see what comes back.
  const press = (perfect) => { tap = st.t; if (sound) ping(perfect); ctx.invalidate(); };
  ctx.toggle({ label: 'Sound', value: true, onChange: (on) => { sound = on; if (audio) audio.out.gain.value = on ? 0.9 : 0; } });
  if (ctx.action) ctx.action({ label: 'Click', onPress: () => press(ctx.mix > 0.5) });
  ctx.drag(ctx.stage, {
    start: (p) => { from = { x: p.x, turn }; moved = 0; },
    move: (p) => { moved = Math.max(moved, Math.abs(p.x - from.x)); turn = clamp(from.turn - (p.x - from.x) * 0.005, -0.95, 0.95); ctx.invalidate(); },
    end: () => {},
  });
  ctx.on(ctx.stage, 'click', (e) => {
    if (moved > 7) { moved = 0; return; }
    const r = ctx.stage.getBoundingClientRect();
    press(ctx.split ? e.clientX - r.left > r.width / 2 : ctx.mix > 0.5);
  });

  // What the two ears get: one wavering line each. Everything in the picture has to be worked out from these.
  const wiggle = (dt, w) => { const x = dt / w; return 2.33 * x * Math.exp(-x * x); };
  function traces(g, x0, w, h, perfect, age) {
    const big = w > 520, row = big ? 24 : 18, top = h - row * 2 - (big ? 14 : 8), left = x0 + (big ? 92 : 72), right = x0 + w - 12, N = Math.round(right - left);
    const fade = g.createLinearGradient(0, top - row, 0, top - row * 0.2);
    fade.addColorStop(0, 'rgba(6,8,12,0)'); fade.addColorStop(1, 'rgba(6,8,12,.72)');
    g.fillStyle = fade; g.fillRect(x0, top - row, w, h - top + row);
    const list = things(perfect, walked(st.t, perfect)), yaw = yawOf(st.t, perfect), width = perfect ? 0.02 : 0.075, color = perfect ? '#8fe6ff' : '#9fb0cc';
    for (let e = 0; e < 2; e++) {
      const y = top + row * (e + 0.5);
      label(g, kit, e ? 'Right ear' : 'Left ear', x0 + 12, y, { size: big ? 13 : 11.5, color: '#9aa3b5' });
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(left, y); g.lineTo(right, y); g.stroke();
      if (age > 50) continue;                                                // no click yet
      g.strokeStyle = color; g.lineWidth = 1.4; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i <= N; i++) {
        const tt = SPAN * i / N;
        if (tt > age) break;
        let a = wiggle(tt - 0.03, 0.02);                                   // the click itself
        for (const [x, z, s] of list) {
          const d = Math.hypot(x, z), az = Math.atan2(x, z) - yaw;
          a += wiggle(tt - d / V, width) * s * (perfect ? 1.5 : 1.3) / (1 + d * 0.3) * (0.55 + (e ? 0.45 : -0.45) * Math.sin(az));
        }
        g.lineTo(left + i, y - clamp(a, -1, 1) * row * 0.46);
      }
      g.stroke();
    }
    if (age < SPAN) { const x = left + N * age / SPAN; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + row * 2); g.stroke(); }
  }

  let pace = 0, frame = 0, seed = 0;
  ctx.loop((now, dt) => {
    st.tick(dt);
    const t = st.t;
    if (st.seed !== seed || t < tap) { seed = st.seed; tap = -1; }
    const [a, b] = lastClicks(t), o = head(t, false), p = head(t, true);
    // The scene is costly to draw. On a device that cannot keep up, it is drawn every other frame.
    pace += (Math.min(dt, 0.2) - pace) * 0.05; frame++;
    if (pace < 0.03 || dt === 0 || frame % 2) {
      sh.set('uYaw', [yawOf(t, false), yawOf(t, true)]); sh.set('uZ', [o.z, p.z]); sh.set('uBob', [o.x, o.y, p.x, p.y]);
      sh.set('uFelt', [t > HIT ? Math.exp(-(t - HIT) * 0.45) : 0, o.jolt * o.jolt]);
      sh.set('uA', a); sh.set('uB', b); sh.set('uMoth', moth(t));
      sh.draw(t);
    }
    const g = over.g;
    g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); g.clearRect(0, 0, over.w, over.h);
    if (ctx.split) { traces(g, 0, over.w / 2, over.h, false, a); traces(g, over.w / 2, over.w / 2, over.h, true, a); }
    else traces(g, 0, over.w, over.h, ctx.mix > 0.5, a);
  });
  return { destroy() { if (audio) { try { audio.ac.close(); } catch { /* already closed */ } audio = null; } } };
}

/* ================= 2. ears that shed heat ================= */
// The real head, seen as a heat camera sees it. Metres, y up, z to the front (the model's own frame).
const IRON = `
vec3 iron(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.02, 0.0, 0.12), vec3(0.35, 0.04, 0.55), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.85, 0.1, 0.35), smoothstep(0.2, 0.45, t));
  c = mix(c, vec3(1.0, 0.45, 0.05), smoothstep(0.4, 0.65, t));
  c = mix(c, vec3(1.0, 0.85, 0.2), smoothstep(0.6, 0.85, t));
  return mix(c, vec3(1.0, 1.0, 0.95), smoothstep(0.85, 1.0, t));
}`;
const IRON_STOPS = ['#05001f', '#590a8c', '#d91a59', '#ff730d', '#ffd933', '#fffff2'];
// The big ear as a sheet: r = 0 at the head ... 1 at the rim, th = the angle around its root.
const EAR_SHAPE = `
uniform vec3 uRoot; uniform float uSide; uniform float uPhase; uniform float uGrow;
vec3 earPoint(float r, float th) {
  float R = (0.096 + 0.05 * cos(th - 0.6) + 0.016 * cos(3.0 * th - 0.4)) * uGrow;     // broad at the top, a lobe below
  float phi = 0.3 + 0.3 * sin(uPhase - 1.5 * r) * (0.35 + 0.65 * r);              // the flap: the rim trails the root
  vec3 dir = vec3(uSide * cos(phi), 0.0, -sin(phi));
  return uRoot + vec3(0.0, 0.03 * sin(th) * (1.0 - r), 0.0) + r * R * (cos(th) * dir + vec3(0.0, sin(th), 0.0)) + vec3(0.0, 0.0, -0.022 * r * r * uGrow * cos(th));
}`;

async function radiator(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const s3 = await ctx.three({ fov: 24 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const body = await M.loadBody(ctx, THREE, ['skin.skin', 'ears.ear']);
  if (!body) { if (!ctx.dead) ctx.stage.dataset.nogl = '1'; return null; }
  renderer.setClearColor(0x06031a, 1);
  const st = M.story(ctx, [{ label: 'Run', s: 3 }, { label: 'Heat', s: 3.2 }, { label: 'Limit', s: 3.4, turn: true }, { label: 'Pace', s: 3.4 }], { hold: 0.8, still: 10.4 });
  const END = 14.5;

  // The story, as plain functions of its clock. Both run at the same pace until the heat decides.
  const sum = (fn) => {                                   // a running total of fn, looked up by time
    const step = 0.02, n = Math.ceil(END / step) + 1, a = new Float32Array(n + 1);
    for (let i = 1; i <= n; i++) a[i] = a[i - 1] + fn((i - 0.5) * step) * step;
    return (t) => { const x = clamp(t / step, 0, n - 0.001), i = Math.floor(x); return a[i] + (a[i + 1] - a[i]) * (x - i); };
  };
  const pace = [(t) => (0.3 + 0.7 * smooth(0, 1.5, t)) * (1 - 0.8 * smooth(8.4, 10.8, t)), (t) => 0.3 + 0.7 * smooth(0, 1.5, t)];
  const heat = [(t) => 0.05 + 0.95 * smooth(0.4, 9.4, t), (t) => 0.05 + 0.3 * smooth(0.4, 6.4, t)];
  const flow = (t) => smooth(3.1, 5.4, t);                // the ear vessels open as the body warms
  const run = pace.map(sum), flap = sum((t) => 1.2 + 3.4 * flow(t));

  // the runner: head and shoulders, fading out below the chest
  const runner = new THREE.Group();
  scene.add(runner);
  const geo = M.geometry(THREE, body['skin.skin'], { keep: (x, y) => y > 0.98 && Math.abs(x) < 0.36, floor: 0 });
  let front = -1;
  const hp = geo.attributes.position;
  for (let i = 0; i < hp.count; i++) if (hp.getY(i) > 1.5) front = Math.max(front, hp.getZ(i));
  const headMat = new THREE.ShaderMaterial({
    uniforms: { uHeat: { value: 0 }, uFront: { value: front } },
    vertexShader: `attribute vec3 color; varying float vAo; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() { vAo = color.r; vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uHeat; uniform float uFront; varying float vAo; varying vec3 vN; varying vec3 vV; varying vec3 vW;${IRON}
      void main() {
        float f = abs(dot(normalize(vN), normalize(vV)));
        float T = 0.24 + 0.3 * (1.0 - vAo) + 0.2 * f * f;                            // folds are warm; a surface seen edge-on reads cooler
        T -= 0.13 * smoothstep(uFront - 0.024, uFront, vW.z);                        // the nose: the coolest part of a face
        T -= 0.07 * smoothstep(0.068, 0.084, abs(vW.x)) * step(1.5, vW.y);           // the rims of the ears
        T += 0.07 * smoothstep(1.5, 1.43, vW.y);                                     // the neck: big vessels near the skin
        T += uHeat * 0.46;
        float fade = smoothstep(1.0, 1.2, vW.y) * smoothstep(0.36, 0.27, abs(vW.x));
        gl_FragColor = vec4(mix(vec3(0.024, 0.012, 0.1), iron(T), fade), 1.0);
      }`,
  });
  runner.add(new THREE.Mesh(geo, headMat));

  // where the real ears sit
  const ep = body['ears.ear'].pos;
  let ex = 0, ey0 = 9, ey1 = 0, ez = 0, en = 0;
  for (let i = 0; i < ep.length; i += 3) if (ep[i] > 0) { ex += ep[i]; ez += ep[i + 2]; ey0 = Math.min(ey0, ep[i + 1]); ey1 = Math.max(ey1, ep[i + 1]); en++; }
  const root = [ex / en - 0.012, (ey0 + ey1) / 2, ez / en - 0.004];

  // the radiator ears: thin sheets full of vessels
  const NR = 22, NT = 56, uv = [], idx = [];
  for (let j = 0; j <= NT; j++) for (let i = 0; i <= NR; i++) uv.push(i / NR, j / NT);
  for (let j = 0; j < NT; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + 1, c = a + NR + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
  sheet.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  sheet.setIndex(idx);
  const N = 150, seed = new Float32Array(N * 4), rnd = kit.rng(11);
  for (let i = 0; i < N * 4; i++) seed[i] = rnd();
  const motes = new THREE.BufferGeometry();
  motes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  motes.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const ears = [1, -1].map((sd) => {
    const shape = { uRoot: { value: new THREE.Vector3(sd * root[0], root[1], root[2]) }, uSide: { value: sd }, uPhase: { value: 0 }, uGrow: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...shape, uFlow: { value: 0 }, uHeat: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `${EAR_SHAPE} varying vec2 vRT;
        void main() { float th = (uv.y - 0.5) * 2.9; vRT = vec2(uv.x, th); gl_Position = projectionMatrix * modelViewMatrix * vec4(earPoint(uv.x, th), 1.0); }`,
      fragmentShader: `uniform float uFlow; uniform float uHeat; uniform float uTime; varying vec2 vRT;${IRON}
        void main() {
          float r = vRT.x, th = vRT.y;
          float art = smoothstep(0.3 - 0.16 * r, 0.0, abs(sin(th * 5.5 + 0.5 * sin(r * 7.0 + th * 2.0)))) * (1.0 - 0.4 * r);   // arteries fanning out from the root
          float vein = smoothstep(0.26, 0.0, abs(sin(th * 15.0 + 1.6 * sin(r * 11.0 + th * 3.0)))) * smoothstep(0.14, 0.45, r);
          float web = smoothstep(0.3, 0.0, abs(sin(r * 34.0 + 2.0 * sin(th * 9.0)))) * smoothstep(0.35, 0.7, r) * 0.45;
          float outward = 0.5 + 0.5 * sin(r * 24.0 - uTime * 6.5 + th * 2.0);                     // hot blood pumped out to the rim
          float inward = 0.5 + 0.5 * sin(r * 19.0 + uTime * 4.5 - th * 3.0);                      // and coming back cooled
          float hot = 0.5 + 0.4 * uHeat + uFlow * (0.44 - 0.3 * r) + 0.1 * outward * uFlow;
          float cool = 0.3 + 0.1 * uFlow * (1.0 - r) - 0.07 * inward * uFlow;
          float T = 0.24 + uFlow * 0.36 * (1.0 - 0.7 * r);                                        // the sheet warms where the blood is hottest
          T = mix(T, cool, max(vein, web) * (0.25 + 0.6 * uFlow));
          T = mix(T, hot, art * (0.35 + 0.65 * uFlow));
          T -= 0.1 * smoothstep(0.92, 1.0, r);
          gl_FragColor = vec4(iron(T), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(sheet, mat); mesh.frustumCulled = false; runner.add(mesh);
    // warmed air leaving the ear
    const air = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...shape, uFlow: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `${EAR_SHAPE} uniform float uFlow; uniform float uTime; uniform float uPx; attribute vec4 aSeed; varying float vLife; varying float vOn;
        void main() {
          float life = fract(uTime * (0.22 + 0.2 * aSeed.w) + aSeed.z);
          vec3 p = earPoint(0.25 + 0.75 * sqrt(aSeed.x), (aSeed.y - 0.5) * 2.7);
          p += vec3(uSide * 0.03 * sin(aSeed.z * 40.0 + life * 5.0), life * (0.07 + 0.08 * aSeed.w), 0.02 * sin(aSeed.x * 30.0 + life * 4.0) - life * 0.16);
          vLife = life; vOn = step(aSeed.w, 0.15 + uFlow) * uFlow * uGrow;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uPx * (0.02 + 0.045 * life) / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vLife; varying float vOn;${IRON}
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * sin(3.1416 * vLife) * 0.42 * vOn; gl_FragColor = vec4(iron(0.78 - 0.3 * vLife) * a, a); }`,
    });
    const pts = new THREE.Points(motes, air); pts.frustumCulled = false; runner.add(pts);
    return { mat, air, mesh, pts };
  });

  // cool air streaming past: how fast it passes is the pace
  const S = 90, sp = new Float32Array(S * 2 * 3), ss = new Float32Array(S * 2 * 4), se = new Float32Array(S * 2), rs = kit.rng(5);
  for (let i = 0; i < S; i++) { const a = [rs(), rs(), rs(), rs()]; for (let k = 0; k < 2; k++) { ss.set(a, (i * 2 + k) * 4); se[i * 2 + k] = k; } }
  const wind = new THREE.BufferGeometry();
  wind.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  wind.setAttribute('aSeed', new THREE.BufferAttribute(ss, 4));
  wind.setAttribute('aEnd', new THREE.BufferAttribute(se, 1));
  const windMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uRun: { value: 0 }, uPace: { value: 1 } },
    vertexShader: `uniform float uRun; uniform float uPace; attribute vec4 aSeed; attribute float aEnd; varying float vA;
      void main() {
        float along = fract(aSeed.z + uRun * 0.3 * (0.7 + 0.6 * aSeed.w));
        float x = (aSeed.x - 0.5) * 1.7; x += sign(x) * 0.11;
        vec3 p = vec3(x, 1.02 + aSeed.y * 0.92, 1.1 - along * 2.6 + aEnd * (0.05 + 0.3 * uPace));
        vA = sin(3.1416 * along) * (0.25 + 0.75 * aEnd) * (0.35 + 0.65 * uPace);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `varying float vA; void main() { gl_FragColor = vec4(vec3(0.3, 0.16, 0.62) * vA * 0.9, 1.0); }`,
  });
  const streaks = new THREE.LineSegments(wind, windMat); streaks.frustumCulled = false; scene.add(streaks);

  // The camera: the runner, then in close where the heat leaves (or cannot), then back out.
  const FAR = { pos: [0.86, 1.56, 1.9], look: [0, 1.46, 0] };
  const NEAR = [{ pos: [0.5, 1.63, 1.12], look: [0.01, 1.59, 0.02] }, { pos: [0.93, 1.65, 0.8], look: [0.14, 1.6, -0.015] }];
  const keys = NEAR.map((near) => [{ at: 0, ...FAR }, { at: 3, ...FAR }, { at: 5.8, ...near }, { at: 8.6, ...near }, { at: 10.8, ...FAR }, { at: END, ...FAR }]);
  const blend = keys[0].map((k) => ({ at: k.at, pos: [0, 0, 0], look: [0, 0, 0] }));
  const cam = M.flyCam(ctx, camera);
  const over = ctx.canvas();

  function bar(g, x, y, w, text, fs, value, fill) {
    label(g, kit, text, x, y - 15, { size: fs, color: '#c9d1e0' });
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
    g.strokeStyle = fill; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (fill === '#e8ecf4' ? Math.max(0.02, value) : 1), y); g.stroke();
    if (fill !== '#e8ecf4') { g.fillStyle = '#fff'; g.strokeStyle = 'rgba(6,8,12,.9)'; g.lineWidth = 2; g.beginPath(); g.arc(x + w * value, y, 7, 0, TAU); g.fill(); g.stroke(); }
  }

  function draw(mix, i, aspect) {
    const t = st.t, m = ctx.split ? i : mix;
    const h = lerp(heat[0](t), heat[1](t), m), v = lerp(pace[0](t), pace[1](t), m), dist = lerp(run[0](t), run[1](t), m);
    for (let k = 0; k < blend.length; k++) for (let c = 0; c < 3; c++) { blend[k].pos[c] = lerp(keys[0][k].pos[c], keys[1][k].pos[c], m); blend[k].look[c] = lerp(keys[0][k].look[c], keys[1][k].look[c], m); }
    cam.place(blend, t, aspect);
    // running: the bust rises on every step, the shoulders swing, and a spent runner droops
    const step = dist * 2.8 * Math.PI, droop = (1 - m) * smooth(8.8, 11.4, t);
    runner.position.set(0.006 * Math.sin(step) * v, 0.016 * Math.abs(Math.sin(step)) * v - 0.02 * droop, 0);
    runner.rotation.set(0.05 + 0.16 * droop, 0.06 * Math.sin(step) * v, 0.012 * Math.sin(step) * v);
    headMat.uniforms.uHeat.value = h;
    windMat.uniforms.uRun.value = dist; windMat.uniforms.uPace.value = v;
    const f = flow(t), phase = flap(t);
    for (const e of ears) {
      e.mesh.visible = e.pts.visible = mix > 0.02 || (ctx.split && i === 1);
      for (const u of [e.mat, e.air]) { u.uniforms.uGrow.value = ctx.split ? i : mix; u.uniforms.uPhase.value = phase; u.uniforms.uFlow.value = f; u.uniforms.uTime.value = t; }
      e.mat.uniforms.uHeat.value = h;
      e.air.uniforms.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    }
    // the two gauges
    const g = over.g, x0 = ctx.split ? i * over.w / 2 : 0, w = ctx.split ? over.w / 2 : over.w, hh = over.h, big = w > 520, fs = big ? 13.5 : 11.5;
    const gap = 14, bw = (w - 32 - gap) / 2, by = hh - (big ? 24 : 17);
    const shade = g.createLinearGradient(0, by - 60, 0, by - 20);
    shade.addColorStop(0, 'rgba(6,3,26,0)'); shade.addColorStop(1, 'rgba(6,3,26,.7)');
    g.fillStyle = shade; g.fillRect(x0, by - 60, w, hh - by + 60);
    const gr = g.createLinearGradient(x0 + 16, 0, x0 + 16 + bw, 0);
    IRON_STOPS.forEach((c, k) => { if (k) gr.addColorStop((k - 1) / (IRON_STOPS.length - 2), c); });
    bar(g, x0 + 16, by, bw, 'Body heat', fs, clamp(0.2 + 0.78 * h), gr);
    bar(g, x0 + 16 + bw + gap, by, bw, 'Pace', fs, v, '#e8ecf4');
  }

  ctx.loop((now, dt) => {
    st.tick(dt);
    over.g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); over.g.clearRect(0, 0, over.w, over.h);
    M.renderSides(ctx, s3, draw);
  });
  return null;
}

/* ================= the list ================= */
export const demos = [
  {
    id: 'echo', title: 'Echolocation, like bats and dolphins.',
    caption: { original: 'Blind humans already echolocate by clicking.', perfect: 'Bottleneck: brain processing.' },
    borrowed: ['Bats and dolphins'],
    help: 'Tap to click and hear the echoes. Drag to turn your head.',
    labels: ['Click', 'Walk', 'Fence', 'Stopped', 'Sound', 'Left ear', 'Right ear'],
    mount: echo,
  },
  {
    id: 'radiator', title: 'Elephant-ear radiators for heat.',
    caption: 'Why radiators: the real limits are heat and throughput.', borrowed: ['Elephant'],
    help: 'Both set off at the same pace. Drag to turn the view.',
    labels: ['Run', 'Heat', 'Limit', 'Pace', 'Body heat'],
    mount: radiator,
  },
];
