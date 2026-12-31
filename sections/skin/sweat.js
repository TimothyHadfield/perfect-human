// Skin, screen 2: a runner; the camera goes into the skin of their chest, to a block cut out of it; then
// back out to the runner again.
// Sweat cools only where it evaporates. Original: few glands, big drops that run off unused, heat stays.
// Perfect: many glands, a thin film that leaves as vapor and takes the heat along.

const Q = new URL(import.meta.url).search;
const R = await import('./rig.js' + Q);

export const LAYERS = `
// p = a place in the block, in block units: y 0 at the surface
vec3 sTissue(vec3 p) {
  vec2 q = vec2(p.x + p.z * 0.7, p.y);
  float ridge = -0.085 + 0.022 * sin(q.x * 46.0 + 2.0 * sNoise(q * 5.0)) + 0.012 * sin(q.x * 21.0);
  float base = -0.56 + 0.05 * sin(q.x * 9.0) + 0.06 * (sNoise(q * 8.0) - 0.5);
  float wav = sFbm(vec2(q.x * 7.0 + 1.6 * sFbm(q * 6.0), q.y * 26.0 + 2.2 * sFbm(q * vec2(5.0, 8.0))));
  vec3 derm = mix(vec3(0.6, 0.27, 0.25), vec3(0.9, 0.58, 0.5), wav);
  derm = mix(derm, vec3(0.97, 0.76, 0.66), 0.5 * smoothstep(0.62, 0.78, sFbm(vec2(q.x * 10.0 + 3.0 * sFbm(q * 7.0), q.y * 46.0))));
  vec3 epi = mix(vec3(0.62, 0.3, 0.26), vec3(0.93, 0.68, 0.56), smoothstep(ridge, -0.03, p.y));
  vec2 c = sCells(vec2(q.x * 60.0, q.y * (60.0 - 300.0 * q.y)));
  epi *= 0.82 + 0.18 * smoothstep(0.0, 0.2, c.x);
  epi = mix(epi, vec3(0.5, 0.2, 0.2), 0.55 * smoothstep(0.02, 0.0, abs(p.y - ridge - 0.006)));
  epi = mix(epi, vec3(0.98, 0.86, 0.74) * (0.85 + 0.15 * sin(p.y * 900.0)), smoothstep(-0.026, -0.02, p.y));
  vec3 fat = vec3(0.93, 0.74, 0.36) * (0.8 + 0.3 * sNoise(q * 30.0));
  vec3 c3 = mix(derm, epi, smoothstep(ridge - 0.004, ridge + 0.004, p.y));
  return mix(c3, fat, smoothstep(base + 0.008, base - 0.008, p.y));
}
`;
const HEAT = `
vec3 sHeat(vec3 c, float h) { float l = dot(c, vec3(0.3, 0.5, 0.2)); return mix(c, vec3(1.25, 0.16, 0.06) * (0.3 + 1.1 * l), h * 0.72); }
`;

// draws a still pattern once into a picture, so that it need not be worked out again for every pixel of every frame
export function bake(THREE, renderer, w, h, frag) {
  const rt = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  rt.texture.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vQ; void main() { vQ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: frag }));
  const was = renderer.getRenderTarget(), s = new THREE.Scene(); m.frustumCulled = false; s.add(m);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(was);
  m.geometry.dispose(); m.material.dispose();
  return rt;
}
export const bakeTissue = (THREE, renderer) => bake(THREE, renderer, 2048, 1024, `${R.NOISE} ${LAYERS} varying vec2 vQ; void main() { gl_FragColor = vec4(sTissue(vec3(mix(-1.2, 1.2, vQ.x), mix(-0.86, 0.01, vQ.y), 0.0)), 1.0); }`);
export const TISSUE = `uniform sampler2D uTis; vec3 sTis(vec3 p) { return pow(texture2D(uTis, vec2((p.x + p.z * 0.7 + 1.2) / 2.4, (p.y + 0.86) / 0.87)).rgb, vec3(1.75)); }`;
const ROUGH = `float sRough(vec2 p) { vec2 c = sCells(p * 15.0), d = sCells(p.yx * 34.0 + 4.0); return smoothstep(0.0, 0.22, c.x) * 0.013 + smoothstep(0.0, 0.25, d.x) * 0.005; }`;
const SKIN = `uniform sampler2D uTop; vec4 sTop(vec2 p) { return textureLod(uTop, vec2(p.x / 1.28 + 0.5, p.y / 0.84 + 0.5), 0.0); }`;

