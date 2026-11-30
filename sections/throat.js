// Throat: two design flaws in the neck (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word; the mechanisms are drawn as anatomy has them
// (sources and the values that only drive a picture: docs/visual-sources.md).

const Q = new URL(import.meta.url).search;
const M = await import('./throat/model.js' + Q);

const AIR = '#78e8ff', FOOD = '#e8b25c';
function label(g, kit, s, x, y, { size = 12, color = '#c9d1e0', align = 'left', weight = 500 } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(6,8,12,.8)'; g.lineJoin = 'round'; g.strokeText(s, x, y);
  g.fillStyle = color; g.fillText(s, x, y);
}

/* ================= 1. airway and food pipe ================= */
// A cut through the middle of the head and neck, face to the left. Units: the head is about 100 wide.
const VIEW = [4, 27, 96, 131];                                             // the part of the cut that is shown
const CAVITY = [[13, 51], [12.5, 48.5], [19, 41.5], [29, 35.8], [44, 37], [54, 41.5], [61, 46.2], [65.3, 51.5], [65.6, 62], [65.2, 76], [64.6, 88], [64, 96], [63.2, 99.5],
  [62.6, 97], [62.4, 91], [61.2, 88.6], [60.4, 92], [59.6, 98], [59.6, 104], [60.4, 133], [61.4, 164], [53.2, 164], [52.2, 133], [51, 104], [50.6, 99], [53.4, 96.2], [50.8, 94], [52, 90.5], [55, 88], [54.8, 85.6],
  [48, 86], [30, 80.5], [21.5, 72.5], [19, 66.5], [18, 61.5], [19.8, 57.2], [36, 56.5], [50.5, 56.9], [50.6, 52.7], [36, 52.4], [20, 52]];
const SKIN = [[24, -2], [21, 30], [17, 38.5], [9.5, 47], [10.8, 50.6], [17, 52.6], [14.4, 56.6], [16.6, 60.8], [14.4, 65], [17, 70], [16.4, 77.5], [21, 84.5], [33, 88.8], [41, 93.2], [43, 104], [43.5, 140], [44.5, 166], [101, 166], [97, 138], [92.5, 100], [94.5, 78], [99.5, 55], [100, 30], [96, -2]];
const TONGUE = [[20.4, 62.4], [26, 57.9], [36, 56.4], [46, 58], [53, 63.4], [56, 71], [56.4, 79], [54.6, 85.2], [47, 85.8], [38, 82.4], [28, 79.6], [22, 73.2], [19.9, 67]];
const AIR_O = [[11, 50.4], [22, 46.2], [36, 44], [50, 44.6], [59, 47.6], [62.8, 55], [62.6, 66], [61.6, 78], [60.3, 85], [58.6, 90.6], [55.6, 97], [55.3, 104], [56.3, 134], [57.3, 162]];
const AIR_P = [[11, 50.4], [22, 46.2], [36, 44], [50, 44.6], [58.6, 47.2], [62.2, 53], [61.6, 62], [60.6, 72], [59.4, 82], [58, 90], [55.6, 97], [55.3, 104], [56.3, 134], [57.3, 162]];
const FOOD_PATH = [[26, 56.3], [38, 55.3], [49, 57.3], [55.6, 63], [59.6, 72], [62.6, 82], [63.7, 92], [63.8, 100], [64.2, 112], [64.9, 134], [65.9, 162]];
const WRONG = [[60.4, 80], [59.2, 88], [56.6, 94], [55.5, 99], [55.4, 103.5]];   // into the windpipe
const TUBE = [[[55, 88.5], [56.6, 80], [58.2, 70], [59.4, 60], [59.8, 52.4]], [[61.2, 88.6], [62, 80], [63, 70], [64, 60], [64.4, 52.4]]];   // Perfect: the windpipe's own way up to the nose
const VERT = [[72.5, 61.5], [71.6, 71], [71.2, 80], [71.2, 89], [71.6, 98], [72.4, 107.5], [73.8, 117.5], [75.6, 128], [77.6, 138.5], [79.8, 149], [82.2, 159.5], [84.8, 170]];
const SWALLOW = 1.9;                                                        // seconds a swallow takes on screen (slowed down)

