// Brain: one nerve fibre in 3D. The fibre inside the real arm, from the shoulder to the hand (myelin),
// and the membrane of a fibre that is made thinner and thinner (ion channel noise).
// How each mechanism runs is from the sources in docs/visual-sources.md; the wording is Tim's.
// Each picture is a function of the story time alone (docs/story-plan.md).

const Q = new URL(import.meta.url).search;
const A = await import('./anat.js' + Q);
const M = await import('./model.js' + Q);
const P = await import('./tube.js' + Q);
const { text } = A;

const mixv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/* ================= shrimp-style myelin =================
   The same fibre in both bodies, drawn many times its real width so it can be seen: from the shoulder,
   down the real arm, to the hand, which is held out over a candle. Original: ordinary myelin, wrapped
   tight in layers, with a gap every short stretch, so the signal makes many short jumps. Perfect: the
   shrimp's kind, a thin axon in a wide fluid-filled space inside one sleeve with a few windows, so it
   makes a few long jumps. The candle lights, the order to pull away is sent at the same moment in both,
   and the hand moves when it gets there. The crossing times (5.4 s and 1.5 s) are drawing values. */
const ELBOW = [0.21, 1.13, -0.035], REST = 1.35;      // the elbow, and how far it is bent while the hand is held out
// The left arm's centre line in the model (measured from its bones) and how far the skin is from it:
// shoulder, elbow, wrist, fingertips.
const LIMB = [[0.165, 1.41, -0.022, 0.074], [0.21, 1.13, -0.035, 0.058], [0.254, 0.9, 0.015, 0.054], [0.28, 0.71, 0.085, 0.09]];
const onArm = (x, y, z) => {
  for (let k = 0; k < 3; k++) {
    const a = LIMB[k], b = LIMB[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
    if (x > a[0] + dx * t - 0.062 && Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) < a[3] + (b[3] - a[3]) * t + 0.02) return true;
  }
  return false;
};
const LEFT = (x) => x > 0;
// The fibre's way: under the skin, round the outside of the elbow (as the arm bends there), to the palm.
const FIBRE = [[0.158, 1.4, -0.005], [0.2, 1.335, 0], [0.226, 1.26, -0.006], [0.243, 1.19, -0.018], [0.25, 1.13, -0.032], [0.25, 1.085, -0.018], [0.246, 1.03, 0.004], [0.248, 0.97, 0.022], [0.256, 0.91, 0.04], [0.266, 0.85, 0.052], [0.272, 0.8, 0.06]];
const RAD = 0.0055, SENT = 3.3, CROSS = [5.4, 1.5], HOPS = [18, 5], FOV = 34;
const SIDE = [0.8, 0.25, 0.55].map((v) => v / Math.hypot(0.8, 0.25, 0.55));   // the fibre is cut open on this side, and seen from it
const WICK = [0.27, 1.032, 0.31];                     // the candle's wick, under the held-out hand
const PALM = [0.27, 0.789, 0.023], HAND = [0.266, 0.81, 0.05];   // the skin over the flame, and the middle of the hand (where they are in the hanging arm)
const WARM = [1, 0.92, 0.66];

