// Eyes: one visual per change in data/parts.js (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const { drawEye, image, source, beam, nerveAt, LENS_X, RETINA } = await import('./eyes/eye.js' + Q);
const photo = await import('./eyes/photo.js' + Q);

const DEG = Math.PI / 180;
const WARM = '255,209,102';
const rgbOf = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };
function label(g, kit, s, x, y, { size = 12, color = '#9aa3b5', align = 'left', weight = 500 } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y);
}
function panel(g, x, y, w, h, r = 12, a = 0.86) {
  g.fillStyle = `rgba(16,20,30,${a})`; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.stroke();
}

/* ================= 1. no blind spot ================= */
function blindSpot(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const DISC = 15 * DEG, U_BLIND = 0.6;      // where the nerve leaves, and where along the strip the dot's light lands on it
  let u = 0.2, manual = false;
  const stripH = (h) => Math.round(clamp(h * 0.2, 56, 100));
  const range = (w) => { const x0 = clamp(w * 0.08, 26, 90); return [x0, x0 + 46, w - 26]; };
  const grab = (p) => { const [, a, b] = range(p.w); u = clamp((p.x - a) / (b - a)); };
  ctx.drag(ctx.stage, { start: (p) => { if (p.y > stripH(p.h) + 14) return false; manual = true; grab(p); return true; }, move: grab });

  ctx.canvas2d((g, v, t) => {
    const sh = stripH(v.h), [x0, xa, xb] = range(v.w);
    if (!manual) u = 0.06 + 0.94 * (0.5 - 0.5 * Math.cos(t * 0.42 + 1.048));   // crosses the blind spot at t = STILL
    const th = DISC * u / U_BLIND;
    const det = v.perfect ? 1 : smooth(2.2 * DEG, 3.6 * DEG, Math.abs(th - DISC));   // does the dot's light land on receptors?
    const o = { px: 1, disc: DISC, behind: v.perfect, lens: 0.3 };

    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, v.w, v.h);
    // the eye, seen from above, looking up at the strip
    const h2 = v.h - sh, R = Math.min(h2 * 0.32, v.w * 0.23), cx = v.w * 0.64, cy = sh + h2 * 0.47;
    o.px = 1 / R;
    const far = (cy - sh) / R + 1;
    const eye = ctx.layer('eye' + v.i, `${v.w}x${v.h}@${v.dpr}`, v.w, h2, v.dpr, (lg) => {      // the eye never changes: painted once
      lg.fillStyle = '#0b0f17'; lg.fillRect(0, 0, v.w, h2);
      lg.translate(cx, cy - sh); lg.rotate(Math.PI / 2); lg.scale(R, R);
      drawEye(lg, o);
    });
    g.drawImage(eye, 0, sh, eye.width / v.dpr, eye.height / v.dpr);
    g.save();
    g.beginPath(); g.rect(0, sh, v.w, h2); g.clip();
    g.translate(cx, cy); g.rotate(Math.PI / 2); g.scale(R, R);
    beam(g, source(0, far), image(0), 0.17, '255,255,255', o.px, 0.8);
    beam(g, source(th, far), image(th), 0.17, WARM, o.px);
    const pi = image(th, RETINA + 0.02), p0 = image(0, RETINA + 0.02);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(p0[0], p0[1], 0.035, 0, TAU); g.fill();
    g.strokeStyle = `rgb(${WARM})`; g.lineWidth = 2 * o.px;
    g.beginPath(); g.arc(pi[0], pi[1], 0.05, 0, TAU); g.stroke();
    g.fillStyle = `rgba(${WARM},${det})`; g.fill();
    // signals leaving along the nerve: the cross always, the dot only when receptors caught it
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.35 + i / 5) % 1, a = nerveAt(o, k), b = nerveAt(o, (k + 0.1) % 1);
      g.fillStyle = `rgba(255,255,255,${0.9 * Math.sin(k * Math.PI)})`; g.beginPath(); g.arc(a[0], a[1] - 0.04, 0.03, 0, TAU); g.fill();
      g.fillStyle = `rgba(${WARM},${det * Math.sin(((k + 0.1) % 1) * Math.PI)})`; g.beginPath(); g.arc(b[0], b[1] + 0.04, 0.03, 0, TAU); g.fill();
    }
    g.restore();
    const toScreen = (p) => [cx - p[1] * R, cy + p[0] * R];

    // what arrives: at the far end of the nerve
    const big = v.w > 700, fs = big ? 13.5 : 11;
    const end = toScreen(nerveAt(o, 1)), bw = clamp(v.w * 0.3, 104, 230), bh = big ? 62 : 46;
    const bx = clamp(end[0] - bw / 2, 8, v.w - bw - 8), by = Math.min(v.h - bh - 8, end[1] - bh / 2);
    panel(g, bx, by, bw, bh, 12, 1);
    label(g, kit, 'Seen', bx + 10, by + (big ? 15 : 12), { size: fs });
    const sy = by + bh - (big ? 20 : 16), sx0 = bx + 22, sx1 = bx + bw - 20;
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx0 - 6, sy); g.lineTo(sx0 + 6, sy); g.moveTo(sx0, sy - 6); g.lineTo(sx0, sy + 6); g.stroke();
    g.fillStyle = `rgba(${WARM},${det})`; g.beginPath(); g.arc(lerp(sx0 + 22, sx1, u), sy, 6, 0, TAU); g.fill();

    // close-up of the retina where the nerve leaves
    const iw = clamp(cx - R - 26, 110, 420), ih = clamp(h2 * 0.46, 120, 330), ix = Math.max(10, (cx - R - 8 - iw) / 2), iy = sh + (big ? 28 : 12);
    const disc = toScreen(image(DISC, RETINA));
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.setLineDash([3, 4]);
    g.beginPath(); g.moveTo(ix + iw, iy + ih * 0.5); g.lineTo(disc[0], disc[1]); g.stroke(); g.setLineDash([]);
    panel(g, ix, iy, iw, ih);
    g.save(); g.beginPath(); g.roundRect(ix, iy, iw, ih, 12); g.clip();
    const X = (k) => ix + k * iw, Y = (k) => iy + k * ih;
    const n = 11, gap = v.perfect ? 0 : 0.11, lit = 0.5 - (th - DISC) / (9 * DEG) * 0.5;      // where the dot's light falls in the close-up
    const rowR = v.perfect ? 0.2 : 0.5, rowF = v.perfect ? 0.6 : 0.2;                       // receptors and fibres swap places
    // the bundle that leaves
    g.strokeStyle = '#dcc68c'; g.lineWidth = Math.max(8, iw * 0.11); g.lineCap = 'butt';
    g.beginPath(); g.moveTo(X(0.5), Y(rowF + 0.04)); g.lineTo(X(0.5), Y(1.02)); g.stroke();
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, x = X(k), here = Math.abs(k - 0.5) >= gap;
      const on = here ? clamp(1 - Math.abs(k - lit) * n * 0.9) * (lit > -0.1 && lit < 1.1 ? 1 : 0) : 0;
      // its fibre: along the layer to the middle, then out
      g.strokeStyle = on > 0.3 ? `rgb(${WARM})` : 'rgba(220,198,140,.8)'; g.lineWidth = on > 0.3 ? 2 : 1.2;
      if (here) {
        g.beginPath(); g.moveTo(x, Y(rowR + (v.perfect ? 0.2 : 0)));
        g.lineTo(x, Y(rowF + (i - n / 2) * 0.006)); g.lineTo(X(0.5 + (k - 0.5) * 0.16), Y(rowF + (i - n / 2) * 0.006)); g.stroke();
        // the receptor
        g.fillStyle = on > 0.05 ? `rgba(${WARM},${0.45 + 0.55 * on})` : '#c9788a';
        g.beginPath(); g.roundRect(x - iw * 0.028, Y(rowR), iw * 0.056, ih * 0.2, iw * 0.028); g.fill();
      }
    }
    if (!v.perfect) { g.fillStyle = '#5a2430'; g.fillRect(ix, Y(0.74), iw * (0.5 - gap + 0.02), 5); g.fillRect(X(0.5 + gap - 0.02), Y(0.74), iw, 5); }
    if (lit > 0 && lit < 1) {                 // the dot's light arriving
      const lgd = g.createLinearGradient(0, iy, 0, Y(rowR + 0.1));
      lgd.addColorStop(0, `rgba(${WARM},0)`); lgd.addColorStop(1, `rgba(${WARM},.5)`);
      g.fillStyle = lgd; g.fillRect(X(lit) - iw * 0.035, iy, iw * 0.07, ih * (rowR + 0.1));
    }
    g.restore();
    if (!v.perfect) label(g, kit, 'Blind spot', X(0.5) - Math.max(8, iw * 0.11) / 2 - 6, Y(0.89), { size: iw < 130 ? 10 : fs, color: '#e8ebf2', align: 'right', weight: 600 });
    const wide = iw > 200, k2x = wide ? ix + (big ? 104 : 84) : ix + 2, k2y = iy + ih + (wide ? 15 : 33);       // the key: one row, or two where it is narrow
    g.fillStyle = '#c9788a'; g.beginPath(); g.roundRect(ix + 2, iy + ih + 9, 6, 12, 3); g.fill();
    label(g, kit, 'Receptors', ix + 16, iy + ih + 15, { size: fs });
    g.fillStyle = '#dcc68c'; g.fillRect(k2x - 1, k2y - 1, 10, 2.5);
    label(g, kit, 'Nerve fibers', k2x + 14, k2y, { size: fs });

    // the strip the eye is looking at: a cross to look at, and a dot off to the side
    g.fillStyle = '#000'; g.fillRect(0, 0, v.w, sh);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0 - 10, sh / 2); g.lineTo(x0 + 10, sh / 2); g.moveTo(x0, sh / 2 - 10); g.lineTo(x0, sh / 2 + 10); g.stroke();
    g.fillStyle = `rgb(${WARM})`; g.beginPath(); g.arc(lerp(xa, xb, u), sh / 2, 9, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, sh - 1, v.w, 1);
  }, { stillAt: 1.6 });
  return null;
}