function paintHead(g, kit, perfect) {
  const { spline, rng, TAU } = kit, r = rng(7);
  const poly = (pts, t = 0.5) => spline(pts, true, t);
  const skin = poly(SKIN, 0.45);
  // soft tissue of the face and neck
  const sk = g.createLinearGradient(10, 0, 100, 0);
  sk.addColorStop(0, '#c08a80'); sk.addColorStop(0.45, '#a36a68'); sk.addColorStop(1, '#6f4450');
  g.fillStyle = sk; g.fill(skin);
  g.save(); g.clip(skin);
  // muscle at the back of the neck and under the jaw: faint fibres
  g.strokeStyle = 'rgba(70,22,32,.22)'; g.lineWidth = 0.35; g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const x = 84 + r() * 13, y = 56 + r() * 76; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.2 - r() * 0.6, y + 5 + r() * 5); g.stroke(); }
  for (let i = 0; i < 26; i++) { const k = r(); g.beginPath(); g.moveTo(24 + k * 20, 79 + k * 8.5 + r() * 2.4); g.lineTo(27 + k * 20, 80 + k * 8.5 + r() * 2.4); g.stroke(); }
  // the brain in its case, the brain stem leaving through the hole in the skull's floor
  const brain = poly([[27, -4], [96, -4], [96, 48], [88, 55.5], [79, 55.6], [73, 53.5], [67, 46], [60, 37], [46, 33], [28, 30.5]], 0.4);
  const bg = g.createRadialGradient(60, 30, 4, 62, 34, 46);
  bg.addColorStop(0, '#d8b0b0'); bg.addColorStop(1, '#a37884');
  g.fillStyle = bg; g.fill(brain);
  g.save(); g.clip(brain);
  g.strokeStyle = 'rgba(96,52,70,.5)'; g.lineWidth = 0.5;
  for (let i = 0; i < 40; i++) { const x = 28 + r() * 62, y = r() * 36; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 3, y - 3 + r() * 6, x + 6, y + 3 - r() * 6, x + 9, y + r() * 3); g.stroke(); }
  const cb = poly([[76, 39], [86, 36.5], [94, 40], [94.5, 49], [87, 54.6], [79.5, 54], [75.5, 47]], 0.5);   // the small brain at the back: fine leaves
  g.fillStyle = '#b98b94'; g.fill(cb);
  g.save(); g.clip(cb); g.strokeStyle = 'rgba(86,44,62,.6)'; g.lineWidth = 0.32;
  for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(76, 47); g.quadraticCurveTo(84, 34 + i * 1.5, 96, 34 + i * 1.6); g.stroke(); }
  g.restore();
  g.restore();
  g.strokeStyle = 'rgba(60,26,40,.5)'; g.lineWidth = 0.5; g.stroke(brain);
  // the spinal cord
  g.strokeStyle = '#e4d6a8'; g.lineWidth = 3.3; g.lineCap = 'butt';
  const cord = spline([[70.5, 48], [75.6, 56], [78.6, 68], [78.8, 90], [79.8, 108], [82.8, 130], [85.6, 148], [89.6, 168]], false);
  g.stroke(cord);
  g.strokeStyle = 'rgba(120,96,50,.45)'; g.lineWidth = 0.4;
  g.stroke(cord);
  // bone: the skull's floor and back, the bones of the neck
  const bone = (path) => {
    const bgd = g.createLinearGradient(0, 28, 0, 132);
    bgd.addColorStop(0, '#efe6cf'); bgd.addColorStop(1, '#cfc2a4');
    g.fillStyle = bgd; g.fill(path);
    g.save(); g.clip(path);
    g.fillStyle = 'rgba(128,96,70,.28)';
    for (let i = 0; i < 1300; i++) { g.beginPath(); g.arc(14 + r() * 92, r() * 166, 0.16 + r() * 0.24, 0, TAU); g.fill(); }   // spongy bone
    g.strokeStyle = 'rgba(255,250,236,.75)'; g.lineWidth = 0.9; g.stroke(path);                                                // the dense shell
    g.restore();
    g.strokeStyle = 'rgba(70,48,40,.6)'; g.lineWidth = 0.3; g.stroke(path);
  };
  bone(poly([[25.5, 32.6], [40, 34.4], [51, 37.6], [58, 37.2], [62.4, 41], [64.6, 46.5], [68.4, 53], [66.4, 53.6], [62.2, 47.6], [55.4, 42.6], [45, 38.6], [30, 37], [22.4, 39.6], [18.6, 38.6], [21.6, 31], [23.6, 20], [24, -4], [27, -4], [26.6, 20]], 0.3));
  g.fillStyle = '#17131c'; g.fill(poly([[53.4, 39], [57.6, 38.8], [60.6, 41.6], [61.8, 45.2], [58, 43.8], [54, 41.6]], 0.6));    // an air space in the bone behind the nose
  bone(poly([[97.4, -4], [100.4, -4], [100.4, 44], [97, 55.5], [89.6, 59.6], [79.6, 58], [79.4, 55.4], [88.4, 56.2], [94.4, 51.4], [97.4, 42]], 0.35));
  for (let i = 0; i < VERT.length; i++) {
    const [x, y] = VERT[i], nx = VERT[Math.min(i + 1, VERT.length - 1)][0];
    if (i < VERT.length - 1) {                                                                                                   // the disc under it
      g.fillStyle = '#9fb4c2'; g.beginPath(); g.moveTo(x - 4, y + 3.3); g.lineTo(x + 4, y + 3.3); g.lineTo(nx + 4, y + 6.2); g.lineTo(nx - 4, y + 6.2); g.closePath(); g.fill();
    }
    const top = i === 0 ? [[x - 2.6, y - 8.4], [x + 0.6, y - 8.6]] : [];
    bone(poly([[x - 4.2, y - 3.5], ...top, [x + 4.2, y - 3.5], [x + 4.3, y + 3.4], [x - 4.3, y + 3.4]], 0.22));
    bone(poly([[x + 9.4, y - 1.6], [x + 13, y - 0.8], [x + 18.6, y + 3.4], [x + 18, y + 5.6], [x + 12, y + 3], [x + 9.2, y + 1.6]], 0.5));   // the spine of each neck bone
  }
  bone(poly([[67.4, 54.2], [69.6, 53.8], [70.2, 56], [68, 56.6]], 0.6));
  g.restore();

  // the airway and the food way: one dark space
  const cav = poly(CAVITY, 0.32);
  g.save(); g.clip(skin);
  const cg = g.createLinearGradient(10, 0, 70, 0);
  cg.addColorStop(0, '#1a1018'); cg.addColorStop(1, '#0c0a12');
  g.fillStyle = cg; g.fill(cav);
  g.strokeStyle = '#e39a98'; g.lineWidth = 1.1; g.stroke(cav);                         // its moist pink lining
  g.strokeStyle = 'rgba(255,220,214,.5)'; g.lineWidth = 0.3; g.stroke(cav);
  // the food pipe below: closed flat until something is swallowed
  const eso = spline([[63.2, 99.4], [63.7, 108], [64.3, 120], [65, 141], [66.1, 168]], false);
  g.strokeStyle = '#a1535a'; g.lineWidth = 4.2; g.lineCap = 'butt'; g.stroke(eso);
  g.strokeStyle = '#d98f8e'; g.lineWidth = 1.5; g.stroke(eso);
  g.strokeStyle = '#1a1018'; g.lineWidth = 0.5; g.stroke(eso);
  // the shelves inside the nose
  for (const [x0, x1, y, h] of [[24, 47, 48.4, 2.3], [26.5, 47.5, 43.6, 1.9], [35, 47, 39.8, 1.3]]) {
    const t = poly([[x0, y], [x0 + 6, y - h], [x1 - 3, y - h * 0.9], [x1, y + h * 0.2], [x1 - 5, y + h], [x0 + 5, y + h * 0.9]], 0.6);
    const tg = g.createLinearGradient(0, y - h, 0, y + h);
    tg.addColorStop(0, '#e9a3a0'); tg.addColorStop(1, '#a85c66');
    g.fillStyle = tg; g.fill(t);
  }
  g.restore();
  // the roof of the mouth, the teeth and the jaw
  bone(poly([[18.6, 52.9], [50.4, 53.4], [50.6, 55.4], [21, 55.8], [20.4, 58], [18.4, 57.6], [17.4, 54.4]], 0.25));
  bone(poly([[18.4, 68], [21, 66.6], [24.6, 71], [25.2, 77.6], [21.6, 81.6], [17.8, 79.2], [17.6, 72]], 0.5));
  for (const tooth of [[[17.4, 56.6], [19.4, 56.4], [19.2, 60.9], [17.9, 61.2]], [[17.7, 62.2], [19.2, 62.4], [19.6, 67.4], [18, 67.6]]]) {
    g.fillStyle = '#f6f2e6'; g.fill(poly(tooth, 0.5)); g.strokeStyle = 'rgba(90,70,60,.6)'; g.lineWidth = 0.25; g.stroke(poly(tooth, 0.5));
  }
  g.fillStyle = '#e9dfc4'; g.beginPath(); g.ellipse(46.6, 87.6, 2.3, 1.3, 0.25, 0, TAU); g.fill();                              // the small bone the tongue hangs from
  // cartilage: the voice box and the rings of the windpipe
  const gristle = (path) => { g.fillStyle = '#b7cbd8'; g.fill(path); g.strokeStyle = 'rgba(240,250,255,.75)'; g.lineWidth = 0.35; g.stroke(path); };
  gristle(poly([[46.9, 89.4], [49.3, 89], [50.3, 94], [50.1, 98.8], [47.5, 99.2], [46.3, 94.4]], 0.5));
  gristle(poly([[60.9, 90.6], [62.3, 90.9], [62.5, 99], [61, 99.6], [60.3, 96]], 0.5));
  for (let y = 101.6; y < 166; y += 4.1) { const p = new Path2D(); p.ellipse(49.5 + (y - 101.6) * 0.036, y, 1.25, 1.5, 0, 0, TAU); gristle(p); }
  g.strokeStyle = '#f0c9bc'; g.lineWidth = 0.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(50.8, 96.1); g.lineTo(54.2, 96.3); g.stroke();   // a vocal fold
  if (perfect) {
    // the windpipe carries on up, through the throat, and plugs into the back of the nose
    for (const wall of TUBE) {
      const p = spline(wall, false);
      g.strokeStyle = '#8fa9ba'; g.lineWidth = 1.7; g.lineCap = 'round'; g.stroke(p);
      g.strokeStyle = '#d5e6f0'; g.lineWidth = 0.6; g.stroke(p);
    }
    g.strokeStyle = 'rgba(190,214,228,.5)'; g.lineWidth = 0.5;                       // its rings
    for (let k = 1; k < 9; k++) { const y = 88 - k * 4; const xa = 55 + (88.5 - y) * 0.133, xb = 61.2 + (88.6 - y) * 0.0885; g.beginPath(); g.moveTo(xa, y); g.quadraticCurveTo((xa + xb) / 2, y + 1, xb, y - 0.1); g.stroke(); }
    // the ring of muscle that grips its top
    g.fillStyle = '#b9505c';
    for (const [x, y] of [[58.6, 55.4], [65.2, 55.2]]) { g.beginPath(); g.ellipse(x, y, 1.25, 2.7, 0.08, 0, TAU); g.fill(); }
  }
  g.strokeStyle = 'rgba(255,226,214,.5)'; g.lineWidth = 0.45; g.stroke(skin);
  g.fillStyle = '#d9a59a';                                                           // lips
  g.beginPath(); g.ellipse(15.5, 58.6, 1.4, 2.3, 0.2, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(15.6, 63.4, 1.4, 2.2, -0.2, 0, TAU); g.fill();
}

