// Eyes: three stories in lit 3D scenes: flicker, options, mantis.
// Science and the values used but not shown: docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const { makeGlobe, lightCone } = await import('./globe.js' + Q);
const canvasTex = (THREE, w, h, paint, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
const wood = (kit, a, b) => (g, w, h) => { const r = kit.rng(9); g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 240; i++) { const y = r() * h; g.strokeStyle = b + (0.04 + 0.12 * r()) + ')'; g.lineWidth = 0.6 + r() * 2.4; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 24) g.lineTo(x, y + Math.sin(x * 0.011 + i) * 4 + Math.sin(x * 0.03 + i * 2) * 1.6); g.stroke(); } };

/* ================= flicker ================= */
export async function flicker(ctx) {
  const kit = ctx.kit, { lerp, smooth, TAU } = kit;
  const F0 = 10, F1 = 160, kOf = (f) => Math.log(f / F0) / Math.log(F1 / F0);
  const FUSE = [60, 140];                    // above this the flashes fuse into steady light: original (Tim's ~60 Hz), perfect (>100 Hz; not shown)
  const st = ctx.story([{ label: 'Slow', s: 3 }, { label: 'Faster', s: 3 }, { label: 'Fused', s: 3.4, turn: true }, { label: 'Ball', s: 4 }], { hold: 0.6, still: 11.3 });
  let held = null;
  const sl = ctx.slider({ label: 'Speed', min: 0, max: 1, value: kOf(24), ticks: [{ at: kOf(60), label: '60 Hz' }, { at: kOf(100), label: '100 Hz' }], onInput: (k) => { st.hold(5); held = { k, t: st.t }; } });
  ctx.tag('Slow motion');
  const s3 = await ctx.three({ fov: 30, near: 0.1, far: 60, alpha: false });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  if (!await ctx.body(s3, {}) || ctx.dead) return null;
  scene.environmentIntensity = 0.16; camera.children.forEach((l) => { if (l.isLight) l.intensity *= 0.14; });
  const M = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, ...o });
  const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  // the room: a wall with a window's light on it, a desk, a lamp, some books, a cup
  const wall = canvasTex(THREE, 512, 512, (g, w, h) => { const r = kit.rng(2); g.fillStyle = '#a98f78'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '70,50,40' : '230,210,190') + ',.05)'; g.fillRect(r() * w, r() * h, 2 + r() * 7, 2 + r() * 7); } });
  add(new THREE.PlaneGeometry(26, 16), M(0xffffff, { map: wall, roughness: 0.95 }), 0, 3, -2.6);
  const desk = canvasTex(THREE, 1024, 256, wood(kit, '#7a4a2a', 'rgba(40,18,6,'), 1.6, 1.4);
  const dk = add(new THREE.BoxGeometry(16, 0.3, 7), M(0xffffff, { map: desk, roughness: 0.35, clearcoat: 0.4 }), 0, -1.62, 0.6); dk.receiveShadow = true;
  for (const [x, y, w, h, c] of [[-3.1, -1.3, 2.2, 0.34, 0x7c2430], [-3.0, -0.98, 2.0, 0.3, 0x24506e], [-3.15, -0.7, 1.9, 0.26, 0xb98a3a]]) { add(new THREE.BoxGeometry(w, h, 1.5), M(c, { roughness: 0.6 }), x, y, -0.9).rotation.y = 0.1 + x * 0.06; add(new THREE.BoxGeometry(w * 0.97, h * 0.72, 1.44), M(0xe8dcc4, { roughness: 0.9 }), x + 0.04, y, -0.86).rotation.y = 0.1 + x * 0.06; }
  const cup = new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.34, 0.06], [0.4, 0.7], [0.36, 0.7], [0.3, 0.08], [0, 0.08]].map((p) => new THREE.Vector2(...p)), 40); add(cup, M(0x2c8c7c, { clearcoat: 1, side: THREE.DoubleSide }), 2.15, -1.46, 1.1);
  add(new THREE.TorusGeometry(0.2, 0.05, 12, 28), M(0x2c8c7c, { clearcoat: 1 }), 2.55, -1.1, 1.1);
  // the lamp whose light comes in flashes
  const lamp = new THREE.Group(); scene.add(lamp); lamp.position.set(2.3, 1.75, -0.7);
  const shade = new THREE.CylinderGeometry(0.42, 0.95, 0.95, 48, 1, true); const shadeM = new THREE.MeshStandardMaterial({ color: 0xe8c890, emissive: 0xffb45a, emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.9 }); add(shade, shadeM, 0, 0, 0, lamp);
  add(new THREE.CylinderGeometry(0.05, 0.05, 3, 16), M(0x8a7040, { metalness: 0.9, roughness: 0.3 }), 0, -1.6, 0, lamp); add(new THREE.CylinderGeometry(0.5, 0.56, 0.12, 40), M(0x8a7040, { metalness: 0.9, roughness: 0.3 }), 0, -3.12, 0, lamp);
  const light = new THREE.PointLight(0xffd9a0, 10, 16, 1.6); light.position.set(2.0, 1.2, 1.1); scene.add(light);
  const halo = add(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 128, 128, (g) => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,210,140,.75)'); a.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 2.3, 1.5, -1.6);
  // the fan
  const fan = new THREE.Group(); scene.add(fan); fan.position.set(-0.25, 0.25, 0);
  const steel = M(0xcfd6dc, { metalness: 0.9, roughness: 0.25 }), paint = M(0x1f6f78, { roughness: 0.3, clearcoat: 1 });
  add(new THREE.CylinderGeometry(0.62, 0.78, 0.18, 48), paint, 0, -1.63, -0.2, fan); add(new THREE.CylinderGeometry(0.11, 0.15, 1.2, 24), paint, 0, -1.0, -0.35, fan);
  const motor = add(new THREE.CapsuleGeometry(0.3, 0.4, 8, 28), paint, 0, 0, -0.5, fan); motor.rotation.x = Math.PI / 2;
  for (const z of [-0.24, 0.26]) { add(new THREE.TorusGeometry(1.34, 0.035, 10, 90), steel, 0, 0, z, fan); }
  const wireG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.16, 0.36], [0.7, 0.37], [1.15, 0.33], [1.34, 0.26]].map(([r, z]) => new THREE.Vector3(r, 0, z))), 20, 0.011, 6);
  const wires = new THREE.InstancedMesh(wireG, steel, 36), o = new THREE.Object3D(); for (let i = 0; i < 36; i++) { o.rotation.set(0, 0, (i / 36) * TAU); o.updateMatrix(); wires.setMatrixAt(i, o.matrix); } fan.add(wires);
  for (const r of [0.5, 0.92]) add(new THREE.TorusGeometry(r, 0.012, 6, 70), steel, 0, 0, 0.365, fan);
  const badge = add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 36), M(0xb83a30, { clearcoat: 1 }), 0, 0, 0.38, fan); badge.rotation.x = Math.PI / 2;
  const shape = new THREE.Shape(); shape.moveTo(0.14, -0.1); shape.bezierCurveTo(0.45, -0.42, 0.9, -0.62, 1.16, -0.34); shape.bezierCurveTo(1.3, -0.05, 1.15, 0.42, 0.85, 0.42); shape.bezierCurveTo(0.5, 0.4, 0.32, 0.16, 0.14, 0.1);
  const bg = new THREE.ShapeGeometry(shape, 24); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getY(i) * -0.36 + 0.05 * p.getX(i)); bg.computeVertexNormals(); }
  const bladeM = M(0xd9472f, { roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide });
  const blades = new THREE.Group(); fan.add(blades); for (let i = 0; i < 3; i++) { const b = add(bg, bladeM, 0, 0, 0, blades); b.rotation.z = (i / 3) * TAU; } add(new THREE.SphereGeometry(0.2, 28, 18), bladeM, 0, 0, 0.05, blades).scale.z = 0.7;
  const blurT = canvasTex(THREE, 256, 256, (g) => { const a = g.createRadialGradient(128, 128, 8, 128, 128, 126); a.addColorStop(0, 'rgba(225,84,58,.95)'); a.addColorStop(0.3, 'rgba(222,90,66,.72)'); a.addColorStop(0.8, 'rgba(214,92,70,.5)'); a.addColorStop(0.97, 'rgba(214,92,70,.34)'); a.addColorStop(1, 'rgba(214,92,70,0)'); g.fillStyle = a; g.fillRect(0, 0, 256, 256); for (let r = 22; r < 122; r += 5) { g.strokeStyle = 'rgba(255,190,160,' + (r % 3 ? 0.06 : 0.12) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(128, 128, r, 0, TAU); g.stroke(); } });
  const blurM = new THREE.MeshBasicMaterial({ map: blurT, transparent: true, depthWrite: false }), blur = add(new THREE.CircleGeometry(1.24, 64), blurM, 0, 0, 0.06, fan);
  // the ball thrown across in front
  const ballT = canvasTex(THREE, 256, 128, (g, w, h) => { g.fillStyle = '#c9e23c'; g.fillRect(0, 0, w, h); const r = kit.rng(7); for (let i = 0; i < 3000; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '120,150,20' : '250,255,170') + ',.14)'; g.fillRect(r() * w, r() * h, 2, 2); } g.strokeStyle = '#f7f7ea'; g.lineWidth = 8; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, h / 2 + Math.sin((x / w) * TAU * 2) * h * 0.26); g.stroke(); });
  const N = 22, balls = Array.from({ length: N }, () => add(new THREE.SphereGeometry(0.3, 32, 22), new THREE.MeshStandardMaterial({ map: ballT, roughness: 0.95, transparent: true })));
  const cam = ctx.cam3(camera, [{ at: 0, pos: [1.5, 0.9, 10.2], look: [0.2, 0.0, 0] }, { at: 4.2, pos: [0.7, 0.4, 7.4], look: [-0.1, 0.12, 0] }, { at: 9, pos: [-0.3, 0.5, 6.6], look: [-0.15, 0.15, 0] }, { at: 13.4, pos: [-0.9, 0.5, 8.6], look: [0, 0.1, 0] }]);
  ctx.loop(() => {
    const t = st.t;
    if (held && held.t !== t) held = null;
    const k = held ? held.k : lerp(kOf(54), kOf(86), st.span(0.8, 7.2)), f = F0 * Math.pow(F1 / F0, k);
    if (!held) sl.set(k);
    s3.sides((i, a) => {
      cam.apply(t, a);
      const fused = smooth(FUSE[i] * 0.8, FUSE[i] * 1.1, f);
      const rate = 2.2, s = 0.5 + 0.5 * Math.sin(t * rate * TAU * 0.5 - 1), pulse = lerp(lerp(0.42, 1, s * s * (3 - 2 * s)), 0.78, Math.max(fused, i ? smooth(100, 150, f) : fused));   // gentle, about one a second: never a flash
      light.intensity = 34 * pulse; shadeM.emissiveIntensity = 1.5 * pulse; halo.material.opacity = 0.9 * pulse;
      blades.rotation.z = t * 1.9 + 0.5 * Math.sin(t * 0.7); bladeM.transparent = fused > 0.01; bladeM.opacity = 1 - fused; blades.visible = fused < 0.99; blur.visible = fused > 0.01; blurM.opacity = fused * (0.55 + 0.45 * pulse);
      fan.rotation.y = 0.16 * Math.sin(t * 0.35);
      const u = (t - 9.2) / 3.4, at = (q) => [lerp(-2.7, 2.7, q), -0.95 + 3.4 * q * (1 - q) * 1.1 + 0.2, 1.5];
      balls.forEach((b, j) => {
        const back = (j / (N - 1)) * 0.2, q = u - back, on = q > 0 && q < 1;
        b.visible = on && (j === 0 ? fused < 0.98 : fused > 0.02); if (!b.visible) return;
        b.position.set(...at(q)); b.rotation.set(q * 6, 0, -q * 9); b.material.opacity = j === 0 ? (fused > 0.02 ? 0.28 : 1) : fused * 0.16 * (1 - j / N); b.material.depthWrite = j === 0;
      });
    });
  });
  return null;
}

