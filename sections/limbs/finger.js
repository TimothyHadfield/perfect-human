// A finger cut lengthwise (bones, joints, tendons, nail, fat, skin, vessels), used by the regeneration
// screen and by its trade-off. Finger units: x runs from the knuckle (0) to the tip (100), the nail side
// is up (negative y). What is drawn and where it comes from: docs/visual-sources.md.

export const XC = 46;                                   // where the finger was cut: through the middle bone
const X0 = -14, X1 = 102, Y0 = -17, Y1 = 17;
const TAU = Math.PI * 2;
const b = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const tipK = (x) => (x < 86 ? 1 : Math.sqrt(Math.max(0, 1 - ((x - 86) / 14) ** 2)));
const top = (x) => -(9.4 - 0.022 * x + 0.8 * b(x, 34, 5) + 0.6 * b(x, 66, 4)) * tipK(x);
const bot = (x) => (9.8 - 0.012 * x + 1.4 * b(x, 15, 9) - 0.9 * b(x, 34, 3) + 1.0 * b(x, 50, 8) - 1.1 * b(x, 66, 3) + 1.6 * b(x, 83, 9)) * tipK(x);
const mid = (x) => (top(x) + bot(x)) / 2;
const half = (x) => (bot(x) - top(x)) / 2;
export const SCAR = '#e9d3c8', ROGUE = '#b0508f';

// The finger up to x = F, closed by a rounded end of radius rc (the whole finger when F >= 100).
function body(F, rc = 0) {
  const p = new Path2D(), xe = Math.min(100, F), xc = F >= 100 ? 100 : xe - rc;
  p.moveTo(X0, top(X0));
  for (let x = X0 + 1; x < xc; x += 1) p.lineTo(x, top(x));
  if (F >= 100) { for (let x = 99; x <= 100; x += 0.25) p.lineTo(x, top(x)); for (let x = 100; x >= 99; x -= 0.25) p.lineTo(x, bot(x)); }
  else for (let a = -90; a <= 90; a += 9) { const r = a * Math.PI / 180; p.lineTo(xc + Math.cos(r) * rc, mid(xc) + Math.sin(r) * half(xc)); }
  for (let x = Math.floor(xc); x >= X0; x -= 1) p.lineTo(x, bot(x));
  p.closePath();
  return p;
}
// A bone: a shaft that flares at both ends.
function bone(x0, x1, h0, hm, h1, y0 = -1.2, y1 = -1.2, k = 1) {
  const p = new Path2D(), n = 40, pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, round = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 9)), 0.5);
    pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, (hm + (h0 - hm) * b(u, 0, 0.2) + (h1 - hm) * b(u, 1, 0.2)) * round * k]);
  }
  pts.forEach(([x, y, h], i) => (i ? p.lineTo(x, y - h) : p.moveTo(x, y - h)));
  for (let i = n; i >= 0; i--) p.lineTo(pts[i][0], pts[i][1] + pts[i][2]);
  p.closePath();
  return p;
}
const BONES = [[-34, 31, 5, 4.1, 5.1, -1.2, -1.2], [37, 62.5, 4.5, 3.2, 4, -1.2, -1.3], [68.5, 91, 3.9, 2.1, 2.9, -1.3, -1.9]];
let paths = null;
const P = () => paths || (paths = { full: body(200), bones: BONES.map((a) => bone(...a)), marrow: BONES.map((a) => bone(a[0] + 2.5, a[1] - 2.5, a[3] * 0.6, a[3] * 0.55, a[3] * 0.6, a[5], a[6])) });
const line = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

