// Brain: the screens that show the whole real head. The skull that is slightly larger, the cortex that
// outgrows it when senses are added, and the heat of twice the cells in the same space.
// Each picture is a function of the story time alone (docs/story-plan.md).

const Q = new URL(import.meta.url).search;
const A = await import('./anat.js' + Q);
const M = await import('./model.js' + Q);

const BIG = 1.04;            // the Perfect braincase, across (about a Neanderthal's volume); not shown
const HEAD = [0, 1.585, -0.005], BRAIN = [0, 1.636, -0.022];
const mixv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/* ================= slightly larger skull, still looking human ================= */
export async function skull(ctx) {
  const { lerp, smooth } = ctx.kit;
  const st = A.story(ctx, [{ label: 'Head', s: 3 }, { label: 'Skull', s: 3.6 }, { label: 'Brain', s: 3.2, turn: true }, { label: 'Outline', s: 3.6 }], { hold: 1.4, still: 12.6 });
  const S = await M.stage(ctx, M.HEAD_PARTS);
  if (!S) return null;
  const H = M.head(S, { organs: false });
  const ghost = S.add('skin.skin', M.lit(S.THREE, { glass: 1, see: true }), M.SKIN);
  ghost.material.depthTest = false; ghost.material.depthWrite = false; ghost.renderOrder = 9;
  ghost.material.uniforms.uFade.value = 1.42; ghost.material.uniforms.uPow.value = 5;
  const WAVE = [['plan', 0], ['move', 0.2], ['touch', 0.36], ['space', 0.52], ['vision', 0.7], ['hearing', 0.86]];

  await S.run((mix, i, box) => {
    const T = st.t, big = lerp(1, BIG, mix);
    const glass = st.span(3, 4.4) - st.span(10, 11.6), open = st.span(4.3, 6.4) - st.span(9.6, 10.9), near = st.span(6.4, 8.2) - st.span(9.4, 11);
    M.each(H, (u, k) => { u.uGrow.value = big; u.uTime.value = T; });
    H.skin.material.uniforms.uGlass.value = glass; H.skin.material.uniforms.uAlpha.value = 1;
    const sk = H.skull.material.uniforms;
    sk.uCut.value = lerp(0.13, 0.002, open); sk.uAlpha.value = smooth(0.05, 0.6, glass); H.skull.visible = glass > 0.05;
    for (const k of ['cortex', 'cerebellum', 'stem']) H[k].visible = glass > 0.05;
    const cu = H.cortex.material.uniforms;
    cu.uFold.value = 0.0024 * mix; cu.uDeep.value = 0.34 * mix; cu.uSpark.value = (0.22 + 0.24 * mix) * open;
    WAVE.forEach(([name, at], k) => {                                  // the brain idling: a slow wave from front to back
      const d = ((T * 0.33 + at) % 1 + 1) % 1;
      M.glow(H.cortex.material, k, M.AREA[name], 0.04, [1, 0.78, 0.4], 0.5 * Math.exp(-(((d - 0.5) / 0.2) ** 2)) * open);
    });
    // the other body's outline, laid over this one at the end
    const gu = ghost.material.uniforms, show = Math.max(st.span(10.6, 12), 1 - st.span(0.3, 1.9));   // still there as the loop starts again
    gu.uGrow.value = i ? 1 : BIG; gu.uAlpha.value = show * 0.95; ghost.visible = show > 0.02;
    gu.uRim.value.set(...(i ? [1, 1, 1] : [0.34, 0.86, 0.74]));
    S.look(box, {
      yaw: lerp(1.05, 0.12, st.span(0, 3.4)) - 0.12 * st.span(3.4, 6.4) + 0.3 * st.span(10, 13.4), pitch: 0.06 + 0.06 * near,
      target: mixv(HEAD, BRAIN, near), size: [lerp(0.25, 0.2, near), lerp(0.36, 0.185, near)], margin: 1.02,
    });
  }, { stillAt: 0 });
  return null;
}

/* ================= adding major senses: the cortex outgrows the skull =================
   Today's senses each hold a piece of the cortex. Every sense added needs its own piece: the cortex
   swells until there is no room left in the skull, and then the skull has to become a different skull.
   1,900 / 1,350 cc is 1.12 times as wide (not shown). */
