// Spine: the five stories. Each picture is a function of the story time. Sources and what is simplified or
// drawn larger than life: docs/spine-plan.md.

const Q = new URL(import.meta.url).search;
const { rig, M, LK, AREA, PELVIS, ARM_L, ARM_R } = await import('./rig.js' + Q);
const { text } = await import('../brain/anat.js' + Q);

const RED = [1, 0.2, 0.12], SIDE = 0.12;
const bodyLook = { target: [0, 0.93, 0], size: [0.62, 1.86], yaw: 0.35, pitch: 0.03 };
const hump = (k) => Math.sin(Math.PI * Math.min(1, Math.max(0, k)));

function words(S, kit, box) {
  const g = S.over.g; g.shadowColor = 'rgba(4,7,14,.95)'; g.shadowBlur = 5; const w = box.w, h = box.h, u = Math.min(w, h) / 367, size = kit.clamp(12 * u, 12, 15);
  return {
    g, w, h, u, size,
    // a name with a thin line to a point of the scene
    tag(name, p, dx, dy, a = 1, color = '226,232,244') {
      if (a < 0.02) return;
      const pt = S.at(p, box), lx = kit.clamp(pt[0] + dx * w, box.x + 12, box.x + w - 100), ly = kit.clamp(pt[1] + dy * h, 58, h - 76);
      g.strokeStyle = `rgba(255,255,255,${0.5 * a})`; g.lineWidth = 1; g.beginPath(); g.moveTo(pt[0], pt[1]); g.lineTo(lx + 4, ly + (dy < 0 ? 8 : -8)); g.stroke();
      g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(pt[0], pt[1], 2.2, 0, 6.2832); g.fill();
      text(g, kit, name, lx, ly, { size, color: `rgba(${color},${a})`, weight: 600 });
    },
    // a note at the bottom, on the same dark pill as the captions of the two sides
    note(s, a = 1) {
      if (a < 0.02) return;
      const px = size * 0.95, x = box.x + w / 2, y = h - 22;
      g.save(); g.shadowBlur = 0; g.font = kit.font(px, 500);
      const pw = g.measureText(s).width + 20, ph = px + 8;
      g.fillStyle = `rgba(8,10,15,${0.72 * a})`; g.beginPath(); g.roundRect(x - pw / 2, y - ph / 2, pw, ph, ph / 2); g.fill(); g.restore();
      text(g, kit, s, x, y, { size: px, color: `rgba(206,214,228,${a})`, align: 'center' });
    },
    // what a side is (if anything), joined with the note that its movement is drawn larger than life
    notes(is, ex) { if (is) this.note(ex > 0.5 ? is + ' · exaggerated' : is); else this.note('Exaggerated', ex); },
    arrow(a, b, color, alpha, name, side = 1) {
      if (alpha < 0.02) return;
      const p = S.at(a, box), q = S.at(b, box), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < 3) return;
      const ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d, hd = Math.min(13 * u, d * 0.5);
      g.save(); g.globalAlpha = alpha; g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 6; g.strokeStyle = g.fillStyle = color; g.lineWidth = 5 * Math.max(0.8, u);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0] - ux * hd, q[1] - uy * hd); g.stroke();
      g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] - ux * hd * 1.2 - uy * hd * 0.62, q[1] - uy * hd * 1.2 + ux * hd * 0.62); g.lineTo(q[0] - ux * hd * 1.2 + uy * hd * 0.62, q[1] - uy * hd * 1.2 - ux * hd * 0.62); g.fill();
      g.restore();
      if (name) text(g, kit, name, q[0] + 10 * side, q[1] + 2, { size, color, weight: 700, align: side > 0 ? 'left' : 'right' });
    },
  };
}
const full = (R, perfect, { wide = 1, spread = 1 } = {}) => { R.set('uWide', perfect ? wide : 0); R.set('uSpread', perfect ? spread : 0); };

// A weight straight down, split along and across a disc tilted by th.
export const split = (w, th) => [w * Math.sin(th), w * Math.cos(th)];

