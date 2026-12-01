// Brain: what flows through the real head. Blood on a hard run (the cooling net under the brain), and
// signals from the eye, the ear and the nose (sorted in the organ, or raw).
// Each picture is a function of the story time alone (docs/story-plan.md).

const Q = new URL(import.meta.url).search;
const A = await import('./anat.js' + Q);
const M = await import('./model.js' + Q);

const HEAD = [0, 1.585, -0.005];
const mixv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const c01 = (rgb) => [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];

/* ================= a brain cooling system =================
   A hard run heats the blood. In the Original it goes straight up into the brain. In the Perfect it first
   threads a net of fine arteries (a carotid rete, as in a gazelle) that lies in a pool of blood cooled in
   the nose by breathing, and gives its heat to it.
   Hidden numbers (not shown): body 37 at rest to 40.6 on the run; the net takes up to 2.7 off; the brain
   follows the blood that reaches it. The only number on screen is Tim's 40 degrees. */
export async function cooling(ctx) {
  const kit = ctx.kit, { lerp, smooth, clamp } = kit;
  const st = A.story(ctx, [{ label: 'Rest', s: 2.4 }, { label: 'Hard run', s: 3.4 }, { label: 'Hot blood', s: 3.8 }, { label: '40°C', s: 4.4, turn: true }], { hold: 1.4, still: 12.6 });
  const S = await M.stage(ctx, M.HEAD_PARTS);
  if (!S) return null;
  const H = M.head(S, {});
  const dots = M.points(S.THREE, 640, { depth: false });
  S.scene.add(dots.mesh);
  const NET = [0.024, 1.566, 0.002];
  const artery = M.path(S, [[0.038, 1.4, 0.006], [0.036, 1.47, 0.002], [0.032, 1.53, -0.004], [0.03, 1.548, -0.004]]);
  const through = M.path(S, [[0.03, 1.548, -0.004], [0.027, 1.566, 0.003], [0.021, 1.586, 0.008]]);
  const vein = M.path(S, [[0.008, 1.59, 0.082], [0.012, 1.578, 0.05], [0.022, 1.568, 0.016], [0.03, 1.556, -0.014], [0.044, 1.49, -0.022], [0.047, 1.4, -0.02]]);
  const lines = [artery.line(0xc8404c, 0.45), through.line(0xc8404c, 0.45)], cool = vein.line(0x4a86e0, 0.5);
  const r = kit.rng(12), seeds = Array.from({ length: 640 }, () => [r(), r(), r()]);
  const strand = (k, s, out) => {                                     // one fine artery of the net
    through.at(s, out);
    const b = Math.sin(Math.PI * s) * 0.0085, a = k * 0.898 + s * 2.6;
    out[0] += b * Math.cos(a) * 0.8; out[2] += b * Math.sin(a) * 1.5; out[1] += b * 0.25 * Math.sin(a * 2);
    return out;
  };
  const p = [0, 0, 0], pt = [0, 0], AIR = [0.6, 0.82, 1];

  await S.run((mix, i, box) => {
    const T = st.t, run = st.span(2.4, 5.6), e2 = st.span(4.2, 11.6);
    const body = 37 + 3.6 * run, off = i ? 2.7 * smooth(0.05, 0.85, run) : 0;
    const brain = 37.2 + 3.6 * e2 - (i ? 2.7 * smooth(0.05, 0.85, e2) : 0), fail = 0.8 * smooth(40, 40.5, brain);
    M.each(H, (u) => { u.uTime.value = T; });
    const near = st.span(5.6, 7.4) - st.span(9.2, 10.8);
    H.skin.material.uniforms.uGlass.value = 1; H.skin.material.uniforms.uAlpha.value = lerp(0.9, 0.45, near);
    const sk = H.skull.material.uniforms; sk.uGlass.value = 0.9; sk.uPow.value = 1.7; sk.uAlpha.value = lerp(1, 0.38, near);   // close up, the bone steps back for the vessels
    for (const k of ['ear', 'nose']) { H[k].material.uniforms.uGlass.value = 0.8; H[k].material.uniforms.uAlpha.value = 0.9; }
    for (const k of ['cortex', 'cerebellum', 'stem']) { const u = H[k].material.uniforms; u.uHot.value = clamp((brain - 37.2) / 3.7); u.uFail.value = fail; }
    H.cortex.material.uniforms.uSpark.value = 0.3 * (1 - near);     // single cells are not this screen's subject close up
    cool.visible = i === 1;
    S.look(box, {
      yaw: lerp(0.3, 0.62, near) + 0.12 * st.span(9.6, 14), pitch: lerp(0.05, -0.08, near), target: mixv(HEAD, NET, near),
      size: [lerp(0.25, 0.085, near), lerp(0.36, 0.085, near)], shift: [box.w > box.h * 0.9 ? -0.05 : -0.035 * (1 - near), 0], margin: 1.02,
    });

    const hot = c01(A.ramp(A.BLOOD, body)), after = c01(A.ramp(A.BLOOD, body - off)), speed = 0.34 + 0.3 * run, size = lerp(0.0019, 0.0011, near);
    dots.begin();
    seeds.forEach(([a, b, c], k) => {
      const s = (T * speed * (0.8 + 0.4 * c) + a * 7) % 1, jx = (b - 0.5) * 0.004, jz = (c - 0.5) * 0.004, fade = Math.sin(Math.PI * s);
      if (k < 70) { artery.at(s, p); dots.put(p[0] + jx, p[1], p[2] + jz, hot, size, 0.9); return; }
      if (k < 180) {
        if (i) { strand(k % 7, s, p); dots.put(p[0], p[1], p[2], mixv(hot, after, s), size * 0.8, 0.95); } else { through.at(s, p); dots.put(p[0] + jx, p[1], p[2] + jz, hot, size, 0.9); }
        return;
      }
      if (k < 390) { M.over(k % 7, s * 0.92, p); dots.put(p[0] + jx, p[1], p[2] + jz * 2, after, size, fade * 0.9); return; }
      if (k < 470) { if (i) { vein.at(s, p); dots.put(p[0] + jx, p[1], p[2] + jz, mixv([0.3, 0.62, 1], [0.66, 0.44, 0.92], smooth(0.3, 0.6, s)), size, 0.9); } return; }
      if (k < 500) {                                                  // breath: in and out at the nose, faster on the run
        const ph = T * (0.5 + 1.5 * run) + a, d = 0.5 - 0.5 * Math.cos(ph * 6.2832);
        dots.put(0.006 + jx * 3, 1.572 + jz * 3 - 0.02 * d, 0.1 + 0.07 * d + b * 0.02, AIR, size * 1.3, 0.3 * Math.sin(Math.PI * d));
      }
    });
    dots.end(S.camera, S.pxHigh());

    // body and brain, against Tim's 40 degrees
    const g = S.over.g, big = box.w > 520, tall = box.h * (big ? 0.34 : 0.4), x1 = box.x + box.w - (big ? 54 : 26), x0 = x1 - (big ? 62 : 44), y0 = box.h * (box.h > box.w * 1.15 ? 0.74 : 0.5) - tall / 2, y1 = y0 + tall, fs = big ? 13 : 11;   // a tall stage has room beside the neck
    const yOf = A.thermo(g, kit, x0, y0, y1, body, 'Body', { w: big ? 10 : 8, size: fs });
    A.thermo(g, kit, x1, y0, y1, brain, 'Brain', { w: big ? 10 : 8, size: fs });
    g.save(); g.setLineDash([4, 3]); g.strokeStyle = 'rgba(255,120,90,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0 - 12, yOf(40)); g.lineTo(x1 + 12, yOf(40)); g.stroke(); g.restore();
    A.text(g, kit, '40°C', x0 - 16, yOf(40), { size: fs, align: 'right', color: '#ff9c82' });
    if (i && near > 0.05) {
      S.at([NET[0], NET[1] + 0.012, NET[2]], box, pt);
      A.text(g, kit, 'Carotid rete', pt[0], Math.max(fs * 1.4 + (ctx.split ? 44 : 34), pt[1] - (big ? 70 : 46)), { size: big ? 15 : 12.5, align: 'center', color: `rgba(232,235,242,${near})`, weight: 600 });
    }
  }, { stillAt: 0 });
  return null;
}