const NOW = [['vision', [1, 0.82, 0.38], 0.055], ['hearing', [1, 0.6, 0.3], 0.036], ['touch', [1, 0.72, 0.5], 0.036], ['smell', [0.96, 0.66, 0.36], 0.026]];
const NEW = [['plan', [0.3, 0.9, 1]], ['space', [0.86, 0.5, 1]], ['memory', [0.4, 1, 0.6]], ['move', [1, 0.42, 0.72]]];
export async function grow(ctx) {
  const kit = ctx.kit, { lerp, smooth, clamp } = kit;
  const st = A.story(ctx, [{ label: 'Senses today', s: 3 }, { label: 'New senses', s: 5 }, { label: 'Skull gives', s: 4.5, turn: true }], { hold: 1.6, still: 11.6 });
  const S = await M.stage(ctx, M.HEAD_PARTS);
  if (!S) return null;
  const H = M.head(S, {});
  const ghost = S.add('skin.skin', M.lit(S.THREE, { glass: 1, see: true }), M.SKIN);
  ghost.material.depthTest = false; ghost.material.depthWrite = false; ghost.renderOrder = 9;
  ghost.material.uniforms.uFade.value = 1.42; ghost.material.uniforms.uPow.value = 3.4;
  const pt = [0, 0], p3 = [0, 0, 0];

  await S.run((mix, i, box) => {
    const T = st.t;
    // each new sense swells the cortex a step; the skull holds until the turning point, then gives
    let swell = 0;
    NEW.forEach((n, k) => { swell += kit.ease.out(clamp((T - 3.3 - k * 1.1) / 0.8)); });
    const gave = kit.ease.inOut(clamp((T - 8.2) / 1.7)), settle = Math.sin(clamp((T - 9.9) / 1.2) * Math.PI) * 0.006;
    const brain = 1 + 0.0165 * swell + (1.121 - 1.066) * gave + settle, shell = 1 + 0.121 * gave + settle, press = clamp(swell / 4) * (1 - gave);
    M.each(H, (u, k) => { u.uGrow.value = k === 'cortex' || k === 'cerebellum' || k === 'stem' ? brain : shell; u.uTime.value = T; });
    const su = H.skin.material.uniforms; su.uGlass.value = 1; su.uAlpha.value = 0.9;
    su.uRim.value.set(lerp(0.56, 1, gave), lerp(0.71, 0.56, gave), lerp(0.91, 0.42, gave));       // the head that is no longer ours: warm
    const sk = H.skull.material.uniforms; sk.uGlass.value = 0.86; sk.uAlpha.value = 1; sk.uPow.value = 1.5;
    sk.uPress.value = 0.9 * smooth(0.25, 1, press);
    for (const k of ['ear', 'nose']) { H[k].material.uniforms.uGlass.value = 0.75; H[k].material.uniforms.uAlpha.value = 0.9; }
    const cm = H.cortex.material;
    cm.uniforms.uSpark.value = 0.25;
    NOW.forEach(([name, rgb, rad], k) => M.glow(cm, k, M.AREA[name], rad, rgb, 0.85 * smooth(0.2 + k * 0.55, 0.9 + k * 0.55, T) * (0.82 + 0.18 * Math.sin(T * 2.2 + k))));
    NEW.forEach(([name, rgb], k) => { const on = clamp((T - 3.3 - k * 1.1) / 0.8); M.glow(cm, 4 + k, M.AREA[name], 0.012 + 0.03 * kit.ease.out(on), rgb, 1.1 * on * (0.85 + 0.15 * Math.sin(T * 3 + k * 2))); });
    const gu = ghost.material.uniforms; gu.uGrow.value = 1; gu.uAlpha.value = gave; gu.uRim.value.set(0.8, 0.9, 1); ghost.visible = gave > 0.02;
    const out = st.span(8, 10.4);
    S.look(box, { yaw: 0.1 + 0.3 * st.span(0, 12.5), pitch: 0.07, target: [0, lerp(1.6, 1.605, out), -0.008], size: [lerp(0.25, 0.265, out), lerp(0.33, 0.36, out)], margin: 1.02 });

    // the volume, in Tim's numbers
    const g = S.over.g, size = box.w > 520 ? 17 : 14;
    S.at(M.grown([0, 1.752, -0.02], shell, p3), box, pt);
    const y = Math.max(size * 1.2 + (ctx.split ? 40 : 30), pt[1] - size * 1.1);
    A.text(g, kit, '~1,350 cc', box.x + box.w / 2, y, { size, align: 'center', color: `rgba(232,235,242,${1 - smooth(8.2, 9.2, T)})`, weight: 600 });
    A.text(g, kit, '1,800–2,000 cc', box.x + box.w / 2, y, { size, align: 'center', color: `rgba(255,150,120,${smooth(9, 10, T)})`, weight: 600 });
  }, { stillAt: 0 });
  return null;
}

