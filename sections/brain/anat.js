// Brain: the shared pieces of its pictures of the head (docs/sections-plan.md is the contract).
//
// The two stills are renders of the site's own body model (BodyParts3D, see docs/visual-sources.md),
// seen from its left side with the face to the left:
//   head-side.webp   828 x 828 px = a 0.36 m square: glass skin, skull, eye, ear, nose, no brain
//   brain-side.webp  660 x 594 px, in neutral grey so a demo can colour it (by temperature, say)
// "Head px" below are the pixels of head-side.webp.

// The story clock (docs/story-plan.md). The frame's own ctx.story is used when the kit has it; until
// then this stand-in gives the same readings from the demo's loop time, and names the beat in a tag.
// Every drawing in this section reads st.t and nothing else, so a seek lands exactly.
export function story(ctx, beats, { hold = 1.2, still = 0 } = {}) {
  if (typeof ctx.story === 'function') { const st = ctx.story(beats, { hold, still }); st.tick = () => st; return st; }
  const { clamp, ease } = ctx.kit, starts = [];
  let total = 0, base = 0, raw = 0;
  for (const b of beats) { starts.push(total); total += b.s; }
  const tag = ctx.tag(beats[0].label);
  const st = {
    t: still, beat: 0, k: 0, seed: 0, total, playing: true,
    tick(loopT) {
      raw = loopT;
      const x = Math.max(0, loopT - base);
      st.seed = Math.floor(x / (total + hold));
      st.t = ctx.reducedMotion ? still : Math.min(total, x % (total + hold));
      if (typeof globalThis.__storyAt === 'number') st.t = Math.min(total, globalThis.__storyAt);   // film strips (dev tool)
      let i = beats.length - 1;
      while (i > 0 && st.t < starts[i]) i--;
      if (i !== st.beat) tag.set(beats[i].label);
      st.beat = i; st.k = clamp((st.t - starts[i]) / beats[i].s);
      return st;
    },
    at: (i) => ease.inOut(clamp((st.t - starts[i]) / beats[i].s)),
    span: (a, b, e = ease.inOut) => e(clamp((st.t - a) / (b - a))),
    seek(i) { base = raw - starts[i]; ctx.invalidate(); },
    pause() {}, play() {}, hold() {},
  };
  return st;
}
// A 2D camera: look at (x, y) of the unzoomed picture, `zoom` times closer.
export function cam(g, v, x, y, zoom) { g.translate(v.w / 2, v.h / 2); g.scale(zoom, zoom); g.translate(-x, -y); }

export const HEAD = 828;
export const BRAIN_BOX = [218.5, 69, 460, 414];   // where brain-side.webp sits in head px: x, y, w, h

export async function sprites(ctx) {
  const [head, brain] = await Promise.all([ctx.image('brain/head-side.webp'), ctx.image('brain/brain-side.webp')]);
  return { head, brain };
}

// A colour along a list of stops [[x, r, g, b], ...].
export function ramp(stops, x) {
  let i = 1;
  while (i < stops.length - 1 && x > stops[i][0]) i++;
  const a = stops[i - 1], b = stops[i], k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((j) => Math.round(a[j] + (b[j] - a[j]) * k));
}
// Temperature (deg C) to colour: blood, and brain tissue. Drawing colours, not measurements.
export const BLOOD = [[35, 92, 176, 255], [36.6, 150, 124, 226], [37.4, 236, 74, 86], [39.5, 255, 122, 48], [41.5, 255, 208, 98]];
export const TISSUE = [[36, 204, 150, 190], [37.3, 232, 150, 144], [39, 255, 134, 72], [40, 255, 92, 44], [41.5, 255, 196, 100]];

