// Brain: the real head in 3D. Pieces of the site's own body model (assets/model/human.glb, BodyParts3D,
// CC BY 4.0: credit in the "?" sheet and assets/model/LICENSE.txt), one lit material for all of them, a
// story camera, glowing points, and the side-by-side render. Everything here runs only inside a mount.
//
// The figure faces +z, y is up, +x is its left, in metres. The brain sits at x +-0.07, y 1.59..1.71,
// z -0.11..0.07. Yaw 0 looks at the head from its left side (face to the left of the picture).

import { fetchModel } from '../../js/again.js';

const HERE = new URL(import.meta.url);
const { BEND } = await import('./tube.js' + HERE.search);
const cache = new Map();            // part key -> { pos, idx, ao }

// A .glb is a header, one JSON chunk and one binary chunk. Rewriting the JSON so its scene lists only the
// wanted nodes makes the loader build those meshes and nothing else.
function subset(buf, want) {
  const dv = new DataView(buf), jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
  const key = (n) => (n.extras && n.extras.role !== 'pick' ? n.extras.id + '.' + n.extras.sub : '');
  json.scenes[json.scene || 0].nodes = json.nodes.map((n, i) => (want.includes(key(n)) ? i : -1)).filter((i) => i >= 0);
  let text = JSON.stringify(json);
  while (text.length % 4) text += ' ';
  const jb = new TextEncoder().encode(text), rest = new Uint8Array(buf, 20 + jl);
  const out = new Uint8Array(20 + jb.length + rest.length), ov = new DataView(out.buffer);
  ov.setUint32(0, 0x46546c67, true); ov.setUint32(4, 2, true); ov.setUint32(8, out.length, true);
  ov.setUint32(12, jb.length, true); ov.setUint32(16, 0x4e4f534a, true);
  out.set(jb, 20); out.set(rest, 20 + jb.length);
  return out.buffer;
}

// The kit's own pause ("let the page paint and answer a tap before the next heavy step"): `rest()` waits
// one frame when the work since the last pause has taken over 30 ms, so no step freezes the page.
function pacer(breathe) {
  let since = performance.now();
  return async (always) => { if (always || performance.now() - since > 30) { await breathe(); since = performance.now(); } };
}

async function loadBody(ctx, THREE, want, rest) {
  const need = want.filter((k) => !cache.has(k));
  if (need.length) {
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('../../vendor/GLTFLoader.js'), import('../../vendor/meshopt_decoder.module.js')]);
      const url = new URL('../../assets/model/human.glb', HERE), v = HERE.searchParams.get('v');
      if (v) url.searchParams.set('v', v);            // the same address js/scene.js used: served from the browser's cache
      const sub = subset(await fetchModel(url, () => ctx.dead), need);
      await rest(true);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(sub, '');
      gltf.scene.updateMatrixWorld(true);
      await rest(true);
      const p = new THREE.Vector3(), found = [];
      gltf.scene.traverse((o) => { if (o.isMesh && o.userData && o.userData.id) found.push(o); });
      for (const o of found) {
        await rest();
        const src = o.geometry.attributes.position, shade = o.geometry.attributes.color;
        const pos = new Float32Array(src.count * 3), ao = new Float32Array(src.count);
        for (let i = 0; i < src.count; i++) {
          p.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld);
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          ao[i] = shade ? shade.getX(i) : 1;          // baked shade: 0 = deep in a fold, 1 = in the open
        }
        cache.set(o.userData.id + '.' + o.userData.sub, { pos, idx: Uint32Array.from(o.geometry.index.array), ao });
        o.geometry.dispose();
      }
    } catch (e) { if (!ctx.dead) console.error('section visual: ' + (e.message || e)); return null; }
  }
  if (ctx.dead) return null;
  const out = {};
  for (const k of want) { if (!cache.has(k)) return null; out[k] = cache.get(k); }
  return out;
}

