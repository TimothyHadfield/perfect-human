// Gut: fuel in, fuel stored, and what a body that burns far more would risk (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word. Every screen is a story on one clock for both sides
// (docs/story-plan.md). Sources and the values that only drive a picture: docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const M = await import('./throat/model.js' + Q);      // shared 3D helpers (glow texture, a point's place on the stage)

const FUEL = '#ffc45c';
function label(g, kit, s, x, y, { size = 12, color = '#c9d1e0', align = 'left', weight = 500 } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(6,8,12,.8)'; g.lineJoin = 'round'; g.strokeText(s, x, y);
  g.fillStyle = color; g.fillText(s, x, y);
}
// a bar under a picture: its name, a track, and a fill of 0..1. parts = cut into that many equal pieces
function bar(g, kit, x, y, w, text, fs, value, color, parts = 0) {
  label(g, kit, text, x, y - 15, { size: fs });
  const v = Math.max(0, Math.min(1, value));
  if (parts) {
    g.lineCap = 'butt';
    for (let k = 0; k < parts; k++) {
      const a = x + k * w / parts + 1, b = x + (k + 1) * w / parts - 1, on = Math.max(0, Math.min(1, v * parts - k));
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 8; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke();
      if (on > 0.02) { g.strokeStyle = color; g.lineWidth = 6; g.beginPath(); g.moveTo(a, y); g.lineTo(a + (b - a) * on, y); g.stroke(); }
    }
    return;
  }
  g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
  if (v > 0.004) { g.strokeStyle = color; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * v, y); g.stroke(); }
}
// a running total of fn from 0 to end, looked up by time (so a pace can be turned into a distance)
function running(fn, end) {
  const step = 0.02, n = Math.ceil(end / step) + 1, a = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) a[i] = a[i - 1] + fn((i - 0.5) * step) * step;
  return (t) => { const x = Math.max(0, Math.min(n - 0.001, t / step)), i = Math.floor(x); return a[i] + (a[i + 1] - a[i]) * (x - i); };
}