function airway(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, track, spline, TAU, rgba } = kit;
  const bump = (u, a, b, c, d) => smooth(a, b, u) - smooth(c, d, u);
  const tracks = [track(AIR_O), track(AIR_P)], food = track(FOOD_PATH), wrong = track(WRONG);
  const cut = (i) => { let s = 0; for (let k = 1; k <= i; k++) s += Math.hypot(FOOD_PATH[k][0] - FOOD_PATH[k - 1][0], FOOD_PATH[k][1] - FOOD_PATH[k - 1][1]); return s; };
  const F1 = cut(2), F2 = cut(6);
  let pace = 0.62;
  // u: how far the swallow in progress is (0..1, -1 = between swallows). It starts mid-swallow, so the still picture shows one.
  const sw = { u: 0.5, fail: false, n: 0, wait: 0 };
  const breath = [0.9, 0.9];                               // each side's own breathing clock (the Original has to hold it)
  let lastT = -1;
  ctx.slider({ label: 'Eating', ends: ['Slow', 'Fast'], value: pace, onInput: (x) => { pace = x; } });
  ctx.legend([{ color: AIR, label: 'Air' }, { color: FOOD, label: 'Food' }]);
  const start = () => { const every = pace > 0.85 ? 2 : pace > 0.5 ? 3 : 0; sw.n++; sw.u = 0; sw.fail = every > 0 && sw.n % every === 0; };
  ctx.on(ctx.stage, 'pointerdown', () => { if (sw.u < 0) start(); ctx.invalidate(); });

  function step(dt) {
    if (sw.u >= 0) { sw.u += dt / (SWALLOW * (sw.fail ? 1.55 : 1)); if (sw.u >= 1) { sw.u = -1; sw.wait = lerp(1.7, 0.12, pace); } }
    else { sw.wait -= dt; if (sw.wait <= 0) start(); }
    const u = sw.u, held = u >= 0 && u > 0.1 && u < (sw.fail ? 0.9 : 0.82);
    if (!held) breath[0] += dt * 0.27;
    breath[1] += dt * 0.27;
  }
  const dot = [0, 0];

  function side(g, v, t) {
    const perfect = v.perfect, s = Math.min(v.w / (VIEW[2] - VIEW[0]), v.h / (VIEW[3] - VIEW[1]));
    const ox = (v.w - (VIEW[2] - VIEW[0]) * s) / 2 - VIEW[0] * s, oy = (v.h - (VIEW[3] - VIEW[1]) * s) / 2 - VIEW[1] * s;
    const base = ctx.layer('head' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, v.h, v.dpr, (lg) => {
      const bgd = lg.createRadialGradient(v.w * 0.45, v.h * 0.5, 10, v.w * 0.5, v.h * 0.5, Math.max(v.w, v.h) * 0.8);
      bgd.addColorStop(0, '#10141f'); bgd.addColorStop(1, '#06080c');
      lg.fillStyle = bgd; lg.fillRect(0, 0, v.w, v.h);
      lg.translate(ox, oy); lg.scale(s, s);
      paintHead(lg, kit, perfect);
    });
    g.drawImage(base, 0, 0, base.width / v.dpr, base.height / v.dpr);
    const u = sw.u, on = u >= 0, fail = on && sw.fail && !perfect;
    const lift = on && !perfect ? bump(u, 0.1, 0.26, 0.62, 0.82) : 0;                       // the soft palate shuts off the nose
    const shut = on && !perfect ? bump(u, 0.18, 0.36, 0.66, 0.86) * (fail ? 0.3 + 0.7 * smooth(0.5, 0.6, u) : 1) : 0;   // the flap covers the windpipe (late, when it goes wrong)
    g.save(); g.translate(ox, oy); g.scale(s, s);

    // the tongue: it pushes the mouthful back
    const fs = on ? clamp(u < 0.3 ? F1 * smooth(0, 0.3, u) : u < 0.62 ? F1 + (F2 - F1) * smooth(0.3, 0.62, u) : F2 + (food.len - F2) * smooth(0.62, 1, u), 0, food.len) : 0;
    const fb = food.at(fs, dot), bx = fb[0], by = fb[1];
    const press = on ? bump(u, 0.02, 0.2, 0.4, 0.6) : 0, back = on ? bump(u, 0.22, 0.4, 0.6, 0.8) : 0;
    const tg = TONGUE.map(([x, y], i) => [x + (i >= 4 && i <= 7 ? back * 1.6 : 0) - (perfect && i >= 4 && i <= 7 ? 1.2 : 0), y - (i >= 1 && i <= 3 ? press * 0.9 * (x < bx - 3 ? 1 : 0.2) : 0)]);
    const tp = spline(tg, true, 0.5);
    const tgr = g.createRadialGradient(36, 62, 3, 40, 70, 30);
    tgr.addColorStop(0, '#d0606a'); tgr.addColorStop(1, '#8c3446');
    g.fillStyle = tgr; g.fill(tp);
    g.save(); g.clip(tp);
    g.strokeStyle = 'rgba(70,14,30,.3)'; g.lineWidth = 0.3;
    for (let i = 0; i < 15; i++) { const a = -2.5 + i * 0.165; g.beginPath(); g.moveTo(25, 75.5); g.quadraticCurveTo(25 + Math.cos(a) * 14, 75.5 + Math.sin(a) * 9, 26 + Math.cos(a * 0.82 + 0.1) * 34, 75.5 + Math.sin(a * 0.82 + 0.1) * 24); g.stroke(); }
    g.strokeStyle = 'rgba(255,196,196,.55)'; g.lineWidth = 1; g.stroke(tp);
    g.restore();

    // the mouthful (drawn first on the Perfect side: there it passes on both sides of the airway, out of this cut)
    const mouthful = () => {
      if (!on) { blob(g, 31, 57.5, 3.1, 1.2, -0.03, 0.85); return; }                          // the next one waits on the tongue
      const fa = food.at(Math.min(food.len, fs + 0.6), [0, 0]), ang = Math.atan2(fa[1] - by, fa[0] - bx);
      const long = fs > F2 ? 1 : 0, around = perfect ? bump(by, 62, 68, 82, 88) : 0;
      blob(g, bx, by, lerp(3, 4.2, long) * (fail ? 0.86 : 1), lerp(2.1, 1.75, long), ang, 1 - 0.55 * around);
      if (fs > F2) { g.strokeStyle = '#d98f8e'; g.lineWidth = 0.7; g.beginPath(); g.ellipse(bx, by, 4.7, 2.3, ang, 0, TAU); g.stroke(); }   // the food pipe stretched around it
    };
    function blob(gg, x, y, rx, ry, ang, a) {
      gg.save(); gg.translate(x, y); gg.rotate(ang); gg.globalAlpha = a;
      const gr = gg.createRadialGradient(-rx * 0.3, -ry * 0.35, 0.1, 0, 0, rx);
      gr.addColorStop(0, '#ffe6ae'); gr.addColorStop(0.5, FOOD); gr.addColorStop(1, '#a8702a');
      gg.fillStyle = gr; gg.beginPath(); gg.ellipse(0, 0, rx, ry, 0, 0, TAU); gg.fill();
      gg.restore();
    }
    if (perfect) {
      mouthful();
      // ...so the airway's own walls are drawn over it
      for (const wall of TUBE) { const p = spline(wall, false); g.strokeStyle = '#8fa9ba'; g.lineWidth = 1.7; g.lineCap = 'round'; g.stroke(p); g.strokeStyle = '#d5e6f0'; g.lineWidth = 0.6; g.stroke(p); }
    }

    // the soft palate
    const pa = lerp(1.02, 0.2, lift), pl = perfect ? 9.2 : lerp(13.2, 13, lift), px = 50.6, py = 54.8;
    const tipx = perfect ? 58.4 : px + Math.cos(pa) * pl, tipy = perfect ? 58.2 : py + Math.sin(pa) * pl;
    g.lineCap = 'round';
    for (const [w, col] of [[3, '#b85462'], [1.7, '#dc8088']]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(px, py);
      g.quadraticCurveTo(px + (tipx - px) * 0.55 + (perfect ? 0 : 1.6 * (1 - lift)), py + (tipy - py) * 0.3, tipx, tipy); g.stroke();
    }
    // the flap over the windpipe
    if (!perfect) {
      const ea = lerp(-1.28, 0.02, shut), el = lerp(9.9, 8, shut), ex = 55.2 + Math.cos(ea) * el, ey = 88.2 + Math.sin(ea) * el;
      for (const [w, col] of [[1.9, '#b9a878'], [1.05, '#f1e8c6']]) {
        g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(55.2, 88.2); g.quadraticCurveTo(55.2 + Math.cos(ea - 0.35) * el * 0.55, 88.2 + Math.sin(ea - 0.35) * el * 0.55, ex, ey); g.stroke();
      }
    }
    if (!perfect) mouthful();

    // air: breathing in and out through the nose
    const tr = tracks[v.i], ph = breath[v.i], N = 46;
    const cough = fail ? bump(u, 0.66, 0.72, 0.8, 0.9) : 0;
    const off = 30 * (0.5 - 0.5 * Math.cos(TAU * ph)) - cough * 26;                        // in ... and out again (a cough is a hard push out)
    const stopped = on && !perfect && u > 0.1 && u < (sw.fail ? 0.66 : 0.82);
    for (let i = 0; i < N; i++) {
      const sp = ((i / N) * tr.len + off + 2 * tr.len) % tr.len, p = tr.at(sp, dot);
      const edge = smooth(0, 6, sp) * smooth(0, 6, tr.len - sp), wide = sp > 52 && sp < 92 ? 1.5 : 0.9;
      const x = p[0] + Math.cos(i * 2.4) * wide * Math.sin(i * 7.1 + t * 0.7), y = p[1] + Math.sin(i * 2.4) * wide * Math.sin(i * 7.1 + t * 0.7);
      g.fillStyle = rgba(AIR, (stopped ? 0.32 : 0.24) * edge); g.beginPath(); g.arc(x, y, 1.35, 0, TAU); g.fill();
      g.fillStyle = rgba(AIR, (stopped ? 0.5 : 0.95) * edge); g.beginPath(); g.arc(x, y, 0.55, 0, TAU); g.fill();
    }
    // a crumb that went down the windpipe, and is coughed back up
    if (fail && u > 0.38 && u < 0.9) {
      const k = u < 0.6 ? smooth(0.38, 0.6, u) : 1 - smooth(0.7, 0.86, u), p = wrong.at(k * wrong.len, dot), hot = bump(u, 0.5, 0.6, 0.76, 0.88);
      g.fillStyle = `rgba(255,70,70,${0.3 * hot})`; g.beginPath(); g.arc(55.6, 97, 7 + 3 * Math.sin(t * 16), 0, TAU); g.fill();
      g.fillStyle = '#ff7a5c'; g.beginPath(); g.arc(p[0], p[1], 1.25, 0, TAU); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 0.35; g.stroke();
    }
    g.restore();

    // the same place seen from above: one shared space, or a pipe of its own in the middle
    const R = clamp(Math.min(v.w, v.h) * 0.135, 40, 74), cx = v.w - R - 12, cy = (ctx.split ? 46 : 12) + R, big = v.w > 480;
    const lvl = [ox + 62 * s, oy + 75 * s];
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.setLineDash([3, 4]);
    g.beginPath(); g.moveTo(ox + 54 * s, lvl[1]); g.lineTo(ox + 67 * s, lvl[1]); g.lineTo(cx - R * 0.5, cy + R * 0.88); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(12,15,23,.94)'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.stroke();
    g.save(); g.beginPath(); g.arc(cx, cy, R - 1, 0, TAU); g.clip();
    g.fillStyle = '#cfc2a4'; g.beginPath(); g.ellipse(cx, cy + R * 0.98, R * 0.42, R * 0.3, 0, 0, TAU); g.fill();                    // a neck bone behind
    g.fillStyle = '#8c3446'; g.beginPath(); g.ellipse(cx, cy - R * 0.92, R * 0.62, R * 0.36, 0, 0, TAU); g.fill();                   // the root of the tongue in front
    g.fillStyle = '#0c0a12'; g.strokeStyle = '#c96f78'; g.lineWidth = R * 0.13;
    g.beginPath(); g.ellipse(cx, cy + R * 0.06, R * 0.72, R * 0.5, 0, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,220,214,.45)'; g.lineWidth = 1; g.stroke();
    const inCut = on ? bump(by, 62, 70, 80, 90) : 0, puff = 0.75 + 0.25 * Math.sin(TAU * ph * 2);
    const airDots = (r0, a) => { for (let i = 0; i < 6; i++) { const an = i * 1.05 + 0.4, rr = i ? r0 : 0; g.fillStyle = rgba(AIR, a); g.beginPath(); g.arc(cx + Math.cos(an) * rr, cy + R * 0.06 + Math.sin(an) * rr * 0.8, R * 0.05 * puff, 0, TAU); g.fill(); } };
    if (perfect) {
      for (const sg of [-1, 1]) if (inCut > 0.02) blob(g, cx + sg * R * 0.47, cy + R * 0.06, R * 0.17 * inCut, R * 0.26 * inCut, 0, 1);
      g.fillStyle = '#0c0a12'; g.strokeStyle = '#a9c2d2'; g.lineWidth = R * 0.075;
      g.beginPath(); g.arc(cx, cy + R * 0.06, R * 0.22, 0, TAU); g.fill(); g.stroke();
      airDots(R * 0.11, 0.95);
    } else {
      airDots(R * 0.3, 0.95 * (1 - inCut) * (stopped ? 0.45 : 1));
      if (inCut > 0.02) blob(g, cx, cy + R * 0.06, R * 0.5 * inCut, R * 0.33 * inCut, 0, 1);
    }
    g.restore();
    label(g, kit, 'From above', cx, cy + R + 11, { size: big ? 13 : 11, align: 'center', color: '#9aa3b5' });
  }

  ctx.canvas2d((g, v, t, dt) => {
    if (t !== lastT) { lastT = t; if (dt > 0) step(dt); }
    side(g, v, t);
  });
  return null;
}

