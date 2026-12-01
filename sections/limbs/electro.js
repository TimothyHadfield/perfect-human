// Arms and legs: the forearm as an electric organ. The real arm of the body model, raised, with what is
// in the forearm drawn inside it: muscle (Original), or columns of flat cells stacked like coins, as in an
// electric eel (Perfect). One nerve signal comes down the arm. The camera goes in: every cell's
// nerve-side face switches at the same moment, each cell is now a small battery, and their voltages add
// along the stack. Back out: the fingertips rest on the foot of a lamp, and it lights; the muscle only
// twitches. "Fire" sends the discharge again.
// Science and what is simplified: docs/visual-sources.md. Each picture is a function of the story time.

const Q = new URL(import.meta.url).search;
const M = await import('../brain/model.js' + Q);
const P = await import('../brain/tube.js' + Q);
const { text } = await import('../brain/anat.js' + Q);
const K = await import('./kit.js' + Q);
const { CUT, AXIS, GONE, ELBOW } = K;

const BE = 1.9;                                           // the elbow, bent to hold the hand up
const DIR = [0.1837, -0.9603, 0.2088], BASE = [0.2164, 1.0964, -0.0277], LONG = 0.165;   // the forearm's line, from below the elbow
const SEATS = [[0.018, -0.012], [0.019, 0.01], [-0.017, 0]];                             // where the three bellies / stacks lie round the bones
const SWITCH = 3.6, SUM0 = 4, SUM1 = 6.6, FIRE = [7.8, 9.3, 10.6];
const WARM = [1, 0.86, 0.5];