export async function sweat(ctx) {
  const { clamp, lerp, smooth, ease, rng, TAU } = ctx.kit;
  const st = ctx.story([{ label: 'Run', s: 3 }, { label: 'Sweat', s: 3.4 }, { label: 'Cooling', s: 4.2, turn: true }, { label: 'Outcome', s: 4.4 }], { hold: 0.8, still: 9.4 });
  const s3 = await ctx.three({ maxDpr: 1.5, fov: 32, near: 0.01, far: 60 });
  if (!s3) return null;
  const { THREE, scene, camera, renderer } = s3;
  const body = await ctx.body(s3, { show: { skin: { keep: () => false } } });
  if (!body || ctx.dead) return null;
  body.group.visible = false;
  const U = { uT: { value: 0 }, uHeat: { value: 0 }, uWet: { value: 0 }, uDim: { value: 0 }, uFilm: { value: 0 }, uDrop: { value: 0 }, uFlow: { value: 0 }, uWide: { value: 0 }, uFill: { value: 0 }, uVap: { value: 0 }, uGo: { value: 0 }, uVeil: { value: 0 }, uZoom: { value: 1 }, uAsp: { value: 1 } };

  const tis = bakeTissue(THREE, renderer);
  const skinTop = bake(THREE, renderer, 1536, 1024, `${R.NOISE} ${ROUGH} varying vec2 vQ; void main() { vec2 p = (vQ - 0.5) * vec2(1.28, 0.84); float e = 0.0016, h = sRough(p); gl_FragColor = vec4(h / 0.018, (h - sRough(p + vec2(e, 0.0))) / e * 0.05 + 0.5, (h - sRough(p + vec2(0.0, e))) / e * 0.05 + 0.5, sFbm(p * 20.0)); }`);
  U.uTis = { value: tis.texture }; U.uTop = { value: skinTop.texture };

  /* ---- the runner and the road ---- */
  const run = new THREE.Group(); scene.add(run);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${R.NOISE} uniform float uGo, uDim; varying vec3 vP; void main() { vec3 d = normalize(vP); float h = d.y, a = atan(d.x, d.z);
      vec3 c = mix(vec3(0.95, 0.52, 0.28), vec3(0.16, 0.24, 0.42), smoothstep(-0.02, 0.5, h)); c = mix(c, vec3(1.0, 0.78, 0.5), exp(-h * h * 60.0) * 0.5);
      c += vec3(0.25, 0.12, 0.06) * smoothstep(0.4, 0.75, sFbm(vec2(a * 3.0, h * 16.0))) * smoothstep(0.02, 0.2, h);
      float hill = 0.06 + 0.07 * sFbm(vec2(a * 4.0 + uGo * 0.01, 1.0)); c = mix(vec3(0.3, 0.2, 0.22), c, smoothstep(hill - 0.01, hill + 0.012, h));
      float tree = -0.015 + 0.11 * sFbm(vec2(a * 11.0 + uGo * 0.05, 4.0)) + 0.03 * sNoise(vec2(a * 90.0 + uGo * 0.4, 2.0)); c = mix(vec3(0.09, 0.075, 0.075), c, smoothstep(tree - 0.008, tree + 0.008, h));
      gl_FragColor = vec4(c * 0.62 * (1.0 - uDim * 0.94), 1.0); #include <colorspace_fragment>
    }`.replace('#include', '\n#include') }));
  run.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `${R.NOISE} uniform float uGo, uDim; varying vec3 vP; void main() { vec2 p = vP.xz + vec2(0.0, uGo); float far = length(vP.xz);
      vec3 dirt = mix(vec3(0.2, 0.13, 0.095), vec3(0.42, 0.27, 0.18), sFbm(p * 5.0)); dirt *= 0.7 + 0.5 * sNoise(p * 60.0); dirt = mix(dirt, vec3(0.5, 0.37, 0.27), smoothstep(0.75, 0.82, sNoise(p * 23.0)) * 0.7);
      vec3 grass = mix(vec3(0.06, 0.07, 0.03), vec3(0.2, 0.18, 0.07), sNoise(p * vec2(40.0, 12.0)) * sNoise(p * 8.0 + 3.0) * 1.8);
      vec3 c = mix(dirt, grass, smoothstep(0.75, 1.15, abs(vP.x) + 0.5 * (sFbm(p * 2.0) - 0.5)));
      float sh = length((vP.xz - vec2(0.05, 0.0)) * vec2(1.6, 1.0)); c *= 1.0 - 0.6 * smoothstep(0.55, 0.05, sh);
      c = mix(c, vec3(0.5, 0.29, 0.18), smoothstep(2.0, 12.0, far) * 0.85);
      gl_FragColor = vec4(c * (1.0 - uDim * 0.96), 1.0);
      #include <colorspace_fragment>
    }` }));
  ground.rotation.x = -Math.PI / 2; run.add(ground);
  const skinMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0x9c6448, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.35, vertexColors: true }), U, {
    head: `attribute vec3 aRest; varying vec3 vRest;
//FRAG
varying vec3 vRest; uniform float uHeat, uWet, uT, uDim; ${R.NOISE}
vec3 sHeat(vec3 c, float h) { float l = dot(c, vec3(0.3, 0.5, 0.2)); return mix(c, vec3(1.3, 0.15, 0.05) * (0.3 + 1.1 * l), h * 0.7); }`,
    vert: 'vRest = aRest;',
    color: `float leg = step(abs(vRest.x), 0.185) * step(vRest.y, 1.03);
      float armq = smoothstep(0.15, 0.19, abs(vRest.x));
      float hem = 0.665 + 0.012 * sin(vRest.z * 60.0);
      float sh = smoothstep(hem - 0.003, hem + 0.003, vRest.y) * (1.0 - smoothstep(0.995, 1.0, vRest.y)) * leg;
      float fold = sFbm(vec2(vRest.x * 22.0, vRest.y * 11.0) + vRest.z * 9.0);
      vec3 cloth = vec3(0.035, 0.07, 0.1) * (0.55 + 0.9 * fold); cloth = mix(cloth, vec3(0.1, 0.2, 0.26), smoothstep(0.97, 0.972, vRest.y));
      float shoe = 1.0 - smoothstep(0.085, 0.088, vRest.y + 0.12 * max(0.0, vRest.z));
      diffuseColor.rgb *= 0.92 + 0.16 * sFbm(vRest.xy * 30.0 + vRest.z * 20.0);
      float face = smoothstep(1.6, 1.7, vRest.y - vRest.z * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.022, 0.018) * (0.7 + 0.6 * sNoise(vRest.xz * 300.0)), face);
      diffuseColor.rgb = sHeat(diffuseColor.rgb, uHeat * (1.0 - sh) * (1.0 - shoe) * (1.0 - face * 0.7));
      diffuseColor.rgb = mix(diffuseColor.rgb, cloth, sh);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.6, 0.6, 0.58), vec3(0.1), step(vRest.y, 0.018)), shoe);`,
    rough: 'roughnessFactor = mix(roughnessFactor, 0.34, uWet * (1.0 - sh) * (1.0 - shoe)); roughnessFactor = mix(roughnessFactor, 0.85, max(sh, shoe));',
    out: `float rimk = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
      outgoingLight += uHeat * vec3(0.75, 0.12, 0.02) * (0.1 + 0.6 * rimk) * (1.0 - sh) * (1.0 - shoe);
      outgoingLight += vec3(0.6, 0.34, 0.16) * rimk * 0.35; outgoingLight *= 1.0 - uDim * 0.97;`,
  });
  const man = await R.human(THREE, body.data, skinMat, { move: R.modest });
  if (ctx.dead) return null;
  run.add(man.mesh);

  /* ---- the block of skin ---- */
  const block = new THREE.Group(), core = new THREE.Group(); block.add(core);
  block.position.set(0, 1.22, 0.1); block.rotation.y = 0.5; scene.add(block);
  core.position.set(0, 0.02, 0.1);
  const W = 0.62, D = 0.4, HH = 0.84, Z = D + 0.002;
  const tissue = R.patch(new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.4 }), U, {
    head: `varying vec3 vB;