/* ================= 3. flicker ================= */
function flicker(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth, TAU } = kit;
  const F0 = 10, F1 = 160, kOf = (f) => Math.log(f / F0) / Math.log(F1 / F0);
  const FUSE = [60, 140];                    // above this the flicker fuses into steady light: original (Tim's ~60 Hz), perfect (>100 Hz; not shown)
  let k = kOf(80), ph = 0, lastT = -1;
  ctx.slider({ label: 'Speed', min: 0, max: 1, value: k, ticks: [{ at: kOf(60), label: '60 Hz' }, { at: kOf(100), label: '100 Hz' }], onInput: (x) => { k = x; } });
  ctx.tag('Slow motion');
  // one lamp cycle, softened so that nothing snaps: 0 = off ... 1 = on
  const wave = (p) => { const s = Math.sin(TAU * p); return 0.5 + 0.5 * Math.tanh(s * 3.2) / Math.tanh(3.2); };

  ctx.canvas2d((g, v, t, dt) => {
    // Shown slowed down: never more than about two flashes a second on screen, whatever the real speed.
    if (t !== lastT) { lastT = t; ph += dt * lerp(0.7, 2.1, k); }
    const f = F0 * Math.pow(F1 / F0, k), fc = FUSE[v.i];
    const m = 1 - smooth(0.72 * fc, fc, f);                    // how much of the flicker this eye still catches
    const seen = (p) => 0.5 + (wave(p) - 0.5) * m;
    const B = 0.3 + 0.7 * seen(ph);                            // the lamp as this eye sees it right now

    const sceneH = v.h * 0.64, cx = v.w / 2;
    // the room
    const wall = g.createLinearGradient(0, 0, 0, sceneH);
    wall.addColorStop(0, '#11151e'); wall.addColorStop(1, '#1a1f2b');
    g.fillStyle = wall; g.fillRect(0, 0, v.w, sceneH);
    const u = Math.min(v.w, sceneH * 1.25) / 100;              // scene unit
    const ly = sceneH * 0.3, ty = sceneH * 0.86;
    const glow = g.createRadialGradient(cx, ly + 6 * u, 2 * u, cx, ly + 10 * u, 62 * u);
    glow.addColorStop(0, `rgba(255,226,170,${0.5 * B})`); glow.addColorStop(0.4, `rgba(255,205,140,${0.16 * B})`); glow.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = glow; g.fillRect(0, 0, v.w, sceneH);
    // the table and what the lamp lights on it
    const tb = g.createLinearGradient(0, ty, 0, sceneH);
    tb.addColorStop(0, '#3a2c24'); tb.addColorStop(1, '#231a16');
    g.fillStyle = tb; g.fillRect(0, ty, v.w, sceneH - ty);
    g.save(); g.beginPath(); g.rect(0, ty, v.w, sceneH - ty); g.clip();
    const pool = g.createRadialGradient(cx, ty + 3 * u, 1, cx, ty + 3 * u, 40 * u);
    pool.addColorStop(0, `rgba(255,224,170,${0.6 * B})`); pool.addColorStop(1, 'rgba(255,220,170,0)');
    g.save(); g.translate(cx, ty + 3 * u); g.scale(1, 0.22); g.translate(-cx, -(ty + 3 * u)); g.fillStyle = pool; g.fillRect(cx - 45 * u, ty - 60 * u, 90 * u, 130 * u); g.restore();
    g.restore();
    // a book and a cup, lit from above
    g.fillStyle = `rgb(${lerp(46, 150, B) | 0},${lerp(52, 96, B) | 0},${lerp(70, 84, B) | 0})`;
    g.beginPath(); g.roundRect(cx - 21 * u, ty - 3.2 * u, 20 * u, 3.4 * u, 0.6 * u); g.fill();
    g.fillStyle = `rgb(${lerp(70, 236, B) | 0},${lerp(72, 226, B) | 0},${lerp(84, 204, B) | 0})`;
    g.fillRect(cx - 20.4 * u, ty - 2.5 * u, 18.8 * u, 1.6 * u);
    g.fillStyle = `rgb(${lerp(60, 222, B) | 0},${lerp(66, 226, B) | 0},${lerp(84, 232, B) | 0})`;
    g.beginPath(); g.roundRect(cx + 9 * u, ty - 7.5 * u, 7 * u, 7.6 * u, [0.4 * u, 0.4 * u, 1.6 * u, 1.6 * u]); g.fill();
    g.strokeStyle = g.fillStyle; g.lineWidth = 1.1 * u; g.beginPath(); g.arc(cx + 16.4 * u, ty - 4 * u, 2.1 * u, -1.2, 1.2); g.stroke();
    // the light cone
    const cone = g.createLinearGradient(0, ly, 0, ty);
    cone.addColorStop(0, `rgba(255,226,170,${0.34 * B})`); cone.addColorStop(1, `rgba(255,226,170,${0.04 * B})`);
    g.fillStyle = cone; g.beginPath(); g.moveTo(cx - 7 * u, ly + 3 * u); g.lineTo(cx + 7 * u, ly + 3 * u); g.lineTo(cx + 34 * u, ty); g.lineTo(cx - 34 * u, ty); g.closePath(); g.fill();
    // the lamp: cord, shade, bulb
    g.strokeStyle = '#05070a'; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, ly - 7 * u); g.stroke();
    const shade = g.createLinearGradient(cx - 10 * u, 0, cx + 10 * u, 0);
    shade.addColorStop(0, '#20262f'); shade.addColorStop(0.45, '#5a6472'); shade.addColorStop(1, '#161b22');
    g.fillStyle = shade; g.beginPath(); g.moveTo(cx - 3 * u, ly - 7 * u); g.lineTo(cx + 3 * u, ly - 7 * u);
    g.quadraticCurveTo(cx + 9.5 * u, ly - 4 * u, cx + 10.5 * u, ly + 3 * u); g.lineTo(cx - 10.5 * u, ly + 3 * u); g.quadraticCurveTo(cx - 9.5 * u, ly - 4 * u, cx - 3 * u, ly - 7 * u); g.fill();
    const bulb = g.createRadialGradient(cx, ly + 4.4 * u, 0.2 * u, cx, ly + 4.4 * u, 4.2 * u);
    bulb.addColorStop(0, `rgb(255,${lerp(170, 252, B) | 0},${lerp(110, 236, B) | 0})`); bulb.addColorStop(0.55, `rgba(255,214,150,${0.35 + 0.6 * B})`); bulb.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = `rgb(${lerp(120, 255, B) | 0},${lerp(96, 244, B) | 0},${lerp(70, 214, B) | 0})`;
    g.beginPath(); g.ellipse(cx, ly + 4 * u, 3.1 * u, 2.6 * u, 0, 0, TAU); g.fill();
    g.fillStyle = bulb; g.beginPath(); g.arc(cx, ly + 4.4 * u, 4.2 * u, 0, TAU); g.fill();

    // the two traces: what the lamp does, and what this eye reports
    g.fillStyle = '#0b0f17'; g.fillRect(0, sceneH, v.w, v.h - sceneH);
    const rows = [['Light', wave, `rgb(${WARM})`], ['Seen', seen, v.perfect ? ctx.accent : '#e8ebf2']];
    const th = (v.h - sceneH - 14) / 2, tx0 = 58, tx1 = v.w - 14, per = lerp(2.2, 13, k);
    rows.forEach(([name, fn, col], r) => {
      const y0 = sceneH + 8 + r * th, hh = th - 12;
      label(g, kit, name, 14, y0 + hh / 2, { size: 12 });
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tx0, y0 + hh); g.lineTo(tx1, y0 + hh); g.stroke();
      g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
      for (let x = tx0; x <= tx1; x += 2) {
        const y = y0 + hh - fn(ph - (tx1 - x) / (tx1 - tx0) * per) * hh;
        if (x === tx0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(tx1, y0 + hh - fn(ph) * hh, 3.5, 0, TAU); g.fill();
    });
  });
  return null;
}

