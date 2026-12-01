// Arms and legs: the lost fingertip. The real hand of the body model loses the end of its index finger;
// the camera goes in to the wound; a clot; then a scar closes it for good (Original), or skin covers it,
// a bud of unspecialized cells forms and the missing part grows back in order: cartilage that turns to
// bone, tendon, skin, nail (Perfect). Back out: the hand reaches for a pane of glass and the finger
// touches it, or the stump stops short. The same wound also carries the trade-off screen (risk): the
// freely dividing cells of the bud, and one of them that does not stop.
// Science and what is simplified: docs/visual-sources.md. Each picture is a function of the story time.

const Q = new URL(import.meta.url).search;
const M = await import('../brain/model.js' + Q);
const { text } = await import('../brain/anat.js' + Q);
const K = await import('./kit.js' + Q);
const { CUT, AXIS, GONE, FINGER } = K;

const B0 = 0.12, B1 = 1.0;                       // the elbow: hanging, and raised to the glass
const SIDE = [0.965, 0.178, -0.195];             // from the finger toward the thumb side, where the camera stands
const hexv = (c) => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const BLOOD = hexv(0x8a1620), SCAR = hexv(0xdcb9ad), ROGUE = hexv(0xb04ad0);
const WOUND = `
precision highp float; uniform float uBlood, uAlpha; varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 q = (vUv - 0.5) * 2.0; float r = length(q); if (r > 1.0) discard;
  vec3 c = mix(vec3(0.95, 0.8, 0.48) * (0.82 + 0.3 * n2(q * 9.0)), vec3(0.87, 0.62, 0.53), smoothstep(0.8, 0.9, r));
  c = mix(c, vec3(0.96, 0.94, 0.88), smoothstep(0.17, 0.12, length((q - vec2(0.0, 0.56)) * vec2(0.8, 1.3))));
  c = mix(c, vec3(0.96, 0.94, 0.88), smoothstep(0.15, 0.1, length((q - vec2(0.0, -0.55)) * vec2(0.5, 1.9))));
  c = mix(c, vec3(0.93, 0.89, 0.78), smoothstep(0.44, 0.4, r));
  c = mix(c, vec3(0.62, 0.2, 0.18) * (0.8 + 0.4 * n2(q * 22.0)), smoothstep(0.24, 0.2, r));
  c = mix(c, vec3(0.56, 0.05, 0.07), uBlood * (0.5 + 0.4 * n2(q * 6.0 + 3.0)));
  gl_FragColor = vec4(c * (0.72 + 0.2 * q.y), uAlpha);
}`;
const PANE = `
precision highp float; uniform float uT; uniform vec3 uCol; uniform vec2 uHit; varying vec2 vUv;
void main() {
  vec2 q = (vUv - 0.5) * 2.0; float r = length(q); if (r > 1.0) discard;
  float edge = smoothstep(0.9, 0.985, r), d = length(q - uHit), a = 0.1 + 0.4 * edge;
  vec3 c = vec3(0.62, 0.72, 0.95);
  if (uT > 0.0) {
    float w = 0.0;
    for (int k = 0; k < 3; k++) { float rr = (uT - float(k) * 0.34) * 0.95; if (rr > 0.0) w += smoothstep(0.1, 0.0, abs(d - rr)) * exp(-rr * 1.5); }
    float core = exp(-d * d * 26.0) * min(1.0, uT * 7.0);
    c = mix(c, uCol * 1.5, min(1.0, w + core)); a += 0.85 * w + 0.7 * core;
  }
  gl_FragColor = vec4(c, min(1.0, a));
}`;
const FLAT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// The stage both screens share: the arm, the cut, the wound's face, the clot, the bud and what grows in it.
async function wound(ctx) {
  const A = await K.arm(ctx, M, { fov: 30 });
  if (!A) return null;
  const { S, T } = A, kit = ctx.kit, { clamp, lerp, smooth } = kit;
  const v3 = (a) => new T.Vector3(a[0], a[1], a[2]);
  // the piece that is lost: the same skin and bone, only beyond the cut
  const lost = [S.add('skin.skin', K.tissue(T, { color: 0xd3a48c, rim: 0xb9c6ee, glass: 0.62, alpha: 0.95, pow: 1.7 }), K.onArm), S.add('limbs.hand', K.tissue(T, { color: 0xe6dcc6, rim: 0xe8dcc0, glass: 0.18, alpha: 0.96 }), K.LEFT)];
  lost[0].renderOrder = 6;
  for (const m of lost) m.material.uniforms.uClip.value = -1;
  const F = K.frame(T, CUT, AXIS, SIDE);
  S.scene.add(F.rig);
  const face = new T.Mesh(new T.CircleGeometry(FINGER * 0.99, 40), new T.ShaderMaterial({ vertexShader: FLAT, fragmentShader: WOUND, transparent: true, side: T.DoubleSide, uniforms: { uBlood: { value: 0 }, uAlpha: { value: 1 } } }));
  face.rotation.y = Math.PI / 2; face.renderOrder = 1;
  const clot = K.lathe(T, { r: FINGER * 0.93, cap: 1, color: 0x6e141a, grain: 1, len: 0.001, rows: 30 });
  const bud = K.lathe(T, { r0: FINGER * 1.02, r1: FINGER * 0.86, cap: 1, color: 0xd3a48c, to: 0xf3a6b4, alpha: 0.5, glass: 0.3, pow: 1.7, rim: 0xb9c6ee, inner: 0xc98c96, see: true, order: 7 });
  const bone1 = K.lathe(T, { r0: 0.0036, r1: 0.0037, cap: 0.8, waist: 0.14, color: 0xe9dfc8, to: 0xbcd6e8, grain: 0.12, inner: 0x8a3030 });
  const bone2 = K.lathe(T, { r0: 0.0037, r1: 0.0029, base: 0.8, cap: 0.9, waist: 0.3, color: 0xe9dfc8, to: 0xbcd6e8, grain: 0.12, inner: 0x8a3030 });
  bone2.position.x = 0.0131;
  const tendon = K.lathe(T, { r0: 0.0021, r1: 0.0016, flat: 0.34, cap: 2, color: 0xe6dcc0, fiber: 0.35 });
  tendon.position.y = 0.0039;
  const nail = K.lathe(T, { r0: 0.0074, r1: 0.0071, cap: 0.3, color: 0xf8e6e0, inner: 0xf0d6ce, arc: Math.cos(0.95), lift: 0.5, order: 8 });
  nail.position.x = 0.0195;
  const lump = K.lathe(T, { r: 0.004, cap: 1, base: 1, cells: 3, neck: 0.8, face: 0xb060d0, color: 0xb060d0, rim: 0xdcb0f2, inner: 0x6a2c86, glass: 0.3, pow: 1.7, alpha: 0.55, see: true, order: 7 });
  F.at.add(face, clot, bud, bone1, bone2, tendon, nail, lump);
  const dots = M.points(T, 700, { depth: true, solid: true });
  dots.mesh.renderOrder = 9;
  S.scene.add(dots.mesh);
  // the pane of glass the finger reaches for: where the whole fingertip is when the arm is raised
  const P = K.frame(T, [CUT[0] + AXIS[0] * (GONE + 0.0012), CUT[1] + AXIS[1] * (GONE + 0.0012), CUT[2] + AXIS[2] * (GONE + 0.0012)], AXIS, SIDE);
  const pane = new T.Mesh(new T.CircleGeometry(0.024, 56), new T.ShaderMaterial({ vertexShader: FLAT, fragmentShader: PANE, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uCol: { value: new T.Color(ctx.accent) }, uHit: { value: new T.Vector2(-0.25, 0) } } }));
  pane.rotation.y = Math.PI / 2; pane.position.z = -0.006; pane.renderOrder = 10;
  P.at.add(pane); S.scene.add(P.rig); P.bend(B1);

  const dir = v3(AXIS).normalize(), side = v3(SIDE).normalize(), tmp = new T.Vector3(), a3 = [0, 0, 0], pt = [0, 0], pt2 = [0, 0];
  // looking at the finger from its thumb side, `theta` round toward its end; the view turns with the elbow
  const view = (theta, bend, out) => {
    tmp.copy(side).multiplyScalar(Math.cos(theta)).addScaledVector(dir, Math.sin(theta));
    const c = Math.cos(bend), s = Math.sin(bend), y = tmp.y * c + tmp.z * s, z = tmp.z * c - tmp.y * s;
    out.yaw = Math.atan2(z, tmp.x); out.pitch = Math.asin(clamp(y, -1, 1));
    return out;
  };
  const along = (d) => [CUT[0] + AXIS[0] * d, CUT[1] + AXIS[1] * d, CUT[2] + AXIS[2] * d];
  const rnd = kit.rng(7);
  const cells = Array.from({ length: 170 }, (_, k) => ({ u: rnd(), r: Math.sqrt(rnd()), a: rnd() * 6.2832, born: k < 8 ? 0 : rnd(), from: Math.floor(rnd() * Math.max(1, k)), ph: rnd() * 6.2832 }));
  cells.sort((p, q) => p.born - q.born);
  cells.forEach((c, k) => { c.from = Math.floor(c.ph / 6.2832 * Math.max(1, k)); });
  const drops = Array.from({ length: 16 }, () => ({ t: rnd() * 1.3, x: (rnd() - 0.5) * 0.008, z: (rnd() - 0.5) * 0.008, v: 0.5 + rnd() }));

  return {
    A, S, T, F, dots, kit, along, view, pane, lump,
    /* One frame. o: cutAt (when the fingertip goes), clot 0..1, scar 0..1 (the clot turns to scar),
       len (how far the new part has grown, metres), ripe 0..1 (cartilage to bone, bud to skin, the nail),
       shut 0..1 (the opened side closes), busy 0..1 (dividing cells showing), bend, T. */
    draw(o) {
      const T0 = o.T, since = T0 - o.cutAt, bend = o.bend;
      A.setBend(bend); F.bend(bend);
      for (const m of [A.skin, A.bones[1]]) m.material.uniforms.uClip.value = since >= 0 ? 1 : 0;
      const fall = since >= 0 && since < 1.3;
      for (const m of lost) {
        m.visible = fall;
        if (!fall) continue;
        const u = m.material.uniforms;
        u.uBend.value = bend; u.uShift.value.set(0.004 * since, -0.5 * 0.55 * since * since, 0.03 * since); u.uSpin.value = -2.2 * since;
        F.world(0.016, 0, 0, a3); u.uSpinC.value.set(a3[0], a3[1], a3[2]); u.uFade.value = 1 - smooth(0.8, 1.25, since);
      }
      face.visible = since >= 0;
      face.material.uniforms.uBlood.value = smooth(0, 0.5, since) * (1 - 0.8 * (o.heal || 0));
      const len = o.len || 0, grown = len > 1e-5;
      face.material.uniforms.uAlpha.value = 1 - smooth(0.003, 0.011, len);   // the new tissue joins on: no cut face is left
      if (face.material.uniforms.uAlpha.value < 0.02) face.visible = false;
      // the clot, and the scar it turns into
      const sc = o.scar || 0, cu = clot.material.uniforms, cl = (o.clot || 0) * (1 - (o.heal || 0));
      clot.visible = cl > 0.01;
      cu.uLen.value = Math.max(1e-4, 0.0026 * cl * lerp(1, 1.5, sc)); cu.uR0.value = cu.uR1.value = FINGER * lerp(0.93, 1, sc);
      cu.uA.value.set(lerp(BLOOD[0] * 0.8, SCAR[0], sc), lerp(BLOOD[1] * 0.8, SCAR[1], sc), lerp(BLOOD[2] * 0.8, SCAR[2], sc)); cu.uB.value.copy(cu.uA.value);
      cu.uGrain.value = 1 - sc; cu.uFiber.value = sc * 0.22;
      // the bud, then the new part of the finger
      const ripe = o.ripe || 0, bu = bud.material.uniforms;
      bud.visible = grown;
      bu.uLen.value = Math.max(1e-4, len);
      const done = smooth(0.75, 1, ripe), m = (len - 0.011) / Math.max(len, 1e-4) + 1.3 * smooth(0.5, 1, ripe);
      bu.uMix.value.set(m - 0.3, m); bu.uGlass.value = lerp(0.3, 0.55, done); bu.uAlpha.value = lerp(0.5, 0.95, done);
      const bf = len - 0.0065, oss = len - 0.017 + 0.04 * smooth(0.35, 0.9, ripe);
      const grow = (mesh, x0, max) => {
        const l = clamp(bf - x0, 0, max), u = mesh.material.uniforms;
        mesh.visible = l > 2e-4; u.uLen.value = Math.max(1e-4, l);
        const s = (oss - x0) / Math.max(l, 1e-4); u.uMix.value.set(s - 0.25, s + 0.1);
      };
      grow(bone1, 0, 0.0118); grow(bone2, 0.0131, 0.0165);
      const tl = clamp(len - 0.009, 0, 0.0262);
      tendon.visible = tl > 3e-4; tendon.material.uniforms.uLen.value = Math.max(1e-4, tl);
      const nl = 0.0095 * smooth(0.55, 1, ripe);
      nail.visible = nl > 2e-4; nail.material.uniforms.uLen.value = Math.max(1e-4, nl);
      // the rogue cell's clump (the trade-off screen only)
      const big = o.lump || 0, lu = lump.material.uniforms;
      lump.visible = big > 0.01;
      if (lump.visible) { const r = 0.0052 * big; lu.uR0.value = lu.uR1.value = r; lu.uLen.value = 2.3 * r; lump.position.set((o.lumpAt || 0.02) - 1.15 * r, -0.0042 - 0.3 * r, -0.0036); }
      bu.uR1.value = FINGER * 0.86;

      dots.begin();
      // blood: a few drops leave the wound and fall
      if (since > 0 && since < 2.4) {
        for (const d of drops) {
          const a = since - d.t * 0.9; if (a < 0 || a > 0.9) continue;
          F.world(0.001, d.x, d.z, a3);
          dots.put(a3[0], a3[1] - 0.5 * 0.5 * a * a * d.v, a3[2] + 0.01 * a, [0.75, 0.06, 0.08], 0.0011 * (1 - 0.3 * a), 0.9 * (1 - smooth(0.6, 0.9, a)));
        }
      }
      // the cells of the bud: each new one leaves a cell that is already there (a division), near the growing end
      const busy = o.busy || 0;
      if (busy > 0.01 && grown) {
        const depth = Math.min(len, 0.0085), share = o.cells == null ? 1 : o.cells;
        for (let k = 0; k < cells.length; k++) {
          const c = cells[k], age = (share - c.born) / 0.09;
          if (age <= 0) continue;
          const p = cells[c.from], e = k < 8 ? 1 : smooth(0, 1, age);
          const u = lerp(p.u, c.u, e), r = lerp(p.r, c.r, e), an = lerp(p.a, c.a, e) + 0.25 * Math.sin(T0 * 1.3 + c.ph);
          const x = len - 0.0011 - depth * u * 0.86, rr = FINGER * 0.7 * r * Math.sqrt(clamp((len - x) / 0.006, 0.15, 1));
          F.world(x + 0.0003 * Math.sin(T0 * 2.1 + c.ph), rr * Math.cos(an), rr * Math.sin(an), a3);
          const young = 1 - smooth(1, 4, age);
          dots.put(a3[0], a3[1], a3[2], [1, 0.62 + 0.3 * young, 0.68 + 0.26 * young], 0.00042 * (1 + 0.5 * young), busy * (0.6 + 0.4 * young));
        }
      }
      if (o.extra) o.extra(dots, a3);
    },
    end() { dots.end(S.camera, S.pxHigh()); },
    // a word with a line to a point of the finger (metres along it, toward the palm, toward the far side)
    label(box, name, at, a, dx = 0.2, dy = -0.16) {
      if (a <= 0.01) return;
      const g = S.over.g, size = clamp(12 * Math.min(box.w, box.h) / 367, 12, 15);
      F.world(at[0], at[1], at[2], a3); S.at(a3, box, pt);
      const wide = name.length * size * 0.58, lx = dx > 0 ? clamp(pt[0] + dx * box.w, box.x + 14, box.x + box.w - 14 - wide) : clamp(pt[0] + dx * box.w, box.x + 14 + wide, box.x + box.w - 14), ly = clamp(pt[1] + dy * box.h, 60, box.h - 50);
      g.strokeStyle = `rgba(255,255,255,${0.55 * a})`; g.lineWidth = 1; g.beginPath(); g.moveTo(pt[0], pt[1]); g.lineTo(lx - (dx > 0 ? 5 : -5), ly); g.stroke();
      g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(pt[0], pt[1], 2.2, 0, 6.2832); g.fill();
      text(g, kit, name, lx, ly, { size, color: `rgba(226,232,244,${a})`, weight: 600, align: dx > 0 ? 'left' : 'right' });
    },
    // the cut itself: a quick bright line across the finger
    slash(box, since) {
      if (since < -0.16 || since > 0.2) return;
      const g = S.over.g, k = clamp((since + 0.16) / 0.22), a = 1 - smooth(0.05, 0.2, since);
      F.world(0, 0.03, 0, a3); S.at(a3, box, pt); F.world(0, -0.03, 0, a3); S.at(a3, box, pt2);
      const x = pt[0] + (pt2[0] - pt[0]) * k, y = pt[1] + (pt2[1] - pt[1]) * k;
      g.strokeStyle = `rgba(255,255,255,${0.9 * a})`; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(pt[0], pt[1]); g.lineTo(x, y); g.stroke();
    },
  };
}