//FRAG
varying vec3 vB; uniform float uHeat; ${TISSUE} ${HEAT}`,
    vert: 'vB = position;',
    color: 'diffuseColor.rgb = sHeat(sTis(vB), uHeat * smoothstep(-0.9, -0.2, vB.y));',
    out: 'outgoingLight += vec3(0.55, 0.06, 0.01) * uHeat * uHeat * 0.4 * smoothstep(-0.9, 0.0, vB.y);',
  });
  const bg = new THREE.BoxGeometry(W * 2, HH, D * 2); bg.translate(0, -HH / 2, 0);
  core.add(new THREE.Mesh(bg, tissue));
  const r = rng(12);
  // fat: soft glossy lobules bulging from the cut
  {
    const g = new THREE.SphereGeometry(1, 18, 14), m = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xd89a34, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.3 }), U, { head: `
//FRAG
uniform float uHeat;`, color: 'diffuseColor.rgb *= 1.0 - 0.1 * uHeat;' });
    const list = [];
    for (let y = -0.8; y < -0.58; y += 0.07) for (let x = -W + 0.04; x < W; x += 0.083) list.push([x + (r() - 0.5) * 0.04, y + (r() - 0.5) * 0.03 + 0.03 * Math.sin(x * 9), Z - 0.028 + r() * 0.012, 0.036 + r() * 0.016]);
    const im = new THREE.InstancedMesh(g, m, list.length), o = new THREE.Object3D();
    list.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(s * (1.05 + r() * 0.6), s * (0.9 + r() * 0.4), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.frustumCulled = false; core.add(im);
  }
  // vessels
  const tubeMat = (color, deep) => R.patch(new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }), U, {
    head: `attribute float aRad; varying vec2 vTu; varying float vLen; attribute float aLen; uniform float uWide;