// A BufferGeometry from a part; keep(x, y, z) on each triangle's centre cuts it down (a head out of the skin).
// The cut-down arrays are kept (per part and per keep function), so the next screen that shows the same
// piece gets it at once.
const made = new Map();             // part key -> [{ keep, P, S, I, N }]
function geometry(THREE, name, part, keep) {
  let list = made.get(name);
  if (!list) made.set(name, list = []);
  let hit = list.find((e) => e.keep === keep);
  if (!hit) {
    const { pos, idx, ao } = part;
    let index = idx;
    if (keep) {
      const out = [];
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
        if (keep((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3)) out.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      index = out;
    }
    const map = new Int32Array(pos.length / 3).fill(-1), P = [], S = [], I = new Uint32Array(index.length);
    for (let i = 0; i < index.length; i++) {
      const k = index[i];
      if (map[k] < 0) { map[k] = P.length / 3; P.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); S.push(ao[k]); }
      I[i] = map[k];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.computeVertexNormals();
    hit = { keep, P: g.attributes.position.array, S: new Float32Array(S), I, N: g.attributes.normal.array };
    list.push(hit);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(hit.P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(hit.N, 3));
  g.setAttribute('shade', new THREE.BufferAttribute(hit.S, 1));
  g.setIndex(new THREE.BufferAttribute(hit.I, 1));
  return g;
}

/* ---------- the one material ----------
   Lit tissue with the model's baked shade in its folds. It can also: grow (uGrow: the braincase swells
   about uPivot while the face stays), deepen its folds (uFold, uDeep), be cut open (uCut: everything on
   the near side of x = uCut is gone), turn to glass (uGlass: only its outline shows), heat up (uHot),
   glow where neurons are busy (uSrc/uGlow: up to eight patches) and sparkle with single cells (uSpark). */
const VS = `
uniform float uGrow, uFold; uniform vec3 uPivot;
attribute float shade;
varying vec3 vN, vV, vP; varying float vAo, vW;
${BEND}
void main() {
  vP = position; vAo = shade;
  float face = smoothstep(0.03, 0.075, position.z) * (1.0 - smoothstep(1.63, 1.69, position.y));
  float w = smoothstep(1.565, 1.66, position.y) * (1.0 - face);
  vec3 p = position - normal * (1.0 - shade) * uFold, nb = normal;
  p = mix(p, uPivot + (p - uPivot) * uGrow, w); vW = w;
  if (uBend != 0.0) { float a = bendW(p); nb = bendV(nb, a); p = uElbow + bendV(p - uElbow, a); }   // the arm at the elbow
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * nb); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
precision highp float;
uniform vec3 uBase, uRim; uniform float uAlpha, uGlass, uHot, uFail, uSpark, uTime, uDeep, uCut, uFade, uPow, uPress;
uniform vec4 uSrc[8]; uniform vec4 uGlow[8]; uniform vec4 uLimb[4]; uniform float uLimbOn;
varying vec3 vN, vV, vP; varying float vAo, vW;
// How far a point is outside a limb: a chain of three round sleeves, each end with its own radius (uLimb).
float limb(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < 3; i++) {
    vec3 a = uLimb[i].xyz, ab = uLimb[i + 1].xyz - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    d = min(d, length(p - a - ab * t) - mix(uLimb[i].w, uLimb[i + 1].w, t));
  }
  return d;
}
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  if (vP.x > uCut) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV), L = normalize(vec3(-0.45, 0.62, 0.64));
  float key = max(dot(n, L), 0.0), fill = 0.5 + 0.5 * n.y;
  float fres = pow(1.0 - abs(dot(n, v)), 2.4);
  float ao = pow(vAo, 1.0 + uDeep);
  vec3 hot = mix(vec3(1.0, 0.34, 0.16), vec3(1.0, 0.58, 0.24), smoothstep(0.7, 1.0, uHot));
  vec3 base = mix(uBase, hot, smoothstep(0.0, 0.8, uHot) * 0.7);
  float quiet = 0.0;                                                             // cells stop in patches, then everywhere
  if (uFail > 0.001) quiet = smoothstep(0.6, 0.86, (noise(vP * 104.0) * 0.6 + noise(vP * 37.0) * 0.4) * 0.62 + uFail * 0.8);
  base = mix(base, vec3(0.33, 0.3, 0.37), quiet * 0.82);
  vec3 col = base * (0.2 + 0.26 * fill + 0.8 * key) * ao;
  col += vec3(0.5, 0.66, 1.0) * fres * 0.2 * ao;
  col += pow(max(dot(reflect(-L, n), v), 0.0), 28.0) * 0.2 * ao;
  col += hot * (smoothstep(0.3, 1.0, uHot) * 0.16 * (1.0 - quiet));
  if (!gl_FrontFacing) col *= 0.42;
  // The busy cells cost the most to draw, so a piece with none (skin, bone, a resting brain) skips them.
  float live = 0.0;
  for (int i = 0; i < 8; i++) live += uGlow[i].a;
  if (live > 0.004 || uSpark > 0.004) {
    vec3 cp = vP * 540.0, ci = floor(cp);                                        // single cells: round, each on its own clock,
    vec3 seat = 0.3 + 0.4 * vec3(hash(ci + 1.7), hash(ci + 4.3), hash(ci + 9.1));   // and none in line with its neighbours
    float tw = step(0.62, hash(ci + floor(uTime * 5.0 + hash(ci) * 5.0))) * smoothstep(0.3, 0.07, length(fract(cp) - seat));
    if (live > 0.004) {
      float pn = noise(vP * 240.0 + vec3(0.0, uTime * 0.5, 0.0));
      vec3 act = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        if (uGlow[i].a < 0.002) continue;
        float d = distance(vP, uSrc[i].xyz);
        act += uGlow[i].rgb * (uGlow[i].a * smoothstep(uSrc[i].w, uSrc[i].w * 0.15, d));
      }
      col += act * (0.3 + 0.95 * pn) * (0.45 + 0.55 * ao) + act * tw * 0.9;
    }
    col += vec3(1.0, 0.86, 0.6) * (tw * uSpark * step(0.45, ao) * (1.0 - quiet));
  }
  col = mix(col, uRim, uGlass);
  col = mix(col, vec3(1.0, 0.3, 0.2), uPress * vW);                              // bone under strain: the braincase only
  float alpha = mix(uAlpha, uAlpha * (pow(1.0 - abs(dot(n, v)), uPow) * 0.85 + 0.03), uGlass) * smoothstep(uFade, uFade + 0.07, vP.y);
  if (uLimbOn > 0.5) alpha *= 1.0 - smoothstep(-0.016, 0.0, limb(vP));           // one limb out of the whole skin, with a soft edge
  gl_FragColor = vec4(col, alpha);
}`;
const hex = (THREE, c) => new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);   // screen colours as they are
export function lit(THREE, { color = 0xdcaaa2, rim = 0x8fb4e8, alpha = 1, glass = 0, see = false, double = false } = {}) {
  const four = (w) => Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, w));
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: see || alpha < 1 || glass > 0, side: double ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uBase: { value: hex(THREE, color) }, uRim: { value: hex(THREE, rim) }, uAlpha: { value: alpha }, uGlass: { value: glass },
      uHot: { value: 0 }, uFail: { value: 0 }, uSpark: { value: 0 }, uTime: { value: 0 }, uDeep: { value: 0 }, uCut: { value: 1e3 }, uFade: { value: -1e3 }, uPow: { value: 2.4 }, uPress: { value: 0 },
      uGrow: { value: 1 }, uFold: { value: 0 }, uPivot: { value: new THREE.Vector3(0, 1.6, -0.02) }, uSrc: { value: four(0.01) }, uGlow: { value: four(0) },
      uBend: { value: 0 }, uElbow: { value: new THREE.Vector3(0, 0, 0) }, uLimb: { value: four(0.05).slice(0, 4) }, uLimbOn: { value: 0 },
    },
  });
}
// Patch i of a material's glow: where (metres), how wide, what colour (0..1), how strong.
export function glow(mat, i, p, radius, rgb, amp) {
  mat.uniforms.uSrc.value[i].set(p[0], p[1], p[2], Math.max(0.001, radius));
  mat.uniforms.uGlow.value[i].set(rgb[0], rgb[1], rgb[2], amp);
}
export const dark = (mat) => { for (const g of mat.uniforms.uGlow.value) g.w = 0; };
// Where a point of the model is once the braincase has grown by `grow` (the same field as the shader).
export function grown(p, grow, out = [0, 0, 0]) {
  const s = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const w = s(1.565, 1.66, p[1]) * (1 - s(0.03, 0.075, p[2]) * (1 - s(1.63, 1.69, p[1]))), k = 1 + (grow - 1) * w;
  out[0] = p[0] * k; out[1] = 1.6 + (p[1] - 1.6) * k; out[2] = -0.02 + (p[2] + 0.02) * k;
  return out;
}