export async function myelin(ctx) {
  const kit = ctx.kit, { clamp, smooth } = kit;
  const st = A.story(ctx, [{ label: 'Thin fiber', s: 3 }, { label: 'Race', s: 4.4, turn: true }, { label: 'Muscle', s: 4.2 }], { hold: 1.4, still: 6.4 });
  ctx.action({ label: 'Fire', onPress: () => { st.go(SENT - 0.3); st.play(); } });
  const S = await M.stage(ctx, ['skin.skin', 'limbs.arm', 'limbs.hand'], { fov: FOV, cut: { 'skin.skin': onArm, 'limbs.arm': LEFT, 'limbs.hand': LEFT } });
  if (!S) return null;
  const T3 = S.THREE;
  const bone = () => M.lit(T3, { color: 0xe6dcc6, rim: 0xe8dcc0, see: true });
  const bones = [S.add('limbs.arm', bone(), LEFT), S.add('limbs.hand', bone(), LEFT)];
  const skin = S.add('skin.skin', M.lit(T3, { color: 0xc99f88, rim: 0x9dbcf0, see: true }), onArm);
  skin.renderOrder = 6;
  { const u = skin.material.uniforms; u.uGlass.value = 0.9; u.uAlpha.value = 0.95; u.uPow.value = 2; u.uLimbOn.value = 1; LIMB.forEach((p, k) => u.uLimb.value[k].set(p[0], p[1], p[2], p[3])); }
  for (const b of bones) { const u = b.material.uniforms; u.uGlass.value = 0.36; u.uAlpha.value = 0.86; }
  const fb = P.tube(T3, FIBRE, { n: 520, m: 12 });
  const layer = (o) => { const m = P.pipe(T3, fb, o); m.material.uniforms.uCutDir.value.set(SIDE[0], SIDE[1], SIDE[2]); S.scene.add(m); return m; };
  const wrap = (share, color, open) => layer({ r: RAD * share, color, inner: 0x7d7258, cut: Math.cos(open), hops: HOPS[0], gap: 0.0018, round: RAD * 0.9 * share, neck: 0.3 / share });
  // Original: four layers of the sheath, each cut back a little further, on an axon; a gap between beads
  const orig = [wrap(1, 0xebe2c8, 1.08), wrap(0.84, 0xd3c59e, 0.87), wrap(0.68, 0xefe6cc, 0.66), wrap(0.52, 0xc9b88e, 0.45), layer({ r: RAD * 0.34, color: 0xe59aa6 })];
  // Perfect: one sleeve with a window now and then, a wide space of fluid, a thin axon
  const perf = [layer({ r: RAD, color: 0xebe2c8, inner: 0x263a66, cut: Math.cos(1.08), hops: HOPS[1], gap: 0.0034, hole: true }), layer({ r: RAD * 0.2, color: 0xe59aa6 }), layer({ r: RAD * 0.88, color: 0x5f93e6, alpha: 0.3, order: 4 })];
  const axon = [orig[4], perf[1]];
  S.scene.add(P.pipe(T3, P.tube(T3, [[WICK[0], 0.6, WICK[2]], [WICK[0], WICK[1] - 0.004, WICK[2]]], { n: 1, m: 18 }), { r: 0.013, color: 0xe8e0cc }));
  const moving = [...bones, skin, ...orig, ...perf];
  for (const m of moving) m.material.uniforms.uElbow.value.set(ELBOW[0], ELBOW[1], ELBOW[2]);
  const dots = M.points(T3, 140, { depth: false });
  S.scene.add(dots.mesh);

  const cam = S.camera, tanF = Math.tan(FOV * Math.PI / 360), q = [0, 0, 0], a3 = [0, 0, 0], b3 = [0, 0, 0], pt = [0, 0];
  // A camera that looks at `tg` from `yaw` round and `pitch` up, far enough for a box of `size` metres.
  const orbit = (tg, size, yaw, pitch, aspect) => {
    const d = 1.04 * Math.max(size[1] / 2 / tanF, size[0] / 2 / (tanF * aspect));
    return [[tg[0] + d * Math.cos(yaw) * Math.cos(pitch), tg[1] + d * Math.sin(pitch), tg[2] + d * Math.sin(yaw) * Math.cos(pitch)], tg];
  };
  const blend = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : [mixv(a[0], b[0], k), mixv(a[1], b[1], k)]);

  await S.run((mix, i, box) => {
    const T = st.t, since = T - SENT, sk = clamp(since / CROSS[i]), arrived = since - CROSS[i], arrive = SENT + CROSS[i];
    const n = HOPS[i], pos = sk * n, node = Math.floor(pos), s = Math.min(1, (node + smooth(0.55, 1, pos - node)) / n);
    const bend = REST + (arrived < 0 ? 0 : 0.5 * smooth(0, 0.16, arrived) * (1 - 0.2 * smooth(0.5, 2.2, arrived)));   // the flinch: fast away, then held
    const onArmAt = (x, out) => P.bent(fb.at(x, out), bend, ELBOW, out);
    for (const m of moving) m.material.uniforms.uBend.value = bend;
    for (const m of orig) m.visible = !i;
    for (const m of perf) m.visible = !!i;
    const live = since >= 0 && arrived < 0.4;
    fb.at(s, q);
    M.glow(axon[i].material, 0, P.bent(q, bend, ELBOW, b3), 0.03, WARM, live ? 1.1 : 0);
    // the hand over the flame: the longer it stays, the more it burns
    const on = smooth(2.7, 3, T), burn = on * clamp((T - 3) / CROSS[0] + 0.12) * (1 - smooth(0.15, 1.5, arrived));
    M.glow(skin.material, 0, PALM, 0.09, [1, 0.24, 0.1], 9 * burn);
    M.glow(bones[1].material, 0, PALM, 0.09, [1, 0.24, 0.1], 1.5 * burn);

    // the camera: the whole arm, into the fibre, back out for the flame, along the fibre beside the signal, the hand
    const aspect = box.w / box.h, into = st.span(0.5, 2) - st.span(2.3, 3), ride = st.span(SENT - 0.15, SENT + 0.6), toHand = smooth(arrive - 0.75, arrive - 0.15, T), out = smooth(arrive + 1.2, arrive + 2.6, T);
    const sc = i ? 0.2 : 3 / 18;
    let c = orbit([0.235, 1.18, 0.16], [0.56, 0.52], 0.32, 0.14, aspect);
    c = blend(c, orbit(fb.at(sc, a3).slice(), [0.036, 0.048], 0.5, 0.25, aspect), into);
    fb.at(clamp(sk - 0.1), a3); for (let k = 0; k < 3; k++) a3[k] += SIDE[k] * 0.085;
    P.bent(a3, bend, ELBOW, a3); onArmAt(clamp(sk + 0.035), b3);
    c = blend(c, [a3.slice(), b3.slice()], ride);
    P.bent(HAND, REST + (bend - REST) * 0.6, ELBOW, b3); b3[1] -= 0.012;         // the hand and the flame; it follows the hand part of the way up
    c = blend(c, orbit(b3.slice(), [0.32, 0.3], 0.4, 0.14, aspect), toHand);
    c = blend(c, orbit([0.235, 1.22, 0.15], [0.6, 0.6], 0.36, 0.14, aspect), out);
    const tilt = ride * (1 - toHand);                                  // looking along the fibre, "up" leans forward so the view never rolls over
    cam.aspect = aspect; cam.position.set(c[0][0], c[0][1], c[0][2]); cam.up.set(0, 1 - 0.4 * tilt, 0.8 * tilt).normalize(); cam.lookAt(c[1][0], c[1][1], c[1][2]);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();

    dots.begin();
    // every gap (or window) of the fibre: lit as the signal reaches it
    for (let j = 0; j <= n; j++) {
      const x = j / n, a = since >= 0 && s >= x - 1e-4 && arrived < 0.4 ? Math.max(0, 1 - (s - x) / (1.5 / n)) : 0;
      onArmAt(x, a3);
      dots.put(a3[0], a3[1], a3[2], WARM, RAD * (0.3 + 0.75 * a), 0.12 + 0.5 * a);
    }
    if (since >= 0 && arrived < 0) { P.bent(q, bend, ELBOW, a3); dots.put(a3[0], a3[1], a3[2], [1, 0.97, 0.82], RAD * 0.7, 0.7); }
    // the flame under the hand
    if (on > 0) {
      for (let k = 0; k < 22; k++) {
        const hgt = k / 21, fl = 0.85 + 0.15 * Math.sin(T * 19 + k * 1.7);
        dots.put(WICK[0] + 0.004 * (1 - hgt) * Math.sin(T * 13 + k * 2.3), WICK[1] + 0.004 + 0.056 * hgt * on * fl, WICK[2] + 0.004 * (1 - hgt) * Math.cos(T * 11 + k * 1.9), mixv([1, 0.92, 0.55], [1, 0.46, 0.1], hgt), 0.0095 * (1 - 0.78 * hgt) * on, 0.5);
      }
    }
    dots.end(cam, S.pxHigh());

    const g = S.over.g, big = box.w > 520, u = Math.min(box.w, box.h) / 367;
    // what is what, while the camera is close
    if (into > 0.3) {
      const a = smooth(0.3, 0.8, into), size = big ? 14 : 12, e = cam.matrixWorld.elements;
      const point = (name, sAt, off, dy) => {
        fb.at(sAt, a3);
        S.at([a3[0] + e[0] * RAD * off, a3[1] + e[1] * RAD * off, a3[2] + e[2] * RAD * off], box, pt);
        const lx = box.x + box.w * 0.74, ly = pt[1] + dy;
        g.strokeStyle = `rgba(255,255,255,${0.6 * a})`; g.lineWidth = 1; g.beginPath(); g.moveTo(pt[0], pt[1]); g.lineTo(lx - 6, ly); g.stroke();
        g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(pt[0], pt[1], 2, 0, 6.2832); g.fill();
        text(g, kit, name, lx, ly, { size, color: `rgba(222,228,240,${a})`, weight: 600 });
      };
      point('Axon', sc, 0, -8); point('Myelin', sc - 0.5 / HOPS[0], 0.82, -22);
    }
    // the time it took: the bar grows from the moment the order is sent until the hand moves
    const x0 = box.x + Math.max(16, box.w * 0.08), bw = box.w - 2 * Math.max(16, box.w * 0.08), by = box.h - (box.h > box.w * 1.1 ? 34 : 22) * u, span = CROSS[0] + 0.4;
    g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.roundRect(x0, by - 3 * u, bw, 6 * u, 3 * u); g.fill();
    if (since > 0) {
      const x = x0 + bw * Math.min(since, CROSS[i]) / span;
      g.fillStyle = i ? ctx.accent : '#f6d868'; g.beginPath(); g.roundRect(x0, by - 3 * u, Math.max(6 * u, x - x0), 6 * u, 3 * u); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, by, 5 * u, 0, 6.2832); g.fill();
    }
  }, { stillAt: 0 });
  return null;
}