/* ================= processing in the sense organs =================
   A sight, a sound and a smell arrive at the same moment. Original: everything the organs pick up goes
   up the nerves raw, and the cortex does all the sorting (its back third for sight alone). Perfect: nerve
   cells at each organ sort it there (as an octopus does in its arms) and send on only the result.
   One sorted pulse per 9 raw ones is a drawing value, not a measurement. */
const SENSES = [
  { from: [0.032, 1.598, 0.3], organ: [0.032, 1.597, 0.058], way: [[0.032, 1.597, 0.058], [0.012, 1.6, 0.012], [0.026, 1.616, -0.036], [0.024, 1.632, -0.09]], area: 'vision', wide: 0.06, rgb: [1, 0.86, 0.5], spread: 0.03 },
  { from: [0.3, 1.6, -0.012], organ: [0.078, 1.59, -0.012], way: [[0.078, 1.59, -0.012], [0.04, 1.588, -0.02], [0.016, 1.59, -0.03], [0.05, 1.612, -0.016]], area: 'hearing', wide: 0.04, rgb: [0.5, 0.86, 1], spread: 0.022 },
  { from: [0.01, 1.55, 0.3], organ: [0.008, 1.585, 0.09], way: [[0.008, 1.585, 0.09], [0.008, 1.6, 0.06], [0.014, 1.606, 0.044]], area: 'smell', wide: 0.03, rgb: [0.62, 1, 0.56], spread: 0.02 },
];
export async function organs(ctx) {
  const kit = ctx.kit, { lerp, smooth, clamp } = kit;
  const st = A.story(ctx, [{ label: 'Senses', s: 2.6 }, { label: 'Signals', s: 4.2, turn: true }, { label: 'Load', s: 4.6 }], { hold: 1.4, still: 8.6 });
  const S = await M.stage(ctx, M.HEAD_PARTS);
  if (!S) return null;
  const H = M.head(S, {});
  const dots = M.points(S.THREE, 700, { depth: false });
  S.scene.add(dots.mesh);
  const RAW = [1, 0.8, 0.42], DONE = [0.34, 0.92, 0.78];
  ctx.legend([{ color: 'rgb(255,204,107)', label: 'Raw signal' }, { color: 'rgb(87,235,199)', label: 'Processed' }]);
  const ways = SENSES.map((s) => M.path(S, s.way));
  ways.forEach((w) => w.line(0xb9c4dc, 0.22));
  const r = kit.rng(4), seeds = Array.from({ length: 700 }, () => [r(), r(), r(), r()]);
  const p = [0, 0, 0];

  await S.run((mix, i, box) => {
    const T = st.t, on = lerp(0.55, 1, smooth(1.7, 2.9, T)), load = smooth(3.2, 7.6, T);
    M.each(H, (u) => { u.uTime.value = T; });
    H.skin.material.uniforms.uGlass.value = 1; H.skin.material.uniforms.uAlpha.value = 0.9;
    const sk = H.skull.material.uniforms; sk.uGlass.value = 0.92; sk.uPow.value = 1.8;
    for (const k of ['ear', 'nose']) { H[k].material.uniforms.uGlass.value = 0.55; H[k].material.uniforms.uAlpha.value = 0.95; }
    const cm = H.cortex.material;
    cm.uniforms.uSpark.value = 0.22;
    // the load on the cortex: wide and bright when it has to sort everything itself
    SENSES.forEach((s, k) => {
      const a = M.AREA[s.area], amp = i ? 0.5 * load : 1.25 * load * (0.85 + 0.15 * Math.sin(T * 5 + k * 2)), wide = i ? s.wide * 0.42 : s.wide * lerp(0.5, 1.25, load);
      M.glow(cm, k, a, wide, i ? DONE : RAW, amp);
      M.glow(cm, 3 + k, [-a[0], a[1], a[2]], wide, i ? DONE : RAW, amp);
    });
    M.glow(cm, 6, M.AREA.space, 0.05, RAW, i ? 0 : 0.7 * smooth(5, 8, T));
    const near = st.span(2.4, 4.6) - st.span(6.6, 8.4);
    S.look(box, { yaw: lerp(0.5, 0.2, st.span(0, 11.4)), pitch: 0.07, target: mixv(HEAD, [0.01, 1.612, 0.004], near), size: [lerp(0.27, 0.22, near), lerp(0.34, 0.235, near)], margin: 1.02 });

    dots.begin();
    seeds.forEach(([a, b, c, d], k) => {
      const which = k % 3, s3 = SENSES[which], way = ways[which], jx = (b - 0.5) * 2, jy = (c - 0.5) * 2, jz = (d - 0.5) * 2;
      if (k < 150) {                                                  // what arrives from outside
        const m = (k / 3) | 0, lane = m % 5, row = ((m / 5) | 0) / 10, F = s3.from, O = s3.organ;
        if (which === 0) {                                            // light: straight rays that meet in the eye
          const s = (T * 0.8 + row + lane * 0.037) % 1, off = (lane - 2) * 0.014 * (1 - s);
          dots.put(lerp(F[0], O[0], s), lerp(F[1], O[1], s) + off, lerp(F[2], O[2], s), s3.rgb, 0.0015, 0.8 * Math.sin(Math.PI * Math.min(1, s * 1.1)));
        } else if (which === 1) {                                     // sound: wave fronts from behind that close on the ear
          const front = m % 3, s = (T * 0.4 + front / 3) % 1, ang = (((m / 3) | 0) / 16 - 0.5) * 1.5, rad = 0.02 + 0.2 * (1 - s);
          dots.put(O[0] + 0.012, O[1] + rad * Math.sin(ang), O[2] - rad * Math.cos(ang), s3.rgb, 0.0015, 0.85 * Math.sin(Math.PI * Math.min(1, s * 1.08)));
        } else {                                                      // a smell: drifting in on the air
          const s = (T * 0.3 + a * 3) % 1, sp = s3.spread * (1 - s * 0.7), curl = 0.012 * (1 - s) * Math.sin(s * 9 + a * 20 + T);
          dots.put(lerp(F[0], O[0], s) + jx * sp, lerp(F[1], O[1], s) + jy * sp + curl, lerp(F[2], O[2], s) + jz * sp, s3.rgb, 0.0016, 0.7 * Math.sin(Math.PI * Math.min(1, s * 1.15)));
        }
        return;
      }
      if (k < 270) {                                                  // Perfect: the nerve cells at the organ, busy sorting
        if (!i) return;
        const tw = Math.sin(T * (5 + 6 * a) + a * 40) * 0.5 + 0.5;
        dots.put(s3.organ[0] + jx * 0.008, s3.organ[1] + jy * 0.008, s3.organ[2] - 0.004 + jz * 0.006, DONE, 0.0011, on * (0.25 + 0.75 * tw));
        return;
      }
      // up the nerve: every raw one in the Original, one sorted pulse in nine in the Perfect
      if (i && k % 9) return;
      const sp = 0.42 + 0.2 * b, born = (T - 1.9) * sp - a * (i ? 1 : 1.6);
      if (born < 0) return;
      const s = born % 1;
      way.at(s, p);
      const j = i ? 0.001 : 0.0045;
      dots.put(p[0] + jx * j, p[1] + jy * j, p[2] + jz * j, i ? DONE : RAW, i ? 0.0024 : 0.0015, Math.sin(Math.PI * Math.min(1, s * 1.2)) * (i ? 1 : 0.85));
    });
    dots.end(S.camera, S.pxHigh());
  }, { stillAt: 0 });
  return null;
}