// Small off-screen bitmaps, kept by key and freed with the demo (free()).
export function bitmaps() {
  const map = new Map();
  const get = (key, w, h) => {
    let c = map.get(key);
    if (!c) { c = { el: document.createElement('canvas'), stamp: '' }; map.set(key, c); }
    if (c.el.width !== w || c.el.height !== h) { c.el.width = w; c.el.height = h; c.stamp = ''; }
    return c;
  };
  return {
    // the grey brain in one colour: its shading and its outline are kept
    tinted(key, img, w, h, rgb) {
      const c = get(key, w, h), stamp = String(rgb);
      if (c.stamp !== stamp) {
        c.stamp = stamp;
        const g = c.el.getContext('2d');
        g.globalCompositeOperation = 'copy'; g.drawImage(img, 0, 0, w, h);
        g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0, w, h);
        g.globalCompositeOperation = 'source-over';
      }
      return c.el;
    },
    // light painted by paint(g) (in a w x h box), kept only where the picture `img` is solid
    lit(key, img, w, h, scale, paint) {
      const c = get(key, w, h), g = c.el.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
      g.setTransform(scale, 0, 0, scale, 0, 0); paint(g);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0, w, h);
      return c.el;
    },
    free() { for (const c of map.values()) c.el.width = c.el.height = 0; map.clear(); },
  };
}

// n random spots on the cortex, as fractions of the brain picture (the cerebellum and stem are left out).
export function cortexSpots(img, n, rnd) {
  const W = 66, H = 59, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const a = g.getImageData(0, 0, W, H).data, out = [];
  for (let guard = 0; out.length < n && guard < n * 80; guard++) {
    const x = 0.03 + rnd() * 0.94, y = 0.03 + rnd() * 0.94;
    if (y > 0.63 && x > 0.46) continue;
    const at = (dx, dy) => a[((Math.min(H - 1, Math.max(0, (y * H + dy) | 0))) * W + Math.min(W - 1, Math.max(0, (x * W + dx) | 0))) * 4 + 3] > 230;
    if (at(0, 0) && at(2, 0) && at(-2, 0) && at(0, 2) && at(0, -2)) out.push([x, y]);
  }
  c.width = c.height = 0;
  return out;
}

export function backdrop(g, w, h) {
  const bg = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#101624'); bg.addColorStop(1, '#06080c');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
}

export function text(g, kit, s, x, y, { size = 11.5, color = '#aab3c5', align = 'left', weight = 500, base = 'middle' } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = base; g.fillStyle = color; g.fillText(s, x, y);
}

// A glowing dot of core radius r: blood, signals, firing neurons. Each colour's dot is painted once
// (48 px, a few KB) and then only copied, which is what keeps hundreds of them cheap on a phone.
const dots = new Map();
export function spark(g, x, y, r, rgb, a = 1) {
  if (a <= 0.01 || r <= 0) return;
  const key = typeof rgb === 'string' ? rgb : rgb.map((c) => c & 0xf8).join(',');
  let el = dots.get(key);
  if (!el) {
    if (dots.size > 160) { for (const d of dots.values()) d.width = d.height = 0; dots.clear(); }
    el = document.createElement('canvas'); el.width = el.height = 48;
    const c = el.getContext('2d'), gr = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, `rgba(${key},1)`); gr.addColorStop(0.3, `rgba(${key},.92)`); gr.addColorStop(0.44, `rgba(${key},.3)`); gr.addColorStop(1, `rgba(${key},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, 48, 48);
    dots.set(key, el);
  }
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, a);
  g.drawImage(el, x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  g.globalAlpha = old;
}

// A glass thermometer from y0 (hi) down to y1 (lo) with its name underneath. Returns y of a temperature.
export function thermo(g, kit, x, y0, y1, T, name, { lo = 36, hi = 42, w = 7, size = 11 } = {}) {
  const yOf = (t) => y1 - (y1 - y0) * Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
  g.fillStyle = 'rgba(255,255,255,.07)'; g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x - w / 2, y0 - w, w, y1 - y0 + w * 1.6, w / 2); g.fill(); g.stroke();
  const c = ramp(BLOOD, T), yt = yOf(T);
  g.fillStyle = `rgb(${c})`;
  g.beginPath(); g.roundRect(x - w / 2 + 2, yt, w - 4, y1 - yt + w, (w - 4) / 2); g.fill();
  g.beginPath(); g.arc(x, y1 + w * 0.9, w * 0.95, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - w * 0.3, y1 + w * 0.6, w * 0.22, 0, 6.2832); g.fill();
  text(g, kit, name, x, y1 + w * 1.9 + size * 0.9, { size, align: 'center', color: '#c9d1e0' });
  return yOf;
}
