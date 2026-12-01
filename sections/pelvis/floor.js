// Pelvis: the floor of muscle. A sling across the bottom of the pelvis, with the bowels resting on it; it sags
// with every step, and at birth a head presses on it. Drawn whole: the groin stays smooth. docs/pelvis-knees-plan.md.
const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);
const { M, SX } = R;

// The rim the sling hangs from, half of it (the body's left), front to back: pubis, side wall, spine of the
// sit bone, tailbone; then the same mirrored.
const RIM = [[0.004, 0.868, 0.014], [0.02, 0.872, 0.016], [0.042, 0.884, -0.004], [0.05, 0.895, -0.034], [0.05, 0.896, -0.066], [0.03, 0.885, -0.09], [0.008, 0.87, -0.094]];
const VS = `uniform float uSag, uThick, uSide; attribute vec3 hang; varying vec3 vN, vV, vP; varying vec2 vRA;
vec3 at(vec3 b, vec3 h) { vec3 p = b; p.y -= h.x * (0.018 + uSag) + uSide * uThick * 0.5; return p; }
void main() { vRA = hang.yz; vec3 p = at(position, hang); vP = p; vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = -mv.xyz; vN = vec3(0.0); gl_Position = projectionMatrix * mv; }`;
const FS = `precision highp float; uniform float uHot, uSide; varying vec3 vV, vP; varying vec2 vRA;
void main() { vec3 n = normalize(cross(dFdx(vV), dFdy(vV))); vec3 v = normalize(vV); if (dot(n, v) < 0.0) n = -n;
  vec3 L = normalize(vec3(-0.45, 0.62, 0.64));
  float f = 0.5 + 0.5 * sin(vRA.y * 80.0 + 5.0 * sin(vRA.x * 4.0 + vRA.y * 9.0)), g = 0.5 + 0.5 * sin(vRA.y * 191.0 + 3.0 * sin(vRA.x * 9.0));
  vec3 c = mix(vec3(0.52, 0.13, 0.12), vec3(0.83, 0.36, 0.3), 0.6 * f + 0.4 * g);
  c = mix(c, vec3(0.9, 0.82, 0.7), smoothstep(0.86, 1.0, vRA.x) * 0.8);
  c = mix(c, vec3(1.0, 0.36, 0.16), uHot * smoothstep(0.9, 0.1, vRA.x) * 0.55);
  c *= 0.4 + 0.75 * max(dot(n, L), 0.0); c += vec3(1.0, 0.7, 0.6) * pow(1.0 - abs(dot(n, v)), 3.0) * 0.25;
  gl_FragColor = vec4(c, 1.0); }`;

