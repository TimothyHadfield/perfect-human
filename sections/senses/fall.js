// Extra senses: the cat righting reflex, shown on the site's own skeleton and skin (the moving body: rig.js).
// The motion and its sources: docs/visual-sources.md.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

const Q = new URL(import.meta.url).search;
const { LUMBAR, NECK, ARM, LEG, BONES, loadBody } = await import('./rig.js' + Q);
const { thrift } = await import('./cam.js' + Q);

export async function righting(ctx) {
  const { clamp, lerp, smooth, ease } = ctx.kit;
  // The story: one slip in slow motion; the turn in the air is the turning point. (The kit wants the clock first.)
  const st = ctx.story([{ label: 'Slip', s: 0.9 }, { label: 'Shoulders', s: 2.4, turn: true }, { label: 'Hips', s: 2.3 }, { label: 'Landing', s: 3.4 }], { hold: 1.4, still: 3.9 });
  ctx.tag('Slow motion');
  const s3 = await ctx.three({ fov: 30, near: 0.1, far: 60 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  const body = await loadBody(ctx, THREE);
  if (ctx.dead) return null;
  if (!body) { ctx.stage.dataset.nogl = '1'; return null; }
  const { mesh, shell, bones, samples } = body;
  scene.add(mesh);
  if (shell) scene.add(shell);

  // the room: a dark floor that fades out, one key light with a shadow, a rim light from behind
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  thrift(ctx, renderer);
  scene.add(new THREE.HemisphereLight(0xfff0de, 0x2b2420, 1.0));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.4);
  key.position.set(-1.6, 6, 3.4);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xe6ecff, 1.3);
  rim.position.set(2.5, 2.2, -4); scene.add(rim);
  // The floor and the body's shadow on it: one soft patch under each joint, cast along the lamp's light,
  // wide and faint while the body is high, tight and dark as it comes down. (A true shadow map cost several
  // times the rest of the picture on machines without a graphics chip.)
  const SHADE = [0, LUMBAR + 2, LUMBAR + 5, NECK + 2, ARM, ARM + 1, ARM + 2, ARM + 3, ARM + 4, ARM + 5, LEG, LEG + 1, LEG + 2, LEG + 3, LEG + 4, LEG + 5];
  const WIDE = [0.2, 0.2, 0.21, 0.13, 0.1, 0.085, 0.08, 0.1, 0.085, 0.08, 0.13, 0.1, 0.09, 0.13, 0.1, 0.09];
  const blobs = new Float32Array(SHADE.length * 4), sun = key.position.clone().normalize();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 72), new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uBlob: { value: blobs } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec4 uBlob[${SHADE.length}]; varying vec3 vW;
      void main() {
        float s = 0.0;
        for (int i = 0; i < ${SHADE.length}; i++) { vec2 d = vW.xz - uBlob[i].xy; s += uBlob[i].w * exp(-dot(d, d) / (uBlob[i].z * uBlob[i].z)); }
        float r = length(vW.xz);
        vec3 c = mix(vec3(0.6, 0.55, 0.49), vec3(0.36, 0.32, 0.29), smoothstep(0.0, 4.5, r)) * (1.0 - 0.66 * (1.0 - exp(-1.6 * s)));
        gl_FragColor = vec4(c, 1.0 - smoothstep(1.5, 7.0, r));
      }`,
  }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xe6dccf, transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; scene.add(ring);
  // the room behind: a soft glow low down, dark above, so the body never hangs in plain black
  const wall = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vP; void main() { float h = normalize(vP).y; vec3 c = mix(vec3(0.2, 0.17, 0.145), vec3(0.045, 0.04, 0.04), smoothstep(-0.02, 0.55, h)); gl_FragColor = vec4(c, 1.0); }' }));
  wall.renderOrder = -1; scene.add(wall);

  /* ---- the two falls ---- */
  const DROP = 2.25, PULL = 0.4, TWIST = 2.3, WAIT = 0.2;   // start height of the hips (m), the slowed-down pull of gravity, how long the turn takes, and how long both bodies fall alike before it starts
  const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)));
  const BACK_DOWN = basis([0, 0, -1], [-1, 0, 0], [0, 1, 0]);     // lying level, belly up, head to the left
  const SOLE = basis([0, 0, 1], [0, 1, 0], [-1, 0, 0]);           // a foot flat on the floor, toes toward the head end
  const PALM = basis([0, 0, -1], [1, 0, 0], [0, -1, 0]);          // a hand flat on the floor, fingers toward the head end
  const mk = () => ({ q: Array.from({ length: BONES }, () => new THREE.Quaternion()), y: 0 });
  const A = mk(), t1 = new THREE.Quaternion(), t2 = new THREE.Quaternion(), w1 = new THREE.Quaternion(), ax = new THREE.Vector3();
  const rot = (out, x, y, z, a) => out.setFromAxisAngle(ax.set(x, y, z), a);
  const hit = [null, null];                                       // when each body meets the ground
  let reach = 0.2;                                                // how far the trunk tips forward once the hands are down (solved below)

  // Every joint's turn at time tau (seconds on screen) for one of the two bodies.
  function pose(perfect, tau, P) {
    for (const k of P.q) k.identity();
    const h = hit[perfect ? 1 : 0], c = h == null ? 0 : smooth(h, h + 0.5, tau);     // 0 in the air ... 1 landed and settled
    P.y = DROP - 0.5 * PULL * tau * tau;
    if (!perfect) {
      // No reflex: startled, limbs loose, and still back-down at the ground.
      const loose = smooth(0, 0.7, tau) * (1 - c);
      P.q[0].copy(BACK_DOWN).multiply(rot(t1, 1, 0, 0, -0.07 * smooth(0, 2.4, tau) * (1 - c))).multiply(rot(t2, 0, 1, 0, 0.11 * Math.sin(tau * 1.7) * (1 - c)));
      for (let i = 0; i < 6; i++) P.q[LUMBAR + i].multiply(rot(t1, 1, 0, 0, 0.05 * loose));
      for (let i = 0; i < 3; i++) P.q[NECK + i].multiply(rot(t1, 1, 0, 0, 0.15 * loose));
      for (let s = 0; s < 2; s++) {
        const a = ARM + 3 * s, l = LEG + 3 * s, sg = s ? -1 : 1;
        P.q[a].multiply(rot(t1, 0, 0, 1, sg * (0.22 + 0.3 * c))).multiply(rot(t2, 1, 0, 0, -(0.6 + 0.3 * Math.sin(tau * 2.3 + s * 1.4)) * loose));
        P.q[a + 1].multiply(rot(t1, 1, 0, 0, -(0.75 + 0.35 * Math.sin(tau * 2.9 + s)) * loose - 0.12 * c));
        P.q[l].multiply(rot(t1, 0, 0, 1, sg * (0.06 + 0.1 * c))).multiply(rot(t2, 1, 0, 0, -(0.42 + 0.2 * Math.sin(tau * 2.1 + s * 2)) * loose));
        P.q[l + 1].multiply(rot(t1, 1, 0, 0, (0.75 + 0.3 * Math.sin(tau * 2.6 + s * 1.1)) * loose));
        P.q[l + 2].multiply(rot(t1, 1, 0, 0, 0.45 * c));
      }
      return;
    }
    // The reflex (bend and twist), in the two stages a falling cat shows: fold in the middle, turn the
    // shoulders with the arms pulled in, then bring the hips round after them. The fold keeps its direction
    // in space while the body turns inside it, so the turn needs no push.
    const s = clamp((tau - WAIT) / TWIST);
    const front = Math.PI * ease.inOut(clamp((s - 0.02) / 0.56));  // the chest's turn about the spine
    const psi = Math.PI * ease.inOut(clamp((s - 0.17) / 0.66));    // the hips' turn: they follow
    const wring = front - psi;                                     // how far the spine is wrung between them
    const bend = 1.2 * smooth(0, 0.16, s) * Math.pow(Math.max(0, Math.cos(psi / 2)), 1.2);
    const nx = Math.cos(psi), nz = Math.sin(psi);                 // the fold's axis, seen from inside the turning body
    const k = smooth(0.64, 1, s), k2 = smooth(0.5, 0.95, s);      // getting the legs, then the arms, ready to land
    const tuck = smooth(0.04, 0.28, s) * (1 - k2);                // arms pulled in while the front half turns
    P.q[0].copy(BACK_DOWN).multiply(rot(t1, 1, 0, 0, 0.05 * bend + k * lerp(0.4, reach, c))).multiply(rot(t2, 0, 1, 0, psi));
    for (let i = 0; i < 6; i++) P.q[LUMBAR + i].multiply(rot(t1, nx, 0, nz, 0.35 * bend / 6)).multiply(rot(t2, 0, 1, 0, wring / 6)).multiply(rot(t2, 1, 0, 0, -0.03 * k + 0.07 * c));
    const lead = 0.7 * Math.sin(Math.PI * clamp(s / 0.5));        // the head turns first
    for (let i = 0; i < 3; i++) P.q[NECK + i].multiply(rot(t1, 0, 1, 0, lead / 3)).multiply(rot(t2, 1, 0, 0, -(0.2 + 0.1 * c) * k));
    w1.copy(P.q[0]);
    for (let i = 0; i < 6; i++) w1.multiply(P.q[LUMBAR + i]);     // the chest's turn in the room
    for (let sd = 0; sd < 2; sd++) {
      const a = ARM + 3 * sd, l = LEG + 3 * sd, sg = sd ? -1 : 1;
      P.q[a].multiply(rot(t1, 0, 0, 1, sg * 0.1 * k2)).multiply(rot(t2, 1, 0, 0, -lerp(0.2 + 1.0 * tuck, 1.55 - 0.2 * c, k2)));
      P.q[a + 1].multiply(rot(t1, 1, 0, 0, -lerp(0.25 + 1.8 * tuck, 0.2 + 0.6 * c, k2)));
      t2.copy(w1).multiply(P.q[a]).multiply(P.q[a + 1]).invert().multiply(PALM);
      P.q[a + 2].slerp(t2, smooth(0.6, 1, s));
      P.q[l].multiply(rot(t1, nx, 0, nz, -0.65 * bend)).multiply(rot(t2, 0, 0, 1, sg * 0.1 * k)).multiply(rot(t1, 1, 0, 0, -k * lerp(1.2, 2.05, c)));
      P.q[l + 1].multiply(rot(t1, 1, 0, 0, k * lerp(0.8, 2.0, c)));
      t2.copy(P.q[0]).multiply(P.q[l]).multiply(P.q[l + 1]).invert().multiply(SOLE);
      P.q[l + 2].slerp(t2, smooth(0.7, 1, s));
    }
  }
  // Put a pose on the bones and rest the body on the floor if it has reached it. Returns the lowest
  // point of [everything, the hands, the feet] before the floor was applied.
  const low = [0, 0, 0];
  function place(P) {
    for (let i = 0; i < BONES; i++) bones[i].quaternion.copy(P.q[i]);
    bones[0].position.set(0.12, P.y, 0);
    bones[0].updateMatrixWorld(true);
    low[0] = low[1] = low[2] = 99;
    for (let i = 0; i < samples.length; i += 4) {
      const b = samples[i], e = bones[b].matrixWorld.elements;
      const y = e[1] * samples[i + 1] + e[5] * samples[i + 2] + e[9] * samples[i + 3] + e[13];
      if (y < low[0]) low[0] = y;
      if ((b === ARM + 2 || b === ARM + 5) && y < low[1]) low[1] = y;
      if ((b === LEG + 2 || b === LEG + 5) && y < low[2]) low[2] = y;
    }
    if (low[0] < 0) { bones[0].position.y -= low[0]; bones[0].updateMatrixWorld(true); }
    return low;
  }
  // when does each body land?
  for (const side of [0, 1]) {
    let tau = 0;
    for (; tau < 8; tau += 1 / 60) { pose(side === 1, tau, A); if (place(A)[0] < 0) break; }
    hit[side] = tau;
  }
  // how far the trunk tips so that hands and feet both end on the floor
  let lo = -0.7, hi = 0.7;
  for (let i = 0; i < 14; i++) {
    reach = (lo + hi) / 2;
    pose(true, hit[1] + 2, A); place(A);
    if (low[1] > low[2]) hi = reach; else lo = reach;
  }

  const RATE = 0.5;                                               // seconds of fall for each second of story
  let tau = 0, yaw = 0.16, lift = 0.12, last = null;
  ctx.drag(ctx.stage, {                                           // drag to walk around the fall
    start: (p) => { last = p; },
    move: (p) => { yaw = clamp(yaw - (p.x - last.x) * 0.008, -1.5, 1.5); lift = clamp(lift + (p.y - last.y) * 0.004, 0.02, 0.6); last = p; },
  });
  const eye = new THREE.Vector3(), look = new THREE.Vector3(0.17, 1.12, 0);
  function shoot(side, aspect) {
    pose(side === 1, tau, A);
    place(A);
    const h = hit[side], since = tau - h;
    if (since > 0 && !side) bones[0].position.y += 0.05 * Math.exp(-since * 5) * Math.abs(Math.sin(since * 9));     // a hard landing bounces
    ring.material.opacity = since > 0 ? (side ? 0.12 : 0.4) * Math.exp(-since * 3) : 0;
    ring.scale.setScalar(0.25 + Math.max(0, since) * (side ? 0.9 : 1.7));
    ring.position.x = 0.12 + (side ? -0.1 : -0.2);
    const shake = since > 0 && !side ? 0.035 * Math.exp(-since * 7) * Math.sin(since * 42) : 0;
    // the camera: the whole drop first, in close while the body turns, back out for the landing
    const close = st.span(0.4, 1.6) - st.span(5.6, 7.2), dist = 4.5 - 1.1 * close - 0.7 * st.span(5.6, 7.2);
    look.y = lerp(1.12, clamp(bones[0].position.y, 0.42, 2.3), 0.7 + 0.3 * close + 0.3 * st.span(5.6, 7.2));
    const around = yaw + 0.22 * st.span(0.6, 6.5, ease.inOut);    // and it drifts round the body a little as it falls
    eye.set(look.x + Math.sin(around) * Math.cos(lift) * dist, look.y + Math.sin(lift) * dist + shake, Math.cos(around) * Math.cos(lift) * dist);
    camera.fov = Math.atan(Math.tan(15 * Math.PI / 180) * Math.max(1, 1.12 / aspect)) * 360 / Math.PI;     // a narrow view (a phone) widens the lens
    camera.position.copy(eye); camera.lookAt(look);
    for (let i = 0; i < SHADE.length; i++) {                      // where each joint's shadow falls
      const e = bones[SHADE[i]].matrixWorld.elements, up = Math.max(0, e[13]);
      blobs[i * 4] = e[12] - sun.x * up / sun.y; blobs[i * 4 + 1] = e[14] - sun.z * up / sun.y;
      blobs[i * 4 + 2] = WIDE[i] * (1.25 + 0.5 * up); blobs[i * 4 + 3] = 1 / (1 + 0.5 * up * up);
    }
  }
  ctx.loop(() => {
    tau = st.t * RATE;
    s3.sides(shoot);
  });
  return null;
}