/* ================= the body as a tank of fuel (two screens use it) ================= */
// The real body from the thighs up, as glass. Its stores of energy fill it like a liquid; the real stomach and
// intestines sit inside. Meals come down the food pipe, the gut hands their energy on to the body.
// plan: { beats, still, meals(i) -> [story seconds], level(i, t) 0..1, spent(i, t) 0..1, intake(i, t) 0..1, grow(i), cams }
async function fuelScene(ctx, plan) {
  const kit = ctx.kit, { clamp, smooth } = kit;
  const st = ctx.story(plan.beats, { hold: 1, still: plan.still });
  const s3 = await ctx.three({ fov: 26 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const body = await ctx.body(s3, { show: ['gut.stomach', 'gut.small', 'gut.large', 'throat.foodpipe'], ghost: { skin: { keep: (x, y) => y > 0.6 } } });
  if (!body) { if (!ctx.dead) ctx.stage.dataset.nogl = '1'; return null; }
  const bump = (x, a, b, c, d) => smooth(a, b, x) - smooth(c, d, x);

  // the skin: clear glass above the level of the stores, glowing fuel below it
  const skin = body.mesh['skin.skin'];
  skin.material.dispose();
  const tank = skin.material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uLevel: { value: 1 }, uFuel: { value: new THREE.Color(FUEL) }, uTime: { value: 0 }, uLife: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() { vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uLevel; uniform vec3 uFuel; uniform float uTime; uniform float uLife; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float y = vW.y + 0.005 * sin(vW.x * 34.0 + uTime * 2.2) + 0.004 * sin(vW.z * 41.0 - uTime * 1.7);
        float under = smoothstep(uLevel + 0.01, uLevel - 0.01, y);
        float line = exp(-abs(y - uLevel) * 150.0);
        float deep = 0.75 + 0.25 * smoothstep(uLevel - 0.5, uLevel, y);                 // brighter near its surface
        vec3 c = mix(vec3(0.5, 0.64, 0.88) * (0.05 + 0.5 * rim) * (0.55 + 0.45 * uLife), uFuel * (0.13 + 0.6 * rim) * deep, under) + uFuel * line * 0.55;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  skin.renderOrder = 900;

  // the gut can be made larger about its own middle
  const organs = ['gut.stomach', 'gut.small', 'gut.large'].map((k) => body.mesh[k]);
  const mid = body.box('gut').getCenter(new THREE.Vector3());
  for (const m of organs) m.material.emissive = new THREE.Color(FUEL);

  // a meal: a warm glow coming down the food pipe into the stomach
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const sb = body.box('gut.stomach').getCenter(new THREE.Vector3());
  const down = curve([[0, 1.565, 0.05], [0, 1.52, 0.0], [0.002, 1.42, -0.012], [0.006, 1.3, -0.02], [sb.x * 0.6, sb.y + 0.06, sb.z], [sb.x, sb.y, sb.z]]);
  const glow = M.glowTexture(THREE);
  const bites = Array.from({ length: 5 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffd28a, blending: THREE.AdditiveBlending, depthTest: false, transparent: true })); sp.renderOrder = 950; scene.add(sp); return sp; });

  // the energy the gut hands on: sparks leaving the small intestine for the rest of the body
  const src = body.data['gut.small'].pos, N = 320, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4), rnd = kit.rng(3);
  for (let i = 0; i < N; i++) { const k = Math.floor(rnd() * (src.length / 3)) * 3; pos.set([src[k], src[k + 1], src[k + 2]], i * 3); for (let j = 0; j < 4; j++) seed[i * 4 + j] = rnd(); }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uRate: { value: 0 }, uPx: { value: 1 }, uMid: { value: mid }, uGrow: { value: 1 } },
    vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform float uRate; uniform float uPx; uniform vec3 uMid; uniform float uGrow; varying float vA;
      void main() {
        float life = fract(uTime * (0.2 + 0.16 * aSeed.x) + aSeed.y);
        vec3 from = uMid + (position - uMid) * uGrow, dir = normalize(from - uMid + vec3(0.0, 0.03, 0.0));
        vec3 p = from + dir * life * (0.08 + 0.2 * aSeed.z) + vec3(0.0, life * life * 0.22 * (aSeed.z - 0.35), 0.0);
        vA = step(aSeed.w, uRate) * sin(3.1416 * life);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uPx * 0.011 / -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * vA; gl_FragColor = vec4(vec3(1.0, 0.8, 0.42) * a, 1.0); }`,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; sparks.renderOrder = 940; scene.add(sparks);

  const cams = [0, 1].map((i) => ctx.cam3(camera, plan.cams(i, st.total)));
  const over = ctx.canvas();
  const levelY = (x) => 0.55 + 1.1 * clamp(x);            // empty = below the picture's lower edge
  const pt = [0, 0];

  function draw(i, aspect) {
    const t = st.t, grow = plan.grow(i), level = plan.level(i, t);
    cams[i].apply(t, aspect);
    tank.uniforms.uLevel.value = levelY(level); tank.uniforms.uTime.value = t; tank.uniforms.uLife.value = smooth(0.02, 0.2, level);
    let fed = 0, digest = 0, n = 0;
    for (const at of plan.meals(i)) {
      const u = (t - at) / 1.5, b = bites[n++];
      if (b) { b.visible = u > 0 && u < 1; if (b.visible) { down.getPointAt(kit.ease.inOut(u), b.position); b.scale.setScalar(0.05 + 0.02 * Math.sin(u * 9)); b.material.opacity = Math.min(1, 4 * u, 4 * (1 - u)); } }
      fed += bump(t - at, 1.2, 1.6, 2.2, 3.2); digest += bump(t - at, 1.9, 2.6, 3.4, 4.6);
    }
    for (; n < bites.length; n++) bites[n].visible = false;
    const take = plan.intake(i, t);
    organs.forEach((m, k) => {
      m.scale.setScalar(grow); m.position.set(mid.x * (1 - grow), mid.y * (1 - grow), mid.z * (1 - grow));
      m.material.emissiveIntensity = k === 0 ? 0.5 * Math.min(1, fed) : k === 1 ? 0.12 + 0.5 * Math.min(1, digest) * (0.4 + 0.6 * take) : 0.06;
    });
    sparkMat.uniforms.uTime.value = t; sparkMat.uniforms.uGrow.value = grow; sparkMat.uniforms.uRate.value = plan.sparks(i, t);
    sparkMat.uniforms.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }

  function notes(g, i, x0, w) {
    const t = st.t, h = over.h, big = w > 520, fs = big ? 13.5 : 11.5, gap = 14, bw = (w - 32 - gap) / 2, by = h - (big ? 24 : 17);
    cams[i].apply(t, w / h);
    g.save(); g.beginPath(); g.rect(x0, 0, w, h); g.clip();
    // the level of the stores, named at the body's side
    M.project(THREE, camera, [-0.23, levelY(plan.level(i, t)), 0], x0, w, h, pt);
    if (pt[1] > 30 && pt[1] < by - 44) {
      const lx = Math.max(x0 + 8, pt[0] - (big ? 46 : 22));
      g.strokeStyle = 'rgba(255,196,92,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(lx, pt[1]); g.lineTo(pt[0], pt[1]); g.stroke();
      label(g, kit, 'Stores', lx, pt[1] - 10, { size: fs, color: FUEL });
    }
    const shade = g.createLinearGradient(0, by - 58, 0, by - 18);
    shade.addColorStop(0, 'rgba(6,8,12,0)'); shade.addColorStop(1, 'rgba(6,8,12,.72)');
    g.fillStyle = shade; g.fillRect(x0, by - 58, w, h - by + 58);
    bar(g, kit, x0 + 16, by, bw, 'Energy spent', fs, plan.spent(i, t), '#ff8a6a', 10);      // ten pieces: one is the resting rate
    bar(g, kit, x0 + 16 + bw + gap, by, bw, 'Taken in', fs, plan.intake(i, t), FUEL, 10);
    g.restore();
  }

  ctx.loop(() => {
    const g = over.g;
    g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); g.clearRect(0, 0, over.w, over.h);
    s3.sides(draw);
    if (ctx.split) { notes(g, 0, 0, over.w / 2); notes(g, 1, over.w / 2, over.w / 2); } else notes(g, ctx.mix > 0.5 ? 1 : 0, 0, over.w);
  });
  return null;
}
const WHOLE = { pos: [0.743, 1.33, 2.036], look: [0, 1.22, 0] }, AT_GUT = { pos: [0.267, 1.08, 1.065], look: [0, 1.03, 0.02] };

/* ================= 1. a bigger gut ================= */
// A day of hard work, meal after meal. The work costs the same on both sides: ten times the resting rate, the
// notes' figure. The Original's gut takes in two and a half (the notes again), so the stores drain; the larger
// gut keeps pace.
function bigger(ctx) {
  const { smooth } = ctx.kit, MEALS = [0.9, 3.6, 6.3, 9];
  const work = (t) => 0.1 + 0.9 * smooth(0.3, 2.4, t);
  return fuelScene(ctx, {
    beats: [{ label: 'Work', s: 2.6 }, { label: 'Meals', s: 3.6 }, { label: 'Limit', s: 3.4, turn: true }, { label: 'Stores', s: 3.4 }], still: 10.6,
    meals: () => MEALS,
    grow: (i) => (i ? 1.2 : 1),
    spent: (i, t) => work(t),
    intake: (i, t) => smooth(1.8, 4.6, t) * (i ? work(t) : 0.25),
    level: (i, t) => (i ? 0.78 - 0.05 * smooth(0.5, 3, t) + 0.03 * smooth(4, 8, t) : 0.78 - 0.66 * smooth(1.2, 12.6, t)),
    sparks: (i, t) => smooth(2.4, 5, t) * (i ? 1 : 0.25),
    cams: (i, end) => [{ at: 0, ...WHOLE }, { at: 1.6, ...WHOLE }, { at: 4.2, ...AT_GUT }, { at: 7.6, ...AT_GUT }, { at: 10.2, ...WHOLE }, { at: end, ...WHOLE }],
  });
}

/* ================= 2. fat as dense fuel ================= */
// The same energy to carry up the same stairs, stored two ways. As carbohydrate it comes with water and
// bulk; as fat it is a small, light load. Both set off at the same pace; the heavy one cannot keep it.
const STEP = [0.17, 0.3];                                // a stair: its rise and its depth, metres
async function fat(ctx) {
  const kit = ctx.kit, { clamp, smooth } = kit;
  const st = ctx.story([{ label: 'Load up', s: 3 }, { label: 'Climb', s: 3.2 }, { label: 'Weight', s: 3.2, turn: true }, { label: 'Top', s: 3.6 }], { hold: 1, still: 10.6 });
  const s3 = await ctx.three({ fov: 26 });
  if (!s3) return null;
  const { THREE, scene, camera } = s3;
  const body = await ctx.body(s3, { show: ['skin'] });
  if (!body) { if (!ctx.dead) ctx.stage.dataset.nogl = '1'; return null; }
  const TOP = 11;                                        // stairs to the landing
  const pace = [(t) => smooth(3, 4, t) * (1 - 0.72 * smooth(6.4, 8.6, t)), (t) => smooth(3, 4, t)];
  const climbed = pace.map((f) => { const g = running(f, st.total + 1); return (t) => Math.min(TOP, 1.25 * g(t)); });
  const load = (t) => smooth(0.5, 2.6, t);

  // the body swells where the store sits: belly, hips and thighs
  // and it climbs: the legs and arms are bent in the shader, about the hip, the knee and the shoulder
  const skin = body.mesh['skin.skin'], swell = { value: 0 }, glowing = { value: 0 }, legs = { value: new THREE.Vector4() }, arms = { value: 0 };
  const P = body.data['skin.skin'].pos;
  const middle = (y0, y1) => { let x = 0, z = 0, n = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > y0 && P[i + 1] < y1 && P[i] > 0.03 && P[i] < 0.19) { x += P[i]; z += P[i + 2]; n++; } return n ? [x / n, z / n] : [0.09, 0]; };
  const kn = middle(0.46, 0.54), hi = middle(0.86, 0.94);
  const hip = { value: new THREE.Vector3(hi[0], 0.93, hi[1]) }, knee = { value: new THREE.Vector3(kn[0], 0.5, kn[1]) };
  // Which skin is arm? Below the armpit an arm is a piece of its own: cut the mesh at a height, and the pieces
  // that never come near the middle of the body and reach down past the waist are the two arms.
  const gp = skin.geometry.attributes.position, gi = skin.geometry.index ? skin.geometry.index.array : null, nv = gp.count, isArm = new Float32Array(nv);
  // (each cut is a pass over the whole skin: the page gets to paint and answer a tap between them)
  const pause = await M.kitBreathe(import.meta.url);
  let cut = 0, armX = 0.2, slice = performance.now();
  const alive = async () => { if (performance.now() - slice > 30) { await pause(); slice = performance.now(); } return !ctx.dead; };
  for (let c = 1.42; gi && c > 1.18 && !cut; c -= 0.01) {
    if (!await alive()) return null;
    const par = new Int32Array(nv);
    for (let i = 0; i < nv; i++) par[i] = i;
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let k = 0; k < gi.length; k += 3) if (gp.getY(gi[k]) < c && gp.getY(gi[k + 1]) < c && gp.getY(gi[k + 2]) < c) { par[find(gi[k])] = find(gi[k + 1]); par[find(gi[k + 1])] = find(gi[k + 2]); }
    const near = new Map(), low = new Map();
    for (let i = 0; i < nv; i++) if (gp.getY(i) < c) { const r = find(i); near.set(r, Math.min(near.get(r) ?? 9, Math.abs(gp.getX(i)))); low.set(r, Math.min(low.get(r) ?? 9, gp.getY(i))); }
    const found = [...near.keys()].filter((r) => near.get(r) > 0.12 && low.get(r) < 1);
    if (found.length < 2) continue;
    cut = c; armX = Math.min(...found.map((r) => near.get(r)));
    for (let i = 0; i < nv; i++) if (gp.getY(i) < c && found.includes(find(i))) isArm[i] = 1;
  }
  if (cut) for (let i = 0; i < nv; i++) if (gp.getY(i) >= cut) isArm[i] = smooth(armX - 0.05, armX - 0.01, Math.abs(gp.getX(i))) * (1 - smooth(cut + 0.1, cut + 0.16, gp.getY(i)));   // the shoulder, above the cut
  skin.geometry.setAttribute('aArm', new THREE.BufferAttribute(isArm, 1));
  const shoulder = { value: new THREE.Vector3(armX + 0.03, (cut || 1.36) + 0.07, hi[1]) };
  // Where do the legs part? The highest cut below which two pieces reach the floor. Under it a leg is all leg,
  // right up to its inner side; above it the two sides blend across the middle of the body.
  const crotch = { value: 0.81 };
  for (let c = 0.92, done = false; gi && c > 0.7 && !done; c -= 0.01) {
    if (!await alive()) return null;
    const par = new Int32Array(nv);
    for (let i = 0; i < nv; i++) par[i] = i;
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let k = 0; k < gi.length; k += 3) if (gp.getY(gi[k]) < c && gp.getY(gi[k + 1]) < c && gp.getY(gi[k + 2]) < c) { par[find(gi[k])] = find(gi[k + 1]); par[find(gi[k + 1])] = find(gi[k + 2]); }
    const feet = new Set();
    for (let i = 0; i < nv; i++) if (gp.getY(i) < 0.2) feet.add(find(i));
    if (feet.size >= 2) { crotch.value = c; done = true; }
  }
  skin.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSwell: swell, uGlowing: glowing, uLegs: legs, uArms: arms, uHip: hip, uKnee: knee, uShoulder: shoulder, uCrotch: crotch });
    sh.vertexShader = `attribute float aArm; uniform float uSwell; uniform vec4 uLegs; uniform float uArms; uniform vec3 uHip; uniform vec3 uKnee; uniform vec3 uShoulder; uniform float uCrotch; varying float vStore;
      vec3 rx(vec3 d, float a) { float c = cos(a), s = sin(a); return vec3(d.x, c * d.y - s * d.z, s * d.y + c * d.z); }
      // v = a point of the resting body (pt 1) or a direction at it (pt 0), moved to where the stride puts it
      vec3 pose(vec3 p, vec3 v, float pt) {
        float sd = p.x < 0.0 ? -1.0 : 1.0;
        vec2 bend = sd > 0.0 ? uLegs.xy : uLegs.zw;                              // this leg: thigh forward, knee folded
        float arm = aArm * (1.0 - smoothstep(uShoulder.y - 0.2, uShoulder.y + 0.02, p.y));
        float leg = mix(1.0, smoothstep(0.0, 0.04, abs(p.x)), smoothstep(uCrotch - 0.04, uCrotch + 0.02, p.y)) * (1.0 - aArm);
        float wk = (1.0 - smoothstep(uKnee.y - 0.07, uKnee.y + 0.07, p.y)) * leg, wh = (1.0 - smoothstep(uHip.y - 0.1, uHip.y + 0.05, p.y)) * leg;
        vec3 kp = pt * vec3(sd * uKnee.x, uKnee.y, uKnee.z), hp = pt * vec3(sd * uHip.x, uHip.y, uHip.z), sp = pt * vec3(sd * uShoulder.x, uShoulder.y, uShoulder.z);
        v = kp + rx(v - kp, bend.y * wk);
        v = hp + rx(v - hp, -bend.x * wh);
        return sp + rx(v - sp, sd * uArms * arm);                                // the arms swing the other way
      }
` + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = pose(position, objectNormal, 0.0);').replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float store = smoothstep(0.6, 0.9, position.y) * (1.0 - smoothstep(1.2, 1.42, position.y)) * (1.0 - aArm);
       float outer = smoothstep(-0.5, -0.05, normal.x * sign(position.x));         // not into the gap between the thighs
       vStore = store; transformed += normalize(vec3(normal.x, 0.0, normal.z) + 1e-4) * uSwell * store * outer * (0.6 + 0.4 * step(0.0, position.z));
       transformed = pose(position, transformed, 1.0);`);
    sh.fragmentShader = 'uniform float uGlowing; varying float vStore;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.62, 0.2) * vStore * uGlowing;');
  };
  const runner = new THREE.Group();
  scene.add(runner); runner.add(body.group);
  // a leg as two bones: the thigh and knee angles that put the sole at (z forward, y up) from the hip
  const THIGH = 0.43, SHIN = 0.5, LEG = THIGH + SHIN, bend = [0, 0, 0, 0];
  const reach = (z, y, out, o) => {
    const d = Math.min(LEG - 1e-3, Math.hypot(z, y));
    out[o + 1] = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1));
    out[o] = Math.atan2(z, -y) + Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1));
  };

  // the stairs, and the landing at the top
  const stone = new THREE.MeshStandardMaterial({ color: 0x55607a, roughness: 0.85 }), edge = new THREE.MeshStandardMaterial({ color: 0x9fb0d0, roughness: 0.6, emissive: 0x2a3a5c });
  const COUNT = 18, steps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, STEP[0], STEP[1]), stone, COUNT), lips = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.012, 0.03), edge, COUNT);
  const landing = new THREE.Mesh(new THREE.BoxGeometry(1.5, STEP[0], 3), stone);
  steps.frustumCulled = lips.frustumCulled = false;
  scene.add(steps, lips, landing);
  const m4 = new THREE.Matrix4();

  // the load: the same number of sparks of energy goes into each body
  const glow = M.glowTexture(THREE);
  const sparks = Array.from({ length: 16 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffc45c, blending: THREE.AdditiveBlending, depthTest: false, transparent: true })); sp.renderOrder = 950; scene.add(sp); return sp; });

  const FAR = { pos: [3.5, 1.25, 2.4], look: [0, 0.92, 0.12] }, TORSO = { pos: [1.9, 1.2, 1.25], look: [0, 1.02, 0.05] }, SLOG = { pos: [2.55, 1.2, 1.7], look: [0, 0.95, 0.1] };
  const cams = [0, 1].map((i) => ctx.cam3(camera, [{ at: 0, ...FAR }, { at: 0.6, ...FAR }, { at: 2.2, ...TORSO }, { at: 3, ...TORSO }, { at: 4.6, ...FAR }, { at: 6.4, ...FAR }, { at: 8.4, ...(i ? FAR : SLOG) }, { at: 10.4, ...(i ? FAR : SLOG) }, { at: st.total, ...FAR }], { yaw: [-0.4, 4.9], low: 0.02 }));
  const over = ctx.canvas();

  function draw(i, aspect) {
    const t = st.t, h = climbed[i](t), k0 = Math.floor(h) - 5;
    cams[i].apply(t, aspect);
    swell.value = i ? 0.004 * load(t) : 0.05 * load(t);
    glowing.value = 0.5 * (smooth(0.5, 1.6, t) - smooth(2.4, 3.4, t)) + 0.05;
    // the climber. One foot is planted on the stair ahead and its leg straightens as the body comes up over
    // it; the other leaves the stair behind and swings two stairs on. Left foot on the even stairs.
    const n0 = Math.floor(h), u = h - n0, on = smooth(3, 3.5, t) * (1 - smooth(TOP - 0.6, TOP, h)), stand = (n0 + 1) % 2;
    reach(STEP[1] * (1 - u), STEP[0] * (1 - u) - LEG, bend, stand * 2);
    reach(STEP[1] * smooth(0.15, 1, u), STEP[0] * smooth(0, 0.55, u) + 0.06 * Math.sin(Math.PI * u) - LEG, bend, (1 - stand) * 2);
    legs.value.set(bend[0] * on, bend[1] * on, bend[2] * on, bend[3] * on);
    arms.value = 0.34 * on * Math.cos(Math.PI * u) * (stand ? -1 : 1);
    const sag = (1 - i) * smooth(6.6, 9, t);                                     // the tired one stoops
    runner.position.set(0, -0.015 * sag, 0);
    runner.rotation.set(0.07 * on + 0.13 * sag, 0, 0.025 * on * Math.cos(Math.PI * u) * (stand ? -1 : 1));
    for (let n = 0; n < COUNT; n++) {
      const k = k0 + n, on = k <= TOP, y = on ? (k - h) * STEP[0] - STEP[0] / 2 : -50, z = (k - h) * STEP[1];
      m4.makeTranslation(0, y, z); steps.setMatrixAt(n, m4);
      m4.makeTranslation(0, y + STEP[0] / 2 + 0.006, z - STEP[1] / 2 + 0.015); lips.setMatrixAt(n, m4);
    }
    steps.instanceMatrix.needsUpdate = lips.instanceMatrix.needsUpdate = true;
    landing.position.set(0, (TOP - h) * STEP[0] - STEP[0] / 2, (TOP - h) * STEP[1] + 1.5 + STEP[1] / 2);
    sparks.forEach((sp, n) => {
      const u = (t - 0.5 - n * 0.19) / 0.9;
      sp.visible = u > 0 && u < 1;
      if (sp.visible) { const e = kit.ease.inOut(u), a = n * 2.4; sp.position.set((1 - e) * 0.9 * Math.cos(a), 1.05 + (1 - e) * (0.5 + 0.4 * Math.sin(a * 1.7)), 0.1 + (1 - e) * 0.9); sp.scale.setScalar(0.15 * (1 - 0.4 * e)); sp.material.opacity = Math.min(1, 5 * u, 3 * (1 - u)); }
    });
  }

  function notes(g, i, x0, w) {
    const t = st.t, h = over.h, big = w > 520, fs = big ? 13.5 : 11.5, gap = 12, bw = (w - 32 - gap * 2) / 3, by = h - (big ? 24 : 17);
    label(g, kit, i ? 'As fat' : 'As carbohydrate', x0 + 16, ctx.split ? 44 : 20, { size: fs + 1, color: i ? ctx.accent : '#e8ecf4', weight: 650 });
    const shade = g.createLinearGradient(0, by - 58, 0, by - 18);
    shade.addColorStop(0, 'rgba(6,8,12,0)'); shade.addColorStop(1, 'rgba(6,8,12,.72)');
    g.fillStyle = shade; g.fillRect(x0, by - 58, w, h - by + 58);
    bar(g, kit, x0 + 16, by, bw, big ? 'Energy carried' : 'Energy', fs, 0.8 * load(t), FUEL);
    bar(g, kit, x0 + 16 + bw + gap, by, bw, big ? 'Weight carried' : 'Weight', fs, (i ? 0.11 : 0.95) * load(t), '#ff8a6a');
    bar(g, kit, x0 + 16 + (bw + gap) * 2, by, bw, big ? 'Height climbed' : 'Height', fs, climbed[i](t) / TOP, '#8fd0ff');
  }

  ctx.loop(() => {
    const g = over.g;
    g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); g.clearRect(0, 0, over.w, over.h);
    s3.sides(draw);
    if (ctx.split) { notes(g, 0, 0, over.w / 2); notes(g, 1, over.w / 2, over.w / 2); } else notes(g, ctx.mix > 0.5 ? 1 : 0, 0, over.w);
  });
  return null;
}

