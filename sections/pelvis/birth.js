// Pelvis: the head and the way through. Three screens on one set: the whole conflict (redesigned), the joint
// at the front (joint) and the two ways to make room (limit). docs/pelvis-knees-plan.md.
const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);
const { M, NARROW, HEAD, GAP, SX, FRONT } = R;

const SPINE = [NARROW / 2, 0.895, -0.072], JOINT = [0, 0.872, FRONT - 0.002];
const RED = [1, 0.25, 0.1], TEAL = [0.15, 0.75, 0.6];

async function set(ctx, parts = []) {
  const S = await M.stage(ctx, ['pelvis.bone', 'skull.bone', 'limbs.leg', 'knees.bone', ...parts], { fov: 26 });
  if (!S) return null;
  const T = S.THREE, P = R.pelvis(T, S), L = R.thighs(T, S), head = R.newborn(T, S), body = new T.Group();
  body.add(P.group, L.group); S.scene.add(body, head);
  // the soft pad of the front joint: it stretches as the bones part
  const pad = new T.Mesh(new T.SphereGeometry(1, 32, 24), R.tissue(T, { color: 0xb9c8c4, rim: 0xd9ece6, alpha: 0.95 }));
  pad.geometry.setAttribute('shade', new T.BufferAttribute(new Float32Array(pad.geometry.attributes.position.count).fill(1), 1));
  pad.frustumCulled = false; pad.position.set(0, 0.872, Math.min(FRONT, 0.03)); pad.rotation.x = -0.6;
  body.add(pad);
  const W = R.way(T);
  return { S, T, P, L, head, body, pad, W, kit: ctx.kit,
    strain(a, rgb) { for (const k of [0, 1]) R.glow(P.hips[k], 0, [SPINE[0] * (k ? 1 : -1), SPINE[1], SPINE[2]], 0.026, rgb, a); },
    front(a, rgb) { for (const k of [0, 1]) R.glow(P.hips[k], 1, [JOINT[0], JOINT[1], JOINT[2]], 0.034, rgb, a); },
    open(gap) { P.open(gap); pad.scale.set(0.0045 + gap / 2, 0.0215 - 0.1 * gap, 0.009 - 0.1 * gap); },
    walk(t, a) { const s = R.stepping(t, 0.8) * a; L.swing(0.4 * s, -0.4 * s); body.position.y = 0.006 * a * Math.abs(s); body.rotation.y = 0.07 * s; body.rotation.z = 0.035 * s; },
  };
}

