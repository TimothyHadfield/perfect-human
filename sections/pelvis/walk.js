// Pelvis: does a wider one make walking cost more? The lever idea said so (the weight acts at the middle, the
// muscle beside the hip must balance it); walkers who were measured showed no link. docs/pelvis-knees-plan.md.
const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);
const { M } = R;

export async function walking(ctx) {
  const st = ctx.story([{ label: 'Lever idea', s: 3.6 }, { label: 'Wider', s: 3.4, turn: true }, { label: 'Measured', s: 5 }], { hold: 1, still: 10.5 });
  const S = await M.stage(ctx, ['pelvis.bone', 'limbs.leg', 'knees.bone'], { fov: 26 });
  if (!S) return null;
  const T = S.THREE, kit = ctx.kit, { smooth, lerp } = kit;
  const men = [0, 1].map(() => { const g = new T.Group(), P = R.pelvis(T, S), L = R.thighs(T, S); g.add(P.group, L.group); P.open(0.001); S.scene.add(g); return { g, P, L }; });
  const pose = (m, w, s, x) => {
    m.P.group.scale.x = w; m.L.sides.forEach((o, j) => { o.position.x = (j ? 1 : -1) * 0.0945 * w; });
    m.L.swing(0.4 * s, -0.4 * s); m.g.position.set(x, 0.006 * Math.abs(s), 0); m.g.rotation.set(0, 0.06 * s, 0.03 * s);
  };
  await S.run((mix, i, box) => {
    const t = st.t, wide = smooth(3.8, 5.4, t), two = smooth(7, 8, t), w = 1 + 0.18 * wide;
    const tall = box.h > box.w * 0.9, step = R.stepping(t, 0.8), amp = smooth(8, 8.8, t);
    const far = 0.2 * two;
    // both walkers come out of the one pelvis; on a tall screen they stand a little smaller
    pose(men[0], lerp(w, 1, two), step * amp, -far); pose(men[1], 1.18, step * amp, far);
    men[1].g.visible = two > 0.01;
    S.look(box, { target: [0, 0.89, 0], size: [lerp(0.36, 0.72, two), lerp(0.36, 0.44, two)], yaw: lerp(1.5, 1.42, two), pitch: 0.06, shift: [0, tall ? -0.02 : -0.03] });
    const g = S.over.g, z = kit.clamp(13 * Math.min(box.w, box.h) / 367, 13, 18), a = 1 - smooth(6.7, 7.1, t);
    // the lever: hip joint as the pivot, the weight at the middle, the muscle at the outer side
    if (a > 0.01) {
      const hip = [0.0945 * w, 0.89, 0.03], midp = S.at([0, 0.96, 0.03], box, [0, 0]), piv = S.at([hip[0], 0.96, 0.03], box, [0, 0]), mus = S.at([hip[0] + 0.052, 0.96, 0.03], box, [0, 0]);
      g.save(); g.globalAlpha = a * smooth(0.4, 1, t); g.lineCap = 'round';
      const line = (p, q, c, lw) => { g.lineWidth = lw + 3; g.strokeStyle = 'rgba(6,8,12,.7)'; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); };
      const arrow = (x, y0, len, c) => { line([x, y0], [x, y0 + len], c, 4); line([x - 7, y0 + len - 9], [x, y0 + len], c, 4); line([x + 7, y0 + len - 9], [x, y0 + len], c, 4); };
      line(midp, mus, '#fff', 3);
      const u = Math.min(box.w, box.h) / 100;
      arrow(midp[0], midp[1], 17 * u, '#ffd27a'); arrow(mus[0], mus[1], 17 * u * w * w * smooth(1.2, 2.2, t), '#ff8a6a');
      g.fillStyle = '#fff'; g.strokeStyle = '#0a0e16'; g.lineWidth = 3; g.beginPath(); g.arc(piv[0], piv[1], 7, 0, 6.2832); g.fill(); g.stroke();
      g.restore();
      R.word(g, kit, 'Weight', midp[0] - 9, midp[1], { size: z, align: 'right', color: '#ffd27a', a: a * smooth(0.6, 1.1, t) });
      R.word(g, kit, 'Muscle', Math.min(mus[0], box.x + box.w - 8), mus[1] - 15, { size: z, align: 'right', color: '#ffab97', a: a * smooth(1.2, 1.8, t) });
    }
    R.guess(S, kit, box, 0, smooth(0.6, 1.2, t), box.h * 0.05);
    const bw = Math.min(170, box.w * 0.36), y = box.h - 26;
    if (a > 0.01) { g.save(); g.globalAlpha = a * smooth(1.6, 2.2, t); R.bar(g, kit, box.x + box.w / 2 - bw / 2, y, bw, 'Expected cost', 0.5 + 0.4 * wide, '#ff8a6a', z); g.restore(); }
    if (two > 0.01) {
      const b = smooth(7.6, 8.4, t), l = S.at([-far, 0.72, 0], box, [0, 0])[0], r = S.at([far, 0.72, 0], box, [0, 0])[0], ty = box.h * 0.12;
      R.word(g, kit, 'Narrow', l, ty, { size: z, align: 'center', a: b }); R.word(g, kit, 'Wide', r, ty, { size: z, align: 'center', a: b });
      g.save(); g.globalAlpha = b;
      for (const x of [l, r]) R.bar(g, kit, x - bw / 2, y, bw, 'Walking cost', 0.5 * smooth(8, 9.4, t), '#56c7b0', z);
      g.restore();
      R.word(g, kit, 'No difference found', box.x + box.w / 2, ty + z * 2, { size: z, align: 'center', color: '#fff', weight: 700, a: smooth(9.4, 10, t) });
    }
  }, { stillAt: 0 });
  return null;
}