/* ================= 1. the whole spine ================= */
export async function whole(ctx) {
  const kit = ctx.kit, { lerp, smooth } = kit;
  const st = ctx.story([{ label: 'Stand', s: 2.8 }, { label: 'Curve', s: 3.4 }, { label: 'Slide', s: 3.6, turn: true }, { label: 'Hold', s: 3 }], { hold: 1.2, still: 8.6 });
  const R = await rig(ctx, ['skin', 'ribs', 'skull', 'pelvis']);
  if (!R) return null;
  const { S } = R, mid = R.at(0, 0, 0.016), locks = R.locks(), dots = M.points(R.T, 160, { depth: false });
  S.scene.add(dots.mesh); dots.mesh.renderOrder = 20;
  R.nerves();
  const near = R.at(1, 0, 0.01);
  const path = LK.shots(kit, [
    { at: 0, target: [0, 1.28, 0], size: [0.46, 0.98], yaw: 0.5, pitch: 0.03 }, { at: 1.4, target: [0, 1.28, 0], size: [0.46, 0.98], yaw: 0.3, pitch: 0.03 },
    { at: 4.6, target: near, size: [0.12, 0.15], yaw: SIDE, pitch: 0.04 }, { at: 9.4, target: near, size: [0.112, 0.145], yaw: SIDE, pitch: 0.04 },
    { at: 12.2, target: [0, 1.26, 0], size: [0.46, 0.95], yaw: 0.3, pitch: 0.03 }]);
  const cam = {}, q = [0, 0, 0];
  await S.run((mix, i, box) => {
    const t = st.t, close = smooth(2.8, 4.4, t) * (1 - smooth(9.6, 11.4, t)), gap = smooth(6.1, 7.6, t) * (1 - 0.75 * smooth(9.8, 11, t)), pulse = 0.5 + 0.5 * Math.sin(t * 5);
    full(R, i); for (const m of locks) m.visible = !!i;
    const slide = gap * (i ? 0.0018 : 0.0085), breath = 0.006 * Math.sin(t * 1.6);
    R.pose({ slide, press: gap * 0.0004, chest: breath });
    R.set('uBulge', gap * (i ? 0.0008 : 0.0026), R.disc);
    R.glow(R.disc[0], 0, R.ds[0].m, 0.032, RED, gap * (i ? 0.08 : 0.5));
    const arch = R.at(0, 0.016, -0.012, -0.002); R.glow(R.vert[0], 0, arch, 0.016, RED, gap * (i ? 0.05 : 0.6) * (0.75 + 0.25 * pulse));
    for (const k in R.body) { const u = R.body[k].material.uniforms; if (k === 'pelvis.bone') { u.uCut.value = close > 0.02 ? lerp(0.2, 0.034, close) : 1e3; continue; } R.body[k].visible = close < 0.97; u.uDamp.value = 0; u.uAlpha.value = (k === 'skin.skin' ? 0.72 : 0.8) * (1 - close); }
    path(t, 0, cam); S.look(box, cam);
    // the weight comes down through every vertebra
    dots.begin();
    for (let k = 0; k < 70; k++) { const s = (k / 70 + t * 0.12) % 1, n = (1 - s) * 22, a = Math.floor(n), f = n - a, A = R.level[a], Bq = R.level[Math.min(23, a + 1)]; R.point(a, [0, lerp(A.c[1], Bq.c[1], f), lerp(A.c[2], Bq.c[2], f)], q); dots.put(q[0] + 0.011 * Math.sin(k * 2.4), q[1], q[2] + 0.007 * Math.sin(k * 5.1), [1, 0.82, 0.45], 0.0034 * lerp(1, 0.32, close), 0.75 * smooth(0, 0.06, s) * (1 - smooth(0.94, 1, s))); }
    dots.end(S.camera, S.pxHigh());
    const o = words(S, kit, box), show = smooth(4.4, 5.2, t) * (1 - smooth(9.5, 10.4, t)), c = R.point(0, mid), len = 0.046, th = R.tilt, part = smooth(5.3, 6.4, t);
    const [sl, sq] = split(len, th);                        // the same weight, split along and across the lowest disc
    o.arrow([0.03, c[1] + 0.05, c[2]], [0.03, c[1] + 0.05 - len * show * (1 - 0.0 * part), c[2]], '#f6d868', show * (1 - 0.35 * part), 'Weight', -1);
    o.arrow([0.03, c[1], c[2]], [0.03, c[1] - sl * part * Math.sin(th), c[2] + sl * part * Math.cos(th)], '#ff6a4d', show * part, 'Slide', -1);
    o.arrow([0.03, c[1], c[2]], [0.03, c[1] - sq * part * Math.cos(th), c[2] - sq * part * Math.sin(th)], '#7db8ff', show * part, 'Squeeze', 1);
    o.note('Exaggerated', gap * close);
  }, { stillAt: 0 });
  return null;
}