export async function electro(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth } = kit;
  const st = ctx.story([{ label: 'Signal', s: 3.4 }, { label: 'Stack', s: 3.8 }, { label: 'Discharge', s: 4.8, turn: true }], { hold: 1.2, still: 8 });
  ctx.action({ label: 'Fire', onPress: () => { st.go(FIRE[0] - 0.55); st.play(); } });
  const A = await K.arm(ctx, M, { fov: 30, glass: 0.6 });
  if (!A) return null;
  const { S, T } = A;
  const FA = K.frame(T, BASE, DIR, [1, 0, 0]);
  S.scene.add(FA.rig);
  const place = (mesh, [y, z]) => { mesh.position.set(0, y, z); mesh.rotation.z = Math.asin(-0.4 * y / LONG); mesh.rotation.y = Math.asin(0.4 * z / LONG); FA.at.add(mesh); return mesh; };
  const muscles = SEATS.map((p) => place(K.lathe(T, { len: LONG, r0: 0.0125, r1: 0.0075, base: 3.5, cap: 7, color: 0xb9443d, to: 0xeadfca, fiber: 0.75, inner: 0x5a1c1c }), p));
  for (const m of muscles) m.material.uniforms.uMix.value.set(0.78, 0.97);
  const stacks = SEATS.map((p) => place(K.lathe(T, { len: LONG, r0: 0.0122, r1: 0.0064, base: 0.6, cap: 0.6, cells: 30, neck: 0.3, rows: 240, sides: 22, color: 0x8fa3c6, face: 0xffd060, hot: 0xa8f7e4, inner: 0x2a3350 }), p));
  // the nerve: down the upper arm, past the elbow, along the forearm beside the organ
  FA.bend(0);
  const nervePts = [[0.176, 1.37, -0.012], [0.198, 1.26, -0.014], [0.218, 1.16, -0.016], FA.world(0.0, 0.002, -0.022), FA.world(0.05, 0.002, -0.022), FA.world(0.1, 0.002, -0.018), FA.world(0.158, 0.001, -0.012)];
  const tb = P.tube(T, nervePts, { n: 160, m: 10 });
  const nerve = P.pipe(T, tb, { r: 0.0021, color: 0xf2e4a4 });
  nerve.material.uniforms.uElbow.value.set(...ELBOW);
  S.scene.add(nerve);
  // the lamp: its foot under the fingertips, the bulb beyond them
  const LP = K.frame(T, [CUT[0] + AXIS[0] * GONE, CUT[1] + AXIS[1] * GONE, CUT[2] + AXIS[2] * GONE], AXIS, [1, 0, 0]);
  const part = (x, o) => { const m = K.lathe(T, o); m.position.set(x, 0, 0.012); LP.at.add(m); return m; };
  part(0.004, { len: 0.003, r: 0.018, base: 0.2, cap: 0.2, color: 0xb9bdc9, rows: 12 });
  part(0.007, { len: 0.012, r: 0.0045, color: 0x7a7e8a, rows: 8 });
  part(0.019, { len: 0.017, r: 0.0108, cells: 5, neck: 0.84, rows: 60, color: 0xc9b072, face: 0xc9b072, cap: 0.2, base: 0.3 });
  const glass = part(0.034, { len: 0.052, r: 0.0225, base: 2.1, cap: 1, color: 0xdfe8ff, to: 0xdfe8ff, rim: 0xcfe0ff, glass: 0.8, alpha: 0.9, see: true, order: 8 });
  S.scene.add(LP.rig); LP.bend(BE);
  FA.bend(BE);
  const wrist = FA.world(LONG, 0, 0), tip = LP.world(0, 0, 0.004);
  FA.bend(0);
  const lampAt = LP.world(0.064, 0, 0.012), lampHang = [CUT[0] + AXIS[0] * (GONE + 0.064), CUT[1] + AXIS[1] * (GONE + 0.064), CUT[2] + AXIS[2] * (GONE + 0.064)];
  const dots = M.points(T, 260, { depth: false });
  dots.mesh.renderOrder = 9;
  S.scene.add(dots.mesh);

  const mid = FA.world(0.06, 0.008, 0), far = FA.world(0.112, 0.006, 0);
  // a point of the raised arm, as a point of the hanging one (the camera keys follow the elbow)
  const hang = (w) => { const c = Math.cos(BE), s = Math.sin(BE), y = w[1] - ELBOW[1], z = w[2] - ELBOW[2]; return [w[0], ELBOW[1] + y * c - z * s, ELBOW[2] + y * s + z * c]; };
  const WIDE = hang([0.26, 1.27, 0.16]), END = hang([0.27, 1.29, 0.18]);
  const path = K.shots(kit, [
    { at: 0, target: WIDE, size: [0.42, 0.37], yaw: 0.24, pitch: 0.04 },
    { at: 1.1, target: WIDE, size: [0.42, 0.37], yaw: 0.24, pitch: 0.04 },
    { at: 3.3, target: mid, size: [0.085, 0.085], yaw: 0.12, pitch: 0.12 },
    { at: SUM0, target: mid, size: [0.085, 0.085], yaw: 0.12, pitch: 0.12 },
    { at: SUM1 - 0.1, target: far, size: [0.08, 0.08], yaw: 0.06, pitch: 0.12 },
    { at: FIRE[0] - 0.15, target: END, size: [0.4, 0.35], yaw: 0.4, pitch: 0.02 },
  ]);
  const cam = {}, q = [0, 0, 0], a3 = [0, 0, 0], pt = [0, 0], pt2 = [0, 0];
  const bump = (a) => (a < 0 ? 0 : smooth(0, 0.1, a) * (1 - smooth(0.22, 0.8, a)));

  await S.run((mix, i, box) => {
    const t = st.t;
    // which firing is on: the first is drawn out in slow motion, the later ones run at speed
    let on = smooth(SWITCH, SWITCH + 0.14, t) * (1 - smooth(FIRE[0] + 0.05, FIRE[0] + 0.65, t)), sum = clamp((t - SUM0) / (SUM1 - SUM0)), sig = (t - 1.5) / (SWITCH - 1.5);
    let twitch = bump(t - SWITCH) + bump(t - FIRE[0]), flash = 0;
    for (let k = 1; k < FIRE.length; k++) {
      const a = t - (FIRE[k] - 0.5);
      if (a > -0.4) { on = smooth(0, 0.07, a) * (1 - smooth(0.55, 1.15, a)); sum = clamp((a - 0.07) / 0.36); sig = (a + 0.4) / 0.4; twitch += bump(a); }
    }
    for (const f of FIRE) { const a = t - f; if (a > 0) flash = Math.max(flash, smooth(0, 0.05, a) * Math.exp(-a * 1.7)); }
    if (!i) flash = 0;
    const bend = BE + (i ? 0 : 0.05 * twitch);
    A.setBend(bend); FA.bend(bend);
    nerve.material.uniforms.uBend.value = bend;
    for (const m of muscles) { m.visible = !i; const u = m.material.uniforms; u.uLen.value = LONG * (1 - 0.075 * twitch); u.uR0.value = 0.0125 * (1 + 0.1 * twitch); u.uLift.value = 0.25 * twitch; }
    for (const m of stacks) { m.visible = !!i; const u = m.material.uniforms; u.uOn.value = on; u.uSum.value = sum * 1.04; u.uLift.value = 0.5 * flash; }
    // the lamp, and its light on the hand
    const gu = glass.material.uniforms;
    gu.uLift.value = 2.2 * flash; gu.uGlass.value = lerp(0.8, 0.25, Math.min(1, flash * 1.6)); gu.uA.value.set(lerp(0.87, 1, flash), lerp(0.91, 0.9, flash), lerp(1, 0.62, flash)); gu.uB.value.copy(gu.uA.value);
    for (const m of A.all) { const u = m.material.uniforms; u.uSrc.value[0].set(lampHang[0], lampHang[1], lampHang[2], 0.2); u.uGlow.value[0].set(WARM[0], WARM[1] * 0.8, WARM[2] * 0.6, 0.9 * flash); }
    path(t, BE, cam);
    S.look(box, cam);

    dots.begin();
    // the signal on its way down the nerve
    M.dark(nerve.material);
    if (sig > 0 && sig < 1.04) {
      const s = clamp(sig); P.bent(tb.at(s, q), bend, ELBOW, a3);
      M.glow(nerve.material, 0, a3, 0.03, WARM, 1.2);
      dots.put(a3[0], a3[1], a3[2], [1, 0.95, 0.75], 0.0042, 0.8);
    }
    // the twigs from the nerve to every cell: all lit in the same instant
    const twig = i ? smooth(SWITCH - 0.02, SWITCH + 0.1, t) * (1 - smooth(SWITCH + 0.2, SWITCH + 0.7, t)) : bump(t - SWITCH + 0.05);
    if (twig > 0.02) for (let k = 0; k < 30; k++) { FA.world((k + 0.62) / 30 * LONG * 0.96, 0.006, -0.02, a3); dots.put(a3[0], a3[1], a3[2], WARM, 0.0016, 0.8 * twig); }
    // the sum, running up the stack to the hand
    if (i && on > 0.5 && sum > 0 && sum < 1) for (const [y, z] of SEATS) { FA.world(sum * LONG, y * (1 - 0.4 * sum), z * (1 - 0.4 * sum), a3); dots.put(a3[0], a3[1], a3[2], [0.5, 1, 0.9], 0.0024, 0.22); }
    // the discharge leaves the organ through the hand
    if (i) for (const f of FIRE) { const a = (t - f + 0.16) / 0.16; if (a <= 0 || a >= 1) continue; for (let k = 0; k < 4; k++) { const e = clamp(a - 0.05 * k); dots.put(lerp(wrist[0], tip[0], e), lerp(wrist[1], tip[1], e), lerp(wrist[2], tip[2], e), [0.7, 1, 0.93], 0.006 - 0.001 * k, 0.5 - 0.1 * k); } }
    // the filament
    for (let k = 0; k < 7; k++) { LP.world(0.062 + 0.0012 * (k % 2), 0.0016 * (k - 3), 0.012, a3); dots.put(a3[0], a3[1], a3[2], [1, 0.8, 0.45], 0.0016 + 0.012 * flash, 0.3 + 0.7 * Math.min(1, flash * 3)); }
    dots.end(S.camera, S.pxHigh());

    const g = S.over.g, w = box.w, h = box.h, u = Math.min(w, h) / 367, size = clamp(12 * u, 12, 15);
    if (flash > 0.02) {
      S.at(lampAt, box, pt);
      const r = Math.min(w, h) * 0.5, gr = g.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r);
      gr.addColorStop(0, `rgba(255,214,130,${0.42 * flash})`); gr.addColorStop(1, 'rgba(255,214,130,0)');
      g.fillStyle = gr; g.fillRect(box.x, 0, w, h);
    }
    // what is what, while the camera is close
    const near = smooth(2.6, 3.3, t) * (1 - smooth(SUM1 + 0.1, SUM1 + 0.7, t));
    if (near > 0.02) {
      const tag = (name, at, dx, dy) => {
        FA.world(at[0], at[1], at[2], a3); S.at(a3, box, pt);
        const lx = clamp(pt[0] + dx * w, box.x + 12, box.x + w - 96), ly = clamp(pt[1] + dy * h, 58, h - 76);
        g.strokeStyle = `rgba(255,255,255,${0.55 * near})`; g.lineWidth = 1; g.beginPath(); g.moveTo(pt[0], pt[1]); g.lineTo(lx + 4, ly + (dy < 0 ? 8 : -8)); g.stroke();
        g.fillStyle = `rgba(255,255,255,${near})`; g.beginPath(); g.arc(pt[0], pt[1], 2.2, 0, 6.2832); g.fill();
        text(g, kit, name, lx, ly, { size, color: `rgba(226,232,244,${near})`, weight: 600 });
      };
      tag('Nerve', [0.075, 0.002, -0.022], -0.2, 0.2);
      tag(i ? 'Electrocytes' : 'Muscle', [0.05, 0.03, -0.012], -0.16, -0.22);
    }
    // the voltage from one end of the organ to the other: one cell's worth in muscle, every cell's added in the stack
    const x0 = box.x + Math.max(16, w * 0.08), bw = w - 2 * Math.max(16, w * 0.08), by = h - (h > w * 1.1 ? 40 : 46) * Math.max(1, u * 0.8), level = i ? on * sum : 0.033 * Math.min(1, twitch * 1.4);
    text(g, kit, 'Voltage', x0, by - 14 * Math.max(1, u * 0.8), { size, color: '#c9d1e0' });
    g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.roundRect(x0, by - 3 * u, bw, 6 * u, 3 * u); g.fill();
    if (level > 0.002) { g.fillStyle = i ? ctx.accent : '#f6d868'; g.beginPath(); g.roundRect(x0, by - 3 * u, Math.max(6 * u, bw * level), 6 * u, 3 * u); g.fill(); }
  }, { stillAt: 0 });
  return null;
}
