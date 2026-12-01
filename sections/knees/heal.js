// Knees: the two parts that do not heal. The meniscus, fed only at its rim; and the front cruciate ligament, whose
// clot is washed away while the ligament on the inner side knits. docs/pelvis-knees-plan.md.
const Q = new URL(import.meta.url).search;
const K = await import('./rig.js' + Q);
const { R, M } = K;

export async function meniscus(ctx) {
  const st = ctx.story([{ label: 'Blood supply', s: 3.8 }, { label: 'Tear', s: 2.8, turn: true }, { label: 'Heal', s: 4.4 }, { label: 'Nerves', s: 4 }], { hold: 1.2, still: 10.4 });
  const N = await K.knee(ctx);
  if (!N) return null;
  const { S, kit } = N, { smooth, lerp } = kit;
  const path = R.shots(kit, [
    { at: 0, target: [0.0735, 0.48, -0.015], size: [0.2, 0.22], yaw: 1.5, pitch: 0.1 },
    { at: 1.9, target: [0.0735, 0.447, -0.016], size: [0.088, 0.088], yaw: 1.5, pitch: 0.95 },
    { at: 3.6, target: [0.066, 0.447, -0.016], size: [0.086, 0.086], yaw: 1.45, pitch: 0.95 },
    { at: 6, target: [0.056, 0.447, -0.016], size: [0.058, 0.058], yaw: 1.35, pitch: 0.85 },
    { at: 11, target: [0.058, 0.447, -0.016], size: [0.06, 0.06], yaw: 1.25, pitch: 0.9 },
    { at: 13, target: [0.0735, 0.447, -0.016], size: [0.08, 0.08], yaw: 1.4, pitch: 0.95 },
  ]);
  await S.run((mix, i, box) => {
    const t = st.t, up = smooth(0.4, 1.7, t), tear = smooth(4.3, 4.9, t), heal = i ? smooth(7, 10.4, t) : 0;
    N.bend(0, 0.16 * up); N.femur.visible = up < 0.98; N.showCap(1 - smooth(0.1, 0.8, t));
    for (const m of [N.mesh.femur, ...N.femur.children]) if (m.material.uniforms.uFade) m.material.uniforms.uFade.value = 1 - smooth(0.7, 1.6, t);
    N.onFemur.visible = up < 0.5;
    N.discs.forEach((d, k) => {
      const u = d.material.uniforms; u.uTime.value = t;
      u.uReach.value = i ? lerp(0.25, 1.08, smooth(1.9, 3.6, t)) : 0.25;
      u.uTear.value = k ? 0 : tear * (1 - heal); u.uBlood.value = k || !i ? 0 : smooth(5, 6, t) * (1 - smooth(8.6, 10.8, t));
      u.uHot.value = k ? 0 : i ? 0 : 0.8 * smooth(7.6, 9.4, t) * (0.6 + 0.4 * Math.sin(t * 5));
      u.uNerve.value = i ? 1.05 * smooth(11.2, 13, t) : 0.22 * smooth(11.2, 12, t);
    });
    S.look(box, path(t));
    const p = (o, e = 99) => smooth(o, o + 0.5, t) * (1 - smooth(e, e + 0.5, t));
    R.pointer(S, kit, box, [0.041, 0.4505, 0.0005], 'Outer 10–25%', i ? 0 : p(2.2, 4), -0.04, 0.22);
    if (i) R.pointer(S, kit, box, [0.0455, 0.447, 0.0], 'All the way', p(3, 4.1), -0.04, 0.22);
    R.pointer(S, kit, box, [0.0425, 0.448, -0.0165], 'Torn', p(4.9, 7.2), 0.2, -0.2);
    R.pointer(S, kit, box, [0.0425, 0.448, -0.0165], i ? 'Healed' : 'Still torn', p(i ? 9.9 : 8.4, 11), 0.2, -0.2, i ? '#7fe0cc' : '#ff9c8a');
    if (i) R.pointer(S, kit, box, [0.0405, 0.4485, -0.011], 'Maybe pain', p(12.2), 0.16, 0.24, '#ffd27a');
    R.guess(S, kit, box, i, smooth(4.2, 4.8, t));
  }, { stillAt: 0 });
  return null;
}