export async function redesigned(ctx) {
  const st = ctx.story([{ label: 'Enter', s: 3.2 }, { label: 'Turn', s: 3.6, turn: true }, { label: 'Out', s: 3.4 }, { label: 'Walk', s: 3.6 }], { hold: 1, still: 5.4 });
  const A = await set(ctx);
  if (!A) return null;
  const { S, kit, head, P } = A, { smooth, lerp } = kit;
  const path = R.shots(kit, [
    { at: 0, target: [0, 0.935, -0.02], size: [0.34, 0.36], yaw: 1.28, pitch: 0.52 },
    { at: 3, target: [0, 0.92, -0.02], size: [0.3, 0.3], yaw: 1.45, pitch: 0.42 },
    { at: 6.4, target: [0, 0.895, 0], size: [0.28, 0.29], yaw: 1.5, pitch: 0.06 },
    { at: 10, target: [0, 0.86, 0], size: [0.34, 0.36], yaw: 1.15, pitch: 0.02 },
    { at: 11.6, target: [0, 0.84, 0], size: [0.4, 0.44], yaw: 0.85, pitch: 0.06 },
  ]);
  await S.run((mix, i, box) => {
    const t = st.t, open = i ? smooth(2.2, 4.2, t) * (1 - smooth(8.9, 10.2, t)) : 0, gap = i ? lerp(0.001, GAP.open, open) : 0.001 + (GAP.today - 0.001) * smooth(2, 4, t) * (1 - smooth(9, 10.4, t));
    const s = i ? 0.02 + 0.2 * smooth(0, 2.6, t) + 0.36 * smooth(3.2, 6.2, t) + 0.42 * smooth(6.2, 9, t)
      : 0.02 + 0.2 * smooth(0, 2.6, t) + 0.17 * smooth(3.1, 5.2, t) + 0.19 * smooth(5.2, 8.4, t) + 0.42 * smooth(8.4, 10.2, t);
    const squeeze = i ? 0.15 * smooth(3.4, 5, t) * (1 - smooth(6, 7.4, t)) : smooth(3.4, 4.8, t) * (1 - smooth(8.6, 10, t));
    const a = smooth(10.6, 11.6, t);
    A.open(gap); A.walk(Math.max(0, t - 10.6), a);
    head.visible = t < 10.9;
    A.W.put(head, s, smooth(3.2, i ? 5.6 : 7.6, t));
    head.material.uniforms.uMold.value = squeeze; head.material.uniforms.uPress.value = i ? 0 : squeeze;
    A.strain(i ? 0 : 0.9 * squeeze * (0.8 + 0.2 * Math.sin(t * 5)), RED); A.front(i ? 0.5 * open : 0, TEAL);
    S.look(box, path(t));
    const w = (a0, b0) => smooth(a0, a0 + 0.5, t) * (1 - smooth(b0, b0 + 0.5, t)), y = P.group.position.y;
    R.span(S, kit, box, [-SPINE[0], SPINE[1], SPINE[2]], [SPINE[0], SPINE[1], SPINE[2]], '10.0 cm', w(0.9, 2.7), '#ffd27a', 16);
    const hy = head.position;
    R.span(S, kit, box, [hy.x - HEAD / 2, hy.y, hy.z + 0.02], [hy.x + HEAD / 2, hy.y, hy.z + 0.02], '9.5 cm', w(0.9, 2.7), '#fff', -14);
    if (i) { R.pointer(S, kit, box, JOINT, 'Joint opens', w(3.2, 6.4), 0.16, 0.2); R.pointer(S, kit, box, JOINT, 'Joint closed', w(11.6, 99), 0.16, 0.24); } else {
      R.pointer(S, kit, box, [SPINE[0], SPINE[1], SPINE[2]], 'Tight fit', w(3.6, 6), 0.16, 0.14);
      R.pointer(S, kit, box, [0.03, hy.y, hy.z + 0.03], 'Head squeezed', w(6.3, 8.8), 0.14, 0.2);
    }
    if (i) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}

export async function joint(ctx) {
  const st = ctx.story([{ label: 'Closed', s: 2.6 }, { label: 'Open', s: 4, turn: true }, { label: 'Guinea pig', s: 4 }, { label: 'Standing', s: 4 }], { hold: 1, still: 5.4 });
  const A = await set(ctx);
  if (!A) return null;
  const { S, kit, head } = A, { smooth, lerp } = kit;
  const small = R.pelvis(S.THREE, S, {}), sh = R.newborn(S.THREE, S);
  const path = R.shots(kit, [
    { at: 0, target: [0, 0.91, 0], size: [0.32, 0.3], yaw: 1.2, pitch: 0.12 },
    { at: 2.4, target: [0, 0.875, 0.02], size: [0.15, 0.15], yaw: 1.5, pitch: 0.02 },
    { at: 5, target: [0, 0.89, 0], size: [0.24, 0.24], yaw: 1.57, pitch: 0.1 },
    { at: 7.2, target: [0, 0.91, -0.02], size: [0.32, 0.32], yaw: 1.57, pitch: 0.85 },
    { at: 10, target: [0, 0.91, -0.02], size: [0.32, 0.32], yaw: 1.57, pitch: 0.85 },
    { at: 11.8, target: [0, 0.85, 0], size: [0.36, 0.4], yaw: 1.2, pitch: 0.05 },
  ]);
  // the guinea pig's numbers as a ring that widens round a ball of the right size, both to one scale
  const pig = (box, t, a, g) => {
    if (a <= 0.01) return;
    const u = Math.min(box.w, box.h) / 100, x = box.x + box.w / 2, y = box.h * 0.5, o = smooth(7.6, 9.4, t);
    const can = 11 * u, hd = 20 * u, gap = 23 * u * o;
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(6,8,12,.0)';
    g.restore();
    return { x, y, can, hd, gap, o, u };
  };
  small.group.visible = sh.visible = false; S.scene.add(small.group, sh);
  await S.run((mix, i, box) => {
    const t = st.t, o = smooth(2.8, 5.2, t), shut = smooth(11, 12.4, t);
    // Original: the 3 mm of today, which closes again. Perfect: the guinea pig's 23 mm, still open when standing begins.
    const gap = i ? lerp(0.001, GAP.open, o * (1 - smooth(12.6, 13.8, t))) : lerp(0.001, GAP.today, o * (1 - shut));
    const pigA = smooth(6.8, 7.4, t) * (1 - smooth(10.2, 10.8, t));
    A.open(gap);
    const step = smooth(11, 11.8, t);
    A.walk(Math.max(0, t - 11), i ? step * lerp(0.28, 1, smooth(12.8, 14, t)) : step);
    const hurt = i ? smooth(11, 11.6, t) * (1 - smooth(12.8, 13.8, t)) : 0;
    A.strain(0, RED); A.front(hurt ? 0.95 * hurt * (0.7 + 0.3 * Math.sin(t * 9)) : 0.35 * o * (1 - smooth(7, 8, t)), hurt ? RED : TEAL);
    head.visible = t > 4.4 && t < 7.2 || t > 6.8 && t < 10.9;
    const pass = 0.05 + 0.24 * smooth(4.6, 6.6, t);
    A.W.put(head, pass, 0.3); head.material.uniforms.uMold.value = 0; head.material.uniforms.uPress.value = 0;
    head.visible = false;
    S.look(box, path(t));
    const g = S.over.g, near = smooth(2.9, 3.6, t) * (1 - smooth(6.4, 6.9, t)), e = A.P.hips[1].position;
    const half = gap / 2;
    if (near > 0.01) R.span(S, kit, box, [-half - 0.002, 0.872, 0.032], [half + 0.002, 0.872, 0.032], i ? '23 mm' : '3 mm', near * smooth(4.2, 4.8, t), i ? '#56c7b0' : '#ffd27a', -22);
    // the guinea pig: the same bones, darkened, with its own canal and head drawn to one scale over them
    const p = pig(box, t, pigA, g);
    if (p) {
      g.save(); g.globalAlpha = pigA;
      g.fillStyle = 'rgba(6,8,12,.72)'; g.fillRect(box.x, 0, box.w, box.h);
      const r = p.u * 2.1, cx = p.x, cy = p.y, open = i ? p.o : 0, spread = r * 23 / 2 * open;
      const hy = cy - r * 24 + (i ? smooth(8.6, 10, t) : smooth(8.6, 10, t) * 0.28) * r * 24;
      g.fillStyle = '#d9bda0'; g.beginPath(); g.ellipse(cx, hy + r * 2, r * 10, r * 10, 0, 0, 6.2832); g.fill();
      g.lineWidth = r * 4.2; g.lineCap = 'round';
      for (const sx of [-1, 1]) {
        g.strokeStyle = '#e6dcc6'; g.beginPath(); g.ellipse(cx + sx * spread, cy + r * 8, r * 7.6, r * 11, 0, sx > 0 ? -1.45 : Math.PI - 1.45, sx > 0 ? 1.45 : Math.PI + 1.45); g.stroke();
      }
      g.restore();
      const z = kit.clamp(13 * Math.min(box.w, box.h) / 367, 13, 17), tx = box.x + box.w / 2;
      R.word(g, kit, 'Guinea pig', tx, box.h * 0.14, { size: z + 2, align: 'center', weight: 700, a: pigA });
      R.word(g, kit, 'Head', cx + r * 11.5, hy, { size: z, a: pigA }); R.word(g, kit, '20 mm', cx + r * 11.5, hy + z * 1.3, { size: z, color: '#fff', weight: 700, a: pigA });
      R.word(g, kit, 'Canal', cx - r * 12, cy + r * 8, { size: z, align: 'right', a: pigA * (1 - open) }); R.word(g, kit, '11 mm', cx - r * 12, cy + r * 8 + z * 1.3, { size: z, color: '#fff', align: 'right', weight: 700, a: pigA * (1 - open) });
      R.word(g, kit, '23 mm', cx, cy + r * 23, { size: z, color: '#7fe0cc', align: 'center', weight: 700, a: pigA * open });
    }
    if (i) R.pointer(S, kit, box, JOINT, 'Painful', hurt, 0.16, 0.2, '#ff9c8a');
    R.pointer(S, kit, box, JOINT, 'Firm', i ? smooth(13.7, 14.2, t) : smooth(12, 12.5, t), 0.16, 0.2);
    if (i) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}

// The trade-off: one pelvis, three births. A head at full term, a wider pelvis, a head born earlier.
export async function limit(ctx) {
  const st = ctx.story([{ label: 'Full term', s: 4 }, { label: 'Wider pelvis', s: 4.2, turn: true }, { label: 'Born earlier', s: 4.2 }], { hold: 1.2, still: 2.8 });
  const A = await set(ctx);
  if (!A) return null;
  const { S, kit, head, P, L } = A, { smooth, lerp } = kit;
  await S.run((mix, i, box) => {
    const t = st.t, wide = smooth(4.2, 5.2, t) * (1 - smooth(8.2, 9.2, t)), early = smooth(8.4, 8.5, t);
    const u = t < 4.1 ? t : t < 8.3 ? t - 4.2 : t - 8.4, k = early ? 0.8 : 1;
    const tight = t < 4.1 ? smooth(1.6, 2.4, u) * (1 - smooth(3.6, 4.1, u)) : 0;
    P.group.scale.x = 1 + 0.16 * wide; L.sides.forEach((s, j) => { s.position.x = (j ? 1 : -1) * 0.0945 * (1 + 0.16 * wide); });
    A.open(GAP.today); A.walk(0, 0);
    head.scale.setScalar(k); head.visible = u > 0 && u < 4.15;
    const s = t < 4.1 ? 0.02 + 0.39 * smooth(0, 2.6, u) : 0.02 + 0.98 * smooth(0.9, 3.9, u);
    A.W.put(head, s, smooth(0.8, 2.6, u));
    head.material.uniforms.uMold.value = tight; head.material.uniforms.uPress.value = tight;
    A.strain(tight * 0.9, RED); A.front(0, TEAL);
    S.look(box, { target: [0, 0.905, 0], size: [0.37, 0.4], yaw: lerp(1.3, 1.45, smooth(0, 12, t)), pitch: lerp(0.3, 0.16, smooth(0, 12, t)), shift: [0, 0.03] });
    const g = S.over.g, z = kit.clamp(15 * Math.min(box.w, box.h) / 367, 15, 21), m = box.x + box.w / 2, y = box.h * 0.09;
    const w = (a, b) => smooth(a, a + 0.4, t) * (1 - smooth(b, b + 0.4, t));
    R.word(g, kit, 'Full term', m, y, { size: z, align: 'center', a: w(0.2, 3.8) });
    R.word(g, kit, 'Wider pelvis', m, y, { size: z, align: 'center', a: w(4.4, 8) });
    R.word(g, kit, 'Born earlier', m, y, { size: z, align: 'center', a: w(8.6, 99) });
    if (early) R.pointer(S, kit, box, [0.03, head.position.y, head.position.z], 'Smaller head', w(8.9, 10.6), 0.16, -0.1);
    if (t > 4.1) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}