/* ================= 2. the recurrent laryngeal nerve ================= */
// Metres, y up, z to the front, +x = the body's left (the model's own frame).
const VOICE = [[0.0145, 1.482, 0.004], [-0.0145, 1.482, 0.004]];           // where the nerve enters the voice box, left and right
const NERVE = {
  // the vagus: out of the brain stem, through the base of the skull, down the neck beside the great artery...
  upper: [
    [[0.007, 1.566, -0.024], [0.021, 1.553, -0.016], [0.032, 1.538, -0.008], [0.037, 1.5, -0.006]],
    [[-0.007, 1.566, -0.024], [-0.021, 1.553, -0.016], [-0.032, 1.538, -0.008], [-0.037, 1.5, -0.006]],
  ],
  lower: [
    [[0.037, 1.5, -0.006], [0.035, 1.455, -0.005], [0.031, 1.418, -0.003], [0.033, 1.392, -0.006], [0.034, 1.374, -0.012]],
    [[-0.037, 1.5, -0.006], [-0.036, 1.455, -0.004], [-0.037, 1.432, 0.004], [-0.037, 1.418, 0.006]],
  ],
  // ...and on down to the chest and gut (drawn dim: it is not the voice box's path)
  rest: [
    [[0.034, 1.374, -0.012], [0.031, 1.35, -0.03], [0.022, 1.31, -0.042], [0.014, 1.25, -0.04]],
    [[-0.037, 1.418, 0.006], [-0.034, 1.39, -0.012], [-0.022, 1.34, -0.036], [-0.008, 1.25, -0.04]],
  ],
  // Original: the branch to the voice box leaves in the chest, hooks under the great artery (left) or the
  // artery to the arm (right), and climbs back up between windpipe and food pipe
  loop: [
    [[0.034, 1.374, -0.012], [0.031, 1.362, -0.02], [0.023, 1.357, -0.027], [0.014, 1.364, -0.026], [0.0115, 1.39, -0.022], [0.012, 1.43, -0.016], [0.013, 1.462, -0.008], VOICE[0]],
    [[-0.037, 1.418, 0.006], [-0.036, 1.408, 0.0], [-0.03, 1.404, -0.008], [-0.021, 1.411, -0.014], [-0.014, 1.432, -0.014], [-0.013, 1.462, -0.008], VOICE[1]],
  ],
  // Perfect: the branch leaves beside the voice box
  direct: [
    [[0.037, 1.5, -0.006], [0.031, 1.491, -0.003], [0.022, 1.485, 0.002], VOICE[0]],
    [[-0.037, 1.5, -0.006], [-0.031, 1.491, -0.003], [-0.022, 1.485, 0.002], VOICE[1]],
  ],
};
const VESSELS = [
  // [radius, points]: the great artery out of the heart, over the left airway and down the spine, and its branches
  [0.0125, [[0.004, 1.335, 0.028], [-0.008, 1.36, 0.032], [-0.008, 1.38, 0.024], [0.004, 1.392, 0.008], [0.018, 1.388, -0.012], [0.026, 1.37, -0.034], [0.024, 1.33, -0.05], [0.016, 1.25, -0.052]]],
  [0.0058, [[-0.006, 1.388, 0.018], [-0.016, 1.405, 0.012], [-0.024, 1.418, 0.006]]],
  [0.0042, [[-0.024, 1.418, 0.006], [-0.036, 1.426, 0.0], [-0.06, 1.43, -0.006], [-0.1, 1.42, -0.008]]],
  [0.0038, [[-0.024, 1.418, 0.006], [-0.027, 1.45, 0.002], [-0.031, 1.5, -0.001], [-0.034, 1.54, -0.004]]],
  [0.0038, [[0.006, 1.392, 0.008], [0.019, 1.42, 0.004], [0.026, 1.455, 0.001], [0.031, 1.5, -0.001], [0.034, 1.54, -0.004]]],
  [0.0042, [[0.017, 1.389, -0.008], [0.028, 1.412, -0.01], [0.045, 1.428, -0.008], [0.1, 1.42, -0.008]]],
];
const SPEED = 0.1, GAP = 0.9;          // slow motion: metres a second along the nerve, and the pause before the next signal