/* ================= 4. flexible lens ================= */
const READ = 'Flexible lens: no reading glasses with age.';       // the page being read is Tim's own line
const READ_LINES = (() => {                                       // ...wrapped onto two lines near its middle
  const w = READ.split(' '), at = (i) => Math.abs(w.slice(0, i).join(' ').length - READ.length / 2);
  let best = 1;
  for (let i = 2; i < w.length; i++) if (at(i) < at(best)) best = i;
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
})();
function flexLens(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU } = kit;
  let dist = 0.12, age = 0.8;                                    // 0 = near ... 1 = far; 0 = young ... 1 = old
  ctx.slider({ label: 'Age', min: 0, max: 1, value: age, ends: ['Young', 'Old'], onInput: (x) => { age = x; } });
  const geo = (w, h) => { const R = Math.min(w * 0.2, h * 0.27), cx = w - R * 1.5 - 8, cy = h * 0.37; return { R, cx, cy, xNear: cx - R * 1.75, xFar: Math.max(22, w * 0.07) }; };
  const grab = (p) => {
    const w = ctx.split ? p.w / 2 : p.w, x = ctx.split ? p.x % w : p.x, q = geo(w, p.h);
    dist = clamp((q.xNear - x) / (q.xNear - q.xFar));
  };
  ctx.drag(ctx.stage, { start: grab, move: grab });

  ctx.canvas2d((g, v, t) => {
    const q = geo(v.w, v.h), { R, cx, cy } = q, px = 1 / R;
    // Focusing power needed for this distance, and how much the lens can still add. (Dioptres; never printed.)
    const need = lerp(4.6, 0.25, Math.pow(dist, 0.6)), can = v.perfect ? 12 : lerp(12, 0.7, Math.pow(age, 0.75));
    const got = Math.min(need, can), miss = need - got;
    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, v.w, v.h);
    const px0 = lerp(q.xNear, q.xFar, dist);
    // the page, edge on
    g.fillStyle = '#efe9dc'; g.beginPath(); g.roundRect(px0 - 3, cy - R * 0.5, 6, R, 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.28)';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(px0 + s * 12, cy + R * 0.72); g.lineTo(px0 + s * 20, cy + R * 0.72 - 5); g.lineTo(px0 + s * 20, cy + R * 0.72 + 5); g.fill(); }
    g.fillRect(px0 - 12, cy + R * 0.72 - 1, 24, 2);
    // the eye, side on, and the light from one point of the page
    g.save(); g.translate(cx, cy); g.scale(R, R);
    drawEye(g, { px, lens: clamp(got / 4.6), disc: 0.3, pupil: 0.2 });
    const from = [(px0 + 3 - cx) / R, 0], xl = LENS_X - 0.16, half = 0.17;
    const xf = RETINA + miss * 0.2;                              // where the light comes together: on the retina, or behind it
    const yr = half * (xf - RETINA) / (xf - xl);                 // so on the retina it is a smear this tall
    g.fillStyle = `rgba(${WARM},.16)`;
    g.beginPath(); g.moveTo(from[0], 0); g.lineTo(xl, -half); g.lineTo(RETINA, -yr); g.lineTo(RETINA, yr); g.lineTo(xl, half); g.closePath(); g.fill();
    g.strokeStyle = `rgba(${WARM},.8)`; g.lineWidth = 1.1 * px;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(from[0], 0); g.lineTo(xl, s * half); g.lineTo(RETINA, s * yr); g.stroke(); }
    if (miss > 0.05) {
      g.setLineDash([3 * px, 4 * px]); g.strokeStyle = `rgba(${WARM},.5)`;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(RETINA, s * yr); g.lineTo(xf, 0); g.stroke(); }
      g.setLineDash([]);
    }
    g.strokeStyle = `rgb(${WARM})`; g.lineWidth = 3.2 * px; g.lineCap = 'round';
    g.beginPath(); g.moveTo(RETINA + 0.012, -Math.max(yr, 0.012)); g.lineTo(RETINA + 0.012, Math.max(yr, 0.012)); g.stroke();
    g.restore();

    // what the page looks like to this eye
    const big = v.w > 480, cw = Math.min(v.w - 24, big ? 430 : 330), ch = clamp(v.h * 0.2, 58, big ? 112 : 84), x = (v.w - cw) / 2, y = v.h - ch - (big ? 28 : 12);
    label(g, kit, 'Seen', x + 2, y - 12, { size: big ? 13.5 : 11 });
    g.fillStyle = '#efe9dc'; g.beginPath(); g.roundRect(x, y, cw, ch, 8); g.fill();
    g.save(); g.beginPath(); g.roundRect(x, y, cw, ch, 8); g.clip();
    const size = clamp(cw / 17, 14, 25), lines = READ_LINES;
    g.font = kit.font(size, 600); g.textAlign = 'center'; g.textBaseline = 'middle';
    const blur = miss * size * 0.11, n = blur < 0.3 ? 1 : 22;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, r = n === 1 ? 0 : blur * Math.sqrt((i + 0.5) / n);
      g.fillStyle = `rgba(34,30,26,${n === 1 ? 1 : 0.085})`;
      lines.forEach((s, li) => g.fillText(s, x + cw / 2 + Math.cos(a) * r, y + ch / 2 + (li - 0.5) * size * 1.3 + Math.sin(a) * r));
    }
    g.restore();
  }, { still: true });
  return null;
}

