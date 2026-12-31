// Skin, screen 1: a real arm passes over rock, sand and coral; a hunter comes by.
// The sea floor is three real photos (docs/visual-sources.md) laid on a floor with relief. On the Perfect
// side the pigment sacs under each patch of skin take on the color and brightness of what lies beneath it.

const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);

// the floor, as a function of a place on it: used by the floor itself and by the skin that copies it
const FLOOR = `
uniform sampler2D uRock, uSand, uCoral;
float sZone(vec2 p, float edge) { float d = p.x - edge; if (d < -0.135) return 0.0; if (d > 0.135) return 1.0; return smoothstep(-0.05, 0.05, p.x - edge + 0.16 * (sFbm(p * 5.0) - 0.5)); }
vec3 sFloor(vec2 p, float b) {
  vec3 rock = texture2D(uRock, p * 1.05, b).rgb * vec3(0.86, 0.84, 0.8);
  vec3 sand = texture2D(uSand, p * 1.5, b).rgb; sand = pow(sand, vec3(1.25)) * vec3(1.65, 1.42, 1.08);
  vec3 coral = texture2D(uCoral, p * 1.25 + vec2(-1.98, 0.5), b).rgb * vec3(0.95, 0.74, 0.64);
  return mix(mix(rock, sand, sZone(p, 0.62)), coral, sZone(p + 3.7, 5.3));
}
`;