/* ================= 2. the lift ================= */
export const MPA = [['0.5 MPa', '1.1 MPa', '2.3 MPa'], ['Estimate: 0.4 MPa', 'Estimate: 0.9 MPa', 'Estimate: 1.8 MPa']];
export const PRESSURE = [0.5, 1.1, 2.3];                                         // Wilke 1999, MPa: standing, bent forward, lifting with a round back
const ease = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// What the meter shows at time t: measured today, over the area ratio when the disc is wider.
export const pressureAt = (t, i) => (PRESSURE[0] + (PRESSURE[1] - PRESSURE[0]) * ease(2.2, 5, t) + (PRESSURE[2] - PRESSURE[1]) * ease(5.4, 6.2, t)) * (i ? AREA[0] / AREA[1] : 1);
export async function load(ctx) {
  const kit = ctx.kit, { lerp, smooth, clamp } = kit;
  const st = ctx.story([{ label: 'Stand', s: 2.4 }, { label: 'Bend', s: 3 }, { label: 'Lift', s: 3.4, turn: true }, { label: 'Disc', s: 4.6 }], { hold: 1.2, still: 11 });
  const R = await rig(ctx, ['skin', 'ribs', 'skull', 'girdle', 'pelvis', 'arms', 'legs']);
  if (!R) return null;
  const { S, T } = R;
  R.nerves();
  const CRATE = [0.15, 0.17, 0.13];                                              // half sizes
  // the thing on the floor: a wooden crate with rounded edges
  const crate = new T.Mesh(roundBox(T, ...CRATE, 0.012), new T.ShaderMaterial({
    vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vP, vN, vV; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      void main() { vec3 n = normalize(vN); float plank = floor(vP.y / 0.054 + 100.0), seam = smoothstep(0.0012, 0.003, abs(fract(vP.y / 0.054) - 0.0) * 0.054);
      float grain = 0.5 + 0.5 * sin((vP.y * 900.0 + sin((vP.x + vP.z) * 40.0 + plank) * 3.0)); vec3 c = mix(vec3(0.46, 0.31, 0.19), vec3(0.6, 0.43, 0.27), grain * 0.5 + 0.5 * h(vec2(plank, 1.0)));
      float L = 0.34 + 0.6 * max(0.0, dot(n, normalize(vec3(-0.45, 0.62, 0.64)))) + 0.14 * n.y; float f = pow(1.0 - abs(dot(n, normalize(vV))), 3.0);
      gl_FragColor = vec4(c * L * (0.5 + 0.5 * seam) + vec3(0.3, 0.4, 0.6) * f * 0.25, 1.0); }` }));
  S.scene.add(crate);
  const shadow = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 u; void main() { float a = smoothstep(1.0, 0.0, length(u)); gl_FragColor = vec4(vec3(0.16, 0.2, 0.3) * a, a * 0.8); }' }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0, 0.12); S.scene.add(shadow);
  const pose = (i, k) => ({ hip: (i ? 1.17 : 0.93) * k, lumbar: (i ? 0.46 : 0.82) * k, chest: 0.5 * k, neck: -0.4 * k, legs: -0.14 * k, hang: 0.96, inward: 0.21 * k });
  const HAND = [0.3, 0.8, 0.06], handAt = (out) => { const a = R.point(ARM_L, HAND), b = R.point(ARM_R, [-HAND[0], HAND[1], HAND[2]]); out[0] = 0; out[1] = (a[1] + b[1]) / 2; out[2] = (a[2] + b[2]) / 2; out[3] = (a[0] - b[0]) / 2; return out; };
  const mpa = ['', ''], rest = [0, 1].map((i) => { R.pose(pose(i, 1)); return handAt([]); }), hold = [];
  const keys = (end) => LK.shots(kit, [
    { at: 0, target: [0, 0.76, 0.2], size: [1.05, 2.16], yaw: 0.3, pitch: 0.04 }, { at: 2.2, target: [0, 0.76, 0.2], size: [1.05, 2.16], yaw: 0.3, pitch: 0.04 }, { at: 5.2, target: [0, 0.6, 0.22], size: [1.1, 1.66], yaw: 0.22, pitch: 0.04 },
    { at: 6.6, target: [0, 0.6, 0.22], size: [1.1, 1.66], yaw: 0.2, pitch: 0.04 }, { at: 9.4, target: end, size: [0.084, 0.086], yaw: -0.3, pitch: 0.16 }, { at: 13.4, target: end, size: [0.076, 0.08], yaw: -0.42, pitch: 0.16 }]);
  ctx.stage.dataset.hands = JSON.stringify(rest);
  const LIFT = 0.86, path = [0, 1].map((i) => { R.pose(pose(i, LIFT)); return keys(R.point(1, R.at(1, 0, 0.011, -0.014))); });
  const cam = {};
  await S.run((mix, i, box) => {
    const t = st.t, down = smooth(2.2, 5, t), up = smooth(5.7, 8.4, t), k = down - (1 - LIFT) * up, close = smooth(7.8, 9.3, t), load = smooth(5.4, 6.2, t);
    full(R, i, { spread: 0 }); R.set('uTint', i ? 0.7 : 0);
    R.pose({ ...pose(i, k), press: 0.0006 * k + 0.0009 * load });
    const squeeze = 0.22 * k + 0.78 * load, throb = 1 + 0.06 * Math.sin(t * 4) * close;
    R.set('uBulge', squeeze * throb * (i ? 0.0016 : 0.0062), R.disc);
    for (let j = 0; j < 5; j++) R.glow(R.disc[j], 0, R.ds[j].m, 0.036, RED, squeeze * (j === 1 ? 1 : 0.6) * (i ? 0.12 : 0.6));
    const hurt = i ? 0 : load * smooth(8.6, 9.8, t) * (0.7 + 0.3 * Math.sin(t * 6));
    R.root.uniforms.uBase.value.set(0.94, lerp(0.86, 0.2, hurt), lerp(0.56, 0.14, hurt));
    for (const key in R.body) { const u = R.body[key].material.uniforms; if (key === 'pelvis.bone') { u.uCut.value = close > 0.02 ? lerp(0.2, 0.036, close) : 1e3; continue; } R.body[key].visible = close < 0.97; u.uAlpha.value = (key === 'skin.skin' ? 0.78 : 0.8) * (1 - close); }
    // the crate waits on the floor until the hands are on it
    handAt(hold);
    const r = rest[i], on = smooth(5.2, 5.9, t);
    crate.position.set(0, CRATE[1] + on * Math.max(0, hold[1] - r[1]), r[2] + (hold[2] - r[2]) * on); crate.visible = close < 0.9;
    shadow.visible = close < 0.9;
    path[i](t, 0, cam); S.look(box, cam);
    const o = words(S, kit, box), end = smooth(9.6, 10.2, t);
    if (end > 0.02) o.tag('Nerve', R.point(1, R.at(1, 0.019, -0.003, -0.011)), 0.08, -0.16, end);
    // the pressure inside the disc, as measured in one person (or scaled by the disc's area)
    const bar = pressureAt(t, i), n = t < 3.6 ? 0 : t < 5.8 ? 1 : 2;
    const x0 = box.x + Math.max(16, o.w * 0.08), bw = o.w - 2 * Math.max(16, o.w * 0.08), by = o.h - 42 * Math.max(1, o.u * 0.8);
    { const gr = o.g.createLinearGradient(0, o.h - 120 * o.u, 0, o.h); gr.addColorStop(0, 'rgba(5,8,16,0)'); gr.addColorStop(0.45, 'rgba(5,8,16,.72)'); gr.addColorStop(1, 'rgba(5,8,16,.85)'); o.g.shadowBlur = 0; o.g.fillStyle = gr; o.g.fillRect(box.x, o.h - 120 * o.u, o.w, 120 * o.u); o.g.shadowBlur = 5; }
    text(o.g, kit, 'Disc pressure', x0, by - 15 * Math.max(1, o.u * 0.8), { size: o.size, color: '#c9d1e0' });
    text(o.g, kit, MPA[i][n], x0 + bw, by - 15 * Math.max(1, o.u * 0.8), { size: o.size * 1.12, color: '#f2f4f8', weight: 700, align: 'right' });
    o.g.fillStyle = 'rgba(255,255,255,.12)'; o.g.beginPath(); o.g.roundRect(x0, by - 3 * o.u, bw, 7 * o.u, 3.5 * o.u); o.g.fill();
    const f = clamp(bar / 2.5); o.g.fillStyle = `hsl(${lerp(160, 6, smooth(0.15, 0.9, f))} 70% 58%)`; o.g.beginPath(); o.g.roundRect(x0, by - 3 * o.u, bw * f, 7 * o.u, 3.5 * o.u); o.g.fill();
    o.notes(i ? 'Computer model' : '', smooth(2.4, 3, t));
    mpa[i] = bar.toFixed(3); ctx.stage.dataset.mpa = mpa.join('|');
  }, { stillAt: 0 });
  return null;
}
function roundBox(T, hx, hy, hz, r) {
  const g = new T.BoxGeometry(hx * 2, hy * 2, hz * 2, 14, 10, 12), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), q = (a, s) => Math.max(-s + r, Math.min(s - r, a));
  // points near an edge are pulled in to the rounding
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); c.set(q(v.x, hx), q(v.y, hy), q(v.z, hz)); v.sub(c); if (v.lengthSq() > 0) v.normalize(); n.setXYZ(k, v.x, v.y, v.z); p.setXYZ(k, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
  return g;
}

/* ================= 3. feeding a disc ================= */
export async function feed(ctx) {
  const kit = ctx.kit, { lerp, smooth, clamp } = kit;
  const st = ctx.story([{ label: 'Cut', s: 2.8 }, { label: 'Feed', s: 3.8 }, { label: 'Years', s: 4.2, turn: true }, { label: 'Press', s: 3.2 }], { hold: 1.2, still: 10 });
  const R = await rig(ctx, ['pelvis'], { cap: true });
  if (!R) return null;
  const { S, T } = R, J = 2, lowV = J - 1, topV = J, m = R.ds[J].m, U = R.level[lowV];
  // the disc's own frame: u = up through it, f = forward
  const A = R.level[J - 1], Bv = R.level[J]; let uy = Bv.c[1] - A.c[1], uz = Bv.c[2] - A.c[2]; { const l = Math.hypot(uy, uz); uy /= l; uz /= l; }
  const P = (f, u, x = 0) => [x, m[1] + u * uy - f * uz, m[2] + u * uz + f * uy];
  R.nerves();
  // blood vessels: out of the middle of each vertebra, branching to a row of tips just under the disc's face
  const mk = (n, only, color) => {
    const list = [];
    for (const s of [1, -1]) for (let k = 0; k < n; k++) {
      const f = lerp(-0.0135, 0.0135, (k + 0.5) / n) + 0.0006 * Math.sin(k * 7.1), H = 0.0041, root = P(f * 0.22, s * 0.0175), fork = P(f * (0.62 + 0.16 * Math.sin(k * 5.3)), s * (0.0105 + 0.001 * Math.sin(k * 3.7)), 0), tip = P(f, s * H);
      const r = 0.00036; list.push(R.tube([[...root, r * 2.1], [...fork, r * 1.5], [...P(f * 0.97, s * (H + 0.0024)), r * 1.2], [...tip, r]], { color, double: false, kind: 2, cap: false, n: 24, m: 9, at: () => ({ a: s > 0 ? topV : lowV }), apart: true }));
    }
    for (const me of list) { me.material.depthTest = false; me.renderOrder = 6; }
    list.only = only; list.n = n;
    return list;
  };
  const few = mk(5, 0, 0xc8323a), many = mk(13, 1, 0xd8343c);
  const dots = M.points(T, 900, { depth: false }), cells = M.points(T, 260, { depth: false, solid: true });
  cells.mesh.renderOrder = 7; dots.mesh.renderOrder = 8; S.scene.add(cells.mesh, dots.mesh);
  const rnd = kit.rng(77), cell = Array.from({ length: 130 }, () => { let f, u; do { f = (rnd() * 2 - 1) * 0.0165; u = (rnd() * 2 - 1) * 0.0027; } while ((f / 0.0165) ** 2 + (u / 0.003) ** 4 > 1); return { f, u, r: rnd(), s: rnd() }; });
  const look = { target: P(0.0005, 0), size: [0.054, 0.05], yaw: 0.0, pitch: 0.0 };
  const path = LK.shots(kit, [
    { at: 0, target: R.at(1, 0, 0.0), size: [0.15, 0.2], yaw: 0.62, pitch: 0.08 }, { at: 0.6, target: R.at(1, 0, 0.0), size: [0.15, 0.2], yaw: 0.6, pitch: 0.08 },
    { at: 3.1, ...look }, { at: 10.8, ...look, size: [0.05, 0.046] }, { at: 12, ...look, size: [0.056, 0.052] }, { at: 14, ...look, size: [0.056, 0.052] }]);
  const cam = {}, cutOf = (k) => lerp(0.06, 0, k);
  for (const me of R.disc) me.material.uniforms.uCenter.value.set(0, m[1], m[2]);
  R.vert.forEach((me, k) => me.material.uniforms.uCenter.value.set(0, R.level[k].c[1], R.level[k].c[2]));
  R.set('uWide', 0);
  await S.run((mix, i, box) => {
    const t = st.t, cut = smooth(0.6, 2.4, t), flow = smooth(2.6, 3.6, t), years = smooth(6.6, 10, t), press = smooth(11, 12.2, t);
    const set = i ? many : few, reach = i ? 0.008 : 0.0024;
    R.set('uWide', i ? 1 : 0);
    R.pose({ press: 0.0007 * press });
    R.set('uCut', cut > 0.01 ? cutOf(cut) : 1e3);
    const discs = R.disc[J].material.uniforms; discs.uFeed.value = flow > 0 ? 0.001 + (i ? 0.75 : lerp(0.5, 0.05, years)) * flow : 0;
    R.set('uBulge', press * 0.0016, [R.disc[J]]);
    for (const me of few) me.visible = !i && cut > 0.5; for (const me of many) me.visible = !!i && cut > 0.5;
    for (const me of set) { me.material.uniforms.uAlpha.value = 1; me.material.uniforms.uDamp.value = 1 - smooth(0.5, 1, cut); }
    // the price: the face of bone that lets more vessels through gives way first
    for (const [v, s] of [[topV, 1], [lowV, -1]]) R.glow(R.vert[v], 0, P(0, s * 0.005), 0.011, RED, press * (i ? 0.95 * (0.8 + 0.2 * Math.sin(t * 7)) : 0.1));
    path(t, 0, cam); S.look(box, cam);
    const sup = (c) => { let b = 9; for (let k = 0; k < set.n; k++) { const f = lerp(-0.0135, 0.0135, (k + 0.5) / set.n); b = Math.min(b, Math.hypot(c.f - f, 0.0041 - Math.abs(c.u))); } return Math.exp(-((b / reach) ** 2)); };
    cells.begin();
    if (cut > 0.8) for (const c of cell) {
      const live = clamp(lerp(1, smooth(0.02, 0.5, sup(c)), smooth(0.2 * c.s, 0.6 + 0.4 * c.s, years))), p = P(c.f + 0.0001 * Math.sin(t * 1.3 + c.r * 9), c.u, 0.0004);
      cells.put(p[0], p[1], p[2], [lerp(0.2, 1, live), lerp(0.21, 0.8, live), lerp(0.28, 0.42, live)], lerp(0.00026, 0.00036, live), smooth(0.8, 1, cut));
    }
    cells.end(S.camera, S.pxHigh());
    // food seeping in from each tip, fading as it goes
    dots.begin();
    if (flow > 0.02) for (let k = 0; k < set.n; k++) for (const s of [1, -1]) for (let j = 0; j < (i ? 6 : 9); j++) {
      const a = (j / (i ? 6 : 9) + t * 0.14 + (k * 0.37) % 1) % 1, f0 = lerp(-0.0135, 0.0135, (k + 0.5) / set.n), w = Math.sin(j * 12.9 + k * 4.1) * 0.9;
      const p = P(f0 + w * 0.0032 * a + 0.0003 * Math.sin(t * 3 + j), s * (0.0041 - 0.0041 * a * (i ? 1 : 0.8)), 0.0005);
      dots.put(p[0], p[1], p[2], [1, 0.72, 0.3], 0.0002, flow * 0.6 * smooth(0, 0.1, a) * (1 - smooth(i ? 0.55 : 0.2, i ? 1 : 0.62, a)));
    }
    dots.end(S.camera, S.pxHigh());
    const o = words(S, kit, box), on = smooth(3, 3.6, t) * (1 - smooth(6.2, 6.8, t));
    o.tag('Vessels', P(0.009, 0.0125), 0.12, -0.14, on); o.tag('Disc', P(-0.015, 0), -0.12, 0.2, on); o.tag('Cells', P(0.003, 0), 0.16, 0.24, smooth(7, 7.6, t) * (1 - smooth(10.4, 11, t)));
    o.notes(i ? 'Untested in people' : '', smooth(6.6, 7.2, t));
  }, { stillAt: 0 });
  return null;
}

/* ================= 4. the joints ================= */
export async function joints(ctx) {
  const kit = ctx.kit, { lerp, smooth } = kit;
  const st = ctx.story([{ label: 'Arch', s: 3 }, { label: 'Pinch', s: 3.2 }, { label: 'Crack', s: 3.4, turn: true }, { label: 'Lean', s: 3.8 }], { hold: 1.2, still: 8.8 });
  const R = await rig(ctx, ['skin', 'ribs', 'skull', 'girdle', 'pelvis', 'arms', 'legs']);
  if (!R) return null;
  const { S } = R, locks = R.locks();
  R.nerves();
  const arch = R.at(0, 0.0165, -0.0175, -0.001), tgt = R.at(0, 0, -0.018, 0.002), back = -Math.PI / 2;
  const path = LK.shots(kit, [
    { at: 0, target: [0, 1.22, -0.04], size: [0.62, 1.1], yaw: -0.5, pitch: 0.04 }, { at: 1.2, target: [0, 1.22, -0.06], size: [0.62, 1.1], yaw: -0.62, pitch: 0.04 },
    { at: 4.2, target: tgt, size: [0.12, 0.125], yaw: back + 0.3, pitch: 0.1 }, { at: 6.4, target: tgt, size: [0.1, 0.1], yaw: back + 0.2, pitch: 0.12 }, { at: 9.6, target: tgt, size: [0.09, 0.092], yaw: back + 0.2, pitch: 0.12 },
    { at: 11.4, target: [0, 1.2, -0.04], size: [0.66, 0.92], yaw: back, pitch: 0.02 }, { at: 13.4, target: [0, 1.2, -0.04], size: [0.66, 0.92], yaw: back, pitch: 0.02 }]);
  const cam = {};
  R.vert[0].material.uniforms.uCrackC.value.set(...arch);
  await S.run((mix, i, box) => {
    const t = st.t, bend = smooth(0.8, 3.2, t) * (1 - smooth(9.8, 11, t)), close = smooth(2.8, 4.1, t) * (1 - smooth(9.7, 11.2, t)), pinch = smooth(4, 5.8, t) * (1 - smooth(9.8, 10.8, t)), crack = smooth(6.6, 7.6, t);
    full(R, i, { wide: 0 }); for (const m of locks) m.visible = !!i;
    const lean = Math.sin(Math.max(0, t - 11) * 2.2) * smooth(11, 11.6, t);
    R.pose({ lumbar: bend * (i ? -0.36 : -0.62), chest: -0.3 * bend, neck: -0.2 * bend, hip: -0.06 * bend, lean: lean * (i ? 0.2 : 0.42), hang: 0.4 });
    const throb = 0.8 + 0.2 * Math.sin(t * 6);
    R.glow(R.vert[0], 0, arch, 0.012, RED, pinch * (i ? 0 : 0.75) * throb * (1 - 0.5 * crack));
    R.glow(R.vert[1], 0, R.at(1, 0.015, -0.025, -0.017), 0.01, RED, pinch * (i ? 0 : 0.5));
    R.glow(R.body['pelvis.bone'], 0, R.at(0, 0.019, -0.022, -0.02), 0.011, RED, pinch * (i ? 0 : 0.5));
    R.vert[0].material.uniforms.uCrack.value = i ? 0 : crack;
    for (const k in R.body) { const u = R.body[k].material.uniforms; if (k === 'pelvis.bone') continue; R.body[k].visible = close < 0.97; u.uAlpha.value = (k === 'skin.skin' ? 0.7 : 0.78) * (1 - close); }
    path(t, 0, cam); S.look(box, cam);
    const o = words(S, kit, box);
    if (i) { o.tag('Extra joints', R.point(1, R.at(1, -0.0265, -0.0265, -0.011)), 0.12, -0.2, smooth(4.2, 4.8, t) * (1 - smooth(9.2, 9.8, t))); }
    else o.tag('Crack', R.point(0, [arch[0], arch[1], arch[2]]), -0.16, 0.2, smooth(7.2, 7.8, t) * (1 - smooth(9.2, 9.8, t)), '255,150,130');
    o.notes(i ? 'Untested in people' : '', smooth(3, 3.6, t));
  }, { stillAt: 0 });
  return null;
}

/* ================= 5. trade-off: the shape ================= */
export async function shape(ctx) {
  const kit = ctx.kit, { lerp, smooth } = kit;
  const st = ctx.story([{ label: 'Balance', s: 3.6 }, { label: 'Ape-like', s: 4.6, turn: true }, { label: 'Overshot', s: 4.6 }, ], { hold: 1.2, still: 6.8 });
  const R = await rig(ctx, []);
  if (!R) return null;
  const { S } = R, I = 1, L = R.level[I], me = R.vert[I], G = me.geometry.attributes, base = G.position.array.slice(), n = base.length / 3, loc = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { const x = base[k * 3], y = base[k * 3 + 1] - L.c[1], z = base[k * 3 + 2] - L.c[2]; loc[k * 3] = x; loc[k * 3 + 1] = y * L.fy + z * L.fz - L.back; loc[k * 3 + 2] = y * L.uy + z * L.uz; }
  // ape: the body as deep as it is wide, the arch close behind it. over: the body's back edge lower (wedged), joints close together.
  let was = '';
  const morph = (ape, over) => {
    const key = ape.toFixed(3) + over.toFixed(3); if (key === was) return; was = key;
    for (let k = 0; k < n; k++) {
      let x = loc[k * 3], f = loc[k * 3 + 1], u = loc[k * 3 + 2];
      const body = smooth(-0.004, 0.003, f), rear = 1 - body, bodyF = f;
      x *= 1 - 0.15 * ape * body; f += body * ape * bodyF * 0.34; u *= 1 - body * 0.16 * ape * smooth(0.012, 0.036, bodyF);
      f += rear * 0.0085 * ape * smooth(0.002, -0.012, f);
      u *= 1 - 0.24 * over * body * smooth(0.026, 0.0, bodyF);
      x *= 1 - 0.3 * over * rear * smooth(0.034, 0.024, Math.abs(x)); f -= rear * 0.0035 * over;
      f += L.back;
      G.position.array[k * 3] = x; G.position.array[k * 3 + 1] = L.c[1] + f * L.fy + u * L.uy; G.position.array[k * 3 + 2] = L.c[2] + f * L.fz + u * L.uz;
    }
    G.position.needsUpdate = true; me.geometry.computeVertexNormals();
  };
  for (let k = 0; k < n; k++) G.shade.array[k] = Math.max(0.78, G.shade.array[k]);                 // its baked shadow came from the discs, which are not here
  for (const m of R.all) m.visible = m === me;
  const d = R.disc[I + 1], under = R.disc[I]; d.visible = true; under.visible = true;
  for (const m of [d, under]) { m.material.transparent = true; m.material.depthWrite = false; }
  const top = { target: R.at(I, 0, -0.004, 0.004), size: [0.1, 0.094], yaw: 0.0, pitch: 1.12 }, fwd = -Math.PI / 2, quarter = { target: R.at(I, 0, 0.002, 0.004), size: [0.094, 0.088], yaw: fwd + 0.85, pitch: 0.62 };
  top.yaw = fwd + 0.001; top.pitch = 1.1;
  const rear = { target: R.at(I, 0, -0.012, -0.002), size: [0.09, 0.084], yaw: fwd + 0.6, pitch: 0.36 };
  const path = LK.shots(kit, [{ at: 0, ...top }, { at: 3.4, ...top }, { at: 5.6, ...top, size: [0.096, 0.09] }, { at: 7, ...quarter }, { at: 8, ...quarter }, { at: 9.8, ...top, size: [0.096, 0.09] }, { at: 10.8, ...top }, { at: 12.2, ...rear }, { at: 12.8, ...rear }]);
  const cam = {}, pit = R.at(I, 0, 0.016, 0.0145), pars = R.at(I, 0.0155, -0.0165, -0.002);
  me.material.uniforms.uCrackC.value.set(...pars);
  await S.run((mix, i, box) => {
    const t = st.t, ape = smooth(3.8, 5.2, t) * (1 - smooth(8.2, 9.4, t)), over = smooth(8.6, 9.8, t), burst = smooth(6.2, 7.2, t) * (1 - smooth(8, 8.6, t)), crack = smooth(11.2, 12.2, t);
    morph(ape, over);
    R.pose({});
    d.position.set(0, (0.03 - 0.028 * burst) * L.uy, (0.03 - 0.028 * burst) * L.uz); d.material.uniforms.uAlpha.value = 0.75 * smooth(5.4, 6.2, t) * (1 - smooth(8, 8.6, t)); d.material.uniforms.uBulge.value = 0.003 * burst;
    under.visible = false;
    R.glow(me, 0, pit, 0.0115, [0.75, 0.14, 0.08], burst); R.glow(me, 1, pit, 0.0055, [0.12, 0.01, 0.01], burst);
    R.glow(me, 2, pars, 0.012, RED, crack * (0.45 + 0.1 * Math.sin(t * 6))); me.material.uniforms.uCrack.value = crack;
    path(t, 0, cam); S.look(box, cam);
    const o = words(S, kit, box);
    o.tag('Heart-shaped', R.at(I, 0.016, 0.026, 0.012), 0.1, -0.12, smooth(0.3, 0.9, t) * (1 - smooth(3.4, 4, t)));
    o.tag('Round, short arch', R.at(I, 0.012, 0.03, 0.012), 0.06, -0.12, ape * smooth(4.6, 5.2, t) * (1 - smooth(5.8, 6.3, t)));
    o.tag('Disc breaks in', pit, 0.14, -0.2, burst, '255,150,130');
    o.tag('Narrow-set joints', R.at(I, 0.014, -0.03, 0), 0.1, 0.12, over * (1 - smooth(10.8, 11.2, t)));
    o.tag('Arch cracks', pars, 0.12, 0.2, smooth(11.6, 12.2, t), '255,150,130');
    o.note('Exaggerated', Math.max(ape, over));
  }, { stillAt: 0 });
  return null;
}