export async function floor(ctx) {
  const st = ctx.story([{ label: 'Load', s: 3 }, { label: 'Step', s: 4, turn: true }, { label: 'Push', s: 4.6 }], { hold: 1, still: 5.2 });
  const S = await M.stage(ctx, ['pelvis.bone', 'skull.bone', 'gut.small', 'gut.large', 'limbs.leg', 'knees.bone'], { fov: 26 });
  if (!S) return null;
  const T = S.THREE, kit = ctx.kit, { smooth, lerp } = kit;
  const body = new T.Group(), P = R.pelvis(T, S), L = R.thighs(T, S), head = R.newborn(T, S);
  S.scene.add(body); body.add(P.group, L.group, head);
  for (const m of P.all) m.material.uniforms.uGlass.value = 0;
  const gut = [['gut.small', 0xd08d80], ['gut.large', 0xb9766c]].map(([n, color]) => { const m = S.add(n, R.tissue(T, { color, rim: 0xe9b8ac, alpha: 0.96 })); body.add(m); return m; });
  // the sling: rings from the rim in to the middle
  const C = new T.CatmullRomCurve3(RIM.map((p) => new T.Vector3(...p))), half = C.getPoints(32), ring = [...half, ...half.slice().reverse().map((p) => new T.Vector3(-p.x, p.y, p.z))];
  const pos = [], hang = [], idx = [], N = ring.length, K = 18, mid = [0, 0.884, -0.036];
  for (let k = 0; k <= K; k++) for (let j = 0; j <= N; j++) {
    const q = ring[j % N], r = k / K;
    pos.push(mid[0] + (q.x - mid[0]) * r, mid[1] + (q.y - mid[1]) * r, mid[2] + (q.z - mid[2]) * r);
    hang.push(Math.pow(1 - r * r, 0.8), r, j / N);
  }
  for (let k = 0; k < K; k++) for (let j = 0; j < N; j++) { const a = k * (N + 1) + j, c = a + N + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  // the rim's own edge, so a thicker floor shows its thickness
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('hang', new T.Float32BufferAttribute(hang, 3)); geo.setIndex(idx);
  const U = { uSag: { value: 0 }, uThick: { value: 0.003 }, uHot: { value: 0 } };
  const layers = [];
  for (let k = 0; k < 6; k++) {
    const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, extensions: { derivatives: true }, uniforms: { ...U, uSide: { value: -1 + 2 * k / 5 } } }));
    m.frustumCulled = false; layers.push(m); body.add(m);
  }
  const path = R.shots(kit, [
    { at: 0, target: [0, 0.95, 0], size: [0.36, 0.42], yaw: 1.2, pitch: 0.06 },
    { at: 2.6, target: [0, 0.885, -0.02], size: [0.22, 0.22], yaw: 1.2, pitch: -0.3 },
    { at: 7, target: [0, 0.88, -0.02], size: [0.22, 0.24], yaw: 1.1, pitch: -0.26 },
    { at: 8.4, target: [0, 0.875, -0.01], size: [0.22, 0.24], yaw: 1.3, pitch: -0.3 },
  ]);
  await S.run((mix, i, box) => {
    const t = st.t, load = smooth(0.8, 2.2, t), walking = smooth(3, 3.6, t) * (1 - smooth(6.6, 7.2, t)), ph = (t - 3) * 0.8;
    const bump = walking * Math.pow(Math.abs(Math.sin(ph * Math.PI * 2)), 1.6), push = smooth(8, 10.6, t), soft = i ? 0.55 : 1;
    const sag = soft * (0.007 * load * (1 - 0.6 * smooth(7, 7.6, t)) + 0.012 * bump) + 0.02 * push * (i ? 0.86 : 1);
    U.uSag.value = sag; U.uThick.value = i ? 0.0105 : 0.0035; U.uHot.value = Math.max(0.9 * bump * (i ? 0.45 : 1), 0.8 * push);
    const s = R.stepping(ph / 0.8, 0.8) * walking;
    L.swing(0.35 * s, -0.35 * s); body.rotation.y = 0.05 * s; body.position.y = -0.004 * bump;
    const away = smooth(7, 7.6, t);
    for (const m of gut) { m.position.y = -0.012 - 0.8 * sag; m.visible = away < 0.99; m.material.uniforms.uFade.value = 1 - away; }
    head.visible = t > 7.2;
    head.position.set(0, 0.955 - 0.03 * smooth(7.2, 8, t) - 0.022 * push, -0.036); head.quaternion.identity();
    S.look(box, path(t));
    const g = S.over.g, w = (a, b) => smooth(a, a + 0.5, t) * (1 - smooth(b, b + 0.5, t));
    R.pointer(S, kit, box, [0.04, 1.02 - 0.8 * sag, 0.06], 'Organs', w(0.4, 1.9), 0.14, -0.1);
    R.pointer(S, kit, box, [0.012, 0.862 - sag, -0.03], 'Pelvic floor', w(2.2, 5.6), 0.16, 0.16);
    const z = kit.clamp(12 * Math.min(box.w, box.h) / 367, 12, 15), bw = Math.min(150, box.w * 0.38), bx = box.x + box.w - bw - 16;
    g.save(); g.globalAlpha = w(3.2, 6.8); R.bar(g, kit, bx, box.h - 22, bw, 'Sag', (sag / 0.021), i ? '#56c7b0' : '#ff8a6a', z); g.restore();
    g.save(); g.globalAlpha = w(8, 99); R.bar(g, kit, bx, box.h - 22, bw, 'Push needed', push * (i ? 0.9 : 0.6), i ? '#ff8a6a' : '#56c7b0', z); g.restore();
    if (i) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}