/* ================= 3. vitamin C ================= */
// Inside a liver cell: a line of four enzymes turns glucose into vitamin C, one step each. In people the
// gene for the last one (GULO) is broken, so the line stops one step short and nothing reaches the
// collagen that needs it. Units: the cell is about 120 wide.
const LINE = [[2, 22], [22, 22], [60, 31], [98, 22], [110, 41], [98, 62]];              // glucose in ... to the last machine
const AFTER = [[98, 62], [84, 78], [66, 92], [60, 104]];                                // vitamin C on its way to the collagen
const SPILL = [[112, 60], [118, 74], [122, 94]];                                        // the Original's unfinished pieces drift off this way
const SHORT = 11;                                                                       // and this far short of the missing machine they stop
const STATIONS = [1, 2, 3, 5];                                                          // which points of LINE carry a machine
const STAGE = ['#9fd0ff', '#b3c2ff', '#d2b2ff', '#ffb3cc', '#ffe066'];                  // a piece changes colour at every step
const EVERY = 1, PACE = 34;                                                         // a new piece every so many seconds; units a second

function vitaminC(ctx) {
  const kit = ctx.kit, { clamp, smooth, track, TAU, rgba, rng } = kit;
  const st = ctx.story([{ label: 'Glucose', s: 2.8 }, { label: 'Last step', s: 3.2, turn: true }, { label: 'Vitamin C', s: 3 }, { label: 'Collagen', s: 4 }], { hold: 1, still: 9.6 });
  const cam = ctx.cam2d([{ at: 0, x: 60, y: 62, zoom: 1 }, { at: 0.8, x: 60, y: 62, zoom: 1 }, { at: 2.4, x: 62, y: 30, zoom: 1.7 }, { at: 4.6, x: 96, y: 54, zoom: 2.3 }, { at: 6.6, x: 94, y: 62, zoom: 2.3 },
    { at: 8.6, x: 66, y: 94, zoom: 1.75 }, { at: 11, x: 60, y: 98, zoom: 1.75 }, { at: 12.4, x: 60, y: 62, zoom: 1 }, { at: 13, x: 60, y: 62, zoom: 1 }]);
  const line = track(LINE), after = track(AFTER), dot = [0, 0], halt = [0, 0];
  line.at(line.len - SHORT, halt);
  const spill = track([[halt[0], halt[1]], ...SPILL]);
  const cum = LINE.map((p, i) => { let s = 0; for (let k = 1; k <= i; k++) s += Math.hypot(LINE[k][0] - LINE[k - 1][0], LINE[k][1] - LINE[k - 1][1]); return s; });
  const reach = STATIONS.map((k) => cum[k]);                                             // how far along the line each machine stands
  const ARRIVE = line.len / PACE;                                                       // seconds from the start of the line to the last machine

  function cell(g) {                                                                    // the inside of the cell, out of focus
    const r = rng(21);
    const bg = g.createRadialGradient(46, 40, 6, 60, 66, 110);
    bg.addColorStop(0, '#2a2140'); bg.addColorStop(0.6, '#171429'); bg.addColorStop(1, '#0b0a14');
    g.fillStyle = bg; g.fillRect(-60, -40, 240, 220);
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {                                                       // folded membranes
      const y = -8 + i * 17 + r() * 6, a = 0.035 + r() * 0.03;
      for (const w of [7, 3.5]) { g.strokeStyle = `rgba(150,120,220,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(-40, y); g.bezierCurveTo(10, y + 14 - r() * 28, 80, y - 14 + r() * 28, 170, y + r() * 10); g.stroke(); }
    }
    for (let i = 0; i < 7; i++) {                                                       // the cell's power plants, far behind
      const x = r() * 130 - 5, y = r() * 130, an = r() * 3;
      g.save(); g.translate(x, y); g.rotate(an);
      for (const [k, a] of [[1.5, 0.05], [1.15, 0.07], [0.85, 0.09]]) { g.fillStyle = `rgba(214,120,110,${a})`; g.beginPath(); g.ellipse(0, 0, 11 * k, 4.6 * k, 0, 0, TAU); g.fill(); }
      g.restore();
    }
    const lamp = g.createRadialGradient(30, 14, 2, 30, 14, 90);                           // light from the upper left
    lamp.addColorStop(0, 'rgba(190,170,255,.13)'); lamp.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lamp; g.fillRect(-60, -40, 240, 220);
    // the track the pieces ride along
    for (const [w, c] of [[5.4, 'rgba(8,6,16,.55)'], [3.2, '#3d3560'], [1.1, '#6d62a0']]) {
      g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); LINE.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    }
  }
  // an enzyme: a soft lump with a cleft the piece passes through. missing = only the place where it should be
  function machine(g, x, y, hue, busy, missing, t) {
    const R = 9.5 * (1 + 0.035 * busy * Math.sin(t * 9));
    g.save(); g.translate(x, y);
    if (missing) {
      g.setLineDash([1.6, 1.6]); g.strokeStyle = 'rgba(255,120,110,.75)'; g.lineWidth = 0.55; g.beginPath(); g.ellipse(0, 0, R, R * 0.86, 0, 0, TAU); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(120,110,130,.16)'; g.beginPath(); g.ellipse(0, 0, R, R * 0.86, 0, 0, TAU); g.fill();
      for (const [a, b, c, d] of [[-5, -4, -1.5, 1], [-1.5, 1, -3.5, 5], [2, -5.5, 4.5, -0.5], [4.5, -0.5, 2.5, 4]]) { g.strokeStyle = 'rgba(210,200,220,.3)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
      g.restore(); return;
    }
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12; g.shadowOffsetX = 3; g.shadowOffsetY = 5;
    for (const [dx, dy, k] of [[-3.4, 1.6, 0.8], [3.6, -1.4, 0.78], [0, 0, 1]]) {
      const gr = g.createRadialGradient(dx - R * 0.35 * k, dy - R * 0.4 * k, R * 0.08, dx, dy, R * k);
      gr.addColorStop(0, `hsl(${hue},70%,${78 + 8 * busy}%)`); gr.addColorStop(0.5, `hsl(${hue},55%,52%)`); gr.addColorStop(1, `hsl(${hue},55%,24%)`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(dx, dy, R * k, R * 0.84 * k, 0.3, 0, TAU); g.fill();
      g.shadowColor = 'rgba(0,0,0,0)';
    }
    g.fillStyle = 'rgba(10,6,20,.55)'; g.beginPath(); g.ellipse(0, 0.4, R * 0.42, R * 0.3, 0, 0, TAU); g.fill();          // the cleft
    g.strokeStyle = `hsla(${hue},90%,88%,${0.35 + 0.5 * busy})`; g.lineWidth = 0.5; g.beginPath(); g.ellipse(0, 0.4, R * 0.42, R * 0.3, 0, 0, TAU); g.stroke();
    g.restore();
  }
  // a piece: a small ring of atoms
  function piece(g, x, y, stage, a, t, seed) {
    if (a <= 0.01) return;
    const n = stage === 4 ? 5 : 6, rr = stage === 4 ? 2.2 : 2.5, spin = t * 1.3 + seed;
    g.save(); g.globalAlpha = a;
    if (stage === 4) { const gl = g.createRadialGradient(x, y, 0.3, x, y, 8); gl.addColorStop(0, 'rgba(255,224,102,.5)'); gl.addColorStop(1, 'rgba(255,224,102,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); }
    g.strokeStyle = rgba(STAGE[stage], 0.55); g.lineWidth = 0.5; g.beginPath();
    for (let i = 0; i <= n; i++) { const an = spin + i * TAU / n; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.stroke();
    for (let i = 0; i < n; i++) {
      const an = spin + i * TAU / n, px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr;
      const gr = g.createRadialGradient(px - 0.3, py - 0.35, 0.05, px, py, 1.05);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, STAGE[stage]); gr.addColorStop(1, 'rgba(20,14,40,.9)');
      g.fillStyle = gr; g.beginPath(); g.arc(px, py, 1.02, 0, TAU); g.fill();
    }
    g.restore();
  }
  // collagen: three strands wound into a rope. loose 0..1 = how far it has come apart; ties = links made with vitamin C
  function rope(g, loose, ties, t) {
    const X0 = 8, X1 = 112, Y = 108, N = 90;
    for (const z of [0, 1]) for (let j = 0; j < 3; j++) {
      g.beginPath();
      let pen = false;
      for (let i = 0; i <= N; i++) {
        const x = X0 + (X1 - X0) * i / N, ph = x * 0.34 + j * TAU / 3 + loose * Math.sin(x * 0.07 + j * 2) * 2.2;
        const front = Math.cos(ph) > 0 ? 1 : 0;
        if (front !== z) { pen = false; continue; }
        const y = Y + Math.sin(ph) * (2.7 + 3.4 * loose) + (j - 1) * 4.6 * loose * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.045 + j)));
        if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; }
      }
      g.lineCap = 'round';
      g.strokeStyle = z ? '#f3ddc8' : '#8d7466'; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = z ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.25)'; g.lineWidth = 0.6; g.stroke();
    }
    const r = rng(5);
    for (let i = 0; i < 26; i++) {                                                      // loose fibres where it frays
      const x = X0 + 6 + r() * (X1 - X0 - 12), up = r() > 0.5 ? -1 : 1, len = (2 + r() * 5) * loose, on = smooth(i / 26 * 0.7, i / 26 * 0.7 + 0.3, loose);
      if (on < 0.02) continue;
      g.strokeStyle = `rgba(243,221,200,${0.7 * on})`; g.lineWidth = 0.45; g.beginPath(); g.moveTo(x, Y + up * 3); g.quadraticCurveTo(x + 2, Y + up * (3 + len * 0.6), x + 3.5 + r() * 2, Y + up * (3 + len)); g.stroke();
    }
    for (let i = 0; i < 14; i++) {                                                      // the links that hold it
      const on = smooth(i / 14, i / 14 + 0.12, ties);
      if (on < 0.02) continue;
      const x = X0 + 7 + i * (X1 - X0 - 14) / 13, gl = 0.6 + 0.4 * Math.sin(t * 3 + i);
      g.strokeStyle = rgba(STAGE[4], 0.85 * on); g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, Y - 3.4); g.lineTo(x + 0.8, Y + 3.4); g.stroke();
      g.fillStyle = rgba(STAGE[4], 0.22 * on * gl); g.beginPath(); g.arc(x + 0.4, Y, 3.2, 0, TAU); g.fill();
    }
  }

  ctx.canvas2d((g, v) => {
    const t = st.t, perfect = v.perfect, c = cam.at(t), s = Math.min(v.w / 124, v.h / 132) * c.zoom, ox = v.w / 2 - c.x * s, oy = v.h / 2 - c.y * s;
    const px = Math.min(Math.min(v.w / 124, v.h / 132) * 1.5 * v.dpr, 10);
    const base = ctx.layer('cell', px.toFixed(2), 240, 220, px, (lg) => { lg.translate(60, 40); cell(lg); });
    g.fillStyle = '#0b0a14'; g.fillRect(0, 0, v.w, v.h);
    g.save(); g.translate(ox, oy); g.scale(s, s);
    g.drawImage(base, -60, -40, 240, 220);
    // how much vitamin C has reached the collagen so far, and how far the Original's has come apart
    const made = perfect ? clamp((t - ARRIVE - after.len / PACE) / 5.5) : 0;
    rope(g, perfect ? 0 : smooth(5.5, 13, t), 0.25 + 0.75 * made * (perfect ? 1 : 0) - (perfect ? 0 : 0.25 * smooth(5.5, 10, t)), t);
    // the pieces
    const busy = [0, 0, 0, 0];
    const draws = [];
    for (let j = 0; j < 14; j++) {
      const age = t - j * EVERY - 0.2;
      if (age < 0) break;
      const d = age * PACE, slow = line.len - SHORT - 14;                              // where the Original's pieces begin to slow
      if (d <= line.len) {
        let stage = 0;
        reach.forEach((at, k) => { if (d > at) stage = k + 1; busy[k] = Math.max(busy[k], 1 - Math.min(1, Math.abs(d - at) / 7)); });
        if (!perfect && d > slow) { const q = (d - slow) / (SHORT + 14); line.at(slow + 14 * (1 - (1 - q) * (1 - q)), dot); draws.push([dot[0] + Math.sin(j * 2.1) * 2.4 * q * q, dot[1] + Math.cos(j * 1.3) * 2.4 * q * q, 3, 1, j]); continue; }   // there is nothing to take it
        line.at(d, dot); draws.push([dot[0], dot[1], Math.min(stage, 3), smooth(0, 4, d), j]);
      } else if (perfect) {
        const e = d - line.len;
        if (e < after.len) { after.at(e, dot); draws.push([dot[0], dot[1], 4, 1, j]); }
        else { const along = (e - after.len) / 70, dir = j % 2 ? 1 : -1; draws.push([60 + dir * 46 * Math.min(1, along), 104 - 2 * Math.sin(along * 6), 4, 1 - smooth(0.6, 1, along), j]); }
      } else {
        const e = Math.max(0, age - ARRIVE - 1.6) * 8;                                 // unfinished: it waits a while, then drifts away
        spill.at(Math.min(spill.len, e), dot);
        const wait = 1 - smooth(0, 3, e);
        draws.push([dot[0] + Math.sin(j * 2.1) * 2.4 * wait, dot[1] + Math.cos(j * 1.3) * 2.4 * wait, 3, 1 - smooth(spill.len * 0.5, spill.len, e), j]);
      }
    }
    LINE.forEach((p, i) => { const k = STATIONS.indexOf(i); if (k >= 0) machine(g, p[0], p[1], [205, 255, 290, 46][k], busy[k], k === 3 && !perfect, t); });
    for (const [x, y, stage, a, j] of draws) piece(g, x, y, stage, a, t, j * 1.7);
    g.restore();
    // names, where the camera has them in view
    const big = v.w > 520, fs = big ? 13.5 : 11.5, at = (x, y) => [ox + x * s, oy + y * s];
    for (const [text, x, y, color] of [['Glucose', 4, 12, STAGE[0]], ['GULO', 98, 76.5, perfect ? '#ffd27a' : '#ff9a8c'], ['Vitamin C', 48, 86, STAGE[4]], ['Collagen', 12, 97.5, '#f3ddc8']]) {
      if (text === 'Vitamin C' && !perfect) continue;
      const p = at(x, y);
      if (p[0] > 4 && p[0] < v.w - 30 && p[1] > 34 && p[1] < v.h - 10) label(g, kit, text, p[0], p[1], { size: fs, color });
    }
  });
  return null;
}

/* ================= 4. ten times the power ================= */
// One body, as a heat camera sees it. At rest it makes a little heat and sheds all of it. At ten times that
// it makes far more than skin can pass on, and the difference stays in the body. Nothing here is about food.
const IRON = `
vec3 iron(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.02, 0.0, 0.12), vec3(0.35, 0.04, 0.55), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.85, 0.1, 0.35), smoothstep(0.2, 0.45, t));
  c = mix(c, vec3(1.0, 0.45, 0.05), smoothstep(0.4, 0.65, t));
  c = mix(c, vec3(1.0, 0.85, 0.2), smoothstep(0.6, 0.85, t));
  return mix(c, vec3(1.0, 1.0, 0.95), smoothstep(0.85, 1.0, t));
}`;
const IRON_STOPS = ['#05001f', '#590a8c', '#d91a59', '#ff730d', '#ffd933', '#fffff2'];

async function power(ctx) {
  const kit = ctx.kit, { clamp, smooth, TAU } = kit;
  const st = ctx.story([{ label: 'Rest', s: 2.6 }, { label: 'Effort', s: 3.2 }, { label: 'Heat', s: 3.4, turn: true }, { label: 'Constant', s: 3.4 }], { hold: 1, still: 9.4 });
  const s3 = await ctx.three({ fov: 26 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const body = await ctx.body(s3, { show: { skin: { keep: (x, y) => y > 0.5, floor: 0 } }, lights: false });
  if (!body) { if (!ctx.dead) ctx.stage.dataset.nogl = '1'; return null; }
  renderer.setClearColor(0x06031a, 1);
  const END = st.total + 1;

  // the story, as plain functions of its clock
  const effort = (t) => smooth(2.6, 4.2, t);
  const made = (t) => 0.1 + 0.9 * effort(t);                        // the notes: ten times the resting rate
  const shed = (t) => 0.1 + 0.45 * smooth(3, 6.4, t);               // what the skin and the breath can pass on
  const kept = running((t) => made(t) - shed(t), END), heat = (t) => clamp(kept(t) / kept(10.6));
  const reach = (t) => 0.04 + 0.78 * smooth(2.8, 6.4, t);           // how far the heat has spread from the core
  const breath = running((t) => 0.25 + 0.8 * effort(t), END), stroke = running((t) => 1.5 * effort(t), END);

  const skin = body.mesh['skin.skin'];
  skin.material.dispose();
  const mat = skin.material = new THREE.ShaderMaterial({
    uniforms: { uHeat: { value: 0 }, uWork: { value: 0 }, uReach: { value: 0 }, uTime: { value: 0 }, uBreath: { value: 0 }, uAmp: { value: 0 } },
    vertexShader: `attribute vec3 color; uniform float uBreath; uniform float uAmp; varying float vAo; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        vAo = color.r; vW = position;
        float chest = smoothstep(1.02, 1.24, position.y) * (1.0 - smoothstep(1.38, 1.5, position.y)) * (1.0 - smoothstep(0.14, 0.2, abs(position.x)));
        vec3 p = position + normal * chest * uAmp * (0.5 + 0.5 * sin(uBreath));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uHeat; uniform float uWork; uniform float uReach; uniform float uTime; varying float vAo; varying vec3 vN; varying vec3 vV; varying vec3 vW;${IRON}
      void main() {
        float f = abs(dot(normalize(vN), normalize(vV)));
        float T = 0.2 + 0.27 * (1.0 - vAo) + 0.17 * f * f;                            // folds are warm; a surface seen edge-on reads cooler
        float d = length((vW - vec3(0.0, 1.28, 0.0)) * vec3(1.0, 0.72, 1.5));          // how far from the core
        float front = 1.0 - smoothstep(uReach - 0.16, uReach, d);
        T -= 0.1 * smoothstep(0.22, 0.5, d) * (1.0 - front);                           // hands and far skin run cool at rest
        T += uWork * front * (0.2 + 0.05 * sin(d * 46.0 - uTime * 7.0));               // hot blood pushed outward, beat by beat
        T += uHeat * (0.1 + 0.3 * (1.0 - smoothstep(0.1, 0.5, d)));                    // and what cannot leave builds up, core first
        float fade = smoothstep(0.52, 0.82, vW.y);
        gl_FragColor = vec4(mix(vec3(0.024, 0.012, 0.1), iron(T), fade), 1.0);
      }`,
  });

  // the heat that does get out: warmed air leaving the skin
  const src = body.data['skin.skin'].pos, N = 520, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4), rnd = kit.rng(9);
  for (let i = 0; i < N; i++) {
    let k = 0;
    for (let tries = 0; tries < 30; tries++) { k = Math.floor(rnd() * (src.length / 3)) * 3; if (src[k + 1] > 0.72) break; }
    pos.set([src[k], src[k + 1], src[k + 2]], i * 3);
    for (let j = 0; j < 4; j++) seed[i * 4 + j] = rnd();
  }
  const hazeGeo = new THREE.BufferGeometry();
  hazeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  hazeGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const haze = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uShed: { value: 0 }, uPx: { value: 1 } },
    vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform float uShed; uniform float uPx; varying float vLife; varying float vOn;
      void main() {
        float life = fract(uTime * (0.24 + 0.2 * aSeed.x) + aSeed.y);
        vec3 away = normalize(vec3(position.x, 0.0, position.z) + 1e-4);
        vec3 p = position + away * (0.012 + life * 0.07) + vec3(0.02 * sin(aSeed.y * 40.0 + life * 5.0), life * (0.1 + 0.24 * aSeed.z), 0.0);
        vLife = life; vOn = step(aSeed.w, uShed);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uPx * (0.02 + 0.05 * life) / -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vLife; varying float vOn;${IRON}
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * sin(3.1416 * vLife) * smoothstep(0.0, 0.35, vLife) * 0.6 * vOn; gl_FragColor = vec4(iron(0.82 - 0.34 * vLife) * a, a); }`,
  });
  const cloud = new THREE.Points(hazeGeo, haze); cloud.frustumCulled = false; body.group.add(cloud);

  // The camera: the body, then in close on the chest and head where the heat builds, then back out.
  const FAR = { pos: [0.8, 1.3, 2.3], look: [0, 1.17, 0] }, NEAR = { pos: [0.46, 1.5, 1.44], look: [0, 1.4, 0.02] };
  const cam = ctx.cam3(camera, [{ at: 0, ...FAR }, { at: 3, ...FAR }, { at: 5.8, ...NEAR }, { at: 8.6, ...NEAR }, { at: 11, ...FAR }, { at: END, ...FAR }], { low: -0.35 });
  const over = ctx.canvas();

  function draw(i, aspect) {
    const t = st.t, e = effort(t), turn = stroke(t) * TAU;
    cam.apply(t, aspect);
    mat.uniforms.uHeat.value = heat(t); mat.uniforms.uWork.value = e; mat.uniforms.uReach.value = reach(t); mat.uniforms.uTime.value = t;
    mat.uniforms.uBreath.value = breath(t) * TAU; mat.uniforms.uAmp.value = 0.004 + 0.009 * e;
    // working: the trunk rocks with every stroke of the legs
    body.group.position.set(0, 0.005 * Math.abs(Math.sin(turn)) * e, 0);
    body.group.rotation.set(0.05 * e, 0.035 * Math.sin(turn) * e, 0.014 * Math.sin(turn) * e);
    haze.uniforms.uTime.value = t; haze.uniforms.uShed.value = shed(t) / 0.55;
    haze.uniforms.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }

  function gauges(g) {
    const t = st.t, w = over.w, big = w > 520, fs = big ? 13.5 : 11.5, gap = big ? 18 : 12, bw = Math.min(260, (w - 32 - gap * 2) / 3), x0 = (w - bw * 3 - gap * 2) / 2, by = over.h - (big ? 24 : 17);
    const shade = g.createLinearGradient(0, by - 60, 0, by - 20);
    shade.addColorStop(0, 'rgba(6,3,26,0)'); shade.addColorStop(1, 'rgba(6,3,26,.7)');
    g.fillStyle = shade; g.fillRect(0, by - 60, w, over.h - by + 60);
    bar(g, kit, x0, by, bw, 'Heat made', fs, made(t), '#ff8a6a', 10);
    bar(g, kit, x0 + bw + gap, by, bw, 'Heat shed', fs, shed(t), '#8fd0ff', 10);
    const x = x0 + (bw + gap) * 2, gr = g.createLinearGradient(x, 0, x + bw, 0);
    IRON_STOPS.forEach((c, k) => { if (k) gr.addColorStop((k - 1) / (IRON_STOPS.length - 2), c); });
    label(g, kit, 'Body heat', x, by - 15, { size: fs });
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, by); g.lineTo(x + bw, by); g.stroke();
    g.strokeStyle = gr; g.lineWidth = 6; g.beginPath(); g.moveTo(x, by); g.lineTo(x + bw, by); g.stroke();
    g.fillStyle = '#fff'; g.strokeStyle = 'rgba(6,8,12,.9)'; g.lineWidth = 2; g.beginPath(); g.arc(x + bw * clamp(0.2 + 0.78 * heat(t)), by, 7, 0, TAU); g.fill(); g.stroke();
  }

  ctx.loop(() => {
    const g = over.g;
    g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); g.clearRect(0, 0, over.w, over.h);
    s3.sides(draw);
    gauges(g);
  });
  return null;
}