// Places on the left half of the cortex (metres), for the glow patches.
export const AREA = {
  vision: [0.024, 1.632, -0.094], hearing: [0.062, 1.618, -0.012], smell: [0.02, 1.606, 0.04], touch: [0.045, 1.688, -0.03],
  move: [0.04, 1.694, -0.006], plan: [0.034, 1.664, 0.046], space: [0.046, 1.682, -0.062], memory: [0.058, 1.634, -0.04],
};

// Glowing points (signals, blood). begin(); put(x, y, z, [r, g, b], radius in metres, strength); end().
// solid: the points cover what is behind them (blue on pink stays blue) instead of adding their light.
export function points(THREE, max = 400, { depth = true, solid = false } = {}) {
  const pos = new Float32Array(max * 3), tint = new Float32Array(max * 4), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: depth, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, premultipliedAlpha: solid, uniforms: { uPx: { value: 1000 }, uSolid: { value: solid ? 1 : 0 } },
    vertexShader: `uniform float uPx; attribute vec4 tint; varying vec3 vC;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = tint.rgb; gl_PointSize = max(1.0, tint.a * uPx / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision mediump float; uniform float uSolid; varying vec3 vC;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a = a * a * 0.6 + smoothstep(0.42, 0.2, d); a = min(a, 1.0);
        gl_FragColor = vec4(vC * a, mix(a, a * max(vC.r, max(vC.g, vC.b)), uSolid)); }`,
  });
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    put(x, y, z, rgb, r, a = 1) {
      if (n >= max || a <= 0.01) return;
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
      tint[n * 4] = rgb[0] * a; tint[n * 4 + 1] = rgb[1] * a; tint[n * 4 + 2] = rgb[2] * a; tint[n * 4 + 3] = r * 5.2;
      n++;
    },
    end(camera, pxHigh) {
      geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = true; geo.attributes.tint.needsUpdate = true;
      mat.uniforms.uPx.value = pxHigh / (2 * Math.tan(camera.fov * Math.PI / 360));
    },
  };
}