/* ================= 8. options for the field of view ================= */
function options(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU, rgba } = kit;
  const AIR = '255,236,170', SEA = '110,220,235';
  let mode = 0;
  const keys = [
    [{ color: 'rgba(255,255,255,.75)', label: 'One eye' }, { color: ctx.accent, label: 'Both eyes' }],
    [{ color: `rgb(${AIR})`, label: 'From air' }, { color: `rgb(${SEA})`, label: 'From water' }],
  ];
  const key = ctx.legend(keys[0]);
  ctx.stepper({ label: 'Option', options: ['~340°', 'Independent', 'Air/water'], value: 0, onChange: (i) => { mode = i; key.set(keys[i === 2 ? 1 : 0]); } });
  // Field of each eye as [from, to] in degrees, 0 = straight ahead, + = to the right. (Angles drive the drawing only.)
  const fields = (perfect, t) => {
    if (!perfect || mode === 2) return [[-95, 60], [-60, 95]];
    if (mode === 0) return [[-170, 12], [-12, 170]];
    const still = ctx.reducedMotion, a = still ? -75 : -72 + 58 * Math.sin(t * 0.5), b = still ? 40 : 72 + 58 * Math.sin(t * 0.37 + 1.3);
    return [[a - 80, a + 80], [b - 80, b + 80]];
  };
  const inside = (d, f) => { const m = ((d - (f[0] + f[1]) / 2 + 540) % 360) - 180; return Math.abs(m) <= (f[1] - f[0]) / 2; };

  function map(g, v, t) {
    const fs = fields(v.perfect, t), cx = v.w / 2, cy = v.h * 0.53, Rf = Math.min(v.w * 0.46, v.h * 0.44);
    const ang = (d) => (d - 90) * DEG;
    // what each eye covers, and where the two overlap (two views of one thing: that is depth)
    for (const f of fs) {
      g.fillStyle = 'rgba(255,255,255,.11)';
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Rf, ang(f[0]), ang(f[1])); g.closePath(); g.fill();
    }
    g.save();
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Rf, ang(fs[0][0]), ang(fs[0][1])); g.closePath(); g.clip();
    g.fillStyle = rgba(ctx.accent, 0.42);
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Rf, ang(fs[1][0]), ang(fs[1][1])); g.closePath(); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, Rf, 0, TAU); g.stroke();
    // things all around: seen by no eye, one eye, or both
    for (let i = 0; i < 36; i++) {
      const d = -180 + i * 10 + 5, a = ang(d), seen = (inside(d, fs[0]) ? 1 : 0) + (inside(d, fs[1]) ? 1 : 0);
      g.fillStyle = seen === 2 ? ctx.accent : seen ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.16)';
      g.beginPath(); g.arc(cx + Math.cos(a) * Rf * 0.9, cy + Math.sin(a) * Rf * 0.9, seen ? 4.2 : 3, 0, TAU); g.fill();
    }
    // the head, from above
    const hr = Rf * 0.17;
    g.fillStyle = '#c59a7c';
    g.beginPath(); g.moveTo(cx - hr * 0.22, cy - hr * 1.05); g.lineTo(cx, cy - hr * 1.42); g.lineTo(cx + hr * 0.22, cy - hr * 1.05); g.fill();     // nose
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * hr * 0.96, cy + hr * 0.05, hr * 0.14, hr * 0.3, 0, 0, TAU); g.fill(); }             // ears
    const hd = g.createRadialGradient(cx - hr * 0.2, cy - hr * 0.3, hr * 0.1, cx, cy, hr * 1.25);
    hd.addColorStop(0, '#4a3a30'); hd.addColorStop(1, '#231a16');
    g.fillStyle = '#d9ae90'; g.beginPath(); g.ellipse(cx, cy, hr * 0.9, hr * 1.12, 0, 0, TAU); g.fill();
    g.fillStyle = hd; g.beginPath(); g.ellipse(cx, cy + hr * 0.14, hr * 0.9, hr * 1.0, 0, 0, TAU); g.fill();                                       // hair
    fs.forEach((f, i) => {                                                                                                                        // the eyes, each turned to the middle of its field
      const s = i ? 1 : -1, wide = v.perfect && mode !== 2, ex = cx + s * hr * (wide ? 0.72 : 0.42), ey = cy - hr * (wide ? 0.62 : 0.92), a = ang((f[0] + f[1]) / 2);
      g.fillStyle = '#f4f0ea'; g.beginPath(); g.arc(ex, ey, hr * 0.24, 0, TAU); g.fill();
      g.fillStyle = '#20303e'; g.beginPath(); g.arc(ex + Math.cos(a) * hr * 0.1, ey + Math.sin(a) * hr * 0.1, hr * 0.12, 0, TAU); g.fill();
    });
  }

  // An eye that sits half out of the water: one opening for air, one for water, each with its own focus.
  function waterline(g, v, t) {
    const R = Math.min(v.w * 0.25, v.h * 0.3), cx = v.w * 0.6, cy = v.h * 0.52, px = 1 / R;
    const sky = g.createLinearGradient(0, 0, 0, cy);
    sky.addColorStop(0, '#16304a'); sky.addColorStop(1, '#3d6f94');
    g.fillStyle = sky; g.fillRect(0, 0, v.w, cy);
    const sea = g.createLinearGradient(0, cy, 0, v.h);
    sea.addColorStop(0, '#0f4a5e'); sea.addColorStop(1, '#06202c');
    g.fillStyle = sea; g.fillRect(0, cy, v.w, v.h - cy);
    g.save(); g.translate(cx, cy); g.scale(R, R);
    drawEye(g, { px, lens: 0.75, disc: null, nerve: false, pupil: v.perfect ? 0.3 : 0.2 });
    const xl = LENS_X - 0.16;
    const cone = (ang, y1, y2, col, focus) => {
      const from = source(ang, 2.6), to = image(ang, focus);
      g.fillStyle = `rgba(${col},.2)`; g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(xl, y1); g.lineTo(to[0], to[1]); g.lineTo(xl, y2); g.closePath(); g.fill();
      g.strokeStyle = `rgba(${col},.85)`; g.lineWidth = 1.1 * px;
      for (const y of [y1, y2]) { g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(xl, y); g.lineTo(to[0], to[1]); g.stroke(); }
      return to;
    };
    if (v.perfect) {
      g.strokeStyle = '#5d86b3'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.8, -0.03); g.lineTo(-0.8, 0.03); g.stroke();   // the flap that splits the pupil
      const a = cone(0.42, -0.26, -0.07, AIR, RETINA), w = cone(-0.42, 0.07, 0.26, SEA, RETINA);
      for (const [p, col] of [[a, AIR], [w, SEA]]) { g.fillStyle = `rgb(${col})`; g.beginPath(); g.arc(p[0], p[1], 0.04, 0, TAU); g.fill(); }
    } else {
      // one opening, one focus: the view from the water comes together well behind the retina
      const a = cone(0.42, -0.17, 0.17, AIR, RETINA), wv = image(-0.42, RETINA);
      g.fillStyle = `rgb(${AIR})`; g.beginPath(); g.arc(a[0], a[1], 0.04, 0, TAU); g.fill();
      cone(-0.42, -0.17, 0.17, SEA, RETINA + 0.5);
      g.strokeStyle = `rgba(${SEA},.9)`; g.lineWidth = 0.05; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, RETINA + 0.01, Math.atan2(wv[1], wv[0]) - 0.14, Math.atan2(wv[1], wv[0]) + 0.14); g.stroke();
    }
    g.restore();
    // the water surface in front of the eye
    g.strokeStyle = 'rgba(210,245,255,.75)'; g.lineWidth = 1.5; g.beginPath();
    for (let x = 0; x <= v.w; x += 6) { const y = cy + Math.sin(x * 0.05 + t * 1.2) * 2.2; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }

  ctx.canvas2d((g, v, t) => {
    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, v.w, v.h);
    if (mode === 2) waterline(g, v, t); else map(g, v, t);
  });
  return null;
}