export async function regen(ctx) {
  const st = ctx.story([{ label: 'Injury', s: 2.8 }, { label: 'Clot', s: 2.4 }, { label: 'Heal', s: 5, turn: true }, { label: 'Touch', s: 3.6 }], { hold: 1.2, still: 9.5 });
  const W = await wound(ctx);
  if (!W) return null;
  const { S, kit, along, view } = W, { lerp, smooth } = kit, CUTAT = 1.1, TOUCH = 12.2;
  const v = {}, cam = {};
  const key = (at, target, size, theta) => ({ at, target, size: [size, size], shift: [0, 0.1], ...view(theta, B0, {}) });
  const path = K.shots(kit, [
    { at: 0, target: [0.262, 0.835, 0.03], size: [0.2, 0.3], yaw: 0.5, pitch: 0.06 },
    { at: 1.5, target: [0.27, 0.8, 0.04], size: [0.16, 0.22], yaw: 0.42, pitch: 0.04 },
    key(3.3, along(0.002), 0.046, 0.66), key(5.6, along(0.004), 0.046, 0.5), key(7.4, along(0.013), 0.05, 0.22), key(9.7, along(0.016), 0.054, 0.14),
  ]);
  // the last view stands still while the hand comes up into it
  const endAt = [0, 0, 0];
  await S.run((mix, i, box) => {
    const T = st.t, since = T - CUTAT, bend = lerp(B0, B1, smooth(10.4, TOUCH, T)) + 0.012 * smooth(TOUCH, TOUCH + 0.25, T) * (1 - smooth(TOUCH + 0.25, TOUCH + 0.9, T));
    const g1 = smooth(5.3, 6.5, T), g2 = smooth(6.3, 9.3, T);
    W.draw({
      T, cutAt: CUTAT, bend, clot: smooth(3, 4.7, T),
      scar: i ? 0 : smooth(5.4, 8.8, T), heal: i ? smooth(5.2, 6.2, T) : 0,
      len: i ? 0.006 * g1 + (GONE + 0.0012 - 0.006) * g2 : 0, ripe: i ? smooth(7.6, 10.2, T) : 0,
      busy: i ? smooth(5.4, 6, T) * (1 - smooth(9.1, 9.9, T)) : 0, cells: smooth(5.4, 8.9, T),
    });
    W.pane.material.uniforms.uT.value = i && T > TOUCH ? T - TOUCH : 0;
    // the camera: the hand, in to the wound, along the new growth, then a fixed view of the glass
    path(T, bend, cam);
    const out = smooth(9.9, 11.3, T);
    if (out > 0) {
      W.F.bend(B1); W.F.world(GONE - 0.03, 0.008, 0, endAt); W.F.bend(bend);
      view(-0.5, B1, v);
      for (let k = 0; k < 3; k++) cam.target[k] = lerp(cam.target[k], endAt[k], out);
      const size = 0.054 * Math.pow(0.1 / 0.054, out);
      cam.size = [size, size]; cam.shift = [lerp(0, 0.05, out), lerp(0.1, 0.05, out)]; cam.yaw = lerp(cam.yaw, v.yaw, out); cam.pitch = lerp(cam.pitch, v.pitch, out);
    }
    S.look(box, cam);
    W.end();
    W.slash(box, since);
    const near = smooth(3, 3.6, T) * (1 - smooth(9.6, 10.2, T));
    W.label(box, 'Clot', [0.0022, -0.003, 0], near * smooth(3.6, 4.4, T) * (1 - smooth(5.2, 5.7, T)));
    if (!i) W.label(box, 'Scar', [0.0016, -0.003, 0], near * smooth(6.6, 7.6, T));
    else {
      W.label(box, 'Bud', [0.004 + 0.02 * g2, -0.004, -0.004], near * smooth(5.9, 6.5, T) * (1 - smooth(7.3, 7.8, T)));
      W.label(box, 'Bone', [0.006, 0.001, -0.003], near * smooth(7.9, 8.5, T), 0.22, -0.2);
      W.label(box, 'Nail', [0.025, -0.0074, -0.002], near * smooth(9, 9.5, T), 0.16, 0.12);
    }
  }, { stillAt: 0 });
  return null;
}

