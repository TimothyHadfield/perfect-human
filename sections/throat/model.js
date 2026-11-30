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

// loadBody(ctx, THREE, ['throat.cartilage', 'organs.heart']) -> { 'throat.cartilage': part, ... } or null.
// A part is plain arrays; make a mesh from it with geometry().
export async function loadBody(ctx, THREE, want) {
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
      const gltf = await loader.parseAsync(subset(await res.arrayBuffer(), need), '');
      gltf.scene.updateMatrixWorld(true);
      const p = new THREE.Vector3();
      gltf.scene.traverse((o) => {
        if (!o.isMesh || !o.userData || !o.userData.id) return;
        const src = o.geometry.attributes.position, shade = o.geometry.attributes.color;
        const pos = new Float32Array(src.count * 3), ao = new Float32Array(src.count);
        for (let i = 0; i < src.count; i++) {
          p.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld);
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          ao[i] = shade ? shade.getX(i) : 1;          // baked shade: 0 = deep in a fold, 1 = in the open
        }
        cache.set(o.userData.id + '.' + o.userData.sub, { pos, idx: Uint32Array.from(o.geometry.index.array), ao });
        o.geometry.dispose();
      });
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

// Turning the view with a finger. The camera circles `target`; a touch that hardly moves is a tap.
//   const view = orbit(ctx, camera, { target: [0, 1.4, 0], size: [0.3, 0.4], yaw: 0.3, onTap(p) {} });
//   view.place(aspect)   before each render: puts the camera so a box of `size` (metres) fills the view
export function orbit(ctx, camera, { target, size, yaw = 0, pitch = 0.05, yawRange = [-1.3, 1.3], pitchRange = [-0.35, 0.5], sway = 0.1, onTap = null, margin = 1.08 }) {
  const { clamp } = ctx.kit;
  const st = { yaw, pitch, held: false, idle: 0 };
  let from = null, moved = 0;
  ctx.drag(ctx.stage, {
    start: (p) => { from = { x: p.x, y: p.y, yaw: st.yaw, pitch: st.pitch }; moved = 0; st.held = true; },
    move: (p) => {
      moved = Math.max(moved, Math.hypot(p.x - from.x, p.y - from.y));
      st.yaw = clamp(from.yaw - (p.x - from.x) * 0.008, yawRange[0], yawRange[1]);
      st.pitch = clamp(from.pitch + (p.y - from.y) * 0.006, pitchRange[0], pitchRange[1]);
    },
    end: (p) => { st.held = false; st.idle = 0; if (moved < 7 && onTap) onTap(p); },
  });
  const tanF = Math.tan(camera.fov * Math.PI / 360);
  return {
    st,
    place(aspect, t = 0) {
      const a = st.yaw + (ctx.reducedMotion ? 0 : sway * Math.sin(t * 0.35)), b = st.pitch;
      const d = margin * Math.max(size[1] / 2 / tanF, size[0] / 2 / (tanF * aspect)) + size[0] * 0.5;
      camera.aspect = aspect;
      camera.position.set(target[0] + d * Math.sin(a) * Math.cos(b), target[1] + d * Math.sin(b), target[2] + d * Math.cos(a) * Math.cos(b));
      camera.lookAt(target[0], target[1], target[2]);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}

// Draws the stage once per visible side: one view on a phone, Original | Perfect side by side on a wide
// stage. draw(mix, i, aspect) sets the scene up for that side (mix 0 = original ... 1 = perfect, eased
// when the switch is flipped) and the helper renders it into its half.
export function renderSides(ctx, s3, draw) {
  const { renderer, scene, camera } = s3;
  const w = ctx.w, h = ctx.h;
  if (!ctx.split) {
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
    draw(ctx.mix, ctx.mix > 0.5 ? 1 : 0, w / h);
    renderer.render(scene, camera);
    return;
  }
  renderer.setScissorTest(true);
  for (let i = 0; i < 2; i++) {
    renderer.setViewport(i * w / 2, 0, w / 2, h); renderer.setScissor(i * w / 2, 0, w / 2, h);
    draw(i, i, w / 2 / h);
    renderer.render(scene, camera);
  }
  renderer.setScissorTest(false);
}

// The story clock of a screen (docs/story-plan.md). Uses the kit's ctx.story when the kit has it; until
// then this stand-in keeps the same time line (no beat bar). Everything drawn is a function of st.t.
//   const st = story(ctx, [{ label: name, s: 3 }, { label: name, s: 3, turn: true }], { hold: 1.2, still: 4 });
//   in the loop: st.tick(dt)   (does nothing once the kit runs the clock)
export function story(ctx, beats, { hold = 1.2, still = 0 } = {}) {
  if (ctx.story) { const st = ctx.story(beats, { hold, still }); st.tick = () => {}; return st; }
  const { clamp, smooth } = ctx.kit, starts = [];
  let total = 0, wait = 0;
  for (const b of beats) { starts.push(total); total += b.s; }
  const st = {
    t: ctx.reducedMotion ? still : 0, beat: 0, k: 0, seed: 0, total, playing: true,
    at: (i) => smooth(starts[i], starts[i] + beats[i].s, st.t),
    span: (a, b) => smooth(a, b, st.t),
    seek(i) { st.t = starts[i]; }, pause() { st.playing = false; }, play() { st.playing = true; }, hold(s) { wait = s; },
    tick(dt) {
      if (typeof globalThis.__storyAt === 'number') st.t = globalThis.__storyAt;      // film strips: the time is pinned from outside
      else if (wait > 0) wait -= dt;
      else if (st.playing && dt > 0) { st.t += dt; if (st.t > total + hold) { st.t = 0; st.seed++; } }
      const t = clamp(st.t, 0, total - 1e-4);
      let i = beats.length - 1;
      while (i > 0 && t < starts[i]) i--;
      st.beat = i; st.k = (t - starts[i]) / beats[i].s;
    },
  };
  st.tick(0);
  return st;
}

// A camera that flies along keyframes in story time: keys = [{ at, pos: [x, y, z], look: [x, y, z] }].
// Moves are eased, never cut. Dragging the picture turns the view around what is looked at.
export function flyCam(ctx, camera) {
  const { clamp, smooth, lerp } = ctx.kit, off = { yaw: 0, pitch: 0, held: false };
  let from = null;
  ctx.drag(ctx.stage, {
    start: (p) => { from = { x: p.x, y: p.y, yaw: off.yaw, pitch: off.pitch }; off.held = true; },
    move: (p) => { off.yaw = clamp(from.yaw - (p.x - from.x) * 0.008, -1.4, 1.4); off.pitch = clamp(from.pitch + (p.y - from.y) * 0.006, -0.5, 0.5); ctx.invalidate(); },
    end: () => { off.held = false; },
  });
  return {
    off,
    place(keys, t, aspect, sway = 0) {
      let i = 0;
      while (i < keys.length - 2 && t >= keys[i + 1].at) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], u = b.at > a.at ? smooth(a.at, b.at, t) : 0;
      const lx = lerp(a.look[0], b.look[0], u), ly = lerp(a.look[1], b.look[1], u), lz = lerp(a.look[2], b.look[2], u);
      let dx = lerp(a.pos[0], b.pos[0], u) - lx, dy = lerp(a.pos[1], b.pos[1], u) - ly, dz = lerp(a.pos[2], b.pos[2], u) - lz;
      const far = Math.max(1, 0.72 / aspect);                                  // a narrow view stands further back
      const d = Math.hypot(dx, dy, dz) * far, yaw = Math.atan2(dx, dz) + off.yaw + sway, pitch = clamp(Math.asin(dy / (d / far)) + off.pitch, -1.3, 1.3);
      camera.aspect = aspect;
      camera.position.set(lx + d * Math.sin(yaw) * Math.cos(pitch), ly + d * Math.sin(pitch), lz + d * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(lx, ly, lz);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}

// Where a point of the 3D scene is on the stage, in CSS px (for a label drawn on a 2D canvas over it).
// Call it right after draw() has placed the camera for that side. x0/w = that side's box.
export function project(THREE, camera, p, x0, w, h, out = [0, 0]) {
  const v = project.v || (project.v = new THREE.Vector3());
  v.set(p[0], p[1], p[2]).project(camera);
  out[0] = x0 + (v.x * 0.5 + 0.5) * w; out[1] = (0.5 - v.y * 0.5) * h;
  return out;
}