// The whole, healthy finger. Painted once into a layer.
function paintFinger(g, kit) {
  const r = kit.rng(7), { full, bones, marrow } = P();
  g.save(); g.clip(full);
  const fl = g.createLinearGradient(0, -10, 0, 12);
  fl.addColorStop(0, '#d8a08c'); fl.addColorStop(0.5, '#c27f6e'); fl.addColorStop(1, '#cf947c');
  g.fillStyle = fl; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  // fat under the skin, in lobes; the finger pad is nearly all fat
  for (let i = 0; i < 520; i++) {
    const x = X0 + r() * 114, pulp = x > 70, y = pulp ? top(x) + r() * (bot(x) - top(x)) : r() < 0.3 ? top(x) + r() * 2.6 : bot(x) - r() * 5.2, rad = 0.55 + r() * 0.75;
    g.beginPath(); g.arc(x, y, rad, 0, TAU);
    g.fillStyle = `rgba(240,206,132,${0.34 + r() * 0.3})`; g.fill();
    g.strokeStyle = 'rgba(150,96,50,.35)'; g.lineWidth = 0.12; g.stroke();
  }
  // tendons: the one that bends the finger (underneath) and the one that straightens it (on top)
  const tendon = (pts, w) => {
    const path = kit.spline(pts, false);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(96,64,40,.6)'; g.lineWidth = w + 0.5; g.stroke(path);
    g.strokeStyle = '#efe4cc'; g.lineWidth = w; g.stroke(path);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = w * 0.22; g.stroke(path);
  };
  tendon([[-14, 4.7], [10, 4.5], [31, 5.1], [34, 5.5], [38, 4.6], [50, 3.5], [62, 3.9], [66, 4.2], [70, 2.9], [73, 1.6]], 1.9);
  tendon([[-14, -6.5], [20, -6.4], [34, -7.1], [50, -5.5], [64, -5.9], [70, -4.7]], 1);
  // joints: a pale capsule with fluid, then the bones with their cartilage ends and marrow
  for (const jx of [34, 65.5]) { g.fillStyle = 'rgba(236,222,214,.5)'; g.beginPath(); g.ellipse(jx, -1.2, 4.4, 5.6, 0, 0, TAU); g.fill(); }
  bones.forEach((bp, i) => {
    const bg = g.createLinearGradient(0, -6, 0, 4);
    bg.addColorStop(0, '#fbf5e4'); bg.addColorStop(1, '#d6c7a3');
    g.fillStyle = bg; g.fill(bp);
    g.save(); g.clip(bp);
    g.fillStyle = '#b9dcea';
    for (const ex of [BONES[i][0], BONES[i][1]]) if (ex > X0 && ex < 80) g.fillRect(ex - 1.5, -8, 3, 14);
    g.fillStyle = 'rgba(190,104,98,.6)'; g.fill(marrow[i]);
    g.strokeStyle = 'rgba(250,240,220,.75)'; g.lineWidth = 0.22;
    for (let k = 0; k < 150; k++) { const x = BONES[i][0] + r() * (BONES[i][1] - BONES[i][0]), y = -1.3 + (r() - 0.5) * 6; g.beginPath(); g.arc(x, y, 0.5 + r() * 0.5, r() * TAU, r() * TAU + 2.6); g.stroke(); }
    g.restore();
    g.strokeStyle = 'rgba(96,74,44,.75)'; g.lineWidth = 0.3; g.stroke(bp);
  });
  // artery, vein and nerve along the finger, branching in the pad
  const vessel = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.stroke(kit.spline(pts, false)); };
  vessel([[-14, 7.6], [10, 8], [30, 7], [36, 6.9], [50, 7.6], [64, 6.2], [72, 6.6], [84, 6.8]], '#b3262e', 0.62);
  vessel([[-14, 8.5], [10, 9], [30, 7.9], [36, 7.7], [50, 8.5], [64, 7], [72, 7.5], [82, 8.2]], '#e2c14f', 0.5);
  vessel([[-14, -8], [20, -7.8], [34, -8.6], [50, -7], [66, -7.4], [72, -6.5]], '#5a70b8', 0.5);
  for (const [x, y] of [[90, 2], [93, 5.5], [88, 8.6], [95, 1], [91, -1.5]]) { vessel([[84, 6.8], [(84 + x) / 2, (6.8 + y) / 2 + 1], [x, y]], '#b3262e', 0.3); vessel([[82, 8.2], [(82 + x) / 2 - 1, (8.2 + y) / 2 + 1.6], [x - 1.5, y + 0.8]], '#e2c14f', 0.24); }
  // the nail on its bed, growing out of its root under the skin fold
  const nail = new Path2D();
  for (let x = 73; x <= 97.5; x += 0.5) nail.lineTo(x, top(Math.min(x, 96)) + 0.1 - (x > 96 ? (x - 96) * 0.25 : 0));
  for (let x = 97.5; x >= 73; x -= 0.5) nail.lineTo(x, top(Math.min(x, 96)) + 1.25 - (x < 76 ? (76 - x) * 0.22 : 0));
  nail.closePath();
  g.strokeStyle = 'rgba(150,52,60,.7)'; g.lineWidth = 0.7; line(g, Array.from({ length: 40 }, (_, i) => [76 + i * 0.5, top(76 + i * 0.5) + 1.7]));
  // skin: the deep layer, then the thin outer one
  g.strokeStyle = 'rgba(190,96,98,.55)'; g.lineWidth = 4.6; g.stroke(full);
  g.strokeStyle = '#f2cfb6'; g.lineWidth = 1.7; g.stroke(full);
  const ng = g.createLinearGradient(74, 0, 98, 0);
  ng.addColorStop(0, '#f6e3da'); ng.addColorStop(0.8, '#edc9bd'); ng.addColorStop(1, '#fbf4ee');
  g.fillStyle = ng; g.fill(nail);
  g.strokeStyle = 'rgba(110,70,60,.7)'; g.lineWidth = 0.22; g.stroke(nail);
  // light from above: the cut face is not flat paint
  const sh = g.createLinearGradient(0, -10, 0, 12);
  sh.addColorStop(0, 'rgba(255,255,255,.1)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(20,0,10,.22)');
  g.fillStyle = sh; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  g.restore();
  g.strokeStyle = 'rgba(50,22,18,.8)'; g.lineWidth = 0.3; g.stroke(full);
}