// The trade-off: the same regrowth, and one of its dividing cells that does not stop. One body, no switch.
export async function risk(ctx) {
  const st = ctx.story([{ label: 'Regrow', s: 4.2 }, { label: 'Rogue cell', s: 4.2, turn: true }, { label: 'Outgrows', s: 4.4 }], { hold: 1.2, still: 10.6 });
  const W = await wound(ctx);
  if (!W) return null;
  const { S, kit, along, view } = W, { clamp, lerp, smooth } = kit;
  const FULL = GONE + 0.0012, TURN = 4.7, FIRST = 5.5, EVERY = 0.52, N = 150, X = 0.0105, BIG = 0.0052;
  W.pane.visible = false;
  // the rogue cell's descendants: every one divides again, each new cell leaving its parent; the clump fills from the middle out
  const rnd = kit.rng(11);
  const kids = Array.from({ length: N }, (_, k) => {
    let x, y, z, d;
    do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; d = Math.hypot(x, y, z); } while (d > 1 || d < 0.05);
    const r = (k ? Math.cbrt((k + 0.5) / N) : 0) / d, gen = Math.ceil(Math.log2(k + 1));
    return { x: x * r, y: y * r, z: z * r, born: FIRST + EVERY * (gen - 1), from: k ? k - (1 << (gen - 1)) : 0, ph: rnd() * 6.2832 };
  });
  const key = (at, target, size, theta, down = 0.08, right = 0) => ({ at, target, size: [size, size], shift: [right, down], ...view(theta, B0, {}) });
  const path = K.shots(kit, [key(0, along(-0.012), 0.1, 0.3, 0.2, -0.1), key(0.5, along(-0.012), 0.1, 0.3, 0.2, -0.1), key(2.8, along(0.007), 0.044, 0.5), key(4.5, along(X), 0.034, 0.42), key(8.2, along(0.0125), 0.042, 0.3), key(10.4, along(0.008), 0.078, 0.16, 0.18, -0.1)]);
  const cam = {}, c3 = [0, 0, 0], pt = [0, 0], a3 = [0, 0, 0];
  await S.run((mix, i, box) => {
    const T = st.t;
    const len = 0.004 + 0.0085 * smooth(0.3, 4.2, T) + (FULL - 0.0125) * smooth(5.2, 10.4, T);
    const n = clamp(Math.pow(2, (T - FIRST) / EVERY + 1), 1, N), late = smooth(9.4, st.total, T);
    const big = T < TURN ? 0 : Math.cbrt(n / N) * (1 + 0.45 * late), r = BIG * big;
    W.lump.material.uniforms.uAlpha.value = lerp(0.35, 0.7, smooth(7.6, 10.2, T));
    W.draw({
      T, cutAt: -20, bend: B0, heal: 1, len, ripe: smooth(7.4, 10.8, T), busy: 1 - smooth(10, 10.8, T), cells: lerp(0.12, 1, smooth(0, 9.4, T)), lump: big, lumpAt: X,
      extra(dots) {
        // the cell itself: one of the bud's own until it turns
        const rogue = smooth(TURN, TURN + 0.5, T), cy = -0.0042 - 0.3 * r, live = 0.86 * BIG * (1 + 0.45 * late);
        if (len < X + 0.0012) return;
        for (let k = 0; k < N; k++) {
          const c = kids[k], age = T - c.born;
          if (k && age <= 0) break;
          const p = kids[c.from], e = k ? smooth(0, 0.34, age) : 1, wob = 0.00012 * Math.sin(T * 2.3 + c.ph);
          W.F.world(X + lerp(p.x, c.x, e) * live + wob, cy + lerp(p.y, c.y, e) * live, -0.0036 + lerp(p.z, c.z, e) * live, a3);
          const young = k ? 1 - smooth(0.2, 0.9, age) : 0;
          dots.put(a3[0], a3[1], a3[2], [lerp(1, ROGUE[0] + 0.25 * young, rogue), lerp(0.7, ROGUE[1] + 0.3 * young, rogue), lerp(0.76, ROGUE[2] + 0.1 * young, rogue)], 0.0005 * (1 + 0.35 * young), 0.95);
        }
      },
    });
    path(T, B0, cam);
    S.look(box, cam);
    W.end();
    // the moment it turns: a ring closes on it
    W.F.world(X, -0.0042 - 0.3 * r, -0.0036, c3); S.at(c3, box, pt);
    const g = S.over.g, ring = (T - TURN) / 0.9;
    if (ring > 0 && ring < 1) { g.strokeStyle = `rgba(214,140,240,${0.9 * (1 - ring) * Math.min(1, ring * 6)})`; g.lineWidth = 2; g.beginPath(); g.arc(pt[0], pt[1], lerp(46, 9, smooth(0, 1, ring)) * Math.min(box.w, box.h) / 367, 0, 6.2832); g.stroke(); }
    W.label(box, 'Dividing cells', [len - 0.003, 0.002, -0.004], smooth(1.6, 2.3, T) * (1 - smooth(3.9, 4.5, T)), 0.16, -0.2);
    W.label(box, 'Rogue cell', [X, -0.0042 - 1.2 * r, -0.0036], smooth(TURN + 0.2, TURN + 0.8, T) * (1 - smooth(8.4, 9, T)), 0.14, 0.18);
    W.label(box, 'Regrown', [FULL - 0.004, 0.004, -0.004], smooth(10.7, 11.3, T), -0.1, -0.2);
    W.label(box, 'Still dividing', [X, -0.0042 - 1.2 * r, -0.0036], smooth(10.9, 11.5, T), 0.12, 0.17);
  }, { stillAt: 0 });
  return null;
}