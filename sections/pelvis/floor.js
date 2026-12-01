// Pelvis: the floor of muscle. A sling across the bottom of the pelvis, with the bowels resting on it; it sags
// with every step, and at birth a head presses on it. Drawn whole: the groin stays smooth. docs/pelvis-knees-plan.md.
const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);
const { M, SX } = R;

// The front of the pelvis is cut away at z = CUT, so the sling shows as a band hanging between the two walls.
const CUT = -0.006, BACK = -0.098, SIDE = 0.056, Y = 0.892;
const VS = `uniform float uSag, uThick; attribute vec4 hang; varying vec3 vN, vV, vP; varying vec2 vRA;
vec3 at(vec3 b, vec4 h) { vec3 p = b; p.y -= h.x * (0.016 + uSag) + h.w * uThick * 0.5; return p; }
void main() { vRA = hang.yz; vec3 p = at(position, hang); vP = p; vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = -mv.xyz; vN = vec3(0.0); gl_Position = projectionMatrix * mv; }`;
const FS = `precision highp float; uniform float uHot; varying vec3 vV, vP; varying vec2 vRA;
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
  const body = new T.Group(), P = R.pelvis(T, S, { front: -0.002 }), L = R.thighs(T, S), head = R.newborn(T, S);
  S.scene.add(body); body.add(P.group, L.group, head);
  const gut = [['gut.small', 0xd08d80], ['gut.large', 0xb9766c]].map(([n, color]) => { const m = S.add(n, R.tissue(T, { color, rim: 0xe9b8ac, double: true })); R.cut(m, [0, 0.89, 0], [0, -1, 0]); body.add(m); return m; });
  // the sling: across (u) and back (v), an upper and a lower face, and the cut edge at the front
  const pos = [], hang = [], idx = [], N = 60, K = 24;
  const grid = (cols, rows, fn) => { const o = pos.length / 3; for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) fn(c / cols, r / rows); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const p = o + r * (cols + 1) + c, q = p + cols + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } };
  const put = (c, v, e) => { const u = c * 2 - 1, w = SIDE * Math.sqrt(1 - 0.97 * v * v); pos.push(u * w, Y - 0.012 * v, CUT + (BACK - CUT) * v); hang.push((1 - Math.pow(Math.abs(u), 2.2)) * (1 - 0.6 * v * v), Math.abs(u), v * 0.5 + c * 0.04 + e * 0.02, e); };
  for (const e of [-1, 1]) grid(N, K, (c, r) => put(c, r, e));
  grid(N, 6, (c, r) => put(c, 0, r * 2 - 1));
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('hang', new T.Float32BufferAttribute(hang, 4)); geo.setIndex(idx);
  const U = { uSag: { value: 0 }, uThick: { value: 0.003 }, uHot: { value: 0 } };
  const sling = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, uniforms: U }));
  sling.frustumCulled = false; body.add(sling);
  const path = R.shots(kit, [
    { at: 0, target: [0, 0.93, 0], size: [0.34, 0.36], yaw: 1.3, pitch: 0.1 },
    { at: 2.6, target: [0, 0.89, -0.02], size: [0.2, 0.2], yaw: 1.5, pitch: 0.02 },
    { at: 7, target: [0, 0.89, -0.02], size: [0.2, 0.2], yaw: 1.45, pitch: 0.02 },
    { at: 8.4, target: [0, 0.89, -0.02], size: [0.21, 0.22], yaw: 1.5, pitch: 0.0 },
  ]);
  await S.run((mix, i, box) => {
    const t = st.t, load = smooth(0.8, 2.2, t), walking = smooth(3, 3.6, t) * (1 - smooth(6.6, 7.2, t)), ph = (t - 3) * 0.8;
    const bump = walking * Math.pow(Math.abs(Math.sin(ph * Math.PI * 2)), 1.6), push = smooth(8, 10.6, t), soft = i ? 0.55 : 1;
    const sag = soft * (0.007 * load * (1 - 0.6 * smooth(7, 7.6, t)) + 0.012 * bump) + 0.02 * push * (i ? 0.86 : 1);
    U.uSag.value = sag; U.uThick.value = i ? 0.0105 : 0.0042; U.uHot.value = Math.max(0.9 * bump * (i ? 0.45 : 1), 0.8 * push);
    const s = R.stepping(ph / 0.8, 0.8) * walking;
    L.swing(0.35 * s, -0.35 * s); body.rotation.y = 0.05 * s; body.position.y = -0.004 * bump;
    const away = smooth(7, 7.6, t);
    for (const m of gut) { m.position.y = -0.004 - 0.8 * sag; m.visible = away < 0.99; m.material.uniforms.uFade.value = 1 - away; }
    head.visible = t > 7.2;
    head.position.set(0, 0.962 - 0.03 * smooth(7.2, 8, t) - 0.02 * push * (i ? 0.86 : 1), -0.06); head.quaternion.identity();
    S.look(box, path(t));
    const g = S.over.g, w = (a, b) => smooth(a, a + 0.5, t) * (1 - smooth(b, b + 0.5, t));
    R.pointer(S, kit, box, [0.04, 1.02 - 0.8 * sag, 0.06], 'Organs', w(0.4, 1.9), 0.14, -0.1);
    R.pointer(S, kit, box, [0.006, 0.877 - sag, CUT], 'Pelvic floor', w(2.2, 5.6), 0.16, 0.16);
    const z = kit.clamp(12 * Math.min(box.w, box.h) / 367, 12, 15), bw = Math.min(150, box.w * 0.38), bx = box.x + box.w - bw - 16;
    g.save(); g.globalAlpha = w(3.2, 6.8); R.bar(g, kit, bx, box.h - 22, bw, 'Sag', (sag / 0.021), i ? '#56c7b0' : '#ff8a6a', z); g.restore();
    g.save(); g.globalAlpha = w(8, 99); R.bar(g, kit, bx, box.h - 22, bw, 'Push needed', push * (i ? 0.9 : 0.6), i ? '#ff8a6a' : '#56c7b0', z); g.restore();
    if (i) R.guess(S, kit, box);
  }, { stillAt: 0 });
  return null;
}
