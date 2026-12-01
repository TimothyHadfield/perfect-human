// Extra senses on land, in 3D: "Desert ant navigation".
// The walker is the site's own body (rig.js: the BodyParts3D skin on its joints) on dunes built here. Both
// wander out from the tent by the same winding way and turn for home. One keeps a running sum of every
// step and turn (the line to the tent) and walks straight back; the other has only the look of the dunes.
// The science and the values: docs/visual-sources.md.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

const Q = new URL(import.meta.url).search;
const { LUMBAR, NECK, ARM, LEG, loadBody } = await import('./rig.js' + Q);
const { orbit, thrift } = await import('./cam.js' + Q);
const { track, odo } = await import('./dive.js' + Q);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
// the dunes: two sets of sharp-crested ridges crossing, flat where the tent stands
const dune = (x, z) => {
  const a = x * 0.43 + 0.6 * Math.sin(z * 0.21 + 1.0), b = z * 0.31 - x * 0.17 + 0.8 * Math.sin(x * 0.16);
  const r1 = 1 - Math.abs(Math.sin(a)), r2 = 1 - Math.abs(Math.sin(b + 1.7));
  const h = 1.0 * r1 * r1 * (0.62 + 0.38 * Math.sin(z * 0.13)) + 0.55 * r2 * r2 + 0.04 * Math.sin(x * 1.9 + z * 1.3);
  return h * ramp(1.2, 5, Math.hypot(x, z));
};
const STEP = 0.72;                    // one footprint every so many metres
const OUT = [[0.7, 0.5], [2.5, 1.5], [5, 1.2], [6.5, 3.5], [5.2, 6.2], [7.5, 8.2], [10.5, 7.2], [11.5, 9.5]];