async function nerve(ctx) {
  const kit = ctx.kit, { clamp, smooth } = kit;
  const s3 = await ctx.three({ fov: 26 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const body = await M.loadBody(ctx, THREE, ['throat.cartilage', 'throat.windpipe', 'throat.foodpipe', 'lungs.airways', 'organs.heart', 'spine.bone', 'spine.disc', 'brain.stem', 'skull.bone', 'skin.skin']);
  if (!body) { if (!ctx.dead) ctx.stage.dataset.nogl = '1'; return null; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1c1620, 1.5));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.6); key.position.set(-0.4, 0.7, 1); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fa8ff, 1.4); rim.position.set(0.6, 0.2, -1); scene.add(rim);

  const add = (name, mat, opt) => { const m = new THREE.Mesh(M.geometry(THREE, body[name], opt), mat); scene.add(m); return m; };
  const chest = (lo) => ({ keep: (x, y) => y > lo });
  add('skin.skin', M.glass(THREE, 0x8fb4e8, 0.5), { keep: (x, y) => y > 1.2 && Math.abs(x) < 0.21 }).renderOrder = 5;
  add('skull.bone', M.glass(THREE, 0xe8dcc0, 0.3, 1.8)).renderOrder = 4;
  add('spine.bone', M.tissue(THREE, 0x8e8a80, { roughness: 0.75 }), chest(1.235));
  add('spine.disc', M.tissue(THREE, 0x6f7c86, { roughness: 0.7 }), chest(1.235));
  add('brain.stem', M.tissue(THREE, 0xe0c2ad));
  add('throat.foodpipe', M.tissue(THREE, 0xa9645c), chest(1.235));
  add('throat.windpipe', M.tissue(THREE, 0xdcbcb0));
  add('lungs.airways', M.tissue(THREE, 0xd9c6bd), chest(1.3));
  add('organs.heart', M.tissue(THREE, 0xa0504e));
  const box = add('throat.cartilage', M.tissue(THREE, 0xd4dcdc, { emissive: 0xffe9a0, emissiveIntensity: 0 }));

  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const artery = new THREE.MeshStandardMaterial({ color: 0xb23a42, roughness: 0.42 });
  for (const [r, pts] of VESSELS) scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve(pts), 40, r, 12, false), artery));

  // A nerve is drawn twice: solid, and as a faint line that shows through whatever is in front of it,
  // so the hook under the artery can be followed from any side.
  const YELLOW = new THREE.Color(0xf6d868), DIM = new THREE.Color(0x8a7a48), TEAL = new THREE.Color(ctx.accent);
  function strand(parts, r) {
    const solid = new THREE.MeshStandardMaterial({ color: YELLOW.clone(), roughness: 0.5, emissive: YELLOW.clone(), emissiveIntensity: 0.35, transparent: true });
    const ghost = new THREE.MeshBasicMaterial({ color: YELLOW.clone(), transparent: true, opacity: 0.2, depthTest: false, depthWrite: false });
    for (const pts of parts) {
      const geo = new THREE.TubeGeometry(curve(pts), pts.length * 9, r, 10, false);
      scene.add(new THREE.Mesh(geo, solid));
      const gm = new THREE.Mesh(geo, ghost); gm.renderOrder = 8; scene.add(gm);
    }
    return { paint(color, glow, a) { solid.color.copy(color); solid.emissive.copy(color); solid.emissiveIntensity = glow; solid.opacity = a; ghost.color.copy(color); ghost.opacity = 0.22 * a * (glow > 0.1 ? 1 : 0.3); solid.visible = ghost.visible = a > 0.02; } };
  }
  const upper = strand(NERVE.upper, 0.0021), lower = strand(NERVE.lower, 0.0021), rest = strand(NERVE.rest, 0.0016), loop = strand(NERVE.loop, 0.0019), direct = strand(NERVE.direct, 0.0021);
  const col = new THREE.Color();

  // the way a signal to the voice box travels, per side of the screen and per side of the body
  const routes = [
    [0, 1].map((k) => curve([...NERVE.upper[k], ...NERVE.lower[k].slice(1), ...NERVE.loop[k].slice(1)])),
    [0, 1].map((k) => curve([...NERVE.upper[k], ...NERVE.direct[k].slice(1)])),
  ];
  const lens = routes.map((r) => r.map((c) => c.getLength()));
  const longest = Math.max(...lens[0]);
  const period = longest / SPEED + GAP;

  const glow = M.glowTexture(THREE);
  const sprite = (size) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xfff6d0, blending: THREE.AdditiveBlending, depthTest: false, transparent: true })); sp.scale.setScalar(size); sp.renderOrder = 9; scene.add(sp); return sp; };
  const TRAIL = 8;
  const dots = [0, 1].map(() => Array.from({ length: TRAIL }, (_, j) => sprite(0.024 * (1 - j / TRAIL * 0.65))));
  const rings = [0, 1].map(() => sprite(0.01));

  let now = 0, t0 = 0;
  const view = M.orbit(ctx, camera, { target: [0.004, 1.448, -0.005], size: [0.21, 0.43], yaw: 0.52, pitch: 0.06, yawRange: [-1.25, 1.25], onTap: () => { t0 = now; } });
  const turn = ctx.slider({ label: 'Turn', min: -1.25, max: 1.25, value: view.st.yaw, ends: ['Left', 'Right'], onInput: (x) => { view.st.yaw = x; } });
  const over = ctx.canvas();
  const NOTES = [['Voice box', [-0.02, 1.492, 0.02], -1], ['Brain stem', [-0.014, 1.585, -0.02], -1], ['Aorta', [0.01, 1.39, 0.004], 1]];
  const pt = [0, 0], v3 = new THREE.Vector3();

  function draw(mix, i, aspect) {
    const perfect = mix > 0.5, sd = perfect ? 1 : 0, s = ((now - t0) % period) * SPEED;
    view.place(aspect, now);
    upper.paint(col.lerpColors(YELLOW, TEAL, mix), 0.4, 1);
    lower.paint(col.lerpColors(YELLOW, DIM, mix), 0.4 - 0.36 * mix, 1);
    rest.paint(DIM, 0.04, 1);
    loop.paint(YELLOW, 0.4, 1 - mix);
    direct.paint(TEAL, 0.5, mix);
    let hit = 0;
    for (let k = 0; k < 2; k++) {
      const c = routes[sd][k], L = lens[sd][k];
      for (let j = 0; j < TRAIL; j++) {
        const d = dots[k][j], sj = s - j * 0.0055;
        d.visible = sj > 0 && sj < L;
        if (d.visible) { c.getPointAt(sj / L, v3); d.position.copy(v3); d.material.opacity = 1 - j / TRAIL; }
      }
      const since = (s - L) / SPEED, ring = rings[k];                    // seconds since this side's signal arrived
      ring.visible = since > 0 && since < 0.7;
      if (ring.visible) { ring.position.set(VOICE[k][0], VOICE[k][1], VOICE[k][2]); ring.scale.setScalar(0.02 + since * 0.12); ring.material.opacity = 0.9 * (1 - since / 0.7); }
      if (since > 0) hit = Math.max(hit, 1 - smooth(0, 0.9, since));
    }
    box.material.emissiveIntensity = 0.8 * hit;

    // labels, and the nerve laid out straight, on the 2D layer over this side
    const g = over.g, x0 = ctx.split ? i * over.w / 2 : 0, w = ctx.split ? over.w / 2 : over.w, h = over.h, big = w > 520, fs = big ? 13.5 : 11.5;
    g.save(); g.beginPath(); g.rect(x0, 0, w, h); g.clip();
    for (const [name, p, dir] of NOTES) {
      M.project(THREE, camera, p, x0, w, h, pt);
      const lx = pt[0] + dir * (big ? 70 : 38);
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(pt[0], pt[1]); g.lineTo(lx, pt[1]); g.stroke();
      label(g, kit, name, lx + dir * 5, pt[1], { size: fs, align: dir < 0 ? 'right' : 'left' });
    }
    const bx = x0 + 16, by = h - (big ? 28 : 18), full = w - 32, L = lens[sd][0], len = full * L / longest;
    label(g, kit, 'Nerve length', bx, by - 15, { size: fs, color: '#9aa3b5' });
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + full, by); g.stroke();
    g.strokeStyle = perfect ? ctx.accent : '#f6d868'; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + len, by); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(bx + len * clamp(s / L), by, 5.5, 0, kit.TAU); g.fill();
    g.restore();
  }

  ctx.loop((t) => {
    now = t;
    if (view.st.held) turn.set(view.st.yaw);
    over.g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); over.g.clearRect(0, 0, over.w, over.h);
    M.renderSides(ctx, s3, draw);
  }, { stillAt: 1.15 });
  return null;
}

/* ================= the list ================= */
export const demos = [
  {
    id: 'airway', title: 'Airway separate from the food pipe, as in whales.',
    caption: { original: 'Airway and food pipe are not separate.' }, borrowed: ['Whales'],
    help: 'Tap the picture to swallow. Eat faster and see what goes wrong.',
    labels: ['Eating', 'Slow', 'Fast', 'Air', 'Food', 'From above'],
    mount: airway,
  },
  {
    id: 'nerve', title: 'Recurrent laryngeal nerve rerouted.',
    help: 'Drag to turn the view. Tap to send a signal.',
    labels: ['Turn', 'Left', 'Right', 'Voice box', 'Brain stem', 'Aorta', 'Nerve length'],
    mount: nerve,
  },
];