/* ================= trade-off: twelve receptor types, worse at telling colours apart ================= */
// A wavelength of light (nanometres) as a screen colour. Approximation after Bruton; never printed.
function hue(nm) {
  let r = 0, gr = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { gr = (nm - 440) / 50; b = 1; } else if (nm < 510) { gr = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; gr = 1; } else if (nm < 645) { r = 1; gr = (645 - nm) / 65; } else r = 1;
  const k = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? 0.3 + 0.7 * (780 - nm) / 80 : 1;
  const c = (x) => Math.round(255 * Math.pow(Math.max(0, x) * k, 0.8));
  return `${c(r)},${c(gr)},${c(b)}`;
}
function mantis(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU } = kit;
  const LO = 400, HI = 700;
  const HUMAN = [[420, 26], [534, 42], [564, 46]];                                // three broad receptor types: peak, width
  const SHRIMP = Array.from({ length: 12 }, (_, i) => [412 + i * 25, 10]);         // twelve narrow ones
  const TELL = [3, 22];                                                           // nm apart before each can tell two colours apart (drives the picture only)
  let mid = 548, gap = 0.2;
  ctx.slider({ label: 'Colors', min: 0, max: 1, value: gap, ends: ['Similar', 'Different'], onInput: (x) => { gap = x; } });
  const pick = (p) => { mid = clamp(LO + (p.x - 16) / (p.w - 32) * (HI - LO), LO + 34, HI - 34); };
  ctx.drag(ctx.stage, { start: pick, move: pick });

  ctx.canvas2d((g, v) => {
    const d = lerp(5, 56, gap), A = mid - d / 2, B = mid + d / 2;
    const x0 = 16, x1 = v.w - 16, X = (nm) => x0 + (nm - LO) / (HI - LO) * (x1 - x0);
    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, v.w, v.h);
    // the rainbow, and the two colours being compared
    const barY = 30, barH = clamp(v.h * 0.06, 16, 28);
    for (let x = x0; x < x1; x += 2) { g.fillStyle = `rgb(${hue(LO + (x - x0) / (x1 - x0) * (HI - LO))})`; g.fillRect(x, barY, 2.5, barH); }
    for (const nm of [A, B]) {
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X(nm), barY - 3); g.lineTo(X(nm) - 6, barY - 13); g.lineTo(X(nm) + 6, barY - 13); g.fill();
      g.fillRect(X(nm) - 1, barY - 3, 2, barH + 6);
    }
    const top = barY + barH + 14, rowH = (v.h - top - 8) / 2;
    [['Human', HUMAN, TELL[0]], ['Mantis shrimp', SHRIMP, TELL[1]]].forEach(([name, set, tell], r) => {
      const y = top + r * rowH, hh = rowH - 10, sw = clamp(v.w * 0.24, 86, 150), px1 = x1 - sw - 14, plotH = hh - 26, base = y + hh - 4;
      panel(g, 8, y, v.w - 16, hh + 2);
      label(g, kit, name, 20, y + 14, { size: 13, color: '#e8ebf2', weight: 600 });
      const PX = (nm) => 20 + (nm - LO) / (HI - LO) * (px1 - 20);
      // each receptor type's sensitivity; the ones these two colours excite are filled in
      for (const [peak, wd] of set) {
        const hit = Math.max(Math.exp(-((A - peak) ** 2) / (2 * wd * wd)), Math.exp(-((B - peak) ** 2) / (2 * wd * wd)));
        const curve = new Path2D(), area = new Path2D();
        area.moveTo(PX(LO), base);
        for (let nm = LO; nm <= HI; nm += 2) {
          const x = PX(nm), y = base - Math.exp(-((nm - peak) ** 2) / (2 * wd * wd)) * plotH;
          area.lineTo(x, y); if (nm === LO) curve.moveTo(x, y); else curve.lineTo(x, y);
        }
        area.lineTo(PX(HI), base); area.closePath();
        g.fillStyle = `rgba(${hue(peak)},${0.08 + 0.5 * hit})`; g.fill(area);
        g.strokeStyle = `rgba(${hue(peak)},.95)`; g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(curve);
      }
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1; g.setLineDash([2, 3]);
      for (const nm of [A, B]) { g.beginPath(); g.moveTo(PX(nm), base); g.lineTo(PX(nm), base - plotH); g.stroke(); }
      g.setLineDash([]);
      // how the two colours come out for this animal
      const apart = d >= tell, sx = x1 - sw, sy = y + 30, sh = hh - 40;
      const ca = apart ? hue(A) : hue(mid), cb = apart ? hue(B) : hue(mid);
      g.fillStyle = `rgb(${ca})`; g.beginPath(); g.roundRect(sx, sy, sw / 2 - (apart ? 3 : 0), sh, apart ? 8 : [8, 0, 0, 8]); g.fill();
      g.fillStyle = `rgb(${cb})`; g.beginPath(); g.roundRect(sx + sw / 2 + (apart ? 3 : 0), sy, sw / 2 - (apart ? 3 : 0), sh, apart ? 8 : [0, 8, 8, 0]); g.fill();
      label(g, kit, apart ? 'Different' : 'Same', sx + sw / 2, y + 15, { size: 12.5, color: apart ? ctx.accent : '#e8ebf2', align: 'center', weight: 600 });
    });
  }, { still: true });
  return null;
}