/* ================= 5. a steady supply ================= */
// Both are fed, then the food stops. A body that burns ten times as much empties its stores first.
function supply(ctx) {
  const { smooth } = ctx.kit, MEALS = [0.5, 2.6], STOP = 4.2;
  const fedUntil = (t) => 1 - smooth(STOP - 0.2, STOP + 0.5, t);
  return fuelScene(ctx, {
    beats: [{ label: 'Fed', s: 3.6 }, { label: 'Food stops', s: 3, turn: true }, { label: 'Reserves', s: 3.4 }, { label: 'Empty', s: 3 }], still: 11,
    meals: () => MEALS,
    grow: (i) => (i ? 1.2 : 1),
    spent: (i, t) => (i ? 1 - 0.85 * smooth(11, 12.4, t) : 0.1),                       // the notes: ten times the resting rate
    intake: (i, t) => (i ? 1 : 0.1) * smooth(0.6, 2, t) * fedUntil(t),
    level: (i, t) => (i ? 0.8 - 0.8 * smooth(STOP - 0.4, 11.6, t) : 0.8 - 0.1 * smooth(STOP, 13, t)),
    sparks: (i, t) => (i ? 1 - 0.9 * smooth(10.6, 12, t) : 0.12),
    cams: (i, end) => [{ at: 0, ...WHOLE }, { at: 1, ...WHOLE }, { at: 3.4, ...AT_GUT }, { at: 5.2, ...AT_GUT }, { at: 7.4, ...WHOLE }, { at: end, ...WHOLE }],
  });
}