export async function ant(ctx) {
  const { smooth } = ctx.kit;
  const st = ctx.story([{ label: 'Wander', s: 6 }, { label: 'Turn', s: 1.6, turn: true }, { label: 'Way home', s: 6.2 }], { hold: 1.6, still: 12.4 });
  const s3 = await ctx.three({ fov: 40, near: 0.1, far: 160 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  const body = await loadBody(ctx, THREE, { bones: false, skin: 'solid', color: 0xd7a584 });
  if (ctx.dead) return null;
  if (!body || !body.shell) { ctx.stage.dataset.nogl = '1'; return null; }
  scene.add(body.mesh, body.shell);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;

  // sky, haze and a low sun: the light rakes across the dunes, so every crest shows
  const HAZE = [0.9, 0.8, 0.66], sunDir = new THREE.Vector3(-0.62, 0.36, -0.5).normalize();
  scene.fog = new THREE.FogExp2(new THREE.Color(...HAZE), 0.016);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uHaze: { value: new THREE.Color(...HAZE) } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uSun, uHaze; varying vec3 vP; void main() { vec3 n = normalize(vP); float s = max(dot(n, uSun), 0.0); vec3 c = mix(uHaze, vec3(0.3, 0.52, 0.8), smoothstep(0.0, 0.55, n.y)); c += vec3(1.0, 0.8, 0.5) * (0.35 * pow(s, 8.0) + 1.5 * smoothstep(0.9988, 0.9993, s)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  sky.renderOrder = -1; scene.add(sky);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0xd9b386, 0.85));
  const sun = new THREE.DirectionalLight(0xffe6c0, 3.0);
  sun.position.copy(sunDir).multiplyScalar(30); scene.add(sun);

  // the sand: relief from the mesh, grain and wind ripples from the shader (fading with distance)
  const sg = new THREE.PlaneGeometry(76, 76, 150, 150);
  sg.rotateX(-Math.PI / 2);
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) + 6, z = sp.getZ(i) + 4; sp.setXYZ(i, x, dune(x, z), z); }
  sg.computeVertexNormals();
  const sand = new THREE.MeshStandardMaterial({ color: 0xdcb07a, roughness: 0.95, metalness: 0 });
  sand.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vW;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ float nearK = exp(-distance(vW, cameraPosition) * 0.11);
  float grain = fract(sin(dot(floor(vW.xz * 150.0), vec2(12.9898, 78.233))) * 43758.5453);
  float ripple = sin((vW.x * 0.8 + vW.z * 0.6) * 34.0 + 3.0 * sin(vW.z * 1.7) + 2.0 * sin(vW.x * 1.1));
  float patchy = sin(vW.x * 0.9 + 1.3 * sin(vW.z * 0.7)) * sin(vW.z * 1.1 + 1.7);
  diffuseColor.rgb *= 0.94 + 0.2 * (grain - 0.5) * nearK + 0.07 * ripple * nearK + 0.05 * patchy; }`);
  };
  scene.add(new THREE.Mesh(sg, sand));

  // the tent: two sloping sides, a closed back, an open front, a pole at each end and guy lines
  const tent = new THREE.Group(), W = 1.15, L = 1.4, H = 1.5;
  const tri = (pts, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flat()), 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide })); };
  const A = [-W, 0, L], B = [W, 0, L], C = [0, H, L], D = [-W, 0, -L], E = [W, 0, -L], F = [0, H, -L];
  tent.add(tri([A, D, F, A, F, C], 0xe9dcc0), tri([B, C, F, B, F, E], 0xd9cbab), tri([D, E, F], 0xcdbf9f));
  tent.add(tri([A, [-0.34, 0, L], [-0.17, H * 0.85, L], A, [-0.17, H * 0.85, L], C], 0xe2d4b6), tri([B, C, [0.17, H * 0.85, L], B, [0.17, H * 0.85, L], [0.34, 0, L]], 0xe2d4b6));
  tent.add(tri([[-0.34, 0, L - 0.02], [0.34, 0, L - 0.02], [0, H * 0.93, L - 0.02]], 0x1c1612));
  const ropes = [];
  for (const z of [L, -L]) for (const x of [-1, 1]) ropes.push(0, H, z, x * 0.2, 0, z + Math.sign(z) * 1.5, x * W, H * 0.02, z, x * (W + 0.7), 0, z);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ropes), 3));
  tent.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x6b5a45 })));
  for (const z of [L, -L]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, H + 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.8 })); pole.position.set(0, (H + 0.12) / 2, z); tent.add(pole); }
  tent.rotation.y = 1.35; tent.position.set(-0.87, dune(-0.87, 0.14), 0.14);        // the door opens onto HOME, and toward the opening shot
  scene.add(tent);

  // the two walks: out together, then one wrong way and one straight home
  const paths = [track([...OUT, [9.8, 7.2], [8.7, 3.8], [9.6, 0.6], [12, -1.6], [13.6, -0.8]]), track([...OUT, [9.2, 7.6], [6, 5], [3, 2.6], [0.9, 0.75]])];
  const walked = odo([[0, 3.2], [5.5, 3.2], [6.3, 0.45], [7.4, 0.45], [8.3, 2.6], [13.0, 2.6], [13.8, 0.2]]), ALL = walked(13.8);
  const dist = (side, t) => walked(t) / ALL * paths[side].len;
  const p = [0, 0, 0, 0], q4 = [0, 0, 0, 0];

  // footprints, laid down step by step
  const printGeo = new THREE.PlaneGeometry(0.11, 0.27);
  printGeo.rotateX(-Math.PI / 2);
  const prints = paths.map((path) => {
    const n = Math.floor(path.len / STEP), m = new THREE.InstancedMesh(printGeo, new THREE.MeshBasicMaterial({ color: 0x8a6842, transparent: true, opacity: 0.55, depthWrite: false }), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      path.where((i + 0.5) * STEP, q4);
      const s = i % 2 ? 1 : -1, x = q4[0] - q4[3] * 0.11 * s, z = q4[1] + q4[2] * 0.11 * s;
      o.position.set(x, dune(x, z) + 0.02, z); o.rotation.set(0, Math.atan2(q4[2], q4[3]), 0); o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.frustumCulled = false; scene.add(m);
    return m;
  });
  // the running sum, drawn: one straight line from the walker to the tent, lying on the sand
  const K = 48, lp = new Float32Array((K + 1) * 6), li = [];
  for (let k = 0; k < K; k++) li.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setIndex(li);
  const line = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0x49f0d0, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }));
  line.frustumCulled = false; scene.add(line);
  const HOME = [0.5, 0.45];

  // the walk itself: legs and arms swing with the ground covered, so the feet do not slide
  const { bones } = body, e = new THREE.Euler(0, 0, 0, 'YXZ'), hip = body.pivots[0][1];
  const set = (i, x, y, z) => bones[i].quaternion.setFromEuler(e.set(x, y || 0, z || 0));
  function pose(x, z, dx, dz, d, go, look) {
    const ph = d * Math.PI * 2 / (STEP * 2), sw = Math.sin(ph);
    set(0, 0.07 * go, Math.atan2(dx, dz), 0);
    for (let i = 0; i < 6; i++) set(LUMBAR + i, 0.004, -0.022 * sw * go);
    for (let i = 0; i < 3; i++) set(NECK + i, -0.03, look / 3);
    for (let s = 0; s < 2; s++) {
      const a = ARM + 3 * s, l = LEG + 3 * s, sgn = s ? -1 : 1, w = Math.sin(ph + s * Math.PI), c = Math.cos(ph + s * Math.PI);
      set(l, (-0.46 * w - 0.06) * go, 0, sgn * 0.02);
      set(l + 1, 0.03 + (0.08 + 0.85 * Math.max(0, c)) * go);
      set(l + 2, 0.12 * Math.max(0, -c) * go);
      set(a, 0.42 * w * go, 0, sgn * 0.07);
      set(a + 1, -0.06 - (0.26 + 0.2 * Math.max(0, -w)) * go);
      set(a + 2, 0);
    }
    bones[0].position.set(x, dune(x, z) + hip - 0.035 * go + 0.022 * Math.cos(2 * ph) * go, z);
    bones[0].updateMatrixWorld(true);
  }

  const orb = orbit(ctx);
  thrift(ctx, renderer);
  function shoot(side, aspect) {
    const t = st.t, d = dist(side, t), path = paths[side];
    path.where(d, p);
    const go = clamp((dist(side, t + 0.05) - dist(side, t - 0.05)) / 0.1 / 2.2), lostK = side ? 0 : smooth(12.6, 13.6, t);
    pose(p[0], p[1], p[2], p[3], d, go, 0.7 * Math.sin(t * 1.9) * Math.max(lostK, side ? 0 : 0.5 * smooth(8.5, 10, t)) + (side ? 0 : 0.5 * Math.sin(t * 2.6) * st.span(6.2, 7.2) * (1 - st.span(7.4, 8.2))));
    prints[0].visible = side === 0; prints[1].visible = side === 1;
    prints[side].count = Math.max(0, Math.min(prints[side].instanceMatrix.count, Math.floor(d / STEP - 0.3)));
    line.visible = side === 1;
    if (side) {
      const hx = HOME[0] - p[0], hz = HOME[1] - p[1], hl = Math.hypot(hx, hz) || 1, nx = -hz / hl * 0.045, nz = hx / hl * 0.045;
      for (let k = 0; k <= K; k++) {
        const u = 0.03 + 0.97 * k / K, x = p[0] + hx * u, z = p[1] + hz * u, y = dune(x, z) + 0.05;
        lp[k * 6] = x + nx; lp[k * 6 + 1] = y; lp[k * 6 + 2] = z + nz; lp[k * 6 + 3] = x - nx; lp[k * 6 + 4] = y; lp[k * 6 + 5] = z - nz;
      }
      lg.attributes.position.needsUpdate = true;
      line.material.opacity = (0.5 + 0.4 * st.span(6, 7.4)) * (0.85 + 0.15 * Math.sin(t * 5));
    }
    // the camera: from the side as they leave the tent, then low behind; up for a look round at the turn; low again
    path.where(d - 2.2, q4);
    const ax = p[0] + 0.6 * p[2] - q4[0], az = p[1] + 0.6 * p[3] - q4[1], al = Math.hypot(ax, az) || 1;
    const high = st.span(5.2, 6.6) - st.span(7.6, 9.2), open = 1 - smooth(0.3, 2.8, t), a = Math.atan2(az / al, ax / al) + orb.yaw + 0.42 - 0.25 * high + 1.5 * open;
    const back = 3.6 + 1.4 * high + 2.0 * open, cx = p[0] - back * Math.cos(a), cz = p[1] - back * Math.sin(a), gy = dune(p[0], p[1]);
    camera.position.set(cx, Math.max(dune(cx, cz) + 0.5, gy + 1.55 + 2.0 * high + orb.lift * 3), cz);
    camera.fov = Math.atan(Math.tan(40 * Math.PI / 360) * Math.max(1, 1.05 / aspect)) * 360 / Math.PI;
    const far = 0.9 * (1 - open), tx = 0.45 * open * (tent.position.x - p[0]), tz = 0.45 * open * (tent.position.z - p[1]);   // opening shot: the tent and the walker leaving it
    camera.lookAt(p[0] + far * p[2] + tx, gy + 1.0 - 0.3 * high, p[1] + far * p[3] + tz);
    camera.updateMatrixWorld();
  }
  ctx.loop(() => { s3.sides(shoot); });
  return null;
}
