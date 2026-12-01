// Skin, screen 3: dark water. A fish swims past an arm and leaves a trail of swirls; sense organs in the
// skin feel it. The flow is a real velocity field (spreading vortices, shed left and right in turn), and
// every streak of light is a speck carried along by it.

const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);
const { bakeTissue, bake, TISSUE } = await import('./sweat.js' + Q);

const NV = 13, NO = 9;
// the swirls, the same in both languages: when, where and which way each was shed is in uV / V
const FIELD = `
uniform vec4 uV[${NV}];
vec2 sFlow(vec2 p, float t) { vec2 v = vec2(0.0);
  for (int k = 0; k < ${NV}; k++) { float a = t - uV[k].z; if (a < 0.0) continue;
    vec2 c = vec2(uV[k].x - 0.012 * a, uV[k].y - 0.2 * (1.0 - exp(-a * 0.42))); float rc = 0.03 + 0.007 * a; vec2 d = p - c; float q = dot(d, d);
    float s = uV[k].w * 0.016 * exp(-a * 0.07) * smoothstep(0.0, 0.25, a) * (1.0 - exp(-q / (rc * rc))) / (q + 1e-5); v += s * vec2(-d.y, d.x) ; }
  return v; }`;

export async function lateral(ctx) {
  const { clamp, lerp, smooth, ease, rng, TAU } = ctx.kit;
  const st = ctx.story([{ label: 'Dark water', s: 3 }, { label: 'Wake', s: 2.8 }, { label: 'Sense organ', s: 4.8, turn: true }, { label: 'Found', s: 3.8 }], { hold: 0.8, still: 13.4 });
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 36, near: 0.01, far: 20 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const body = await ctx.body(s3, { show: { skin: { keep: () => false } } });
  if (!body || ctx.dead) return null;
  body.group.visible = false;
  scene.environmentIntensity = 0.4;
  const r = rng(7);
  const V = [], fx = (t) => lerp(-0.78, 0.2, ease.inOut(clamp((t + 0.5) / 5.2)));
  const FY = 0.15;
  for (let k = 0; k < NV; k++) { const b = 0.5 + k * 0.3, sg = k % 2 ? 1 : -1; V.push(new THREE.Vector4(fx(b) - 0.17, FY - 0.005 + sg * 0.028, b, sg)); }
  const U = { uV: { value: V }, uT: { value: 0 }, uTau: { value: 0 }, uDim: { value: 0 }, uP: { value: 0 }, uO: { value: [] }, uA: { value: new Array(NO).fill(0) }, uBend: { value: 0 }, uShift: { value: 0 }, uBack: { value: 0 }, uPulse: { value: 0 }, uHit: { value: 0 }, uSp: { value: 0 } };
  const flow = (x, y, t) => { let vx = 0, vy = 0; for (const v of V) { const a = t - v.z; if (a < 0) continue; const cx = v.x - 0.012 * a, cy = v.y - 0.2 * (1 - Math.exp(-a * 0.42)), rc = 0.03 + 0.007 * a, dx = x - cx, dy = y - cy, q = dx * dx + dy * dy, s = v.w * 0.016 * Math.exp(-a * 0.07) * smooth(0, 0.25, a) * (1 - Math.exp(-q / (rc * rc))) / (q + 1e-5); vx -= s * dy; vy += s * dx; } return Math.hypot(vx, vy); };

  /* the water */
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShaderMaterial({ uniforms: U, depthWrite: false,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${R.NOISE} uniform float uT; varying vec2 vQ; void main() { float a = vQ.x * 2.2 + vQ.y * 0.9;
      float ray = sFbm(vec2(a * 1.6 + uT * 0.04, 2.0 + uT * 0.05)); vec3 c = mix(vec3(0.004, 0.014, 0.024), vec3(0.012, 0.06, 0.085), smoothstep(-1.2, 1.6, vQ.y));
      c += vec3(0.01, 0.06, 0.075) * smoothstep(0.45, 0.8, ray) * smoothstep(-0.6, 1.4, vQ.y);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` }));
  water.position.z = -1.6; water.renderOrder = -5; scene.add(water);

  /* the arm */
  const armMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xb98468, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, vertexColors: true }), U, {
    head: `attribute vec3 aRest; varying vec3 vRest;
//FRAG
varying vec3 vRest; uniform float uP, uT, uPulse, uDim; uniform vec3 uO[${NO}]; uniform float uA[${NO}]; ${R.NOISE}`,
    vert: 'vRest = aRest;',
    color: `diffuseColor.rgb *= 0.86 + 0.28 * sFbm(vRest.xy * 60.0);
      { vec2 f = sCells(vRest.xy / 0.0035); diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.16, 0.0, f.x); }
      float jelly = 0.0, ring = 0.0, hot = 0.0, line = 9.0, along = 0.0;
      for (int k = 0; k < ${NO}; k++) { float d = length(vRest - uO[k]); float m = smoothstep(0.0062, 0.0048, d); jelly = max(jelly, m); ring = max(ring, smoothstep(0.0086, 0.0066, d) - m); hot += uA[k] * (exp(-d * d / 0.00009) * 1.3 + 0.28 * exp(-d * d / 0.0007));
        if (k > 0) { vec3 a = uO[k - 1], b = uO[k] - a; float h = clamp(dot(vRest - a, b) / dot(b, b), 0.0, 1.0); float dl = length(vRest - a - b * h); if (dl < line) { line = dl; along = float(k) + h; } } }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.08, 0.06), ring * uP * 0.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.72, 0.75), jelly * uP * 0.8);
      float nerve = smoothstep(0.0035, 0.0012, line) * (1.0 - jelly);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.5, 0.3), nerve * uP * 0.35);`,
    rough: 'roughnessFactor = mix(roughnessFactor, 0.08, jelly * uP);',
    out: `float rimk = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.4);
      outgoingLight *= vec3(0.34, 0.46, 0.5); outgoingLight += vec3(0.03, 0.14, 0.18) * rimk;
      float wave = pow(0.5 + 0.5 * sin(along * 2.6 + uT * 11.0), 4.0);
      outgoingLight += uP * (vec3(0.2, 0.95, 0.85) * hot + vec3(0.06, 0.2, 0.22) * jelly + vec3(1.0, 0.72, 0.25) * nerve * uPulse * (0.25 + 1.3 * wave));
      outgoingLight = mix(outgoingLight, vec3(0.008, 0.036, 0.05), smoothstep(1.06, 1.25, vRest.y) * 0.85); if (sHash(gl_FragCoord.xy * 0.37) < smoothstep(1.23, 1.28, vRest.y)) discard;
      if (vRest.x < 0.168 + 0.1 * max(0.0, vRest.y - 1.12) || vRest.y > 1.29) discard;
      outgoingLight *= 1.0 - 0.96 * uDim;`,
  });
  const arm = await R.human(THREE, body.data, armMat, { keep: R.armKeep(1), split: 1 });
  if (ctx.dead) return null;
  const hold = new THREE.Group(); hold.rotation.z = Math.PI / 2; hold.position.set(1.13, -0.44, 0); hold.scale.setScalar(1.25); hold.add(arm.mesh); scene.add(hold);
  const P = arm.mesh.geometry.attributes.position;
  // a row of organs along the side that faces up and toward the viewer
  for (let k = 0; k < NO; k++) { const y = lerp(1.15, 0.82, k / (NO - 1)), ax = lerp(R.J.elbow[0], R.J.wrist[0], clamp((1.11 - y) / 0.25)), az = lerp(R.J.elbow[2], R.J.wrist[2], clamp((1.11 - y) / 0.25)); let b = -9, v = 0; for (let i = 0; i < P.count; i++) { if (Math.abs(P.getY(i) - y) > 0.008) continue; const e = (P.getX(i) - ax) * 0.5 + (P.getZ(i) - az) * 0.86; if (e > b) { b = e; v = i; } } U.uO.value.push(new THREE.Vector3(P.getX(v), P.getY(v), P.getZ(v))); }
  const spot = new THREE.Vector3(1.13 - 1.25 * U.uO.value[3].y, 1.25 * U.uO.value[3].x - 0.44, 1.25 * U.uO.value[3].z);

  /* the fish */
  const sw = R.swimMaterial(THREE, { top: 0x35505a, belly: 0x8fa8a8, spots: 1, rim: 0.55 });
  const fish = new THREE.Mesh(R.fish(THREE, R.TROUT), sw.mat);
  fish.scale.setScalar(0.3); fish.frustumCulled = false; scene.add(fish);
  for (const z of [0.041, -0.041]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0x060809, roughness: 0.05, clearcoat: 1 })); e.position.set(0.405, 0.016, z * 0.82); fish.add(e); }

  /* the flow: streaks carried by the field */
  const NS = 2600, quad = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0];
  const inst = (n, f) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quad), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(f(), i * 4); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
  const streaks = new THREE.Mesh(inst(NS, () => [r() * 1.6 - 0.8, r() * 0.62 - 0.28, (r() - 0.5) * 0.16, r()]), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `${FIELD} attribute vec4 aQ; uniform float uTau, uDim; varying vec2 vQ; varying vec3 vC; void main() {
      float life = 1.3, k = fract(uTau / life + aQ.w), age = k * life; vec2 p = aQ.xy, v = vec2(0.0), old = p; float t0 = uTau - age, h = age / 6.0;
      for (int j = 0; j < 6; j++) { v = sFlow(p, t0 + h * float(j)); old = p; p += v * h; }
      v = sFlow(p, uTau); float s = length(v); vec2 d = s > 1e-5 ? v / s : vec2(1.0, 0.0);
      float len = min(0.004 + s * 0.17, 0.05); float wd = 0.0009 + 0.0007 * smoothstep(0.02, 0.2, s);
      vec2 q = p - d * len * (1.0 - position.x) + vec2(-d.y, d.x) * position.y * wd;
      vQ = vec2(position.x, position.y); float fade = smoothstep(0.0, 0.2, k) * smoothstep(1.0, 0.7, k);
      vC = mix(vec3(0.05, 0.14, 0.17), mix(vec3(0.15, 0.75, 0.95), vec3(0.9, 1.0, 0.95), smoothstep(0.12, 0.4, s)), smoothstep(0.015, 0.14, s)) * fade * (1.0 - uDim);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(q, aQ.z, 1.0); }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main() { gl_FragColor = vec4(vC * vQ.x * (1.0 - vQ.y * vQ.y), 1.0); }' }));
  streaks.frustumCulled = false; streaks.renderOrder = 3; scene.add(streaks);

  /* ---- one sense organ, in a block of skin ---- */
  const tis = bakeTissue(THREE, renderer); U.uTis = { value: tis.texture };
  const skinTop = bake(THREE, renderer, 1536, 1024, `${R.NOISE} float sRo(vec2 p) { return smoothstep(0.0, 0.25, sCells(p * 9.0).x) * 0.02 + smoothstep(0.0, 0.25, sCells(p.yx * 24.0 + 4.0).x) * 0.006; } varying vec2 vQ; void main() { vec2 p = (vQ - 0.5) * vec2(1.8, 0.9); float e = 0.002, h = sRo(p); gl_FragColor = vec4(h / 0.026, (h - sRo(p + vec2(e, 0.0))) / e * 0.05 + 0.5, (h - sRo(p + vec2(0.0, e))) / e * 0.05 + 0.5, sFbm(p * 14.0)); }`);
  U.uTop = { value: skinTop.texture };
  const block = new THREE.Group(), core = new THREE.Group(); block.add(core); block.position.copy(spot); scene.add(block);
  const W = 0.85, D = 0.42, HH = 0.62, Z = D;
  const tissue = R.patch(new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 }), U, {
    head: `varying vec3 vB;
//FRAG
varying vec3 vB; uniform float uP; ${R.NOISE} ${TISSUE}`,
    vert: 'vB = position;',
    color: `vec3 tc = sTis(vec3(vB.x, vB.y * 0.82, vB.z) ); float pit = length(vec2(vB.x, (vB.y + 0.02) * 1.35)); tc = mix(tc, vec3(0.28, 0.1, 0.1) * (0.8 + 0.3 * sNoise(vB.xy * 30.0)), uP * smoothstep(0.31, 0.28, pit) * step(${(D - 0.01).toFixed(3)}, vB.z));
      diffuseColor.rgb = tc;`,
    out: 'outgoingLight *= vec3(0.62, 0.76, 0.82);',
  });
  const bg = new THREE.BoxGeometry(W * 2, HH, D * 2); bg.translate(0, -HH / 2, 0); core.add(new THREE.Mesh(bg, tissue));
  const topMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0x8a5844, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 }), U, {
    head: `varying vec3 vB; uniform sampler2D uTop;
//FRAG
varying vec3 vB; uniform sampler2D uTop;`,
    vert: 'vB = position; transformed.y += textureLod(uTop, position.xz / vec2(1.8, 0.9) + 0.5, 0.0).x * 0.026;',
    normal: '{ vec3 b = vec3(tp.y - 0.5, 0.0, tp.z - 0.5) * 20.0; normal = normalize(normal + (viewMatrix * vec4(b * 0.8, 0.0)).xyz); }',
    color: 'vec4 tp = texture2D(uTop, vB.xz / vec2(1.8, 0.9) + 0.5); diffuseColor.rgb *= (0.55 + 0.55 * tp.x) * (0.85 + 0.3 * tp.w);',
    out: 'outgoingLight *= vec3(0.6, 0.76, 0.84);',
  });
  const tg = new THREE.PlaneGeometry(W * 2, D * 2, 160, 90); tg.rotateX(-Math.PI / 2); core.add(new THREE.Mesh(tg, topMat));
  const tube = (pts, rad, mat, n = 80) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, rad, 10), mat); core.add(m); return m; };
  const ves = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const red = ves(0x8e1f1c), blue = ves(0x3a2c6c), wig = (y, a, f) => Array.from({ length: 14 }, (_, k) => [lerp(-W, W, k / 13), y + a * Math.sin(k * f), Z + 0.004]);
  tube(wig(-0.4, 0.012, 1.3), 0.016, red); tube(wig(-0.445, 0.012, 1.1), 0.02, blue);
  [-0.68, -0.44, 0.46, 0.7].forEach((x, i) => { const m = i % 2 ? blue : red; tube([[x, -0.4, Z + 0.002], [x + 0.02, -0.3, Z + 0.003], [x - 0.015, -0.2, Z + 0.003], [x, -0.1, Z + 0.002]], 0.01, m, 40); });
  // the organ
  const org = new THREE.Group(); core.add(org);
  const H = 0.6;   // the jelly's height
  const leanGL = `uniform float uBend; vec3 sLean(vec3 p) { float k = clamp(p.y / ${H.toFixed(2)}, 0.0, 1.2); float a = uBend * k * k; p.x += a * 0.34; p.y -= abs(a) * 0.1 * k; return p; }`;
  const cells = [], NC = 11;
  const pear = new THREE.LatheGeometry([[0, -0.15], [0.012, -0.148], [0.023, -0.13], [0.0285, -0.1], [0.027, -0.07], [0.02, -0.035], [0.0165, -0.012], [0.017, 0], [0, 0.004]].map(([a, b]) => new THREE.Vector2(a, b)).map((p) => p), 24);
  const supp = new THREE.LatheGeometry([[0, -0.2], [0.012, -0.195], [0.016, -0.16], [0.011, -0.09], [0.013, -0.03], [0.02, 0], [0, 0.006]].map(([a, b]) => new THREE.Vector2(a, b)), 16);
  const suppMat = new THREE.MeshPhysicalMaterial({ color: 0xa86a62, roughness: 0.45, clearcoat: 0.4 });
  const dish = (x) => -0.045 * (1 - (x / 0.3) ** 2) + 0.012;
  const hairMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xf2e2b8, roughness: 0.35, emissive: 0x6a5a34, emissiveIntensity: 0.6 }), U, { head: leanGL + '\n//FRAG\n', vert: '', out: '' });
  { const f = hairMat.onBeforeCompile; hairMat.onBeforeCompile = (sh) => { f(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'transformed = sLean(transformed);\n#include <project_vertex>'); }; }
  const hairGeos = [], axon = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const axMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xc9a44e, roughness: 0.4, clearcoat: 0.5 }), U, {
    head: `varying vec2 vTu;
//FRAG
varying vec2 vTu; uniform float uT, uHit;`, vert: 'vTu = uv;',
    color: 'diffuseColor.rgb *= 0.8 + 0.2 * smoothstep(0.0, 0.1, abs(fract(vTu.x * 9.0) - 0.5));',
    out: 'float pk = pow(0.5 + 0.5 * sin(vTu.x * 16.0 - uT * 12.0), 8.0); outgoingLight += vec3(1.0, 0.75, 0.25) * pk * uHit * 1.4; outgoingLight *= 0.8;' });
  const put = (p0, h, rad) => { const g = new THREE.CylinderGeometry(rad * 0.55, rad, h, 8, 12); g.translate(p0[0], p0[1] + h / 2, p0[2]); hairGeos.push(g); };
  for (let k = 0; k < NC; k++) {
    const x = lerp(-0.235, 0.235, k / (NC - 1)), y = dish(x), pol = k % 2 ? 1 : -1;
    const m = new THREE.MeshPhysicalMaterial({ color: 0xd8b07a, roughness: 0.35, clearcoat: 0.7, emissive: 0x18e0c0, emissiveIntensity: 0 });
    const c = new THREE.Mesh(pear, m); c.position.set(x, y, Z + 0.02); c.rotation.z = -x * 0.5; org.add(c);
    const nu = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x7a3a5c, roughness: 0.4, clearcoat: 0.5 })); nu.position.set(x - x * 0.04, y - 0.1, Z + 0.039); org.add(nu);
    cells.push({ m, pol });
    for (let j = 0; j < 5; j++) put([x + pol * (j - 2) * 0.0075, y, Z + 0.02 + (j % 2) * 0.006], j === 4 ? 0.26 : 0.04 + j * 0.026, j === 4 ? 0.0032 : 0.0036);
    const pts = []; for (let q = 0; q <= 8; q++) { const u = q / 8; pts.push([lerp(x * 0.97, -0.03 - 0.02 * Math.sin(k), u * u * (3 - 2 * u)), lerp(y - 0.148, -0.34 + 0.004 * (k % 3), u), Z + 0.02 + 0.01 * Math.sin(u * 3 + k)]); }
    const a = [-0.03, -0.34]; pts.push([a[0] - 0.12, a[1] - 0.03, Z + 0.02], [-0.5, -0.35 + 0.006 * (k % 4), Z + 0.02], [-W, -0.34 + 0.006 * (k % 4), Z + 0.02]);
    tubeIn(pts, 0.0062);
  }
  function tubeIn(pts, rad) { org.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 110, rad, 8), axMat)); }
  for (let k = 0; k < NC + 1; k++) { const x = lerp(-0.26, 0.26, k / NC), s = new THREE.Mesh(supp, suppMat); s.position.set(x, dish(x) + 0.002, Z + 0.004); s.rotation.z = -x * 0.5; org.add(s); }
  for (const g of hairGeos) { const m = new THREE.Mesh(g, hairMat); m.frustumCulled = false; org.add(m); }
  // the jelly cap (and smaller ones further back)
  const cap = new THREE.LatheGeometry(Array.from({ length: 30 }, (_, k) => { const u = k / 29, y = -0.02 + u * (H + 0.02), w = 0.255 * Math.pow(Math.max(0, 1 - u ** 2.6), 0.5) * (1 - 0.36 * u + 0.1 * Math.sin(u * 5)); return new THREE.Vector2(Math.max(0.0001, w), y); }), 48);
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x8fd8dc, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  R.patch(capMat, U, { head: leanGL + `varying vec3 vB;
//FRAG
varying vec3 vB; ${R.NOISE}`, vert: 'vB = position;', out: `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.9); float lay = 0.5 + 0.5 * sin(vB.y * 95.0 + 3.0 * sNoise(vB.xy * 14.0));
      outgoingLight = outgoingLight * 0.35 + vec3(0.1, 0.5, 0.56) * (0.1 + 0.9 * fr) + vec3(0.02, 0.06, 0.06) * lay; diffuseColor.a = 0.1 + 0.05 * lay + 0.75 * fr;` });
  { const f = capMat.onBeforeCompile; capMat.onBeforeCompile = (sh) => { f(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'transformed = sLean(transformed);\n#include <project_vertex>'); }; }
  const addCap = (x, z, s) => { const m = new THREE.Mesh(cap, capMat); m.position.set(x, 0, z); m.scale.set(s, s, s * 0.75); m.frustumCulled = false; m.renderOrder = s === 1 ? 4 : 2; org.add(m); };
  addCap(0, Z - 0.0, 1); addCap(-0.56, -0.12, 0.62); addCap(0.56, -0.16, 0.6);
  // water moving over the skin
  const near = new THREE.Mesh(inst(420, () => [r() * 2.4 - 1.2, r() ** 1.4 * 1.0 + 0.03, r() * 1.0 - 0.36, r()]), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aQ; uniform float uShift, uSp, uT; varying vec2 vQ; varying vec3 vC; void main() { float pr = 1.0 - exp(-aQ.y / 0.16); float x = mod(aQ.x + uShift * pr * (0.85 + 0.3 * aQ.w) + 1.2, 2.4) - 1.2;
      float sw = 0.5 + 0.5 * sin(x * 3.0 - uT * 1.3); float y = aQ.y + 0.05 * pr * sin(x * 3.4 + uT * 1.2 + aQ.w); float sp = uSp * pr; float len = 0.012 + min(abs(sp) * 0.14, 0.2);
      vec3 p = vec3(x + (position.x - 0.5) * len * sign(sp + 1e-5), y + (position.x - 0.5) * len * 0.17 * cos(x * 3.4 + uT * 1.2 + aQ.w) + position.y * 0.0032, aQ.z);
      vQ = position.xy; vC = mix(vec3(0.1, 0.26, 0.3), vec3(0.45, 0.85, 1.0), min(1.0, abs(sp) * 0.9)) * smoothstep(1.2, 0.9, abs(x)) * (0.5 + 0.5 * aQ.w);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main() { gl_FragColor = vec4(vC * vQ.x * (1.0 - vQ.y * vQ.y) * 0.9, 1.0); }' }));
  near.frustumCulled = false; near.renderOrder = 3; core.add(near);
  // the block is drawn over the arm it is cut from, on a dark backdrop
  const wipe = new THREE.Group(), wm = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  wm.frustumCulled = false; wm.onBeforeRender = (rd) => rd.clearDepth(); wipe.renderOrder = 5; wipe.add(wm); scene.add(wipe);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uBack; varying vec2 vQ; void main() { float d = length(vQ * vec2(0.8, 1.0) - vec2(0.0, 0.5)); vec3 c = mix(vec3(0.012, 0.05, 0.068), vec3(0.003, 0.011, 0.018), smoothstep(0.0, 2.4, d)); gl_FragColor = vec4(c, uBack);\n#include <colorspace_fragment>\n}' }));
  back.position.set(0, 0, -2.4); back.renderOrder = -1; block.add(back);
  block.renderOrder = 10; block.traverse((o) => { if (o.isGroup) o.renderOrder = 10; });
  axon.dispose();

  /* ---- time ---- */
  const tau = (t) => t < 6 ? t : t < 10 ? 6 + (t - 6) * 0.2 : 6.8 + (t - 10);
  const amp = (t) => 0.12 * smooth(0, 1, t) + 0.88 * smooth(6.1, 7.2, t);
  const om = TAU * 0.42, sp = (t) => amp(t) * Math.cos(om * (t - 6.9));
  const tab = [0]; for (let k = 1; k <= 1700; k++) tab.push(tab[k - 1] + sp(k / 100) / 100 * 1.5);
  const S = 0.062;
  const o = spot;
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [0.04, 0.08, 1.14], look: [0.0, -0.03, 0], fov: 33 },
    { at: 4.4, pos: [0.06, 0.06, 1.1], look: [0.04, -0.01, 0], fov: 33 },
    { at: 6.3, pos: [o.x + 0.065, o.y + 0.06, o.z + 0.22], look: [o.x, o.y - 0.003, o.z + 0.012], fov: 32 },
    { at: 10.0, pos: [o.x + 0.02, o.y + 0.045, o.z + 0.195], look: [o.x, o.y - 0.001, o.z + 0.012], fov: 31 },
    { at: 11.5, pos: [0.1, 0.06, 1.1], look: [0.06, 0.01, 0], fov: 33 },
    { at: 14.4, pos: [0.1, 0.06, 1.02], look: [0.08, 0.02, 0], fov: 33 },
  ], { yaw: 0.45, pitch: 0.25 });
  if (!await R.ready(ctx, s3)) return null;
  const pace = R.pace(s3.renderer, st);
  ctx.loop((t) => {
    pace();
    const s = st.t;
    U.uT.value = s; U.uTau.value = tau(s);
    s3.sides((i, aspect) => {
      const b = smooth(4.9, 6.0, s) * (1 - smooth(10.1, 11.0, s));
      U.uP.value = i; U.uDim.value = b; U.uBack.value = smooth(0.05, 0.7, b);
      core.visible = back.visible = wm.visible = b > 0.01;
      block.scale.setScalar(S * Math.max(0.02, ease.out(b)));
      org.visible = !!i;
      const turn = i ? ease.inOut(clamp((s - 11.7) / 1.5)) : 0, sway = 0.02 * Math.sin(s * 1.1);
      arm.bones.shoulderL.rotation.set(0, 0, 0.07 * turn + sway * 0.4);
      arm.bones.elbowL.rotation.set(0.02, 0, 0.2 * turn + sway * 0.3);
      arm.bones.wristL.rotation.set(0.1 * turn, 0, 0.36 * turn - 0.1 * (1 - turn) + sway);
      arm.bones.knuckleL.rotation.set(-0.28 * (1 - turn), 0, 0);
      const x = fx(s) + 0.012 * Math.sin(s * 0.9), yf = FY + 0.006 * Math.sin(s * 1.4) + 0.04 * smooth(4, 6, s);
      fish.position.set(x, yf, 0.01); fish.rotation.set(0, 0.12 + 0.05 * Math.sin(s), 0.02);
      sw.u.uPh.value = -(s * 1.65); sw.u.uAmp.value = 0.06 - 0.03 * smooth(4, 5.5, s); sw.u.uDark.value = 0.5 * (1 - b);
      sw.u.uRim.value = 0.55 * (1 - b);
      const seq = smooth(10.7, 11, s);
      for (let k = 0; k < NO; k++) { const q = U.uO.value[k], f = flow(1.13 - 1.25 * q.y, 1.25 * q.x - 0.44, tau(s)); U.uA.value[k] = i * Math.max(0.05, clamp((f - 0.035) * 8) * (s < 10 ? 1 : 0.4), seq * ease.out(clamp((s - 10.8 - k * 0.13) / 0.25)) * (0.75 + 0.25 * Math.sin(s * 6 - k))); }
      U.uPulse.value = i * Math.max(smooth(2, 4, s) * 0.5, seq);
      // close up: the jelly leans a little behind the water
      const be = sp(s - 0.16); U.uBend.value = be * 1.0; U.uSp.value = sp(s); U.uShift.value = tab[clamp(Math.round(s * 100), 0, 1700)];
      U.uHit.value = 0.15 + Math.abs(be);
      for (const c of cells) c.m.emissiveIntensity = 1.1 * clamp(be * c.pol * 1.2);
      scene.updateMatrixWorld();
      cam.apply(s, aspect);
    });
  });
  return { destroy() { tis.dispose(); skinTop.dispose(); } };
}