//FRAG
varying vec2 vTu; varying float vLen; uniform float uFlow, uHeat; ${R.NOISE}`,
    vert: 'vTu = uv; vLen = aLen; transformed += normal * aRad * uWide;',
    color: `float run = vTu.x * vLen * 42.0 - uFlow; float cell = smoothstep(0.25, 0.6, sNoise(vec2(run, vTu.y * 5.0)));
      diffuseColor.rgb *= 0.6 + 0.75 * cell;`,
    out: `outgoingLight += vec3(${deep}) * (0.05 + uHeat * 0.45) * cell;`,
  });
  const red = tubeMat(0xc22a22, '0.8, 0.1, 0.03'), blue = tubeMat(0x5a3a78, '0.3, 0.06, 0.1');
  const V3 = (a) => new THREE.Vector3(...a);
  const tube = (pts, rad, mat, parent = core, seg = 60) => {
    const c = new THREE.CatmullRomCurve3(pts.map(V3)), g = new THREE.TubeGeometry(c, seg, rad, 12, false), n = g.attributes.position.count, len = c.getLength();
    g.setAttribute('aRad', new THREE.BufferAttribute(new Float32Array(n).fill(rad), 1)); g.setAttribute('aLen', new THREE.BufferAttribute(new Float32Array(n).fill(len), 1));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; parent.add(m); return m;
  };
  for (const [y, rad, mat, dz] of [[-0.515, 0.016, red, 0], [-0.555, 0.02, blue, 0.004], [-0.165, 0.0085, red, 0.002], [-0.19, 0.01, blue, -0.002]]) {
    const pts = []; for (let i = 0; i <= 12; i++) pts.push([lerp(-W, W, i / 12), y + (i % 12 ? (r() - 0.5) * 0.03 : 0), Z + dz]);
    tube(pts, rad, mat, core, 120);
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.5 + i * 0.25 + 0.02;
    tube([[x, -0.52, Z], [x + 0.015, -0.44, Z + 0.012], [x - 0.02, -0.3, Z + 0.008], [x + 0.01, -0.165, Z + 0.004]], 0.009, red);
    tube([[x + 0.06, -0.19, Z], [x + 0.045, -0.3, Z + 0.006], [x + 0.07, -0.42, Z + 0.01], [x + 0.05, -0.555, Z]], 0.011, blue);
  }
  for (let i = 0; i < 24; i++) { const x = -0.585 + i * 0.051, h = -0.095 - r() * 0.008; tube([[x, -0.168, Z], [x - 0.006, -0.13, Z + 0.004], [x - 0.003, h, Z + 0.005], [x + 0.009, h + 0.001, Z + 0.005], [x + 0.015, -0.13, Z + 0.004], [x + 0.012, -0.188, Z]], 0.0036, i % 3 === 1 ? blue : red, core, 28); }
  // sweat glands: a coiled tube deep down, a duct that climbs and spirals out through the outer layer
  const glandMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xc98a78, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2 }), U, {
    head: `varying vec2 vTu; varying float vLen; attribute float aLen; attribute float aRad; uniform float uFill;