/* ---------- what the finger looks like at a moment: three stories ---------- */
const seg = (T, a, c) => Math.min(1, Math.max(0, (T - a) / (c - a)));
const io = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
// Original: a clot, a scab, skin closing over, a scar. Nothing grows back.
export const scarring = (T) => ({
  F: XC + 3.6 * seg(T, 0.1, 0.8), rc: 0.4 + 5.6 * seg(T, 0.1, 0.8), blood: 1 - seg(T, 0.04, 0.16),
  scab: seg(T, 0.08, 0.22) * (1 - seg(T, 0.55, 0.78)), close: seg(T, 0.25, 0.7), scar: seg(T, 0.3, 0.9), blast: 0, mature: 0, lumps: 0,
});
// Perfect: skin covers the wound, a bud of unspecialized cells forms and grows the missing part back.
export const regrow = (T) => {
  const cover = seg(T, 0.06, 0.2), grow = io(seg(T, 0.2, 0.9));
  return { F: XC + 5 * cover + (101 - XC - 5 * cover) * grow, rc: 0.4 + 8.6 * cover, blood: 1 - seg(T, 0.04, 0.14), scab: 0, close: 0, scar: 0, cover, blast: seg(T, 0.12, 0.26) * (1 - seg(T, 0.84, 0.95)), mature: seg(T, 0.9, 1), lumps: 0 };
};
// The trade-off: how freely cells divide (d), at moment k of a healing that starts over and over.
export const risk = (d, k) => {
  const e = seg(d, 0.14, 0.6), e2 = e * e * (3 - 2 * e), p = Math.min(1, k * (0.75 + 1.5 * d)), pe = 1 - Math.pow(1 - p, 3), F = XC + 4 + (97 - XC) * e2 * pe;
  return { F: F > 100 ? 101 : F, rc: 6 + 3 * e2, blood: 0, scab: 0, close: 1 - e2, scar: 1 - seg(d, 0.1, 0.4), cover: 1, blast: e2 * (1 - seg(e2 * pe, 0.93, 1)), mature: 0, lumps: seg(d, 0.42, 1) * Math.min(1, k * 1.7), regrowth: e2, danger: Math.pow(seg(d, 0.3, 1), 1.4) };
};