/* ================= ion channel noise =================
   A length of one fibre's membrane, opened along the top so the inside shows. The channels are rings set
   through the membrane, each with a plug; one opens by chance now and then and ions pour through. The
   fibre is made thinner through the story while the camera goes in, so the channels (which stay the
   same size) grow against it. In a thick fibre one chance opening changes nothing. Below about 0.1
   micrometres one is enough to start a spike that nobody sent, running both ways from the channel. */
const SIGNAL = '86,199,176', NOISE = '255,110,90';
const SIG3 = [0.34, 0.78, 0.69], NOISE3 = [1, 0.43, 0.35];

export async function noise(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth } = kit;
  const MARK = 0.76;                                                  // where ~0.1 µm sits on the way from thick to thin
  const st = A.story(ctx, [{ label: 'Thick fiber', s: 3.4 }, { label: 'Thinner', s: 4 }, { label: 'Fires alone', s: 5.2, turn: true }], { hold: 1.4, still: 10.6 });
  ctx.legend([{ color: `rgb(${SIGNAL})`, label: 'Signal' }, { color: `rgb(${NOISE})`, label: 'Noise' }]);
  const r = kit.rng(13), N = 40, STEP = 0.37, PERIOD = 1.48, CROSS = 0.75, WINDOW = 5, LAG = 0.12, HALF = 1.7, NCH = 110;
  const thinAt = (T) => lerp(0.04, 1, smooth(3, 8.8, T)), Pn = (T) => smooth(MARK - 0.04, MARK + 0.1, thinAt(T));
  // the fibre's radius and a channel's radius in the picture, and how many of the channels are left
  const RV = (th) => lerp(0.34, 0.1, Math.pow(th, 0.7)), CV = (th) => lerp(0.013, 0.05, Math.pow(th, 1.2)), CV0 = CV(0.04), LEFT = (th) => lerp(1, 0.3, th);
  // channels on the part of the outside that faces us, and on the far wall seen through the opening
  const chans = Array.from({ length: NCH }, (_, k) => { const inner = k % 2; return { x: (r() * 2 - 1) * 1.8, phi: inner ? lerp(5.25, 6.05, r()) : lerp(1.3, 2.5, r()), u: r(), inner, last: -9 }; });
  Object.assign(chans[0], { x: 0.1, phi: 1.9, u: 0.05 });           // the one the words point at
  // the channels still there in the thin fibre stand clear of each other (one too close leaves on the way)
  const ZF = CV(1) / CV0, kept = [];
  for (const c of chans) { if (c.u > 0.4) continue; if (kept.some((o) => Math.abs(o.x - c.x) * ZF < 0.15)) c.u += 0.45; else kept.push(c); }
  // chance openings of single channels, all the time; in a thin enough fibre one of them is a spike
  const EV = [];
  for (let k = 0; k < N; k++) {
    const t = k * STEP + r() * 0.2, u = r(), th = thinAt(t), z = CV(th) / CV0;
    const free = chans.filter((c) => c.u < LEFT(th) - 0.06 && Math.abs(c.x * z) < 1.2 && t - c.last > 0.7);
    if (!free.length) continue;
    const c = free[(r() * free.length) | 0];
    c.last = t;
    EV.push({ t, u, c, x: c.x * z });
  }
  const amb = Array.from({ length: 70 }, () => [(r() * 2 - 1) * 1.6, lerp(0.5, 2.9, r()), r(), r()]);

  const S = await M.stage(ctx, [], { fov: 30 });
  if (!S) return null;
  const T3 = S.THREE, CUT = 0.5, OPEN = 0.68;
  const tb = P.tube(T3, [[-3.4, 0, 0], [3.4, 0, 0]], { n: 40, m: 44 });
  const wall = [P.pipe(T3, tb, { color: 0x7480d8, inner: 0x6258a8, cut: Math.cos(OPEN), lift: 0.1 }), P.pipe(T3, tb, { color: 0x6258a8, inner: 0xb0a0f0, cut: Math.cos(OPEN), lift: 0.16 })];
  for (const m of wall) { m.material.uniforms.uCutDir.value.set(0, Math.cos(CUT), Math.sin(CUT)); S.scene.add(m); }
  const lips = [CUT - OPEN, CUT + OPEN].map((phi) => { const m = new T3.Mesh(new T3.PlaneGeometry(6.8, 1), new T3.MeshBasicMaterial({ color: 0xaab4f0, side: T3.DoubleSide })); m.matrixAutoUpdate = false; S.scene.add(m); return { m, phi }; });
  const ring = new T3.InstancedMesh(new T3.TorusGeometry(1, 0.32, 8, 22), new T3.MeshStandardMaterial({ roughness: 0.45, metalness: 0 }), NCH);
  const plug = new T3.InstancedMesh(new T3.CylinderGeometry(0.74, 0.74, 1, 14), new T3.MeshStandardMaterial({ roughness: 0.6, metalness: 0, color: 0x1b2150 }), NCH);
  ring.frustumCulled = plug.frustumCulled = false;
  const sun = new T3.DirectionalLight(0xffffff, 2);
  sun.position.set(-0.5, 1, 1.3);
  S.scene.add(ring, plug, sun, new T3.HemisphereLight(0xd6dcff, 0x20264a, 1.6));
  const dots = M.points(T3, 260, { depth: false });
  S.scene.add(dots.mesh);
  const m4 = new T3.Matrix4(), tint = new T3.Color(), pt = [0, 0], pt2 = [0, 0];

  await S.run((mix, i, box) => {
    const T = st.t, thin = thinAt(T), p = Pn(T), R = RV(thin), cv = CV(thin), z = cv / CV0, thick = cv * 0.9, mid = R - thick / 2;
    wall[0].material.uniforms.uR.value = R; wall[1].material.uniforms.uR.value = R - thick;
    for (const l of lips) { const cy = Math.cos(l.phi), sy = Math.sin(l.phi); l.m.matrix.set(1, 0, 0, 0, 0, cy * thick, -sy, cy * mid, 0, sy * thick, cy, sy * mid, 0, 0, 0, 1); l.m.matrixWorldNeedsUpdate = true; }
    S.look(box, { yaw: 1.47 + 0.07 * st.span(0, 12.6), pitch: 0.42, target: [0, 0, 0], size: [0.8, lerp(1.7, 1.08, smooth(3, 8.8, T))], shift: [0, -0.23], margin: 1 });

    dots.begin();
    // the spikes on the fibre: the real ones cross from the left; the false ones start at a channel and run both ways
    M.dark(wall[0].material); M.dark(wall[1].material);
    let src = 0;
    const front = (x, rgb) => {
      if (Math.abs(x) > HALF + 0.6 || src > 7) return;
      M.glow(wall[0].material, src, [x, 0, 0], R + 0.46, rgb, 0.55); M.glow(wall[1].material, src++, [x, 0, 0], R + 0.46, rgb, 0.4);
      dots.put(x, 0, 0, rgb, (R * 1.5 + 0.12) / 5.2 * 2.2, 0.22);
    };
    const k0 = T % PERIOD;
    if (k0 < CROSS) front((k0 / CROSS * 2 - 1) * HALF, SIG3);
    const open = new Set();
    for (const e of EV) {
      const a = T - e.t;
      if (a < 0 || a > CROSS + LAG) continue;
      if (a < 0.3) open.add(e.c);
      const cy = Math.cos(e.c.phi), sy = Math.sin(e.c.phi), x = e.c.x * z;
      if (a < 0.34) {                                                 // the chance opening: a flash, and ions pouring through
        dots.put(x, cy * mid, sy * mid, [1, 0.94, 0.69], cv * 0.9, 1 - a / 0.34);
        for (let j = 0; j < 8; j++) { const f = a / 0.3 * 1.5 - j * 0.09; if (f > 0 && f < 1) { const rr = mid + cv * 5 * (0.45 - f); dots.put(x + cv * 0.25 * Math.sin(j * 2.4), cy * rr, sy * rr, [1, 0.9, 0.6], cv * 0.2, 0.95); } }
      }
      if (e.u < Pn(e.t) && a >= LAG) { const d = (a - LAG) / CROSS * 2 * HALF; front(e.x + d, NOISE3); front(e.x - d, NOISE3); }
    }
    // the channels: a ring through the membrane, and its plug while it is shut
    chans.forEach((c, k) => {
      const here = clamp((LEFT(thin) - c.u) / 0.05), x = c.x * z, cy = Math.cos(c.phi), sy = Math.sin(c.phi), cs = Math.abs(x) < HALF + 0.8 ? cv * here : 0, dz = thick * 1.25, on = open.has(c);
      const at = c.inner ? R - thick : R;                             // the ring stands a little proud of the membrane, on the side we see
      m4.set(cs, 0, 0, x, 0, sy * cs, cy * dz, cy * at, 0, -cy * cs, sy * dz, sy * at, 0, 0, 0, 1);
      ring.setMatrixAt(k, m4);
      ring.setColorAt(k, on ? tint.setRGB(1, 0.86, 0.42) : tint.setRGB(0.66, 0.71, 0.98));
      const ps = on ? 0 : cs, dy = thick * 1.2;
      m4.set(ps, 0, 0, x, 0, cy * dy, -sy * ps, cy * mid, 0, sy * dy, cy * ps, sy * mid, 0, 0, 0, 1);
      plug.setMatrixAt(k, m4);
    });
    ring.instanceMatrix.needsUpdate = plug.instanceMatrix.needsUpdate = true; ring.instanceColor.needsUpdate = true;
    // ions in the fluid outside: they spread as the camera goes in
    for (const [x0, phi, d, ph] of amb) {
      const a = phi + 0.12 * Math.sin(T * 0.7 + ph * 9), rr = R + 0.06 + d * 0.5 * z, x = x0 * z + 0.05 * Math.sin(T * 0.5 + ph * 20);
      if (Math.abs(x) < HALF + 0.4 && rr < 1.3) dots.put(x, Math.cos(a) * rr, Math.sin(a) * rr, [0.56, 0.72, 1], cv * 0.17, 0.4);
    }
    dots.end(S.camera, S.pxHigh());

    const g = S.over.g, w = box.w, h = box.h, u = Math.min(w, h) / 367, size = clamp(12 * u, 11.5, 15);
    const lab = chans[0], lx0 = lab.x * z;
    S.at([lx0, Math.cos(lab.phi) * R, Math.sin(lab.phi) * R], box, pt);
    S.at([lx0, -R, 0], box, pt2);
    const ly = Math.min(h * 0.5, pt2[1] + size * 1.9), lx = clamp(pt[0] + w * 0.05, 70, w - 70);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(pt[0], pt[1] + 3); g.lineTo(lx, ly - size * 0.75); g.stroke();
    text(g, kit, 'Ion channels', lx, ly, { size, align: 'center', color: '#c9d1e0' });
    if (p > 0.02) {                                                   // how thin it is by now
      const a = smooth(0.02, 0.5, p);
      const bx = 0.62 * (lerp(1.7, 1.08, smooth(3, 8.8, T)) + 0.17) * w / h / 2;   // well inside the picture at any width
      S.at([bx, R, 0], box, pt); S.at([bx, -R, 0], box, pt2);
      const x = pt[0], top = Math.min(pt[1], pt2[1]), low = Math.max(pt[1], pt2[1]);
      g.strokeStyle = `rgba(255,150,130,${a})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 6, top); g.lineTo(x + 6, top); g.moveTo(x - 6, low); g.lineTo(x + 6, low); g.moveTo(x, top - 15 * u); g.lineTo(x, top); g.moveTo(x, low); g.lineTo(x, low + 15 * u); g.stroke();
      text(g, kit, '~0.1 µm', x, top - 24 * u, { size, align: 'center', color: `rgba(255,170,150,${a})`, weight: 600 });
    }

    // what was sent, and what arrives at the far end
    const x0 = Math.max(74 * u, size * 5.4), x1 = w - 16, rows = [h * 0.69, h * 0.92], amp = h * 0.14;
    const X = (a) => x1 - (a / WINDOW) * (x1 - x0);
    ['Sent', 'Arrives'].forEach((name, row) => {
      const y = rows[row];
      text(g, kit, name, 14, y - amp * 0.45, { size, color: '#c9d1e0' });
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.beginPath();
      for (let x = x0; x <= x1; x += 3) { const j = row ? Math.sin(x * 0.9 + T * 7) * Math.sin(x * 0.37 - T * 3) * amp * 0.08 * p : 0; if (x === x0) g.moveTo(x, y + j); else g.lineTo(x, y + j); }
      g.stroke();
      const spike = (a, rgb) => {
        if (a < 0 || a > WINDOW) return;
        const x = X(a), half = Math.max(3.5, w * 0.006);
        g.strokeStyle = `rgb(${rgb})`; g.lineWidth = w > 700 ? 2.6 : 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x - half, y); g.lineTo(x, y - amp); g.lineTo(x + half, y); g.stroke();
      };
      for (let m = 0; m * PERIOD <= T; m++) spike(T - m * PERIOD - (row ? CROSS : 0), SIGNAL);
      if (row) for (const e of EV) if (e.u < Pn(e.t)) spike(T - e.t - LAG - (HALF - e.x) / (2 * HALF) * CROSS, NOISE);
    });
  }, { stillAt: 0 });
  return null;
}
