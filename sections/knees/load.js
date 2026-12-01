// Knees: the load and the covering that carries it. The leg walks and goes down stairs (the pushes measured in
// five people's knees), and what the years do (redesigned); the covering worn through, and grown back (cartilage).
const Q = new URL(import.meta.url).search;
const K = await import('./rig.js' + Q);
const { R } = K;

export async function redesigned(ctx) {
  const st = ctx.story([{ label: 'Walk', s: 4 }, { label: 'Stairs', s: 4, turn: true }, { label: 'Years', s: 4.6 }, { label: 'Bend', s: 3 }], { hold: 1, still: 12 });
  const N = await K.knee(ctx, { foot: true });
  if (!N) return null;
  const { S, kit } = N, { smooth, lerp, clamp } = kit, TAU = Math.PI * 2;
  const acl = N.strap({ r: 0.0042, base: 0.7 }), pcl = N.strap({ r: 0.0048, color: 0xd9c9ac }), mcl = N.strap({ r: 0.005, flat: 0.4, base: 0.6, color: 0xe2d3b4 });
  await S.run((mix, i, box) => {
    const t = st.t, down = smooth(3.8, 4.6, t), rest = smooth(7.6, 8.8, t), years = smooth(8.8, 11.6, t), bend = smooth(12.4, 13.2, t);
    const ph = t * 0.82 * TAU, sw = Math.max(0, Math.cos(ph - 0.35)), st0 = Math.pow(Math.max(0, -Math.cos(ph)), 0.7);
    let a = lerp(0.1 + 0.36 * Math.sin(ph), 0.42 + 0.26 * Math.sin(ph), down), b = lerp(0.12 + 0.85 * Math.pow(sw, 1.5), 0.45 + 0.75 * Math.pow(sw, 1.4) + 0.3 * st0 * Math.max(0, Math.sin(ph + 2)), down);
    a = lerp(a, 0.25, rest); b = lerp(b, 0.3, rest);
    const flex = 0.3 + 0.55 * bend * (0.5 - 0.5 * Math.cos((t - 12.4) * 2.4));
    if (rest > 0.5) b = lerp(b, flex, bend);
    if (bend > 0) a = 0.25 + (b - 0.3) * 0.5;
    N.stride(a, b);
    const load = st0 * (1 - rest), worn = i ? 0.12 * smooth(8.8, 9.8, t) * (1 - smooth(10, 11.6, t)) : 0.75 * years;
    N.wear(worn); N.hot(Math.max(0.8 * load, i ? 0 : 0.9 * bend * (0.5 + 0.5 * Math.sin(t * 5)))); N.bud(i ? smooth(9, 9.6, t) * (1 - smooth(11.6, 12.4, t)) : 0, t);
    N.showCap(1 - smooth(7.6, 8.8, t));
    for (const d of N.discs) { const u = d.material.uniforms; u.uReach.value = i ? 1.05 : 0.25; u.uTear.value = i ? 0 : smooth(10.4, 11.4, t); }
    for (const [s, L] of [[acl, K.ACL], [pcl, K.PCL], [mcl, K.MCL]]) s.set(N.at(N.shin, L.shin), N.at(N.femur, L.femur));
    const c = N.at(N.shin, [K.C[0], 0.452, -0.012]), close = smooth(7.4, 9.2, t);
    const wide = box.h > box.w ? 1 : 0.9;
    S.look(box, { target: [lerp(0.085, c[0] - 0.004, close), lerp(0.46, c[1] + 0.004, close), lerp(0.02, c[2], close)], size: [lerp(0.62, 0.12, close), lerp(0.94 * wide, 0.125, close)], yaw: lerp(2.5, 2.05, close), pitch: lerp(0.04, 0.1, close) });
    const g = S.over.g, z = clamp(15 * Math.min(box.w, box.h) / 367, 15, 21), q = S.at(c, box), u = box.h / 100, la = (1 - smooth(7.2, 7.8, t)) * smooth(0.4, 1, t);
    if (la > 0.01) {
      const len = u * (3 + 8 * load * lerp(0.75, 1, down)), x = q[0];
      g.save(); g.globalAlpha = la * (0.25 + 0.75 * load); g.lineCap = 'round';
      for (const [w, col] of [[7, 'rgba(6,8,12,.7)'], [4, '#ff8a6a']]) {
        g.lineWidth = w; g.strokeStyle = col; g.beginPath();
        for (const s of [-1, 1]) { const y0 = q[1] + s * (u * 2 + len), y1 = q[1] + s * u * 2; g.moveTo(x, y0); g.lineTo(x, y1); g.moveTo(x - 7, y1 + s * 9); g.lineTo(x, y1); g.lineTo(x + 7, y1 + s * 9); }
        g.stroke();
      }
      g.restore();
      const tx = box.x + 16, ty = box.h * 0.2;
      R.word(g, kit, t < 4.2 ? '2.6 ×' : '3.5 ×', tx, ty, { size: z * 1.8, color: '#fff', weight: 700, a: la }); R.word(g, kit, 'body weight', tx, ty + z * 1.7, { size: z - 2, a: la });
    }
    const p = (o, e = 99) => smooth(o, o + 0.5, t) * (1 - smooth(e, e + 0.5, t));
    if (i) { R.pointer(S, kit, box, N.at(N.femur, [0.054, 0.4475, -0.006]), 'Cartilage regrows', p(10.2), -0.1, -0.2); R.pointer(S, kit, box, N.at(N.shin, [0.04, 0.447, -0.005]), 'Fed meniscus', p(11), -0.1, 0.2); } else {
      R.pointer(S, kit, box, N.at(N.femur, [0.054, 0.4475, -0.006]), 'Worn to bone', p(10.2), -0.1, -0.2); R.pointer(S, kit, box, N.at(N.shin, [0.04, 0.447, -0.005]), 'Torn meniscus', p(11), -0.1, 0.2);
    }
    if (i) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}

export async function cartilage(ctx) {
  const st = ctx.story([{ label: 'Worn', s: 3.4 }, { label: 'Wake', s: 3.2, turn: true }, { label: 'Regrow', s: 4 }, { label: 'Axolotl', s: 4 }], { hold: 1.2, still: 10.2 });
  const N = await K.knee(ctx, { short: true });
  if (!N) return null;
  const { S, kit, T } = N, { smooth, lerp, clamp } = kit;
  // the axolotl's joint: the space between the bones filled with tissue
  const fill = new T.Mesh(new T.SphereGeometry(1, 48, 32), R.tissue(T, { color: 0xc79aa6, rim: 0xe6c2cc, alpha: 0.86 }));
  fill.geometry.setAttribute('shade', new T.BufferAttribute(new Float32Array(fill.geometry.attributes.position.count).fill(1), 1));
  fill.frustumCulled = false; fill.renderOrder = 4; S.scene.add(fill);
  const path = R.shots(kit, [
    { at: 0, target: [0.0735, 0.47, -0.015], size: [0.2, 0.22], yaw: 1.9, pitch: 0.1 },
    { at: 2.4, target: [0.066, 0.468, -0.005], size: [0.1, 0.105], yaw: 1.75, pitch: 0.06 },
    { at: 6, target: [0.06, 0.468, -0.005], size: [0.08, 0.085], yaw: 1.85, pitch: -0.1 },
    { at: 10, target: [0.07, 0.468, -0.01], size: [0.11, 0.115], yaw: 1.65, pitch: 0.12 },
    { at: 12, target: [0.0735, 0.468, -0.015], size: [0.13, 0.14], yaw: 1.5, pitch: 0.14 },
  ]);
  await S.run((mix, i, box) => {
    const t = st.t, grow = smooth(5.6, 10, t), worn = i ? 0.85 * (1 - grow) : 0.85;
    N.leg.position.set(0, 0, 0);
    N.bend(1.15 * smooth(0.6, 2.4, t) * (1 - smooth(8.6, 10, t)) + 0.12, 0.006 * smooth(1, 2.4, t) * (1 - smooth(8.6, 10, t)));
    N.showCap(1 - smooth(0.2, 1.2, t)); N.wear(worn);
    N.hot(i ? 0 : 0.5 * smooth(8, 10, t) * (0.6 + 0.4 * Math.sin(t * 5))); N.bud(i ? smooth(3.4, 4.6, t) * (1 - smooth(9.4, 10.4, t)) : 0, t);
    const ax = smooth(10.8, 12, t);
    fill.visible = i === 1 && ax > 0.01; fill.material.uniforms.uFade.value = ax;
    fill.position.set(0.0735, 0.4495, -0.018); fill.scale.set(0.0385, 0.0085 + 0.002 * ax, 0.031);
    for (const d of N.discs) { d.material.uniforms.uReach.value = 0.25; d.visible = !(i === 1 && ax > 0.6); }
    S.look(box, path(t));
    const p = (o, e = 99) => smooth(o, o + 0.5, t) * (1 - smooth(e, e + 0.5, t)), spot = N.at(N.femur, [0.052, 0.4465, -0.01]);
    R.pointer(S, kit, box, spot, 'Bare bone', p(1.8, i ? 3.4 : 99), -0.12, -0.16);
    if (i) {
      R.pointer(S, kit, box, spot, 'New cells', p(4, 6), -0.12, -0.16); R.pointer(S, kit, box, spot, 'New cartilage', p(7.4, 10), -0.12, -0.16);
      R.pointer(S, kit, box, [0.06, 0.45, 0.01], 'Filled, not open', p(12), -0.1, 0.2);
    } else R.pointer(S, kit, box, [0.096, 0.451, 0.006], 'Open, it slides', p(12), 0.06, 0.2);
    if (i) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}