//FRAG
varying vec2 vTu; varying float vLen; uniform float uFill, uFlow, uT, uHeat;`,
    vert: 'vTu = uv; vLen = aLen; transformed += normal * aRad * 0.16 * sin(uv.x * 90.0 - uFill * 9.0) * step(0.02, uFill);',
    color: `float wetk = smoothstep(uFill + 0.01, uFill - 0.03, vTu.x); float band = 0.5 + 0.5 * sin(vTu.x * vLen * 120.0 - uFlow * 1.6);
      vec3 water = mix(vec3(0.03, 0.2, 0.5), vec3(0.2, 0.55, 0.85), band * band);
      float core = smoothstep(0.2, 0.75, abs(dot(normalize(vNormal), normalize(vViewPosition))));
      diffuseColor.rgb = mix(diffuseColor.rgb, water, wetk * (0.25 + 0.75 * core));`,
    out: 'outgoingLight += vec3(0.03, 0.12, 0.2) * wetk * core * (0.5 + band);',
  });
  const gland = (parent, x, big, i) => {
    const pts = [], q = rng(40 + i), a0 = q() * 6, s = big ? 0.062 : 0.05, cy = -0.4 - q() * 0.05;
    for (let k = 0; k <= 46; k++) { const u = k / 46 * TAU * 4.2 + a0; pts.push([x + s * Math.sin(u * 1.0) * (0.75 + 0.3 * Math.sin(u * 0.37)), cy + s * 0.85 * Math.sin(u * 1.37 + 1) , Z + 0.022 + 0.018 * Math.cos(u * 2.1 + a0)]); }
    const m = 18; for (let k = 1; k <= m; k++) { const y = lerp(cy + s * 0.9, -0.1, k / m); pts.push([x + 0.012 * Math.sin(k * 0.9 + a0), y, Z + 0.014]); }
    for (let k = 1; k <= 16; k++) { const u = k * 1.15; pts.push([x + 0.013 * Math.sin(u), lerp(-0.1, 0.002, k / 16), Z + 0.008 + 0.007 * Math.cos(u)]); }
    tube(pts, big ? 0.0125 : 0.0105, glandMat, parent, 420);
  };
  const G = [new THREE.Group(), new THREE.Group()]; core.add(...G);
  [-0.42, 0.06, 0.48].forEach((x, i) => gland(G[0], x, true, i));
  for (let i = 0; i < 8; i++) gland(G[1], -0.53 + i * 0.151, false, 10 + i);
  // the surface
  const tg = new THREE.PlaneGeometry(W * 2, D * 2, 220, 150); tg.rotateX(-Math.PI / 2);
  const pores = [[], []];
  for (let i = 0; i < 12; i++) pores[0].push([-0.5 + (i % 4) * 0.32 + (r() - 0.5) * 0.1, -0.3 + Math.floor(i / 4) * 0.24 + (r() - 0.5) * 0.08]);
  const topMat = R.patch(new THREE.MeshPhysicalMaterial({ color: 0xa86c50, roughness: 0.6, clearcoat: 0.08 }), U, {
    head: `varying vec3 vB; uniform float uFilm; ${R.NOISE} ${SKIN}