/* ================= options for the field of view ================= */
export async function options(ctx) {
  const kit = ctx.kit, { clamp, lerp, smooth } = kit, DEG = Math.PI / 180;
  const AIR = 0xffd98a, SEA = 0x6edceb;
  const st = ctx.story([{ label: 'Field', s: 3.4 }, { label: 'Behind', s: 4, turn: true }, { label: 'Throw', s: 4.4 }], { hold: 1, still: 5.4 });
  let mode = 0;
  const keys = [
    [{ color: 'rgba(255,255,255,.75)', label: 'One eye' }, { color: ctx.accent, label: 'Both eyes' }],
    [{ color: 'rgb(255,217,138)', label: 'From air' }, { color: 'rgb(110,220,235)', label: 'From water' }],
  ];
  const key = ctx.legend(keys[0]);
  ctx.stepper({ label: 'Option', options: ['~340°', 'Independent', 'Air/water'], value: 0, onChange: (i) => { mode = i; key.set(keys[i === 2 ? 1 : 0]); st.go(0); } });
  const [sky, reef, eagle] = await Promise.all([ctx.image('eyes/sky.jpg'), ctx.image('eyes/reef.jpg'), ctx.image('eyes/eagle.webp')]);
  if (ctx.dead) return null;
  // behind the 3D: the air and the water, used by the third option
  const cover = (g, im, x, y, w, h, z = 1, dx = 0) => { if (!im) return; const s = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z, W = im.naturalWidth * s, H = im.naturalHeight * s; g.drawImage(im, x + (w - W) / 2 + dx * (W - w) / 2, y + (h - H) / 2, W, H); };
  const soft = (id, v, w, h, im, blur) => ctx.layer(id, w + 'x' + h, w, h, 1, (lg) => {
    if (!blur) { cover(lg, im, 0, 0, w, h, 1.12); return; }
    const c = document.createElement('canvas'); c.width = w; c.height = h; cover(c.getContext('2d'), im, 0, 0, w, h, 1.12);
    const n = 36, R = Math.min(w, h) * 0.05; for (let j = 0; j < n; j++) { const a = j * 2.39996, r = R * Math.sqrt((j + 0.5) / n); lg.globalAlpha = 1 / (j + 1); lg.drawImage(c, Math.cos(a) * r, Math.sin(a) * r); } c.width = 0;
  });
  ctx.canvas2d((g, v) => {
    if (mode !== 2) { cover(g, sky, 0, 0, v.w, v.h * 0.8, 1.1, Math.sin(st.t * 0.12) * 0.5); const gr = g.createLinearGradient(0, 0, 0, v.h); gr.addColorStop(0, 'rgba(14,24,40,.45)'); gr.addColorStop(0.6, 'rgba(28,44,42,.8)'); gr.addColorStop(1, '#22301c'); g.fillStyle = gr; g.fillRect(0, 0, v.w, v.h); return; }
    const t = st.t, y0 = v.h * lerp(0.3, 0.5, st.span(0, 3)), wave = (x) => y0 + Math.sin(x * 0.021 + t * 1.4) * 5 + Math.sin(x * 0.05 - t * 1.9) * 2.2, W = Math.round(v.w), H = Math.round(v.h), top = Math.round(H * 0.62);
    g.drawImage(soft('air', v, W, top, sky, 0), 0, y0 - top, W, top);
    if (eagle) { const q = clamp(t / 11.8), bw = Math.min(v.w * 0.46, v.h * 0.4), x = lerp(v.w + bw, -bw, q), y = y0 - v.h * 0.3 + Math.sin(t) * 5; g.drawImage(eagle, x - bw / 2, y - bw * 0.35, bw, bw * eagle.naturalHeight / eagle.naturalWidth); }
    g.save(); g.beginPath(); g.moveTo(0, v.h); for (let x = 0; x <= v.w + 8; x += 8) g.lineTo(x, wave(x)); g.lineTo(v.w, v.h); g.closePath(); g.clip();
    const drift = Math.sin(t * 0.35) * v.w * 0.03, hh = v.h - y0 + 12, sharpK = v.perfect ? 1 : 0;
    g.drawImage(soft('sea' + sharpK, v, W, Math.round(H * 0.72), reef, !sharpK), -v.w * 0.05 + drift, y0 - 12, v.w * 1.1, Math.max(hh, H * 0.72));
    const sh = g.createLinearGradient(0, y0, 0, v.h); sh.addColorStop(0, 'rgba(170,240,255,.42)'); sh.addColorStop(0.1, 'rgba(40,130,160,.14)'); sh.addColorStop(1, 'rgba(0,20,40,.5)'); g.fillStyle = sh; g.fillRect(0, 0, v.w, v.h); g.restore();
    g.strokeStyle = 'rgba(235,252,255,.85)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= v.w + 8; x += 8) g.lineTo(x, wave(x)); g.stroke();
  });

  const s3 = await ctx.three({ fov: 30, near: 0.05, far: 60 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const body = await ctx.body(s3, { show: { skin: { color: 0xb98a70, rough: 0.6, coat: 0.15 }, eyes: {} } });
  if (!body || ctx.dead) return null;
  const world = new THREE.Group(); scene.add(world);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.25, 0); body.group.position.y = -1.25; pivot.add(body.group); world.add(pivot);
  // the ground far below, so the air around the head is not empty
  const grass = canvasTex(THREE, 512, 512, (g, w, h) => { const r = kit.rng(12); g.fillStyle = '#2f4a22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h; g.strokeStyle = 'hsla(' + (70 + r() * 45) + ',' + (25 + r() * 25) + '%,' + (12 + r() * 30) + '%,.6)'; g.lineWidth = 0.8 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 7, y - 3 - r() * 10); g.stroke(); } }, 9, 9);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 })); floor.rotation.x = -Math.PI / 2; world.add(floor);
  scene.fog = new THREE.Fog(0x1c2c2a, 4, 10);
  // each eye's field: a sheet of light spreading from it
  const sheet = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uA: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uC: { value: new THREE.Color(ctx.accent) }, uR: { value: 1 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform vec2 uA[2]; uniform vec3 uC; uniform float uR, uT;
      float inside(vec2 f, float a) { float m = mod(a - (f.x + f.y) * 0.5 + 9.42477796, 6.28318531) - 3.14159265; return smoothstep(0.012, -0.012, abs(m) - (f.y - f.x) * 0.5); }
      void main() { float r = length(vP), a = atan(vP.x, vP.y); float l = inside(uA[0], a), g = inside(uA[1], a); float R = 1.62 * uR; float e = smoothstep(R, R - 0.02, r) * smoothstep(0.12, 0.3, r); float rim = exp(-abs(r - R + 0.02) * 60.0); float wave = 0.85 + 0.15 * sin(r * 16.0 - uT * 4.0); float both = l * g, one = max(l, g) - both; vec3 c = mix(vec3(1.0, 0.95, 0.85), uC, both); float al = (one * 0.2 + both * 0.6) * (0.45 + 0.55 * r / R) * wave + (one * 0.5 + both) * rim * 0.7; gl_FragColor = vec4(c, al * e); }` })); m.rotation.x = -Math.PI / 2; m.position.set(0, 1.585, 0.02); m.renderOrder = 5; world.add(m); return m; };
  const fov = sheet();
  // the bird of prey, and the ball
  const tex = eagle ? new THREE.Texture(eagle) : null; if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; }
  const bird = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.845), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); bird.renderOrder = 8; world.add(bird);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 128, 128, (g) => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,.9)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); }), color: 0xffe9c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glow.renderOrder = 7; world.add(glow);
  const ballM = new THREE.MeshPhysicalMaterial({ color: 0xe4552e, roughness: 0.5, transparent: true, fog: false }), balls = Array.from({ length: 9 }, (_, j) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 28, 20), j ? ballM.clone() : ballM); m.renderOrder = 9; world.add(m); return m; });
  const lineM = new THREE.MeshBasicMaterial({ color: ctx.accent, transparent: true, opacity: 0.8, fog: false }), lines = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 8), lineM.clone()); m.renderOrder = 9; world.add(m); return m; });
  const eyes = [new THREE.Vector3(-0.031, 1.5958, 0.06), new THREE.Vector3(0.031, 1.5958, 0.06)];
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 64, 64, (g) => { const a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(0,0,0,.6)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, fog: false })); shadow.rotation.x = -Math.PI / 2; world.add(shadow);

  // the opened eye, half under water
  const gl = makeGlobe(THREE, ctx); scene.add(gl.group); gl.rec.visible = false; gl.fibers.forEach((f) => { f.visible = false; }); gl.pit.visible = false; gl.nerve.visible = true;
  const cones = [AIR, AIR, SEA, SEA, SEA].map((c) => { const m = lightCone(THREE, c); gl.group.add(m.mesh); return m; });
  const flap = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.5, 6, 16), new THREE.MeshPhysicalMaterial({ color: 0x3e678c, roughness: 0.5 })); flap.rotation.z = Math.PI / 2; flap.position.set(0, 0, 0.8); gl.group.add(flap);

  const cam = ctx.cam3(camera, [{ at: 0, pos: [0.45, 1.86, 1.35], look: [0, 1.5, 0] }, { at: 3, pos: [0.75, 2.4, 1.55], look: [0, 1.48, -0.1] }, { at: 6.4, pos: [0.7, 2.15, 1.75], look: [-0.05, 1.56, -0.3] }, { at: 8.6, pos: [1.35, 1.9, 1.25], look: [0.02, 1.52, 0.2] }, { at: 11.8, pos: [1.2, 1.8, 1.2], look: [0, 1.53, 0.15] }]);
  const camE = ctx.cam3(camera, [{ at: 0, pos: [10, 1.2, 4.6], look: [0, 0, 0.6] }, { at: 4, pos: [6.4, 0.5, 1.4], look: [0, 0, 0.1] }, { at: 8, pos: [5.2, 0.3, 0.6], look: [0, 0, 0] }, { at: 11.8, pos: [6, 0.4, 1.2], look: [0, 0, 0.2] }]);
  const tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), accent = new THREE.Color(ctx.accent);
  const join = (m, a, b, op) => { tmp.copy(b).sub(a); const l = tmp.length(); m.position.copy(a).addScaledVector(tmp, 0.5); m.quaternion.setFromUnitVectors(up, tmp.normalize()); m.scale.set(1, l, 1); m.material.opacity = op; m.visible = op > 0.01; };
  ctx.loop(() => s3.sides((i, a) => {
    const t = st.t, water = mode === 2; world.visible = !water; gl.group.visible = water; scene.fog.far = 10;
    if (water) {
      camE.apply(t, a);
      const on = st.span(1.6, 3.6); gl.setLens(0.5, 0.4); flap.visible = !!i;
      const seaR = i ? 0.02 : 0.42, zb = i ? -0.9 : -1.9;
      cones[0].set([0, 1.5, 4.4], 0.02, [0, i ? 0.15 : 0, 0.6], i ? 0.1 : 0.2, 0.2 * on); cones[1].set([0, i ? 0.15 : 0, 0.6], i ? 0.1 : 0.2, [0, -0.42, -0.79], 0.012, 0.42 * on);
      cones[2].set([0, -1.5, 4.4], 0.02, [0, i ? -0.15 : 0, 0.6], i ? 0.1 : 0.2, 0.22 * on); cones[3].set([0, i ? -0.15 : 0, 0.6], i ? 0.1 : 0.2, [0, 0.4, -0.8], i ? 0.012 : 0.17, 0.4 * on); cones[4].set([0, 0.4, -0.8], seaR * 0.4, [0, 0.72, zb], 0.004, i ? 0 : 0.16 * on);
      return;
    }
    cam.apply(t, a);
    const open = 0.2 + 0.36 * st.span(0, 2.6), ind = i && mode === 1, w1 = -70 + 52 * Math.sin(t * 0.9), w2 = 66 + 56 * Math.sin(t * 0.7 + 1.3);
    const F = !i ? [[-95, 60], [-60, 95]] : ind ? [[w1 - 80, w1 + 80], [w2 - 80, w2 + 80]] : [[-170, 12], [-12, 170]];
    // + = to the right on screen from above, which is the body's own left
    const u = fov.material.uniforms; F.forEach((f, j) => u.uA.value[j].set(f[0] * DEG, f[1] * DEG)); u.uC.value = accent; u.uR.value = open; u.uT.value = t; fov.rotation.z = Math.PI; fov.scale.x = -1;
    // the bird comes in from behind
    const q = clamp((t - 2.6) / 5.4), ang = lerp(169, 168, smooth(0, 1, q)) * DEG, r = lerp(2.6, 0.5, smooth(0, 0.85, q)), vis = smooth(0, 0.08, q) * (1 - smooth(0.86, 1, q));
    bird.position.set(Math.sin(ang) * r, 1.74 + 0.4 * (1 - q) + 0.05 * Math.sin(t * 2), Math.cos(ang) * r); bird.quaternion.copy(camera.quaternion); bird.scale.setScalar(0.62); bird.material.opacity = vis; bird.visible = vis > 0.01;
    const deg = ((ang / DEG + 180) % 360) - 180, hit = F.some((f) => { const m = ((deg - (f[0] + f[1]) / 2 + 540) % 360 + 360) % 360 - 180; return Math.abs(m) < (f[1] - f[0]) / 2; });
    const seen = hit ? smooth(2.1, 1.5, r) : 0; bird.material.color.setRGB(lerp(0.2, 1.5, seen), lerp(0.22, 1.4, seen), lerp(0.28, 1.2, seen));
    glow.position.copy(bird.position); glow.quaternion.copy(camera.quaternion); glow.scale.setScalar(0.95); glow.material.opacity = 0.75 * seen * vis; glow.visible = seen > 0.01;
    shadow.position.set(bird.position.x, 0.01, bird.position.z); shadow.material.opacity = 0.6 * vis; shadow.visible = true;
    // the throw: both eyes on it give its distance; one eye alone does not
    const z = clamp((t - 7.6) / 2.3), after = clamp((t - 9.9) / 1.6), depth = !i;
    const p = new THREE.Vector3(lerp(0.25, depth ? -0.02 : 0.0, z), lerp(1.45, 1.6, z) + 0.45 * Math.sin(z * Math.PI), lerp(2.1, 0.12, z));
    if (after > 0) { if (depth) p.set(lerp(-0.02, -0.3, after), 1.6 - 0.1 * after - 0.5 * after * after, lerp(0.12, -1.9, after)); else p.set(lerp(0, 0.5, after), 1.6 + 0.5 * after - 1.3 * after * after, lerp(0.12, 1.1, after)); }
    const show = smooth(0, 0.06, z) * (1 - smooth(0.7, 1, after)), doubt = depth ? 0 : smooth(0.1, 0.4, z) * (1 - smooth(0.85, 1, z));
    balls.forEach((b, j) => { if (!j) { b.position.copy(p); b.material.opacity = show; } else { const s = (j - 4.5) / 4.5; tmp.copy(p).sub(eyes[1]); b.position.copy(eyes[1]).addScaledVector(tmp, 1 + 0.4 * s); b.material.opacity = 0.2 * doubt * show; b.material.depthWrite = false; } b.visible = b.material.opacity > 0.01; });
    const lk = show * smooth(0.08, 0.3, z) * (1 - smooth(0.0, 0.25, after)); join(lines[0], eyes[0], p, depth ? 0.75 * lk : 0); join(lines[1], eyes[1], p, (depth ? 0.75 : 0.4) * lk);
    // ducks in time, or takes it on the brow
    const duck = depth ? smooth(0.72, 0.98, z) * (1 - smooth(0.6, 1, after)) : 0, knock = depth ? 0 : Math.exp(-after * 5) * smooth(0, 0.06, after) * (after > 0 ? 1 : 0);
    pivot.rotation.set(-0.16 * knock + 0.12 * duck, 0, -0.34 * duck); fov.rotation.y = 0; fov.position.y = 1.585 - 0.05 * duck;
  }));
  return null;
}

/* ================= trade-off: twelve receptor types, worse at telling colors apart ================= */
// A wavelength of light (nanometres) as a screen color. Approximation after Bruton; never printed.
function hue(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  const k = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? 0.3 + 0.7 * (780 - nm) / 80 : 1, c = (x) => Math.pow(Math.max(0, x) * k, 0.8);
  return [c(r), c(g), c(b)];
}
export async function mantis(ctx) {
  const kit = ctx.kit, { clamp, lerp } = kit;
  const HUMAN = [[420, 26], [534, 42], [564, 46]];                                // three broad receptor types: peak, width
  const SHRIMP = Array.from({ length: 12 }, (_, i) => [412 + i * 25, 10]);         // twelve narrow ones
  const st = ctx.story([{ label: 'Beads', s: 2.8 }, { label: 'Answer', s: 3.4 }, { label: 'Verdict', s: 4, turn: true }], { hold: 1.4, still: 8.6 });
  let quiz = null, round = 0;
  ctx.action({ label: 'Odd one?', onPress: () => { round++; quiz = { odd: [1, 2, 0, 2, 1, 0, 0, 1][round % 8], nm: 505 + ((round * 37) % 90), pick: -1, t: st.t }; st.hold(9); } });
  const s3 = await ctx.three({ fov: 30, near: 0.1, far: 60, alpha: false });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  if (!await ctx.body(s3, {}) || ctx.dead) return null;
  scene.environmentIntensity = 0.55;
  const tray = canvasTex(THREE, 1024, 512, wood(kit, '#3a2a22', 'rgba(16,8,4,'), 2, 1.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ map: tray, roughness: 0.95, envMapIntensity: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.7; scene.add(floor);
  scene.fog = new THREE.Fog(0x100c0c, 9, 20); scene.background = new THREE.Color(0x100c0c);
  const blob = canvasTex(THREE, 128, 128, (g) => { const a = g.createRadialGradient(64, 64, 4, 64, 64, 64); a.addColorStop(0, 'rgba(0,0,0,.85)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
  const streak = canvasTex(THREE, 256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const r = kit.rng(5); for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(0,0,0,' + (0.04 + 0.1 * r()) + ')'; g.lineWidth = 2 + r() * 8; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 40, w * 0.7, y + (r() - 0.5) * 40, w, y); g.stroke(); } });
  const beads = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 48, 36), new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: streak, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 })); const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = -0.69; scene.add(m, s); const l = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 64, 64, (g) => { const a = g.createRadialGradient(32, 32, 2, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,.5)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); l.rotation.x = -Math.PI / 2; l.position.y = -0.685; scene.add(l); return { m, s, l }; });
  // the receptors: glass tubes that fill with what each one answers, one pair per receptor type
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  const tubes = [HUMAN, SHRIMP].map((set, e) => set.map(([pk, wd], j) => {
    const n = set.length, gap = e ? 0.225 : 0.62, x0 = (j - (n - 1) / 2) * gap, rad = e ? 0.046 : 0.11, hgt = 0.92;
    return [0, 1].map((b) => {
      const grp = new THREE.Group(); grp.position.set(x0 + (b ? 1 : -1) * rad * 1.08, -0.68, e ? 3.15 : 1.75); scene.add(grp);
      const g = new THREE.Mesh(new THREE.CapsuleGeometry(rad, hgt - rad * 2, 6, 20), glass); g.position.y = hgt / 2; g.renderOrder = 4; grp.add(g);
      const c = hue(pk), f = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.78, rad * 0.78, 1, 18), new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...c, THREE.SRGBColorSpace), emissive: new THREE.Color(...c.map((v) => v * 0.8)), emissiveIntensity: 0.5, roughness: 0.5, envMapIntensity: 0.4 })); grp.add(f);
      return { f, hgt, pk, wd };
    });
  }));
  // the two racks the tubes stand in
  const brass = new THREE.MeshPhysicalMaterial({ color: 0x8d6a35, metalness: 0.85, roughness: 0.35, clearcoat: 0.4 });
  const racks = [[2.35, 1.75, 0.3], [2.95, 3.15, 0.2]].map(([w, z, d]) => { const r = new THREE.Group(); for (const y of [0.05, 0.42]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, y < 0.1 ? 0.1 : 0.04, y < 0.1 ? d + 0.14 : 0.03), brass); m.position.set(0, y, y < 0.1 ? 0 : -d / 2 - 0.03); r.add(m); } for (const x of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.1), brass); m.position.set(x * w / 2, 0.24, -d / 2); r.add(m); } r.position.set(0, -0.7, z); scene.add(r); return r; });
  const cam = ctx.cam3(camera, [{ at: 0, pos: [0.5, 3.4, 5.6], look: [0, -0.2, 0.1] }, { at: 1.4, pos: [0.2, 3.3, 5.4], look: [0, -0.2, 0.1] }, { at: 3.4, pos: [0, 4.3, 7.4], look: [0, -0.4, 1.3] }, { at: 10.2, pos: [0, 4.1, 7.0], look: [0, -0.4, 1.35] }]);
  const A = 573, B = 583, col = new THREE.Color(), v3 = new THREE.Vector3();
  const spots = [];
  ctx.loop(() => s3.sides((i, a) => {
    const t = st.t; if (quiz && quiz.t !== t) quiz = null;
    cam.apply(quiz ? 1.4 : t, a);
    const roll = quiz ? 1 : st.span(0, 2.4), xs = quiz ? [-1.62, 0, 1.62] : [lerp(-1.25, -0.78, roll), lerp(1.25, 0.78, roll), 9];
    beads.forEach((b, j) => {
      const nm = quiz ? quiz.nm + (j === quiz.odd ? 7 : 0) : j ? B : A, c = hue(nm);
      b.m.position.set(xs[j], 0, 0); b.m.rotation.set(0.5, 0.4, -xs[j] / 0.7); col.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace); b.m.material.color.copy(col); b.l.material.color.copy(col);
      const lift = quiz && quiz.pick >= 0 && j === quiz.odd ? 0.45 : 0; b.m.position.y = lift; b.s.position.x = b.l.position.x = xs[j]; b.l.position.z = 0.4; b.m.visible = b.s.visible = b.l.visible = Math.abs(xs[j]) < 6;
      v3.copy(b.m.position).project(camera); spots[j] = [(v3.x + 1) / 2 * ctx.w, (1 - v3.y) / 2 * ctx.h];
    });
    const rise = quiz ? 0 : st.span(1.6, 3); racks.forEach((r) => { r.visible = rise > 0.01; r.scale.set(rise || 0.001, rise || 0.001, rise || 0.001); });
    tubes.forEach((set, e) => set.forEach((pair, n) => pair.forEach((p, b) => {
      const nm = b ? B : A, raw = Math.exp(-(((nm - p.pk) / p.wd) ** 2) / 2), k = e ? (n === 6 ? 0.86 : raw > 0.02 ? 0.12 : 0.03) : raw;      // the shrimp's answer is only which tube lit up, so both beads give one answer
      const fill = quiz ? 0.03 : st.span(2.6 + n * (e ? 0.07 : 0.28) + e * 0.5, 4 + n * (e ? 0.07 : 0.28) + e * 0.5), wob = 0.012 * Math.sin(t * 2.4 + n + b), h = Math.max(0.02, (k * 0.86 + wob * k) * fill) * p.hgt;
      p.f.scale.y = h; p.f.position.y = h / 2 + 0.03; p.f.material.emissiveIntensity = 0.04 + 0.16 * k * fill; const up = quiz ? 0 : st.span(1.8, 3.2); p.f.parent.scale.setScalar(Math.max(0.001, up)); p.f.parent.visible = up > 0.01;
    })));
  }));
  // the two verdicts, written beside their receptors
  ctx.canvas2d((g, v) => {
    const t = st.t, at = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * v.w, (1 - v3.y) / 2 * v.h]; };
    const pill = (s, x, y, a, hot, size) => { if (a <= 0.01) return; g.save(); g.globalAlpha = a; g.font = kit.font(size, 650); const w = g.measureText(s).width + size * 1.4, h = size * 2; x = clamp(x, w / 2 + 8, v.w - w / 2 - 8); g.fillStyle = hot ? ctx.accent : 'rgba(10,12,18,.8)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill(); g.fillStyle = hot ? '#06110d' : '#dfe5ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); g.restore(); };
    if (quiz) return;
    const s = clamp(v.h * 0.034, 12, 17), h = at(-1.9, -0.1, 1.75), m = at(-1.9, -0.95, 3.5), in1 = st.span(2.4, 3.2);
    pill('Human', h[0], h[1], in1, false, s); pill('Mantis shrimp', at(-0.9, -0.72, 3.6)[0], Math.min(v.h - s * 1.3, m[1] + s * 0.6), in1, false, s);
    const p1 = at(1.95, -0.1, 1.75); pill('Different', p1[0], p1[1], st.span(6.2, 6.9), true, s * 1.15); pill('Same', at(0.9, -0.72, 3.6)[0], Math.min(v.h - s * 1.3, m[1] + s * 0.6), st.span(7, 7.7), true, s * 1.15);
  });
  ctx.drag(ctx.stage, { start: (p) => { if (!quiz || quiz.pick >= 0) return; let best = 0; spots.forEach((s, j) => { if (Math.abs(s[0] - p.x) < Math.abs(spots[best][0] - p.x)) best = j; }); quiz.pick = best; }, move: () => {} });
  return null;
}