// The stage: a three.js canvas with a lit backdrop, the wanted parts of the body, and a 2D canvas over it
// for words and for pictures that are not anatomy. Resolves to null without WebGL or the model.
//   const S = await stage(ctx, ['brain.cortex', 'skull.bone']);
//   const cortex = S.add('brain.cortex', lit(S.THREE));
//   S.run((mix, i, box) => { ...set uniforms; S.look(box, { yaw, pitch, target, size, shift }); ...draw on S.over.g inside box... });
// The kit's ctx.body gives the same model with its own materials; this section needs one material that
// can grow, open, glow and heat, so it reads the model's pieces itself.
//   cut: { 'skin.skin': keep } names the keep function a part will be added with, so its piece is cut out
//   here, between frames, instead of in the middle of the mount (the skin is cut to the head unless told).
export async function stage(ctx, want, { fov = 24, cut = {} } = {}) {
  // Setting a 3D stage up keeps the page busy: the heavy steps come one per frame, so the screen that is
  // coming in shows first and a tap is answered between them.
  const { breathe } = await import(new URL('../../js/kit.js' + HERE.search, HERE).href);
  const rest = pacer(breathe);
  await rest(true);
  if (ctx.dead) return null;
  const s3 = await ctx.three({ fov, near: 0.02, far: 20 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  await rest(true);
  const body = await loadBody(ctx, THREE, want, rest);
  if (!body) { if (!ctx.dead) ctx.stage.dataset.nogl = '1'; return null; }
  for (const k of want) {
    await rest();
    if (ctx.dead) return null;
    geometry(THREE, k, body[k], k in cut ? cut[k] : k === 'skin.skin' ? SKIN : undefined).dispose();
  }
  await rest(true);
  if (ctx.dead) return null;
  const paint = () => { s3.el.style.background = ctx.split ? `radial-gradient(circle at 25% 44%, #182238, transparent 46%), radial-gradient(circle at 75% 44%, #182238, #06080c 46%)` : `radial-gradient(circle at 50% 44%, #182238, #06080c 78%)`; };
  const over = ctx.canvas();
  const turn = { yaw: 0, pitch: 0, held: false };
  let from = null;
  ctx.drag(ctx.stage, {
    start: (p) => { from = { x: p.x, y: p.y, yaw: turn.yaw, pitch: turn.pitch }; turn.held = true; },
    move: (p) => { turn.yaw = ctx.kit.clamp(from.yaw - (p.x - from.x) * 0.008, -1.4, 1.4); turn.pitch = ctx.kit.clamp(from.pitch + (p.y - from.y) * 0.006, -0.5, 0.6); },
    end: () => { turn.held = false; if (ctx.reducedMotion) turn.yaw = turn.pitch = 0; },
  });
  const tanF = Math.tan(fov * Math.PI / 360), up = new THREE.Vector3(), tg = new THREE.Vector3();
  const S = {
    s3, THREE, scene, camera, body, over, turn,
    add(name, mat, keep) { const m = new THREE.Mesh(geometry(THREE, name, body[name], keep), mat); scene.add(m); return m; },
    // Put the camera so a box of `size` metres around `target` fills the view. shift = [right, down] moves
    // the subject on the picture, in fractions of the view's height.
    look(box, { yaw = 0, pitch = 0.05, target, size, shift = [0, 0], margin = 1.1 }) {
      const a = yaw + turn.yaw, b = pitch + turn.pitch, aspect = box.w / box.h;
      const d = margin * Math.max(size[1] / 2 / tanF, size[0] / 2 / (tanF * aspect)) + size[0] * 0.4;
      camera.aspect = aspect;
      camera.position.set(target[0] + d * Math.cos(a) * Math.cos(b), target[1] + d * Math.sin(b), target[2] + d * Math.sin(a) * Math.cos(b));
      camera.up.set(0, 1, 0); camera.lookAt(target[0], target[1], target[2]);
      camera.updateMatrixWorld();
      const hh = 2 * d * tanF;
      up.setFromMatrixColumn(camera.matrixWorld, 1); tg.setFromMatrixColumn(camera.matrixWorld, 0);
      camera.position.addScaledVector(up, shift[1] * hh).addScaledVector(tg, -shift[0] * hh);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    },
    // Where a point of the scene is on the 2D canvas (after look()).
    at(p, box, out = [0, 0]) { tg.set(p[0], p[1], p[2]).project(camera); out[0] = box.x + (tg.x * 0.5 + 0.5) * box.w; out[1] = (0.5 - tg.y * 0.5) * box.h; return out; },
    pxHigh: () => renderer.domElement.height,
    // draw(mix, i, box) and a render for every visible side: side by side on a wide stage, and a wipe
    // from one to the other while the switch is flipped (the kit's s3.sides, plus the 2D canvas).
    run(draw, opts) {
      // Two savings for machines that draw slowly (a browser without a graphics chip takes about half a
      // second for one full-size frame, measured 2026-11-30 in headless Chromium):
      // - a still picture that is already on screen is not drawn again (the kit asks for a still twice,
      //   and again when the screen is ready; the first two draws are kept for Safari, see kit.js);
      // - while it plays, the frame after a slow one is given back to the page, so taps are answered.
      // (The picture is never made coarser on the way: changing the canvas size after the first draw left
      // the 3D picture blank in headless WebKit, measured 2026-11-30.)
      // run() resolves once two frames are on screen (or after five seconds), so a mount that awaits it
      // is "ready" with its picture showing, not with a slow frame still on the way.
      let sized = 0, shown = '', times = 0, began = 0, rest = false, drawn = 0, done = null;
      const first = new Promise((r) => { const timer = setTimeout(r, 5000); done = () => { clearTimeout(timer); r(); }; });
      const setSize = renderer.setSize.bind(renderer);
      renderer.setSize = (...a) => { sized++; setSize(...a); };
      // while the story is paused the picture rests, except while a turned view is still swinging back
      const swings = () => !turn.held && Math.hypot(turn.yaw, turn.pitch) > 1e-3;
      ctx.loop((t, dt) => {
        const now = performance.now(), took = began ? now - began : 0;      // the last drawn frame, from its start to this call
        began = 0;
        if (dt > 0 && took > 100 && took < 2500 && !rest) { rest = true; return; }
        rest = false;
        const key = dt > 0 ? '' : [t, ctx.storyState ? ctx.storyState.t : 0, ctx.mix, ctx.w, ctx.h, ctx.split, turn.yaw, turn.pitch, sized].join('|');
        times = key && key === shown ? times + 1 : 1;
        shown = key;
        if (key && times > 2) return;
        if (dt > 0) began = now;
        if (!turn.held && dt > 0) { const k = Math.exp(-dt * 2.2); turn.yaw *= k; turn.pitch *= k; }
        paint();
        const g = over.g, w = ctx.w, h = ctx.h, m = ctx.mix;
        g.setTransform(over.dpr, 0, 0, over.dpr, 0, 0); g.clearRect(0, 0, over.w, over.h);
        // The kit renders each visible side (and builds the shaders in the background first); the words
        // and drawings of a side go on the 2D canvas, inside that side's part of the stage.
        const before = renderer.info.render.frame;
        s3.sides((i) => {
          let x = 0, bw = w, cx = 0, cw = w;
          if (ctx.split) { x = cx = i ? w / 2 : 0; bw = cw = w / 2; }
          else if (m > 0.001 && m < 0.999) { cx = i ? 0 : w * m; cw = i ? w * m : w * (1 - m); }
          camera.aspect = bw / h;
          g.save(); g.beginPath(); g.rect(cx, 0, cw, h); g.clip(); g.clearRect(cx, 0, cw, h);
          draw(i, i, { x, w: bw, h, i, perfect: i === 1 });
          g.restore();
        });
        if (renderer.info.render.frame === before) { g.clearRect(0, 0, over.w, over.h); shown = ''; began = 0; return; }   // the shaders are not built yet: no picture, so no words either
        if (++drawn === 2) requestAnimationFrame(done);
      }, { alive: swings, ...opts });
      return first;
    },
  };
  return S;
}

// The piece of the skin a head screen uses: down to the shoulders (it fades out at the bottom).
export const SKIN = (x, y) => y > 1.385 && Math.abs(x) < 0.3;
// The head's usual cast. Returns the meshes by name; every material is lit().
//   skin (cut at the neck), skull, cortex, cerebellum, stem, eyes, ear, nose
export function head(S, { skin = true, skull = true, eyes = true, organs = true } = {}) {
  const T = S.THREE, H = {};
  H.cortex = S.add('brain.cortex', lit(T, { color: 0xe2aca6 }));
  H.cerebellum = S.add('brain.cerebellum', lit(T, { color: 0xcf9a8e }));
  H.stem = S.add('brain.stem', lit(T, { color: 0xd8b9a4 }));
  if (eyes) {
    H.sclera = S.add('eyes.sclera', lit(T, { color: 0xeeeae2 }));
    H.iris = S.add('eyes.iris', lit(T, { color: 0x4d7fa6 }));
  }
  if (organs) {
    H.ear = S.add('ears.ear', lit(T, { color: 0xc9a48e, see: true }));
    H.nose = S.add('senses.nose', lit(T, { color: 0xc9a48e, see: true }));
  }
  if (skull) { H.skull = S.add('skull.bone', lit(T, { color: 0xe6dcc6, rim: 0xe8dcc0, see: true, double: true })); H.skull.renderOrder = 3; }
  if (skin) {
    H.skin = S.add('skin.skin', lit(T, { color: 0xc99f88, rim: 0x8fb4e8, see: true }), SKIN);
    H.skin.material.uniforms.uFade.value = 1.39; H.skin.renderOrder = 5;
  }
  return H;
}
export const HEAD_PARTS = ['brain.cortex', 'brain.cerebellum', 'brain.stem', 'eyes.sclera', 'eyes.iris', 'ears.ear', 'senses.nose', 'skull.bone', 'skin.skin'];
// The same grow / time on every piece of the head.
export function each(H, fn) { for (const k in H) fn(H[k].material.uniforms, k); }

// A path over the side of the cortex: `branch` 0..6 from the front round to the back, s 0..1 from the base
// of the brain to its top. Blood vessels follow these.
export function over(branch, s, out = [0, 0, 0]) {
  const th = -1.25 + branch * 0.42, up = -1.05 + 2.2 * s;
  out[0] = 0.074 * Math.cos(up) * Math.cos(th) + 0.002; out[1] = 1.646 + 0.07 * Math.sin(up); out[2] = -0.02 + 0.095 * Math.cos(up) * Math.sin(th);
  return out;
}
// A smooth 3D path through points: at(s, out) with s 0..1; line(color) is a thin drawn line of it.
export function path(S, pts) {
  const T = S.THREE, c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), v = new T.Vector3();
  return {
    at(s, out = [0, 0, 0]) { c.getPoint(Math.min(1, Math.max(0, s)), v); out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; },
    line(color, opacity = 0.5) {
      const l = new T.Line(new T.BufferGeometry().setFromPoints(c.getPoints(40)), new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      S.scene.add(l);
      return l;
    },
  };
}