const CELLS = (() => { let s = 99; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; return Array.from({ length: 90 }, () => ({ u: Math.pow(r(), 1.5), v: r() * 2 - 1, ph: r() * TAU, k: r() })); })();
const LUMPS = [[58, 1, 3.4, 0], [74, -1, 4.2, 0.18], [86, 1, 4.6, 0.3], [66, -1, 2.6, 0.45], [50, 1, 2.8, 0.55], [30, -1, 3.2, 0.7], [93, -1, 3, 0.62], [16, 1, 2.6, 0.85]];

// Draws the finger for one state. Call inside the finger's own transform (units).
export function drawFinger(ctx, g, key, s, dpr, st, t) {
  const kit = ctx.kit, { full, bones } = P(), { F, rc } = st, whole = F >= 100;
  const el = ctx.layer(key, `${s.toFixed(3)}@${dpr}`, (X1 - X0) * s, (Y1 - Y0) * s, dpr, (lg) => { lg.scale(s, s); lg.translate(-X0, -Y0); paintFinger(lg, kit); });
  const shape = whole ? full : body(F, rc), my = mid(Math.min(F, 99)), hy = half(Math.min(F - rc, 99));
  // what is missing, as a ghost
  if (!whole) { g.save(); g.beginPath(); g.rect(F - rc, Y0, 120, Y1 - Y0); g.clip(); g.setLineDash([1.4, 1.6]); g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.4; g.stroke(full); g.restore(); }
  g.save(); g.clip(full); g.clip(shape);
  g.drawImage(el, X0, Y0, X1 - X0, Y1 - Y0);
  if (st.scar > 0) {                                     // scar tissue: pale, dense fibers in every direction, no pattern
    const sg = g.createLinearGradient(XC - 5, 0, F, 0);
    sg.addColorStop(0, 'rgba(233,211,200,0)'); sg.addColorStop(0.5, `rgba(233,211,200,${0.9 * st.scar})`); sg.addColorStop(1, `rgba(240,224,216,${0.96 * st.scar})`);
    g.fillStyle = sg; g.fillRect(XC - 5, Y0, F - XC + 6, Y1 - Y0);
    g.strokeStyle = `rgba(255,250,246,${0.75 * st.scar})`; g.lineWidth = 0.3; g.lineCap = 'round';
    for (const c of CELLS) { const x = XC - 1.5 + c.u * (F - XC + 1.5), y = my + c.v * hy * 0.9, a = c.ph; g.beginPath(); g.moveTo(x - Math.cos(a) * 1.7, y - Math.sin(a) * 1.7); g.quadraticCurveTo(x + Math.sin(a) * 0.8, y, x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7); g.stroke(); }
  }
  if (st.blast > 0 || (st.cover > 0 && !whole)) {        // the growing end: unspecialized cells, cartilage first where bone will be
    const z0 = Math.max(XC - 1, F - 27), bg = g.createLinearGradient(z0, 0, F, 0), a = Math.max(st.blast, 0.0001);
    bg.addColorStop(0, 'rgba(120,205,190,0)'); bg.addColorStop(0.55, `rgba(120,205,190,${0.5 * a})`); bg.addColorStop(0.75, `rgba(132,208,196,${0.95 * a})`); bg.addColorStop(1, `rgba(150,220,208,${a})`);
    const cg = g.createLinearGradient(z0, 0, F, 0);
    cg.addColorStop(0, 'rgba(160,208,238,0)'); cg.addColorStop(0.45, `rgba(160,208,238,${0.95 * a})`); cg.addColorStop(0.75, `rgba(160,208,238,${0.9 * a})`); cg.addColorStop(0.92, 'rgba(160,208,238,0)');
    g.fillStyle = cg; for (const bp of bones) g.fill(bp);
    g.fillStyle = bg; g.fillRect(z0, Y0, F - z0 + 1, Y1 - Y0);
    for (const c of CELLS) {
      const x = F - 0.9 - c.u * 14 + 0.25 * Math.sin(t * 1.7 + c.ph), y = mid(Math.min(x, 99)) + c.v * half(Math.min(x, 99)) * 0.9 + 0.25 * Math.cos(t * 1.3 + c.ph);
      if (x < XC + 0.5) continue;
      const split = Math.max(0, Math.sin(t * 0.9 + c.ph * 3) - 0.7) * 2.2;   // a cell pulling apart into two
      g.fillStyle = `rgba(226,250,244,${0.92 * a})`;
      g.beginPath(); g.arc(x - split * 0.5, y, 0.78, 0, TAU); g.arc(x + split * 0.5, y, 0.78, 0, TAU); g.fill();
      g.fillStyle = `rgba(24,96,92,${0.9 * a})`;
      g.beginPath(); g.arc(x - split * 0.5, y, 0.34, 0, TAU); g.arc(x + split * 0.5, y, 0.34, 0, TAU); g.fill();
    }
  }
  if (st.blood > 0 && !whole) { g.fillStyle = `rgba(176,24,34,${0.9 * st.blood})`; g.fillRect(F - 1.4, Y0, 3, Y1 - Y0); }
  g.restore();
  if (whole) return;
  // the end of the stump: bare and bleeding, scabbed, then skin
  const cap = new Path2D(), xc = F - rc;
  for (let a = -90; a <= 90; a += 9) { const r = a * Math.PI / 180, x = xc + Math.cos(r) * rc, y = mid(xc) + Math.sin(r) * half(xc); if (a === -90) cap.moveTo(x, y); else cap.lineTo(x, y); }
  const skin = Math.max(st.close, st.cover || 0);
  if (skin > 0) {
    g.save(); g.beginPath(); g.rect(xc - 1, Y0, 30, (Y1 - Y0) * 0.5 * skin + 0.3 - Y0 + mid(xc) - (Y1 - Y0) / 2); g.rect(xc - 1, mid(xc) + half(xc) * (1 - skin), 30, 40); g.clip();
    g.lineCap = 'round'; g.strokeStyle = st.scar > 0.3 ? '#f4dfd4' : '#f2cfb6'; g.lineWidth = 1.5; g.stroke(cap);
    g.strokeStyle = 'rgba(50,22,18,.7)'; g.lineWidth = 0.3; g.save(); g.translate(0.75, 0); g.stroke(cap); g.restore();
    g.restore();
  }
  const r = kit.rng(31);
  if (st.scab > 0) for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${78 + r() * 30 | 0},${22 + r() * 12 | 0},20,${st.scab})`; g.beginPath(); g.arc(F + 0.2 - r() * 1.4, mid(xc) + (r() * 2 - 1) * half(xc) * 0.72 * (1 - 0.45 * st.close), 1.1 + r() * 1.1, 0, TAU); g.fill(); }
  if (st.blood > 0) {
    const bx = F + 0.6, by = mid(xc), bh = half(xc) * 0.8, bl = g.createRadialGradient(bx - 0.3, by - bh * 0.4, 0.2, bx, by, bh);
    bl.addColorStop(0, `rgba(238,82,86,${st.blood})`); bl.addColorStop(0.5, `rgba(186,22,34,${st.blood})`); bl.addColorStop(1, `rgba(110,8,20,${st.blood})`);
    g.fillStyle = bl; g.beginPath(); g.ellipse(bx, by, 2.1, bh, 0, 0, TAU); g.fill();
    g.fillStyle = `rgba(255,255,255,${0.5 * st.blood})`; g.beginPath(); g.ellipse(bx + 0.5, by - bh * 0.45, 0.4, 1.3, 0.2, 0, TAU); g.fill();
  }
}

// Clumps of cells that did not stop dividing. Drawn over the finger (units).
export function drawLumps(g, kit, st, t) {
  if (!(st.lumps > 0)) return;
  for (const [x, side, size, at] of LUMPS) {
    const k = Math.min(1, Math.max(0, (st.lumps - at) / 0.3));
    if (k <= 0 || x > st.F - 2) continue;
    const r = kit.rng(x * 13 + 5), R = size * k * (1 + 0.03 * Math.sin(t * 2 + x)), cy = (side < 0 ? top(x) : bot(x)) + side * R * 0.35;
    for (let i = 0; i < 15; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.75, cx2 = x + Math.cos(a) * d, cy2 = cy + Math.sin(a) * d * 0.85, rr = R * (0.26 + r() * 0.2);
      const lg = g.createRadialGradient(cx2 - rr * 0.3, cy2 - rr * 0.3, rr * 0.1, cx2, cy2, rr);
      lg.addColorStop(0, '#d684b6'); lg.addColorStop(1, '#7a2f66');
      g.fillStyle = lg; g.beginPath(); g.arc(cx2, cy2, rr, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(40,8,34,.7)'; g.lineWidth = 0.14; g.stroke();
      g.fillStyle = 'rgba(46,10,44,.85)'; g.beginPath(); g.arc(cx2 + rr * 0.1, cy2, rr * 0.42, 0, TAU); g.fill();
    }
  }
}

// Where the finger sits in a view: lying across a wide view, standing in a tall one.
export function place(v, lens = true) {
  const tall = v.h > v.w * 1.15;
  if (tall) { const s = Math.min(v.h * 0.78 / 118, v.w * 0.34 / 30); return { tall, s, cx: v.w * (lens ? 0.3 : 0.5), cy: v.h * 0.53, lx: v.w * 0.71, ly: v.h * 0.5, R: Math.min(v.w * 0.24, v.h * 0.2) }; }
  const s = Math.min(v.w / 122, v.h * (lens ? 0.36 : 0.5) / 30);
  return { tall, s, cx: v.w / 2, cy: v.h * (lens ? 0.29 : 0.36), lx: v.w / 2, ly: v.h * 0.74, R: Math.min(v.h * 0.215, v.w * 0.3) };
}
export function enter(g, pl) { g.translate(pl.cx, pl.cy); if (pl.tall) g.rotate(-Math.PI / 2); g.scale(pl.s, pl.s); g.translate(-44, 0); }
export const toScreen = (pl, x, y) => (pl.tall ? [pl.cx + y * pl.s, pl.cy - (x - 44) * pl.s] : [pl.cx + (x - 44) * pl.s, pl.cy + y * pl.s]);
export const endOf = (st) => [Math.min(st.F, 99), mid(Math.min(st.F, 99))];

// The tissue at the wound, magnified: blood, then scar fibers, or dividing cells that become ordered tissue.
export function lens(ctx, g, cx, cy, R, st, t) {
  const kit = ctx.kit, r = kit.rng(17);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
  const bg = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R * 1.1);
  bg.addColorStop(0, '#5a2b33'); bg.addColorStop(1, '#2a121b');
  g.fillStyle = bg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  const u = R / 60, N = 64;
  for (let i = 0; i < N; i++) {
    const hx = (i % 8) - 3.5 + ((i / 8 | 0) % 2) * 0.5 + (r() - 0.5) * 0.5, hy = (i / 8 | 0) - 3.5 + (r() - 0.5) * 0.5, ph = r() * TAU, k = r();
    const x = cx + hx * 15.5 * u + Math.sin(t * 0.7 + ph) * 1.4 * u, y = cy + hy * 15.5 * u + Math.cos(t * 0.6 + ph) * 1.4 * u;
    if (st.blood > 0.02) {                               // red blood cells in the clot
      g.fillStyle = `rgba(206,44,52,${st.blood})`; g.beginPath(); g.ellipse(x, y, 6.6 * u, 5.4 * u, ph, 0, TAU); g.fill();
      g.fillStyle = `rgba(140,14,28,${st.blood})`; g.beginPath(); g.ellipse(x, y, 2.6 * u, 2 * u, ph, 0, TAU); g.fill();
    }
    if (st.scar > 0.02) {                                // thick collagen bundles laid down at random, a few thin cells among them
      g.strokeStyle = `rgba(${236 - k * 20 | 0},${214 - k * 20 | 0},${204 - k * 14 | 0},${0.88 * st.scar})`; g.lineWidth = (3.4 + k * 3.4) * u; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - Math.cos(ph) * 26 * u, y - Math.sin(ph) * 26 * u); g.quadraticCurveTo(x + Math.sin(ph * 2) * 9 * u, y + Math.cos(ph * 3) * 9 * u, x + Math.cos(ph) * 26 * u, y + Math.sin(ph) * 26 * u); g.stroke();
      if (i % 5 === 0) { g.fillStyle = `rgba(98,50,62,${st.scar})`; g.beginPath(); g.ellipse(x, y, 7 * u, 1.9 * u, ph + 0.4, 0, TAU); g.fill(); }
    }
    if (st.blast > 0.02) {                               // the bud: packed round cells, some dividing
      const cyc = (t * 0.16 + k) % 1, sp = cyc < 0.3 ? Math.sin(cyc / 0.3 * Math.PI / 2) * 6.5 * u : 0, rad = (cyc < 0.3 ? 5.6 : 5.6 + 1.6 * (cyc - 0.3) / 0.7) * u, a = st.blast;
      for (const sx of sp ? [-sp, sp] : [0]) {
        const px = x + Math.cos(ph) * sx, py = y + Math.sin(ph) * sx, cg = g.createRadialGradient(px - rad * 0.3, py - rad * 0.3, rad * 0.1, px, py, rad);
        cg.addColorStop(0, `rgba(214,250,240,${a})`); cg.addColorStop(1, `rgba(86,199,176,${a})`);
        g.fillStyle = cg; g.beginPath(); g.arc(px, py, rad, 0, TAU); g.fill();
        g.strokeStyle = `rgba(16,70,66,${0.8 * a})`; g.lineWidth = 0.8 * u; g.stroke();
        g.fillStyle = `rgba(18,84,84,${0.9 * a})`; g.beginPath(); g.arc(px, py, rad * 0.42, 0, TAU); g.fill();
      }
    }
    if (st.mature > 0.02) {                              // ordered tissue again: fibers and cells in line
      g.strokeStyle = `rgba(226,150,140,${0.9 * st.mature})`; g.lineWidth = 5 * u; g.lineCap = 'round';
      const yy = cy + ((i / 8 | 0) - 3.5) * 15.5 * u + ((i % 8) % 2) * 7 * u, xx = cx + ((i % 8) - 3.5) * 17 * u;
      g.beginPath(); g.moveTo(xx - 9 * u, yy + Math.sin(xx * 0.05) * 3 * u); g.lineTo(xx + 9 * u, yy + Math.sin((xx + 18 * u) * 0.05) * 3 * u); g.stroke();
      g.fillStyle = `rgba(120,50,70,${st.mature})`; g.beginPath(); g.ellipse(xx, yy + Math.sin(xx * 0.05) * 3 * u, 4.4 * u, 1.7 * u, 0, 0, TAU); g.fill();
    }
  }
  const gl = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R);
  gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = gl; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  g.restore();
  g.strokeStyle = 'rgba(214,226,240,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, R - 6, -2.5, -1.75); g.stroke();
}