float sWetAt(vec2 p) { if (uFilm <= 0.0) return 0.0; vec2 g = p / 0.15; vec2 n = floor(g); float m = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = n + vec2(float(i), float(j)); float d = length(g - k - 0.25 - 0.5 * sHash2(k)); m = max(m, smoothstep(0.0, 0.3, uFilm * 1.35 - d)); } return m; }
//FRAG
varying vec3 vB; uniform float uFilm, uHeat, uDrop, uT; ${R.NOISE} ${SKIN} ${HEAT}
vec2 sWetF(vec2 p) { vec2 g = p / 0.15; vec2 n = floor(g); float m = 0.0, po = 9.0, wob = 0.12 * (sNoise(p * 60.0) - 0.5); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = n + vec2(float(i), float(j)); float d = length(g - k - 0.25 - 0.5 * sHash2(k)); po = min(po, d); m = max(m, smoothstep(0.0, 0.3, uFilm * 1.35 - d + wob)); } return vec2(m, po); }`,
    vert: 'vB = position; { float w = sWetAt(position.xz); float edge = smoothstep(0.0, 0.02, 0.4 - abs(position.z)); transformed.y += mix(sTop(position.xz).x * 0.018, 0.016, w * 0.75) * (0.4 + 0.6 * edge); }',
    normal: 'vec2 wf = wq; { vec3 bump = vec3(tp.y - 0.5, 0.0, tp.z - 0.5) * 20.0 * (1.0 - 0.8 * wf.x) * 0.9; normal = normalize(normal + (viewMatrix * vec4(mat3(1.0) * bump, 0.0)).xyz); }',
    color: `vec4 tp = texture2D(uTop, vec2(vB.x / 1.28 + 0.5, vB.z / 0.84 + 0.5)); float fr = tp.x; diffuseColor.rgb *= mix(0.55, 1.08, fr) * (0.88 + 0.24 * tp.w);
      vec2 wq = sWetF(vB.xz); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.08), smoothstep(0.11, 0.05, wq.y) * 0.75);
      diffuseColor.rgb = sHeat(diffuseColor.rgb, uHeat * 0.95);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.82, 0.92), wq.x * 0.6);`,
    rough: 'roughnessFactor = mix(roughnessFactor, 0.08, wq.x);',
    out: `float fre = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += wf.x * vec3(0.4, 0.62, 0.78) * (0.015 + fre * 0.28);
      outgoingLight += vec3(0.55, 0.06, 0.01) * uHeat * uHeat * 0.35;
      { float gl = pow(clamp(dot(normal, normalize(normalize(vViewPosition) + normalize((viewMatrix * vec4(-0.5, 0.8, -0.35, 0.0)).xyz))), 0.0, 1.0), 120.0); outgoingLight += wf.x * gl * vec3(0.9); }`,
  });
  const top = new THREE.Mesh(tg, topMat); core.add(top);
  // drops
  const dropMat = new THREE.MeshPhysicalMaterial({ color: 0x6f8c9c, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.5, envMapIntensity: 2.6, specularIntensity: 1 });
  dropMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2); float lowk = smoothstep(0.5, -0.9, normal.y); vec3 sp = outgoingLight; outgoingLight = mix(vec3(0.02, 0.06, 0.1), vec3(0.45, 0.75, 0.95), lowk * 0.8 + fr * 0.35) + pow(sp, vec3(2.0)) * 0.9; diffuseColor.a = 0.34 + 0.6 * fr + 0.25 * lowk;\n#include <opaque_fragment>`); };
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), dropMat, 60);
  drops.frustumCulled = false; core.add(drops);
  const dm = new THREE.Object3D();
  const DR = []; for (let k = 0; k < 4; k++) pores[0].forEach(([x, z], i) => DR.push({ x, z, b: 4.0 + k * 2.3 + ((i * 7) % 12) * 0.17 + r() * 0.3, s: 0.046 + r() * 0.02, w: r() * 6 }));
  drops.count = DR.length;
  const setDrops = (t, on) => {
    DR.forEach((d, i) => {
      const a = t - d.b, g = ease.out(clamp(a / 1.6)), sl = Math.max(0, a - 1.5), run1 = clamp(0.28 * sl * sl + 0.06 * sl, 0, 9), zEnd = D + 0.004, z0 = d.z + run1;
      let s = on && a > 0 ? d.s * g : 0.0001, x = d.x + 0.02 * Math.sin(run1 * 14 + d.w), y = 0.012, z = Math.min(z0, zEnd), fall = 0, sy = 0.62, sz = 1 + clamp(sl) * 0.35;
      if (z0 > zEnd) { const over = z0 - zEnd; fall = over * 1.15; z = zEnd + 0.012; y = 0.012 - fall; sy = 1.5; sz = 0.6; s *= 0.8; if (fall > HH) { z += 0.0; y = -HH - (fall - HH) * 2.2; sz = 1; sy = 1.25; } if (y < -1.5) s = 0.0001; }
      dm.position.set(x, y, z); dm.scale.set(s, s * sy, s * sz); dm.updateMatrix(); drops.setMatrixAt(i, dm.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
  };
  // vapor, carrying heat away
  const NV = 170, vg = new THREE.InstancedBufferGeometry(); vg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); vg.setIndex([0, 1, 2, 0, 2, 3]);
  const vs = new Float32Array(NV * 4); for (let i = 0; i < NV * 4; i++) vs[i] = r();
  vg.setAttribute('aV', new THREE.InstancedBufferAttribute(vs, 4)); vg.instanceCount = NV;
  const vapor = new THREE.Mesh(vg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aV; uniform float uT, uVap, uHeat; varying vec2 vQ; varying float vA, vK; varying float vSeed;
      void main() { float k = fract(uT * (0.22 + 0.12 * aV.z) + aV.w); vec3 p = vec3((aV.x - 0.5) * 1.16, 0.02 + k * (0.42 + 0.25 * aV.z), (aV.y - 0.5) * 0.74);
        p.x += 0.07 * sin(k * 5.0 + aV.w * 40.0 + uT * 0.4) * k; p.z += 0.05 * cos(k * 4.0 + aV.x * 30.0) * k;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float s = (0.025 + 0.085 * k) ; mv.xy += position.xy * vec2(s * 0.8, s * 1.35) * length(modelMatrix[0].xyz);
        vQ = position.xy; vK = k; vSeed = aV.x * 50.0; vA = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.35, k) * step(aV.z, uVap) * min(1.0, uVap * 2.0); gl_Position = projectionMatrix * mv; if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `${R.NOISE} varying vec2 vQ; varying float vA, vK, vSeed; void main() { float d = length(vQ); if (d > 1.3) discard; float n = 0.5 * sNoise(vQ * 4.6 - vSeed + vec2(0.0, -vK * 5.0)) * 0.6 + 0.65 * sNoise(vQ * 2.2 + vSeed + vec2(0.0, -vK * 3.0)); float a = smoothstep(1.0, 0.1, d + 0.5 * (n - 0.5)) * n; vec3 c = mix(vec3(1.0, 0.36, 0.12), vec3(0.72, 0.86, 0.95), smoothstep(0.0, 0.4, vK)); gl_FragColor = vec4(c, a * vA * 0.26); }` }));
  vapor.frustumCulled = false; core.add(vapor);
  // the block is drawn over the body it is cut from, never through it
  const wipe = new THREE.Group(), wm = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  wm.frustumCulled = false; wm.onBeforeRender = (rd) => rd.clearDepth(); wipe.renderOrder = 5; wipe.add(wm); scene.add(wipe); block.renderOrder = 10;
  // a soft dark backdrop for the block
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uHeat, uBack; varying vec2 vQ; void main() { float d = length(vQ * vec2(0.9, 1.0)); vec3 c = mix(vec3(0.1, 0.13, 0.17), vec3(0.014, 0.018, 0.026), smoothstep(0.0, 2.2, d)); c += vec3(0.12, 0.02, 0.0) * uHeat * smoothstep(1.4, 0.0, d); gl_FragColor = vec4(c, uBack);\n#include <colorspace_fragment>\n}' }));
  back.position.set(0, -0.2, -2.2); back.renderOrder = -1; block.add(back); U.uBack = { value: 0 };
  block.traverse((o) => { if (o.isGroup) o.renderOrder = 10; });
  // the way in and out: the camera closes on the chest until skin is all there is to see, and what it then
  // draws back from is the block. For that moment the whole picture is skin, larger and larger.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `${R.NOISE} ${HEAT} uniform sampler2D uTop; uniform float uVeil, uZoom, uHeat, uAsp; varying vec2 vQ;
      void main() { vec2 p = vQ * vec2(uAsp, 1.0) * 0.5 / uZoom + vec2(0.05, -0.03);
        vec4 tp = texture2D(uTop, vec2(p.x / 1.28 + 0.5, p.y / 0.84 + 0.5));
        vec3 c = vec3(0.4, 0.16, 0.09) * mix(0.55, 1.08, tp.x) * (0.88 + 0.24 * tp.w);
        c *= 1.0 + 2.4 * ((tp.y - 0.5) - (tp.z - 0.5));
        c = sHeat(c, uHeat * 0.95) * (1.0 - 0.22 * dot(vQ, vQ));
        gl_FragColor = vec4(c, uVeil);
        #include <colorspace_fragment>
      }`.replace('#include', '\n#include') }));
  veil.frustumCulled = false; veil.renderOrder = 99; scene.add(veil);

  /* ---- time ---- */
  const speed = (t, i) => (i ? 1 : 1 - 0.35 * smooth(10.4, 11.6, t) - 0.65 * smooth(11.4, 13.2, t));
  const tab = [0, 1].map((i) => { const a = [0]; for (let k = 1; k <= 400; k++) a.push(a[k - 1] + 1.32 * speed(k / 25, i) / 25); return a; });
  const phase = (t, i) => { const f = clamp(t, 0, 15.9) * 25, k = Math.floor(f); return lerp(tab[i][k], tab[i][k + 1], f - k); };
  const heat = (t, i) => (i ? 0.04 + 0.48 * smooth(0.5, 5.6, t) - 0.5 * smooth(6.6, 9.4, t) : 0.34 + 0.21 * smooth(0.5, 5.6, t) + 0.45 * smooth(6.2, 10.4, t));
  // two camera paths, one cut between them at IN and back at OUT, each cut under a picture full of skin
  const IN = 2.5, OUT = 10.4, CHEST = { pos: [0.2, 1.37, 0.74], look: [0, 1.3, 0.1], fov: 15 }, SKIN0 = { pos: [0.24, 1.6, 0.72], look: [0, 1.2, 0.13], fov: 33 };
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [2.3, 1.2, 1.6], look: [0, 0.9, 0.02], fov: 37 },
    { at: 1.2, pos: [2.25, 1.25, 1.72], look: [0, 0.96, 0.03], fov: 35 },
    { at: IN, ...CHEST },
    { at: OUT, ...CHEST },
    { at: 11.6, pos: [2.2, 1.2, 1.65], look: [0, 0.89, 0.03], fov: 39 },
    { at: 15, pos: [2.05, 1.08, 1.6], look: [0, 0.89, 0.05], fov: 41 },
  ], { low: 0.02 });
  const camIn = ctx.cam3(camera, [
    { at: IN, ...SKIN0 },
    { at: 3.6, pos: [1.15, 1.75, 2.35], look: [0, 0.86, 0.1], fov: 33 },
    { at: 6.2, pos: [0.9, 1.72, 2.3], look: [0, 0.86, 0.1], fov: 31 },
    { at: 7.8, pos: [1.1, 2.15, 1.95], look: [0.02, 1.0, 0.12], fov: 31 },
    { at: 9.5, pos: [0.8, 2.1, 2.0], look: [0.02, 0.98, 0.12], fov: 31 },
    { at: OUT, ...SKIN0 },
  ], { turn: false, low: -0.3 });
  const near = (c, s) => smooth(c - 0.5, c - 0.04, s) * (1 - smooth(c + 0.04, c + 0.6, s));
  if (!await R.ready(ctx, s3)) return null;
  const pace = R.pace(s3.renderer, st);
  ctx.loop((t) => {
    pace();
    const s = st.t;
    U.uT.value = t + 5;
    s3.sides((i, aspect) => {
      const inside = s >= IN && s < OUT;
      U.uHeat.value = clamp(heat(s, i));
      U.uVeil.value = Math.max(near(IN, s), near(OUT, s)); U.uAsp.value = aspect;
      U.uZoom.value = s < 6 ? lerp(1.5, 3.3, smooth(IN - 0.5, IN + 0.6, s)) : lerp(3.3, 1.5, smooth(OUT - 0.5, OUT + 0.6, s));
      veil.visible = U.uVeil.value > 0.003;
      const tired = i ? 0 : smooth(11.6, 14, s), k = i ? 1 : 1 - smooth(11.2, 13.4, s);
      run.visible = !inside;
      U.uGo.value = phase(s, i) * 2.3;
      R.run(man, phase(s, i), k, tired);
      if (tired) { const p = Math.sin(s * 5) * 0.03 * tired; man.bones.chest.rotation.x += p; man.bones.pelvis.position.z = -0.12 * tired; } else man.bones.pelvis.position.z = man.home.z;
      U.uWet.value = smooth(3, 8, s);
      // the block of skin: there, whole, whenever the camera is inside
      core.visible = back.visible = wm.visible = inside;
      U.uBack.value = inside ? 1 : 0;
      const work = smooth(1.8, 5.4, s);
      U.uWide.value = work * (0.75 + 0.05 * Math.sin(t * 7));
      U.uFlow.value = s * (4 + 10 * work);
      U.uFill.value = i ? smooth(2.6, 5.0, s) * 1.02 : smooth(2.6, 4.6, s) * 1.02;
      U.uFilm.value = i ? smooth(4.2, 7.4, s) * 0.95 * (1 - 0.12 * smooth(8, 10, s)) : 0;
      U.uVap.value = i ? smooth(5.4, 7.6, s) : 0.07 * smooth(6, 8, s);
      G[0].visible = !i; G[1].visible = !!i;
      vapor.visible = U.uVap.value > 0.005;
      setDrops(s, !i);
      scene.updateMatrixWorld();
      if (inside) { camIn.turn.yaw = cam.turn.yaw; camIn.turn.pitch = cam.turn.pitch; camIn.apply(s, aspect); } else cam.apply(s, aspect);
    });
  }, { alive: true });                                         // the air and the vessels go on while the story is paused
  return { destroy() { tis.dispose(); skinTop.dispose(); } };
}