/* ================= the list ================= */
export const demos = [
  {
    id: 'blind-spot', title: 'Octopus-style retina with no blind spot.',
    caption: { original: 'The retina has a blind spot.' }, borrowed: ['Octopus'], split: false,
    help: 'Try it: cover your left eye and look at the cross. Move closer or farther until the dot vanishes. You can drag the dot.',
    labels: ['Seen', 'Blind spot', 'Receptors', 'Nerve fibers'],
    mount: blindSpot,
  },
  {
    id: 'acuity', title: 'Raptor-density fovea and double foveas: ~2–3x human acuity.',
    caption: { perfect: 'Bottleneck: brain processing. ~1/3 of cortex already does vision.' }, borrowed: ['Raptors'],
    help: 'Drag the view around. Zoom in to see the receptors.',
    labels: ['Zoom', 'Far', 'Close'],
    mount: photo.acuity,
  },
  {
    id: 'flicker', title: 'Flicker detection >100 Hz, like flies and birds.',
    caption: { original: 'Flicker detection: ~60 Hz.' }, borrowed: ['Flies and birds'],
    labels: ['Speed', '60 Hz', '100 Hz', 'Slow motion', 'Light', 'Seen'],
    mount: flicker,
  },
  {
    id: 'lens', title: 'Flexible lens: no reading glasses with age.',
    caption: { original: 'Reading glasses with age.' }, borrowed: ['Birds and divers'],
    help: 'Drag the page closer or farther. Then change the age.',
    labels: ['Age', 'Young', 'Old', 'Seen', READ],
    mount: flexLens,
  },
  {
    id: 'uv', title: 'A fourth (UV) cone with oil droplets, plus polarization vision.',
    caption: { perfect: 'The brain adapts well: mice given a human color receptor gene learned new colors.' }, borrowed: ['Birds', 'Insects', 'Octopus'],
    labels: ['What it adds', 'UV', 'Polarization'],
    mount: photo.uv,
  },
  {
    id: 'night', title: 'Night vision: tapetum lucidum, rod-heavy retina, color at night.',
    borrowed: ['Cat', 'Owl', 'Gecko'],
    labels: ['Light', 'Night', 'Day'],
    mount: photo.night,
  },
  {
    id: 'underwater', title: 'Underwater focus.',
    borrowed: ['Moken children and seals'],
    help: 'Drag the waterline up or down.',
    labels: ['Dive', 'Air', 'Water'],
    mount: photo.underwater,
  },
  {
    id: 'options', title: 'Options: a ~340° field, independent eyes, or split air/water eyes.',
    caption: { perfect: 'A ~340° field or independent eyes cost depth perception.' }, borrowed: ['Pigeon', 'Chameleon', 'Anableps'],
    labels: ['Option', '~340°', 'Independent', 'Air/water', 'One eye', 'Both eyes', 'From air', 'From water'],
    mount: options,
  },
  {
    id: 'mantis', title: 'The mantis shrimp has ~12 receptor types but is worse at telling similar colors apart.',
    caption: 'So brain processing matters more than receptor count.', sides: false,
    help: 'Drag along the rainbow to pick the colors.',
    labels: ['Colors', 'Similar', 'Different', 'Same', 'Human', 'Mantis shrimp'],
    mount: mantis,
  },
];