export async function color(ctx) {
  const { clamp, lerp, smooth, ease } = ctx.kit;
  const st = ctx.story([{ label: 'Crossing', s: 3.4 }, { label: 'Color sacs', s: 4.4 }, { label: 'Hunter', s: 3, turn: true }, { label: 'Outcome', s: 2.6 }], { hold: 0.8, still: 10.3 });
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 34, near: 0.004, far: 8 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const [body, ...pics] = await Promise.all([ctx.body(s3, { show: { skin: { keep: () => false } } }), ctx.image('skin/rock.jpg'), ctx.image('skin/sand.jpg'), ctx.image('skin/coral.jpg')]);
  if (!body || ctx.dead) return null;
  body.group.visible = false;
  scene.environmentIntensity = 0.42;
  const tex = pics.map((img) => {
    const t = new THREE.Texture(img);
    t.wrapS = t.wrapT = img === pics[2] ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  });
  const U = { uRock: { value: tex[0] }, uSand: { value: tex[1] }, uCoral: { value: tex[2] }, uT: { value: 0 }, uX: { value: 0 }, uLag: { value: 0 }, uCam: { value: 0 }, uTan: { value: 0.3 }, uPx: { value: 0.001 },
    uS: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uSh: { value: new THREE.Vector4() }, uShA: { value: 0 }, uYaw: { value: 0 } };

  /* the floor */
  const geo = new THREE.PlaneGeometry(5.2, 3, 260, 150);
  geo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${R.NOISE} ${FLOOR.replaceAll(`texture2D`, `textureLod`)} varying vec3 vW; void main() { vec3 p = position; p.x += 1.2; vec3 c = sFloor(p.xz, 3.0); float l = dot(c, vec3(0.33)); float bumpy = mix(mix(0.1, 0.02, sZone(p.xz, 0.62)), 0.075, sZone(p.xz + 3.7, 5.3)); p.y += (l - 0.5) * bumpy; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${R.NOISE} ${FLOOR} uniform float uT, uShA; uniform vec3 uS[4]; uniform vec4 uSh; varying vec3 vW;
      float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
      void main() {
        vec2 p = vW.xz;
        vec3 c = sFloor(p, 0.0);
        float lit = 0.8 + 0.55 * sCaustic(p * 11.0, uT * 1.3);
        vec2 q = p + vec2(0.035, 0.012);                                     // the arm's soft shadow
        float d = min(min(seg(q, uS[0].xz, uS[1].xz) - 0.045, seg(q, uS[1].xz, uS[2].xz) - 0.03), seg(q, uS[2].xz, uS[3].xz) - 0.04);
        lit *= 1.0 - 0.62 * smoothstep(0.035, -0.03, d);
        float ds = seg(p + vec2(0.1, 0.04), uSh.xy, uSh.zw) - 0.03;          // the hunter's shadow
        lit *= 1.0 - 0.55 * uShA * smoothstep(0.09, -0.02, ds);
        c *= lit * vec3(0.86, 1.0, 1.02);
        float far = length(vW - cameraPosition);
        c = mix(c, vec3(0.03, 0.13, 0.17), smoothstep(0.9, 2.2, far) * 0.9);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  floor.frustumCulled = false;
  scene.add(floor);

  /* the arm */
  const mat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xc98f74, roughness: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.4, vertexColors: true }), U, {
    head: `attribute vec3 aRest; varying vec3 vRest; varying vec3 vWp;
//FRAG
varying vec3 vRest; varying vec3 vWp; uniform float uT, uCam, uLag, uYaw; ${R.NOISE} ${FLOOR}
float sSac(vec2 p, float c, float amt, float seed, out float rays, out float gloss) {
  vec2 g = p / c, n = floor(g); float best = 0.0; rays = 0.0; gloss = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 k = n + vec2(float(i), float(j)); vec2 h = sHash2(k + seed); vec2 r = g - k - 0.28 - 0.44 * h;
    float a = atan(r.y, r.x), d = length(r);
    float beat = 0.5 + 0.5 * sin(uT * (1.1 + h.x) + h.y * 6.28);
    float rad = 0.085 + 0.47 * clamp(amt * (0.72 + 0.56 * h.y) + 0.07 * (beat - 0.5) * (0.3 + amt), 0.0, 1.0);
    float e = rad * (1.0 + 0.05 * sin(a * 8.0 + h.x * 20.0) * (0.3 + amt) + 0.035 * sin(a * 13.0 + h.y * 9.0));
    best = max(best, smoothstep(e + 0.03, e - 0.03, d) * (0.82 + 0.18 * smoothstep(0.0, e, d)));
    float ray = smoothstep(0.82, 1.0, abs(cos(a * 8.0 + h.x * 6.0))) * smoothstep(0.62, 0.34, d) * smoothstep(e * 0.9, e * 1.15, d);
    rays = max(rays, ray);
    gloss = max(gloss, smoothstep(0.22, 0.0, length(r + vec2(0.35, -0.35) * e) / e) * 0.6);
  }
  return best;
}`,
    vert: `vRest = aRest;`,
    color: `
      float fw = length(fwidth(vRest)) * 0.8;
      float near = smoothstep(0.00042, 0.00014, fw);
      vec2 rp = vRest.xy;
      vec2 fur = sCells(rp / 0.0011 + 0.6 * sNoise(rp * 400.0));
      vec2 fur2 = sCells(rp.yx / 0.0026 + 3.0);
      float lines = smoothstep(0.16, 0.0, fur.x) * 0.5 + smoothstep(0.14, 0.0, fur2.x) * 0.5;
      float blot = sFbm(rp * 60.0);
      diffuseColor.rgb *= 0.86 + 0.28 * blot;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.84, 0.78), smoothstep(0.45, 0.75, sFbm(rp * 140.0 + 5.0)) * 0.5);
      diffuseColor.rgb *= 1.0 - near * 0.42 * lines;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.16, 0.12), near * 0.5 * smoothstep(0.1, 0.0, length(fract(rp / 0.0052 + 0.3 * sHash2(floor(rp / 0.0052))) - 0.5)));`,
    out: `
      if (uCam > 0.001) {
        // each patch of skin copies the floor under it
        vec2 pc = rp / 0.003, id = floor(pc); vec2 off = vec2(0.0); float bd = 9.0;
        { vec2 bi = id; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = id + vec2(float(i), float(j)), q = k + 0.1 + 0.8 * sHash2(k) - pc; if (dot(q, q) < bd) { bd = dot(q, q); off = q * 0.003; bi = k; } } id = bi; }
        float cy = cos(uYaw), sy = sin(uYaw);
        vec2 wp = vWp.xz - vec2(uLag, 0.0);
        vec2 at = wp + mix(vec2(off.x * cy + off.y * sy, -off.x * sy + off.y * cy), vec2(0.0), near);
        vec3 T = mix(sFloor(at, 0.5), sFloor(wp, 4.5), near * 0.92);
        float shade = clamp(dot(outgoingLight, vec3(0.333)) * 2.3, 0.0, 1.3);
        vec3 farCol = T * mix(1.0, shade, 0.12) * (0.8 + 0.5 * sCaustic(vWp.xz * 11.0, uT * 1.3)) * (0.93 + 0.14 * sHash(id)) * vec3(0.86, 1.0, 1.02);
        vec3 nearCol = farCol;
        if (near > 0.01) {
          float L = dot(T, vec3(0.35, 0.45, 0.2));
          float yel = clamp((T.r + T.g - 2.0 * T.b) * 1.7, 0.02, 1.0), red = clamp((T.r - T.g) * 3.4 + 0.02, 0.0, 1.0), drk = clamp(1.0 - L * 2.3, 0.0, 1.0);
          float r1, r2, r3, g1, g2, g3;
          float y = sSac(rp, 0.00145, yel, 1.0, r1, g1), r = sSac(rp + 0.0007, 0.0018, red, 5.0, r2, g2), k = sSac(rp + 0.0011, 0.0022, drk, 9.0, r3, g3);
          vec2 ir = sCells(rp / 0.00042);
          vec3 base = mix(vec3(0.5, 0.44, 0.35), vec3(0.62, 0.62, 0.53), ir.y);                       // the pale reflecting layer
          base = mix(base, vec3(0.42, 0.72, 0.68), 0.38 * smoothstep(0.55, 0.95, sin(ir.y * 40.0 + dot(normal, vec3(9.0, 5.0, 0.0))) * 0.5 + 0.5));
          base *= 0.9 + 0.1 * smoothstep(0.0, 0.25, ir.x);
          vec3 c = base * mix(0.62, 1.0, smoothstep(0.02, 0.4, L));
          c = mix(c, vec3(0.3, 0.16, 0.12), 0.5 * max(r1, max(r2, r3)));                                // the muscles that pull each sac open
          c = mix(c, c * vec3(1.0, 0.66, 0.1), y * 0.92); c += vec3(0.5, 0.35, 0.1) * g1 * y * 0.35;
          c = mix(c, c * vec3(0.66, 0.17, 0.09), r * 0.92); c += vec3(0.5, 0.18, 0.1) * g2 * r * 0.4;
          c = mix(c, vec3(0.055, 0.028, 0.02), k * 0.93); c += vec3(0.22, 0.2, 0.2) * g3 * k * 0.5;
          nearCol = c * (0.7 + 0.5 * shade) + 0.1 * pow(clamp(dot(normal, normalize(vec3(-0.4, 0.6, 0.7))), 0.0, 1.0), 40.0);
        }
        outgoingLight = mix(outgoingLight, mix(farCol, nearCol, near), uCam);
      }
      float wet = 0.82 + 0.45 * sCaustic(vWp.xz * 11.0, uT * 1.3);
      outgoingLight *= mix(wet * mix(vec3(0.84, 0.98, 1.0), vec3(1.0), near), vec3(1.0), uCam);`,
  });
  mat.toneMapped = false;
  const add = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => { add(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;'); };
  const arm = await R.human(THREE, body.data, mat, { keep: R.armKeep(1), split: 1 });
  if (ctx.dead) return null;
  const holder = new THREE.Group(), lay = new THREE.Group();
  lay.rotation.x = Math.PI / 2; lay.position.set(-0.243, 0.075, -0.955);   // back of the hand up, fingers away from the camera
  lay.add(arm.mesh); holder.add(lay); scene.add(holder);
  const YAW = -0.62;
  U.uYaw.value = YAW;
  // a point on the back of the forearm: where the camera goes in
  const P = arm.mesh.geometry.attributes.position; let spot = 0, best = 9;
  for (let i = 0; i < P.count; i++) { const e = Math.hypot(P.getX(i) - 0.243, P.getY(i) - 0.985) + (P.getZ(i) > -0.02 ? 1 : 0); if (e < best) { best = e; spot = i; } }
  const spotRest = new THREE.Vector3().fromBufferAttribute(P, spot);

  /* the hunter */
  const sw = R.swimMaterial(THREE, { top: 0x3e4a52, belly: 0xcfd6d4 });
  const shark = new THREE.Mesh(R.fish(THREE, R.SHARK), sw.mat);
  shark.scale.setScalar(0.62); shark.frustumCulled = false; scene.add(shark);
  for (const z of [0.052, -0.052]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x0a0c0e, roughness: 0.1, clearcoat: 1 })); eye.position.set(0.415, 0.006, z * 0.83); shark.add(eye); }

  /* drifting specks */
  const r = ctx.kit.rng(4), n = 260, sp = new Float32Array(n * 3), sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { sp[i * 3] = r() * 4 - 0.8; sp[i * 3 + 1] = 0.1 + r() * 0.7; sp[i * 3 + 2] = r() * 1.6 - 0.8; sd[i] = r(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const specks = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float aSeed; uniform float uT; varying float vA; void main() { vec3 p = position + 0.04 * vec3(sin(uT * 0.4 + aSeed * 40.0), sin(uT * 0.3 + aSeed * 70.0), cos(uT * 0.35 + aSeed * 90.0)); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = 0.1 + 0.3 * aSeed; gl_PointSize = clamp((1.0 + 2.2 * aSeed) / -mv.z, 1.0, 9.0) ; }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.8, 0.95, 1.0, vA * smoothstep(0.5, 0.1, d)); }` }));
  specks.frustumCulled = false; scene.add(specks);

  /* the story */
  const X = (t) => lerp(0.12, 1.02, ease.inOut(clamp((t - 0.2) / 3.2))) + (1.98 - 1.02) * ease.inOut(clamp((t - 4.2) / 2));
  const T0 = 7.2, LEN = 5.2;
  const A = [-1.0, -0.08], B = [1.1, -0.1];
  const path = (t, i) => {
    const u = (t - T0) / LEN, calm = [lerp(A[0], B[0], u), lerp(A[1], B[1], u)];
    if (i || t < 9.1) return calm;
    // Original: it has seen the arm. It slows, turns in hard and rushes it.
    const v = clamp((t - 9.1) / 2.2), u0 = (9.1 - T0) / LEN, p0 = [lerp(A[0], B[0], u0), lerp(A[1], B[1], u0)], p1 = [p0[0] + 0.16, p0[1] - 0.02], p2 = [-0.14, -0.28], p3 = [-0.02, -0.12];
    const k = v < 0.5 ? v * 0.8 : 0.4 + (v - 0.5) * 1.2, m = Math.max(0, t - 11.3);
    const f = (a) => (1 - k) ** 3 * p0[a] + 3 * (1 - k) ** 2 * k * p1[a] + 3 * (1 - k) * k * k * p2[a] + k ** 3 * p3[a];
    const e = [f(0), f(1)];
    if (m) { e[0] += 0.42 * m; e[1] += 0.3 * m; }
    return e;
  };
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [0.0, 0.66, 0.3], look: [0.02, 0.02, -0.0], fov: 34 },
    { at: 3.0, pos: [-0.03, 0.63, 0.28], look: [0.02, 0.03, -0.0], fov: 34 },
    { at: 4.5, pos: [0, 0.052, 0.012], look: [0, 0, 0], fov: 19 },
    { at: 6.6, pos: [0.0, 0.046, 0.004], look: [0, 0, 0], fov: 16 },
    { at: 8.0, pos: [0, 0.78, 0.36], look: [0.01, 0.03, -0.02], fov: 36 },
    { at: 13.4, pos: [0, 0.74, 0.34], look: [0.02, 0.03, -0.02], fov: 36 },
  ], { low: 0.8 });
  const M = new THREE.Vector3(), N = new THREE.Vector3();
  const setArm = (t, i) => {
    const jerk = i ? 0 : ease.out(clamp((t - 10.75) / 0.5)), sway = Math.sin(t * 1.4) * 0.012;
    holder.position.set(X(t) + 0.02 + jerk * 0.3, 0.02 + jerk * 0.12, 0.03 + jerk * 0.42);
    holder.rotation.set(0, YAW + sway * 0.6 - jerk * 0.25, 0);
    const b = arm.bones;
    b.wristL.rotation.set(0.5 + sway - jerk * 0.9, 0, -0.06);
    b.knuckleL.rotation.set(0.12 - jerk * 0.8, 0, 0);
    b.elbowL.rotation.set(0.03 + sway * 0.4, 0, -jerk * 0.3);
    arm.mesh.updateMatrixWorld(true);
    scene.updateMatrixWorld();
  };
  if (!await R.upload(ctx, s3, tex)) return null;
  if (!await R.ready(ctx, s3)) return null;
  const pace = R.pace(s3.renderer, st);
  ctx.loop((t) => {
    pace();
    const s = st.t;
    U.uT.value = t;
    s3.sides((i, aspect) => {
      setArm(s, i);
      U.uCam.value = i;
      U.uLag.value = (X(s) - X(s - 0.55)) * 1.0;
      ['shoulderL', 'elbowL', 'wristL', 'knuckleL'].forEach((k, j) => arm.bones[k].getWorldPosition(U.uS.value[j]));
      { const a = U.uS.value[2], b = U.uS.value[3]; b.x += (b.x - a.x) * 1.1; b.z += (b.z - a.z) * 1.1; }
      const x = X(s), [px, pz] = path(s, i), [qx, qz] = path(s + 0.04, i), hd = Math.atan2(-(qz - pz), qx - px), [ox, oz] = path(s - 0.3, i), [nx, nz] = path(s + 0.3, i);
      let turn = Math.atan2(nz - pz, nx - px) - Math.atan2(pz - oz, px - ox); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const low = i ? 0 : smooth(9.6, 11.2, s);
      shark.visible = s > T0 - 0.2;
      shark.position.set(x + px, 0.26 - low * 0.1, pz); shark.rotation.set(0, hd, 0);
      shark.rotateX(clamp(turn, -1, 1) * 0.5);
      sw.u.uPh.value = -(s * 1.1 + (i ? 0 : 1.2 * Math.max(0, s - 10))); sw.u.uAmp.value = 0.055 + (i ? 0 : 0.03 * smooth(9.8, 10.6, s)); sw.u.uBend.value = clamp(turn, -0.8, 0.8) * 0.55;
      U.uSh.value.set(x + px + 0.26 * Math.cos(hd), pz - 0.26 * Math.sin(hd), x + px - 0.26 * Math.cos(hd), pz + 0.26 * Math.sin(hd)); U.uShA.value = shark.visible ? 1 : 0;
      // the camera travels with the arm; close up it looks straight at the skin
      M.copy(spotRest); arm.mesh.localToWorld(M);
      const near = smooth(3.0, 4.5, s) - smooth(6.6, 8.0, s);
      cam.apply(s, aspect);
      N.set(x, 0, 0).lerp(M, near);
      camera.position.add(N); camera.updateMatrixWorld();
    });
  }, { alive: true });                                         // the water goes on while the story is paused

  return { destroy() { tex.forEach((q) => q.dispose()); } };
}