/* ================= the list ================= */
export const demos = [
  {
    id: 'bigger', title: 'Bigger and more efficient gut.',
    caption: { original: 'The gut caps sustained intake at about 2.5x resting metabolism (ultra-endurance studies).' },
    help: 'A day of hard work, meal after meal. Watch the stores. Drag to turn.',
    labels: ['Work', 'Meals', 'Limit', 'Stores', 'Energy spent', 'Taken in'],
    mount: bigger,
  },
  {
    id: 'fat', title: 'Fat as dense fuel.',
    help: 'The same energy to carry up the same stairs, stored two ways.',
    labels: ['Load up', 'Climb', 'Weight', 'Top', 'As carbohydrate', 'As fat', 'Energy carried', 'Energy', 'Weight carried', 'Height climbed', 'Height'],
    mount: fat,
  },
  {
    id: 'vitamin-c', title: 'Vitamin C synthesis restored.',
    caption: { original: 'Vitamin C synthesis is broken (GULO gene).' },
    help: 'Inside a liver cell, a line of enzymes turns glucose into vitamin C. Watch the last one.',
    labels: ['Glucose', 'Last step', 'Vitamin C', 'Collagen', 'GULO'],
    mount: vitaminC,
  },
  {
    id: 'power', title: '10x resting metabolism (~1,000 W) equals an elite cyclist at full effort, constantly.',
    caption: "Food isn't the limit: the real limits are heat and throughput.",
    help: 'One body, seen by a heat camera, going from rest to full effort. Drag to turn.',
    labels: ['Rest', 'Effort', 'Heat', 'Constant', 'Heat made', 'Heat shed', 'Body heat'],
    sides: false,
    mount: power,
  },
  {
    id: 'supply', title: 'New risk: dependence on a steady food supply.',
    help: 'Both are fed, then the food stops. Drag to turn the view.',
    labels: ['Fed', 'Food stops', 'Reserves', 'Empty', 'Stores', 'Energy spent', 'Taken in'],
    mount: supply,
  },
];
