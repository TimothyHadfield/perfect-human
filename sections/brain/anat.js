// Brain: the small 2D pieces its stories share (docs/story-plan.md and docs/sections-plan.md are the
// contract). The real head in 3D is in model.js.

// The story clock is the kit's ctx.story. Every drawing in this section reads st.t and nothing else, so
// pausing, seeking and the film strips are exact. Call it first in a mount, before anything loads.
export function story(ctx, beats, opts) { return ctx.story(beats, opts); }
// A 2D camera: look at (x, y) of the unzoomed picture, `zoom` times closer.
export function cam(g, v, x, y, zoom) { g.translate(v.w / 2, v.h / 2); g.scale(zoom, zoom); g.translate(-x, -y); }

// A colour along a list of stops [[x, r, g, b], ...].
export function ramp(stops, x) {
  let i = 1;
  while (i < stops.length - 1 && x > stops[i][0]) i++;
  const a = stops[i - 1], b = stops[i], k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((j) => Math.round(a[j] + (b[j] - a[j]) * k));
}
// Temperature (deg C) to the colour of blood. A drawing colour, not a measurement.
export const BLOOD = [[35, 92, 176, 255], [36.6, 150, 124, 226], [37.4, 236, 74, 86], [39.5, 255, 122, 48], [41.5, 255, 208, 98]];

export function backdrop(g, w, h) {
  const bg = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#141c2e'); bg.addColorStop(1, '#06080c');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
}

export function text(g, kit, s, x, y, { size = 11.5, color = '#aab3c5', align = 'left', weight = 500, base = 'middle' } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = base; g.fillStyle = color; g.fillText(s, x, y);
}

// A glowing dot of core radius r: signals, firing neurons. Each colour's dot is painted once (48 px, a
// few KB) and then only copied, which is what keeps hundreds of them cheap on a phone.
const dots = new Map();
export function spark(g, x, y, r, rgb, a = 1) {
  if (a <= 0.01 || r <= 0) return;
  let el = dots.get(rgb);
  if (!el) {
    if (dots.size > 60) { for (const d of dots.values()) d.width = d.height = 0; dots.clear(); }
    el = document.createElement('canvas'); el.width = el.height = 48;
    const c = el.getContext('2d'), gr = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.3, `rgba(${rgb},.92)`); gr.addColorStop(0.44, `rgba(${rgb},.3)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, 48, 48);
    dots.set(rgb, el);
  }
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, a);
  g.drawImage(el, x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  g.globalAlpha = old;
}

// A glass thermometer from y0 (hi) down to y1 (lo) with its name underneath. Returns y of a temperature.
export function thermo(g, kit, x, y0, y1, T, name, { lo = 36, hi = 42, w = 7, size = 11 } = {}) {
  const yOf = (t) => y1 - (y1 - y0) * Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
  g.fillStyle = 'rgba(12,16,26,.6)'; g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x - w / 2, y0 - w, w, y1 - y0 + w * 1.6, w / 2); g.fill(); g.stroke();
  const c = ramp(BLOOD, T), yt = yOf(T);
  g.fillStyle = `rgb(${c})`;
  g.beginPath(); g.roundRect(x - w / 2 + 2, yt, w - 4, y1 - yt + w, (w - 4) / 2); g.fill();
  g.beginPath(); g.arc(x, y1 + w * 0.9, w * 0.95, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.34)'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - w * 0.3, y1 + w * 0.6, w * 0.22, 0, 6.2832); g.fill();
  text(g, kit, name, x, y1 + w * 1.9 + size * 0.9, { size, align: 'center', color: '#c9d1e0' });
  return yOf;
}