/* ================= heat density: twice the cells in the same space =================
   Hidden numbers (not shown): the brain at rest 37.3; with twice the cells it climbs to 40.6; with
   cool blood it settles at 37.6. The only number on screen is Tim's 40 degrees. */
export async function heat(ctx) {
  const kit = ctx.kit, { lerp, smooth, clamp } = kit;
  const st = A.story(ctx, [{ label: 'Normal', s: 2.6 }, { label: 'Doubled', s: 3.6 }, { label: 'Too hot', s: 3, turn: true }, { label: 'Cooled', s: 4.2 }], { hold: 1.4, still: 8 });
  const S = await M.stage(ctx, ['brain.cortex', 'brain.cerebellum', 'brain.stem']);
  if (!S) return null;
  const H = M.head(S, { skin: false, skull: false, eyes: false, organs: false });
  const dots = M.points(S.THREE, 260, { depth: false, solid: true });
  S.scene.add(dots.mesh);
  const r = kit.rng(5), seeds = Array.from({ length: 260 }, () => [r(), r(), r()]);
  const p = [0, 0, 0], COOL = [0.2, 0.56, 1];

  await S.run((mix, i, box) => {
    const T = st.t;
    const more = st.span(2.6, 4.4), cooling = smooth(9.4, 12.6, T);
    const temp = 37.3 + 3.3 * smooth(3, 8.4, T) - 3 * cooling, fail = 0.56 * smooth(40, 40.5, temp) * (1 - smooth(9.6, 11, T));
    M.each(H, (u) => { u.uTime.value = T; u.uHot.value = clamp((temp - 37.3) / 3.6); u.uFail.value = fail; });
    const cu = H.cortex.material.uniforms;
    cu.uFold.value = 0.0024 * more; cu.uDeep.value = 0.34 * more; cu.uSpark.value = lerp(0.25, 0.55, more); cu.uFail.value = fail;
    M.dark(H.cortex.material);
    const near = st.span(5.6, 8) - st.span(9.2, 11);
    S.look(box, { yaw: -0.2 + 0.5 * st.span(0, 13.4), pitch: 0.1, target: [0, 1.628, -0.022], size: [lerp(0.215, 0.195, near), box.w > box.h * 1.3 ? lerp(0.178, 0.16, near) : lerp(0.21, 0.17, near)], shift: [box.w > box.h * 0.9 ? -0.07 : -0.05, 0], margin: 1.04 });
    dots.begin();
    if (cooling > 0 || T > 9.2) {
      const flow = T - 9.2;
      seeds.forEach(([a, b, c], k) => {
        const s = ((flow * (0.2 + 0.1 * c) - a * 1.4) % 1.25 + 1.25) % 1.25, born = flow * (0.2 + 0.1 * c) - a * 1.4;
        if (born < 0 || s > 1) return;
        M.over(k % 7, s, p);
        dots.put(p[0] * 1.03 + (b - 0.5) * 0.003, p[1], p[2] + (c - 0.5) * 0.005, COOL, 0.0019, Math.sin(Math.PI * s));
      });
    }
    dots.end(S.camera, S.pxHigh());

    const g = S.over.g, tall = box.h * (box.w > 520 ? 0.36 : 0.42), x = box.x + box.w - (box.w > 520 ? 64 : 34), y0 = box.h * 0.5 - tall / 2, y1 = y0 + tall;
    const yOf = A.thermo(g, kit, x, y0, y1, temp, 'Brain', { w: box.w > 520 ? 10 : 8, size: box.w > 520 ? 13 : 11.5 });
    g.save(); g.setLineDash([4, 3]); g.strokeStyle = 'rgba(255,120,90,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 30, yOf(40)); g.lineTo(x + 14, yOf(40)); g.stroke(); g.restore();
    A.text(g, kit, '40°C', x - 34, yOf(40), { size: box.w > 520 ? 13 : 11.5, align: 'right', color: '#ff9c82' });
  }, { stillAt: 0 });
  return null;
}
