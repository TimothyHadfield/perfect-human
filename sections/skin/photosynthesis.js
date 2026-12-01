// Skin, screen 4 (a trade-off): a body, its whole skin laid flat beside it, and the leaves it would take.
// Everything is to scale. With skin of 1.8 square meters, half of it lit, sunlight of 200 W on each square
// meter (day and night averaged) and five percent of that kept, the skin makes 9 W. Rest takes about 100 W
// (10 square meters of lit leaf), hard work about 1000 W (100). None of these is printed.

const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);

const SHEET = [1, 1.8], LIT = 0.5, KEPT = 200 * 0.05, REST = 100, HARD = 1000;
const SKIN = SHEET[0] * SHEET[1] * LIT * KEPT;
const R0 = 1.5, CX = 0.5, BX = -0.45, SX = -0.1;

export async function photosynthesis(ctx) {
  const { clamp, lerp, smooth, ease, rng } = ctx.kit;
  const st = ctx.story([{ label: 'Unroll', s: 3.4 }, { label: 'Sunlight', s: 3.2 }, { label: 'At rest', s: 3.8 }, { label: 'Hard work', s: 5.2, turn: true }], { hold: 1, still: 15.2 });
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 34, near: 0.05, far: 90 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const body = await ctx.body(s3, { show: { skin: { keep: () => false } } });
  if (!body || ctx.dead) return null;
  body.group.visible = false;
  const r = rng(21);
  const U = { uT: { value: 0 }, uArea: { value: 0 }, uPeel: { value: 0 }, uFill: { value: 0 }, uRoll: { value: 0 }, uSun: { value: 0 }, uGlow: { value: 0 }, uField: { value: 0 }, uAlert: { value: 0 }, uMote: { value: 1 } };

  /* sky and ground */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${R.NOISE} uniform float uT; varying vec3 vP; void main() { vec3 d = normalize(vP); vec3 c = mix(vec3(0.42, 0.6, 0.72), vec3(0.06, 0.2, 0.46), smoothstep(0.0, 0.5, d.y));
      vec2 q = d.xz / (d.y + 0.16); float cl = sFbm(q * 1.5 + uT * 0.01); c = mix(c, vec3(0.85, 0.88, 0.9), smoothstep(0.5, 0.8, cl) * smoothstep(0.0, 0.16, d.y) * 0.75);
      float s = max(0.0, dot(d, normalize(vec3(0.55, 0.75, -0.75)))); c += vec3(1.0, 0.85, 0.5) * (pow(s, 600.0) * 2.0 + pow(s, 30.0) * 0.35);
      vec2 hq = normalize(d.xz) * 2.6; float hill = 0.006 + 0.06 * sFbm(hq + 3.0) + 0.008 * sNoise(hq * 14.0); c = mix(mix(vec3(0.3, 0.4, 0.42), vec3(0.13, 0.22, 0.2), smoothstep(0.0, 0.04, d.y)), c, smoothstep(hill - 0.004, hill + 0.006, d.y));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` }));
  scene.add(sky);
  const LEAF = `vec3 sUnder(vec2 p) { vec2 a = sCells(p * 11.0); vec2 b = sCells(p.yx * 17.0 + 5.0); return mix(vec3(0.012, 0.045, 0.012), vec3(0.07, 0.2, 0.03), a.y * smoothstep(0.0, 0.3, a.x)) * (0.5 + 0.6 * b.y); }`;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `${R.NOISE} ${LEAF} uniform float uArea, uRoll; varying vec3 vP; void main() { vec2 p = vP.xz; float far = length(vP - cameraPosition);
      vec3 c = mix(vec3(0.3, 0.21, 0.13), vec3(0.52, 0.4, 0.26), sFbm(p * 1.3)); float fine = smoothstep(16.0, 4.0, far);
      c *= 0.78 + 0.3 * sFbm(p * 9.0); c *= 1.0 - 0.22 * fine * smoothstep(0.1, 0.0, sCells(p * 5.0).x) - 0.2 * fine * (sNoise(p * 90.0) - 0.4);
      c = mix(c, vec3(0.3, 0.3, 0.13), 0.5 * smoothstep(0.55, 0.75, sFbm(p * 2.6 + 9.0)));
      float d = length(p - vec2(${CX}, 0.0)); float ro = sqrt(${(R0 * R0).toFixed(3)} + uArea / 3.14159);
      float inside = smoothstep(${R0.toFixed(2)} - 0.03, ${R0.toFixed(2)} + 0.06, d + 0.1 * (sNoise(p * 8.0) - 0.5)) * smoothstep(ro + 0.02, ro - 0.1, d);
      c = mix(c, sUnder(p), inside);
      c *= 1.0 - 0.55 * smoothstep(0.34, 0.04, length((p - vec2(${BX}, 0.0)) * vec2(1.0, 1.3)));
      { vec2 q = p - vec2(${BX}, 0.0), s = vec2(-0.52, 0.55); float h = clamp(dot(q, s) / dot(s, s), 0.0, 1.0); c *= 1.0 - 0.5 * smoothstep(0.17, 0.05, length(q - s * h)); }
      { vec2 q = p - vec2(${SX} + 0.9 * uRoll, 0.02); vec2 e = abs(q) - vec2(0.9 * uRoll + 0.02, 0.52); c *= 1.0 - 0.4 * smoothstep(0.09, -0.02, length(max(e, 0.0))) * step(0.01, uRoll); }
      c = mix(c, vec3(0.4, 0.5, 0.52), smoothstep(14.0, 55.0, far) * 0.9);
      gl_FragColor = vec4(c * 1.05, 1.0);
      #include <colorspace_fragment>
    }` }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  /* the body */
  const GREEN = `vec3 sLeafSkin(vec2 p) { vec2 a = sCells(p * 70.0); return mix(vec3(0.07, 0.25, 0.045), vec3(0.16, 0.42, 0.07), a.y) * (0.8 + 0.2 * smoothstep(0.0, 0.2, a.x)) * (0.85 + 0.3 * sFbm(p * 14.0)); }`;
  const mat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, clearcoat: 0.2, vertexColors: true }), U, {
    head: `attribute vec3 aRest; varying vec3 vRest;
//FRAG
varying vec3 vRest; uniform float uPeel, uFill, uT, uGlow, uAlert; ${R.NOISE} ${GREEN}`,
    vert: 'vRest = aRest;',
    color: `float leg = step(abs(vRest.x), 0.185) * step(vRest.y, 1.03); float hem = 0.665 + 0.012 * sin(vRest.z * 60.0);
      float sh = smoothstep(hem - 0.003, hem + 0.003, vRest.y) * (1.0 - smoothstep(0.995, 1.0, vRest.y)) * leg;
      float edge = 1.86 * (1.0 - uPeel) - 0.03 + 0.03 * (sNoise(vRest.xz * 30.0 + vRest.y * 12.0) - 0.5);
      float bare = smoothstep(edge - 0.006, edge + 0.006, vRest.y) * step(0.001, uPeel);
      float rim2 = exp(-abs(vRest.y - edge) * 40.0) * step(0.001, uPeel) * step(uPeel, 0.999);
      vec3 base = diffuseColor.rgb * mix(sLeafSkin(vRest.xy + vRest.z * 0.4), vec3(0.05, 0.075, 0.09), bare);
      diffuseColor.rgb = mix(base, vec3(0.03, 0.045, 0.07) * (0.6 + 0.9 * sFbm(vRest.xy * 18.0 + vRest.z * 9.0)), sh);`,
    rough: 'roughnessFactor = mix(mix(roughnessFactor, 0.16, bare), 0.85, sh);',
    out: `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.7);
      float lv = uFill * 1.78 + 0.008 * sin(vRest.x * 40.0 + uT * 3.0) * step(uFill, 0.985); float in1 = smoothstep(lv + 0.006, lv - 0.006, vRest.y) * step(0.002, uFill);
      vec3 gl = outgoingLight * 0.7 + vec3(0.16, 0.26, 0.32) * fr;
      vec3 full = mix(vec3(0.22, 0.95, 0.16), vec3(0.75, 1.0, 0.35), fr) * (0.55 + 0.6 * fr + 0.15 * sin(vRest.y * 60.0 - uT * 5.0)) + outgoingLight * 0.4;
      gl = mix(gl, full, in1); gl += vec3(0.8, 1.0, 0.4) * exp(-abs(vRest.y - lv) * 90.0) * step(0.002, uFill) * 0.8;
      gl += vec3(0.5, 0.09, 0.02) * uAlert * (1.0 - in1) * (0.25 + fr);
      outgoingLight = mix(mix(outgoingLight, gl, bare), outgoingLight + gl * 0.35 * in1, sh) + vec3(0.5, 1.0, 0.3) * rim2 * 0.7;`,
  });
  const man = await R.human(THREE, body.data, mat, { move: R.modest });
  if (ctx.dead) return null;
  const stand = new THREE.Group(); stand.position.x = BX; stand.rotation.y = 0.5; stand.add(man.mesh); scene.add(stand);

  /* the skin as a sheet: 1.0 by 1.8 m, unrolled from the feet */
  const sg = new THREE.PlaneGeometry(SHEET[1], SHEET[0], 260, 24); sg.rotateX(-Math.PI / 2); sg.translate(SHEET[1] / 2, 0, 0);
  const sheet = new THREE.Mesh(sg, R.patch(new THREE.MeshPhysicalMaterial({ roughness: 0.95, specularIntensity: 0.15, side: THREE.DoubleSide }), U, {
    head: `uniform float uRoll; varying vec3 vS;
//FRAG
varying vec3 vS; uniform float uT, uSun; ${R.NOISE} ${GREEN}`,
    vert: `vS = position; { float f = 1.8 * uRoll, s = position.x - f; if (s > 0.0) { float r0 = 0.02 + 0.075 * sqrt(max(0.0, 1.0 - uRoll)), a = s / r0, rr = r0 * (1.0 - 0.018 * a); transformed.x = f + rr * sin(a); transformed.y = r0 - rr * cos(a); } transformed.y += 0.012 + 0.006 * sin(position.x * 9.0 + position.z * 5.0) * smoothstep(0.0, -0.3, s); }`,
    color: 'diffuseColor.rgb = sLeafSkin(vS.xz) * 0.62; float lit = smoothstep(-0.012, 0.012, vS.z); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.16, 0.2, 0.26), diffuseColor.rgb, mix(1.0, lit, uSun)); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.492, 0.5, abs(vS.z));',
    out: 'outgoingLight += vec3(0.05, 0.16, 0.01) * lit * uSun * (0.7 + 0.3 * sin(uT * 3.0 + vS.x * 5.0));',
  }));
  sheet.frustumCulled = false; sheet.position.x = SX; scene.add(sheet);

  /* the leaves */
  const NL = 10500, lg = new THREE.InstancedBufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.35, 0, 0.42, 0, 0, 0.45, -0.35, 0, 0.42, 0.26, 0, 0.75, 0, 0, 0.78, -0.26, 0, 0.75, 0, 0, 1.12]), 3));
  lg.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6]);
  const la = new Float32Array(NL * 4); for (let i = 0; i < NL; i++) { la[i * 4] = (i + r()) / NL; la[i * 4 + 1] = i * 2.39996 + (r() - 0.5) * 0.5; la[i * 4 + 2] = r(); la[i * 4 + 3] = r(); }
  lg.setAttribute('aL', new THREE.InstancedBufferAttribute(la, 4)); lg.instanceCount = NL;
  const leaves = new THREE.Mesh(lg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec4 aL; uniform float uArea, uT; varying vec2 vQ; varying float vSeed, vUp, vShade; void main() {
      float at = aL.x * 100.0, g = smoothstep(at - 0.3, at + 1.2 + at * 0.03, uArea); g *= step(0.001, uArea); float rad = sqrt(${(R0 * R0).toFixed(3)} + at / 3.14159);
      float yaw = aL.z * 6.283, tilt = -0.75 + aL.w * 0.95 + 0.07 * sin(uT * 1.6 + rad * 1.3 + aL.z * 4.0); float s = (0.15 + 0.11 * aL.w) * g;
      vec3 p = position; p.z -= 0.3; p.y += -0.35 * (p.z) * (p.z) + abs(p.x) * 0.35; p *= s;
      p = vec3(p.x, p.y * cos(tilt) - p.z * sin(tilt), p.y * sin(tilt) + p.z * cos(tilt));
      vec3 n = vec3(0.0, cos(tilt), sin(tilt)); float c = cos(yaw), k = sin(yaw); p = vec3(p.x * c + p.z * k, p.y, p.z * c - p.x * k); n = vec3(n.x * c + n.z * k, n.y, n.z * c - n.x * k);
      p += vec3(${CX} + rad * cos(aL.y), (0.04 + 0.13 * fract(aL.z * 7.0)) * g, rad * sin(aL.y));
      vQ = position.xz; vSeed = aL.w; vUp = dot(n, normalize(vec3(0.45, 0.8, -0.4))); vShade = 0.35 + 0.65 * smoothstep(0.02, 0.2, p.y);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); if (g < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec2 vQ; varying float vSeed, vUp, vShade; void main() { vec3 c = mix(vec3(0.035, 0.17, 0.02), vec3(0.2, 0.45, 0.05), vSeed) * (0.32 + 0.95 * abs(vUp)) * vShade;
      float vein = smoothstep(0.03, 0.0, abs(vQ.x)) + 0.5 * smoothstep(0.05, 0.0, abs(fract((vQ.y - abs(vQ.x) * 0.8) * 7.0) - 0.5) * 0.6); c += vec3(0.07, 0.1, 0.02) * vein * vShade; c *= vQ.x > 0.0 ? 1.08 : 0.92;
      gl_FragColor = vec4(c * 1.25, 1.0);
      #include <colorspace_fragment>
    }` }));
  leaves.frustumCulled = false; scene.add(leaves);

  /* sunlight falling, and what the green keeps of it flowing to the body */
  const ig = (n, sunny) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('aM', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
  const add = { uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const rays = new THREE.Mesh(ig(260), new THREE.ShaderMaterial({ ...add,
    vertexShader: `attribute vec4 aM; uniform float uT, uSun, uField; varying vec2 vQ; varying float vA; void main() { float k = fract(uT * 0.8 + aM.w); vec3 d = normalize(vec3(0.5, 0.8, -0.45));
      vec3 e = vec3(${SX} + 1.8 * aM.x, 0.02, 0.5 * aM.y); vec3 p = e + d * (1.0 - k) * 2.3; vec4 a = modelViewMatrix * vec4(p, 1.0), b = modelViewMatrix * vec4(p + d * 0.2, 1.0); vec2 q = normalize(b.xy - a.xy); vec4 m = mix(a, b, position.y * 0.5 + 0.5); m.xy += vec2(-q.y, q.x) * position.x * 0.006;
      vQ = position.xy; vA = uSun * (1.0 - uField) * smoothstep(0.0, 0.3, k) * (0.4 + 0.6 * aM.z); gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec2 vQ; varying float vA; void main() { gl_FragColor = vec4(vec3(1.0, 0.8, 0.35) * vA * (1.0 - vQ.x * vQ.x) * (1.0 - vQ.y * vQ.y), 1.0); }' }));
  rays.frustumCulled = false; scene.add(rays);
  const motes = new THREE.Mesh(ig(900), new THREE.ShaderMaterial({ ...add,
    vertexShader: `attribute vec4 aM; uniform float uT, uSun, uField, uArea, uMote; varying vec2 vQ; varying float vA; void main() { float kind = step(0.07, aM.z); float k = fract(uT * (0.42 + 0.1 * aM.w) + aM.w * 7.0);
      vec3 e = vec3(${SX} + 1.8 * aM.x, 0.03, 0.5 * aM.y); float rad = sqrt(${(R0 * R0).toFixed(3)} + uArea * aM.x / 3.14159); vec3 f = vec3(${CX} + rad * cos(aM.y * 6.283), 0.15, rad * sin(aM.y * 6.283));
      vec3 a = mix(e, f, kind), b = vec3(${BX} + 0.1 * (aM.x - 0.5), 0.06, 0.1 * (aM.y - 0.5)); float q = k * k * (3.0 - 2.0 * k); vec3 p = mix(a, b, q); p.y += 0.5 * k * (1.0 - k) * (0.4 + aM.w) * (1.0 + kind * rad * 0.2);
      vec4 m = modelViewMatrix * vec4(p, 1.0); float s = max(0.011, -m.z * 0.0032); m.xy += position.xy * s * (0.6 + 0.7 * aM.w); vQ = position.xy;
      vA = uMote * mix(uSun, uField * step(aM.w, 0.25 + uArea * 0.0075), kind) * smoothstep(0.0, 0.1, k) * smoothstep(1.0, 0.9, k); gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec2 vQ; varying float vA; void main() { float d = length(vQ); gl_FragColor = vec4(mix(vec3(0.25, 0.9, 0.12), vec3(0.95, 1.0, 0.6), smoothstep(0.5, 0.0, d)) * smoothstep(1.0, 0.0, d) * vA * 1.3, 1.0); }' }));
  motes.frustumCulled = false; scene.add(motes);

  /* ---- time ---- */
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [0.55, 1.45, 4.2], look: [-0.28, 0.86, 0], fov: 30 },
    { at: 1.0, pos: [0.65, 1.6, 4.2], look: [-0.15, 0.84, 0], fov: 30 },
    { at: 3.0, pos: [0.8, 2.5, 4.7], look: [0.52, 0.72, 0], fov: 33 },
    { at: 6.4, pos: [0.6, 2.4, 4.6], look: [0.5, 0.74, 0], fov: 33 },
    { at: 9.6, pos: [0.4, 3.9, 5.6], look: [0.4, 0.45, 0], fov: 34 },
    { at: 11.2, pos: [0.4, 3.9, 5.6], look: [0.4, 0.5, 0], fov: 34 },
    { at: 14.6, pos: [0.1, 9.0, 13.2], look: [0.45, -0.1, 0], fov: 36 },
    { at: 16.6, pos: [-0.2, 9.0, 13.2], look: [0.45, -0.1, 0], fov: 36 },
  ], { yaw: 0.7, pitch: 0.25 });
  if (!await R.ready(ctx, s3)) return null;
  const pace = R.pace(s3.renderer, st);
  ctx.loop((t) => {
    pace();
    const s = st.t;
    const un = ease.inOut(clamp((s - 0.7) / 2.4)), go = smooth(10.4, 11.4, s);
    const area = REST / KEPT * ease.inOut(clamp((s - 6.7) / 2.8)) + (HARD - REST) / KEPT * ease.inOut(clamp((s - 11.6) / 3.2));
    const need = lerp(REST, HARD, go), made = SKIN * smooth(3.6, 5.6, s) + Math.max(0, area * KEPT - SKIN * smooth(6.7, 9.5, s));
    U.uT.value = s; U.uPeel.value = un; U.uRoll.value = un; U.uSun.value = smooth(3.1, 4.0, s); U.uField.value = smooth(6.7, 7.5, s); U.uArea.value = area;
    U.uFill.value = clamp(made / need); U.uAlert.value = go * (1 - smooth(13.6, 14.8, s));
    sheet.visible = s > 0.66; sheet.scale.setScalar(Math.max(0.01, smooth(0.6, 1.0, s)));
    s3.sides((i, aspect) => {
      R.run(man, 1.25 * Math.max(0, s - 10.4), go);
      stand.rotation.y = 0.5 + 0.35 * go;
      man.bones.shoulderL.rotation.z += 0.12 * (1 - go); man.bones.shoulderR.rotation.z -= 0.12 * (1 - go);
      man.bones.chest.rotation.x += 0.012 * Math.sin(s * 2.2) * (1 - go);
      scene.updateMatrixWorld();
      cam.apply(s, aspect);
    });
  });
  return null;
}