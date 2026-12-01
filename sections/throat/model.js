// Real anatomy for a section's 3D stage: chosen pieces of the site's own body model
// (assets/model/human.glb, BodyParts3D, CC BY 4.0: credit in the "?" sheet and assets/model/LICENSE.txt),
// plus the few 3D helpers Throat, Ears and Gut share. Everything here runs only inside a demo's mount.
//
// Tim, 2026-11-30: "i really don't like the 3D design of the human ... entirely custome by hand won't be
// enough" -> where a section shows an organ in 3D it shows the real scanned one, not a primitive.

const HERE = new URL(import.meta.url);
const cache = new Map();            // 'gut.small' -> { pos, idx, ao } in metres, y up, z to the front, +x = the body's left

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

// The kit's own breathe() ("let the page paint and answer a tap before the next heavy step"), taken from the
// copy of the kit the page already runs: the same address and version as the section that asks.
//   const pause = await kitBreathe(import.meta.url);  await pause();
export const kitBreathe = (from) => { const u = new URL(from); return import(new URL('../js/kit.js' + u.search, u).href).then((k) => k.breathe); };

// loadBody(ctx, THREE, ['throat.cartilage', 'organs.heart'], pause) -> { 'throat.cartilage': part, ... } or null.
// A part is plain arrays; make a mesh from it with geometry(). pause = the kit's breathe: the heavy steps
// then come in pieces, so the page never stands still while a screen opens.
export async function loadBody(ctx, THREE, want, pause = null) {
  const need = want.filter((k) => !cache.has(k));
  if (need.length) {
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('../../vendor/GLTFLoader.js'), import('../../vendor/meshopt_decoder.module.js')]);
      const url = new URL('../../assets/model/human.glb', HERE), v = HERE.searchParams.get('v');
      if (v) url.searchParams.set('v', v);            // the same address js/scene.js used: served from the browser's cache
      const res = await fetch(url);
      if (!res.ok) throw new Error('model ' + res.status);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const buf = subset(await res.arrayBuffer(), need);
      if (pause) await pause();
      const gltf = await loader.parseAsync(buf, '');
      gltf.scene.updateMatrixWorld(true);
      if (pause) await pause();
      const p = new THREE.Vector3(), found = [];
      gltf.scene.traverse((o) => { if (o.isMesh && o.userData && o.userData.id) found.push(o); });
      let slice = performance.now();
      for (const o of found) {
        if (pause && performance.now() - slice > 40) { await pause(); slice = performance.now(); }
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
    } catch (e) { console.error('section visual: ' + (e.message || e)); return null; }
  }
  if (ctx.dead) return null;
  const out = {};
  for (const k of want) { if (!cache.has(k)) return null; out[k] = cache.get(k); }
  return out;
}

// A BufferGeometry from a part. keep(x, y, z) on each triangle's centre cuts it down (a head out of the
// whole skin); move(p) may shift each kept vertex (p = [x, y, z], changed in place). Carries the baked
// shade as a grey vertex colour (floor = how dark the deepest fold gets).
export function geometry(THREE, part, { keep = null, move = null, floor = 0.35 } = {}) {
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
  // only the vertices still in use
  const map = new Int32Array(pos.length / 3).fill(-1), P = [], C = [], I = new Uint32Array(index.length), q = [0, 0, 0];
  for (let i = 0; i < index.length; i++) {
    const k = index[i];
    if (map[k] < 0) {
      map[k] = P.length / 3;
      q[0] = pos[k * 3]; q[1] = pos[k * 3 + 1]; q[2] = pos[k * 3 + 2];
      if (move) move(q);
      P.push(q[0], q[1], q[2]);
      const f = floor + (1 - floor) * Math.pow(ao[k], 1.25);
      C.push(f, f, f);
    }
    I[i] = map[k];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeVertexNormals();
  return g;
}

// Soft, slightly wet tissue lit by the stage's lights, with the baked shade in its folds.
export const tissue = (THREE, color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0, vertexColors: true, ...o });

// A see-through shell that shows only as a glow along its outline (skin, skull): it never hides what is inside.
export function glass(THREE, color = 0x8fb4e8, gain = 0.5, power = 2.4) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uGain: { value: gain }, uPower: { value: power } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uGain; uniform float uPower; varying vec3 vN; varying vec3 vV;
      void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower); gl_FragColor = vec4(uColor, f * uGain + 0.015); }`,
  });
}

// A soft round glow for sprites (signals, heat, energy), made once per stage.
export function glowTexture(THREE, stops = [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, col] of stops) gr.addColorStop(at, col);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Where a point of the 3D scene is on the stage, in CSS px (for a label drawn on a 2D canvas over it).
// Call it right after draw() has placed the camera for that side. x0/w = that side's box.
export function project(THREE, camera, p, x0, w, h, out = [0, 0]) {
  const v = project.v || (project.v = new THREE.Vector3());
  v.set(p[0], p[1], p[2]).project(camera);
  out[0] = x0 + (v.x * 0.5 + 0.5) * w; out[1] = (0.5 - v.y * 0.5) * h;
  return out;
}