export async function ligament(ctx) {
  const st = ctx.story([{ label: 'Twist', s: 3 }, { label: 'Tear', s: 2.4, turn: true }, { label: 'Heal', s: 5 }, { label: 'Move', s: 4 }], { hold: 1.2, still: 10 });
  const N = await K.knee(ctx, { short: true });
  if (!N) return null;
  const { S, kit, T } = N, { smooth, lerp, clamp } = kit;
  const half = [N.strap({ r: 0.0047, cap: 0.9, base: 0.7 }), N.strap({ r: 0.0047, cap: 0.9 })], pcl = N.strap({ r: 0.0052, color: 0xd6c6aa });
  const side = [N.strap({ r: 0.0062, flat: 0.42, cap: 0.5, base: 0.6, color: 0xe2d3b4 }), N.strap({ r: 0.0062, flat: 0.42, cap: 0.5, color: 0xe2d3b4 })];
  const clot = [N.strap({ r: 0.0048, cap: 0.8, base: 0.8, color: 0x7c1a20, grain: 1, fiber: 0 }), N.strap({ r: 0.0062, flat: 0.5, cap: 0.6, base: 0.6, color: 0x7c1a20, grain: 1, fiber: 0 })];
  const dots = M.points(T, 240, { depth: true, solid: true }); S.scene.add(dots.mesh); dots.mesh.renderOrder = 8;
  const rnd = kit.rng(5), drops = Array.from({ length: 120 }, () => ({ b: rnd() * 2.6, x: rnd() - 0.5, y: rnd() - 0.4, z: rnd(), l: 0.9 + rnd() }));
  const mid = (a, b, k) => [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * k), tint = (m, k) => { const c = [lerp(0.5, 0.91, k), lerp(0.09, 0.84, k), lerp(0.11, 0.72, k)]; m.material.uniforms.uA.value.set(...c); m.material.uniforms.uB.value.set(...c); m.material.uniforms.uGrain.value = 1 - k; m.material.uniforms.uFiber.value = k; };
  const path = R.shots(kit, [
    { at: 0, target: [0.0735, 0.465, -0.02], size: [0.22, 0.24], yaw: 1.75, pitch: 0.1 },
    { at: 2.2, target: [0.07, 0.46, -0.01], size: [0.115, 0.115], yaw: 1.62, pitch: 0.16 },
    { at: 5, target: [0.066, 0.455, -0.01], size: [0.09, 0.09], yaw: 1.62, pitch: 0.2 },
    { at: 10, target: [0.066, 0.455, -0.01], size: [0.09, 0.09], yaw: 1.7, pitch: 0.18 },
    { at: 12, target: [0.0735, 0.465, -0.02], size: [0.17, 0.18], yaw: 1.85, pitch: 0.12 },
  ]);
  await S.run((mix, i, box) => {
    const t = st.t, snap = smooth(3.1, 3.35, t), twist = smooth(2.2, 3.2, t) * (1 - smooth(3.5, 4.6, t));
    const knit = i ? smooth(6.8, 9.6, t) : 0, knitSide = smooth(6.8, 9.6, t), sway = smooth(10.8, 11.6, t), wave = 0.5 - 0.5 * Math.cos((t - 10.8) * 2.2);
    const flex = lerp(1.35 * smooth(0.5, 1.9, t), i ? 1.2 - 0.62 * wave : 1.35 - 1.1 * wave, sway);
    N.bend(flex, 0.004 * smooth(1, 2, t)); N.showCap(1 - smooth(0.3, 1.4, t)); N.wear(0);
    // the knee gives: the shin slides forward and turns under the thigh bone; without the ligament it does so again
    const loose = i ? 0 : sway * wave, give = Math.max(twist, 0.8 * loose);
    N.shin.position.set(K.C[0], K.C[1], K.C[2] + 0.009 * give); N.shin.rotation.y = -0.2 * give;
    N.leg.updateMatrixWorld(true);
    const a = N.at(N.shin, K.ACL.shin), b = N.at(N.femur, K.ACL.femur), open = snap * (1 - knit);
    const fall = 0.3 * open;
    half[0].set(a, mid(a, b, 0.505 - fall * 0.62)); half[1].set(b, mid(b, a, 0.505 - fall * 0.62));
    pcl.set(N.at(N.shin, K.PCL.shin), N.at(N.femur, K.PCL.femur));
    const p = N.at(N.shin, K.MCL.shin), q = N.at(N.femur, K.MCL.femur), so = snap * (1 - knitSide);
    side[0].set(p, mid(p, q, 0.505 - 0.11 * so)); side[1].set(q, mid(q, p, 0.505 - 0.11 * so));
    const bleed = smooth(4.2, 5.8, t), ca = i ? bleed : bleed * (1 - smooth(5.9, 7.2, t)) * 0.8;
    clot[0].mesh.visible = ca > 0.02 && snap > 0.5; clot[0].set(mid(a, b, 0.5 - 0.24 * ca), mid(a, b, 0.5 + 0.24 * ca)); tint(clot[0].mesh, knit);
    clot[0].mesh.material.uniforms.uR0.value = clot[0].mesh.material.uniforms.uR1.value = 0.0052 * Math.sqrt(ca) * lerp(1, i ? 1.12 : 1, knit);
    clot[1].mesh.visible = bleed > 0.02 && snap > 0.5; clot[1].set(mid(p, q, 0.5 - 0.15 * bleed), mid(p, q, 0.5 + 0.15 * bleed)); tint(clot[1].mesh, knitSide);
    clot[1].mesh.material.uniforms.uR0.value = clot[1].mesh.material.uniforms.uR1.value = 0.0066;
    dots.begin();
    const c0 = mid(a, b, 0.5);
    if (t > 3.2 && t < 9) for (const d of drops) {          // blood leaving the torn ends, thinned and washed off by the joint's fluid
      const age = t - 3.3 - d.b * (i ? 0.5 : 1.3); if (age < 0 || age > d.l) continue;
      const k = age / d.l; dots.put(c0[0] + d.x * 0.034 * k, c0[1] - 0.004 + d.y * 0.02 * k, c0[2] + 0.006 + d.z * 0.022 * k, [0.8, 0.06, 0.08], 0.0007 * (1 + k), 0.85 * (1 - k));
    }
    S.look(box, path(t));
    dots.end(S.camera, S.pxHigh());
    const w = (o, e = 99) => smooth(o, o + 0.5, t) * (1 - smooth(e, e + 0.5, t));
    R.pointer(S, kit, box, mid(a, b, 0.3), 'Cruciate ligament', w(1.6, 2.9), 0.1, 0.24);
    R.pointer(S, kit, box, mid(p, q, 0.5), 'Side ligament', w(1.6, 2.9), -0.06, 0.2);
    R.pointer(S, kit, box, c0, 'Torn', w(3.4, 5), 0.18, 0.16, '#ff9c8a');
    if (i) { R.pointer(S, kit, box, c0, 'Clot holds', w(5.6, 7.4), 0.18, 0.16); R.pointer(S, kit, box, c0, 'Knitted', w(9, 10.8), 0.18, 0.16, '#7fe0cc'); R.pointer(S, kit, box, c0, 'Stiffer', w(11.8), 0.18, 0.2, '#ffd27a'); } else {
      R.pointer(S, kit, box, c0, 'Clot washed out', w(5.8, 7.8), 0.14, 0.16); R.pointer(S, kit, box, c0, 'Never joins', w(8.6, 10.8), 0.14, 0.16, '#ff9c8a'); R.pointer(S, kit, box, c0, 'Gives way', w(11.8), 0.18, 0.2, '#ff9c8a');
    }
    R.pointer(S, kit, box, mid(p, q, 0.5), 'Side knits', w(8.2, 10.4), -0.06, 0.2);
    R.guess(S, kit, box, i, smooth(4.2, 4.8, t));
  }, { stillAt: 0 });
  return null;
}
