// The shared section kit and its helpers in plain Node, with a hand-driven clock. Run: node --test tests/kit.test.mjs
// JS_DIR=<folder> tests another copy of js/ (each check was seen to fail on the copy before the fix, 2026-12-31).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.resolve(process.env.JS_DIR || path.join(root, 'js'));
const load = (f) => import(pathToFileURL(path.join(dir, f)).href);

/* ---------- just enough of a page ---------- */
let now = 1000, queue = [], id = 0;
performance.now = () => now;
globalThis.requestAnimationFrame = (f) => { queue.push([++id, f]); return id; };
globalThis.cancelAnimationFrame = (k) => { queue = queue.filter((q) => q[0] !== k); };
const run = (ms, step = 1000 / 60) => { for (const end = now + ms; now < end - 1e-6;) { now += step; const q = queue; queue = []; for (const [, f] of q) f(now); } };
const g2d = new Proxy({}, { get: () => () => {}, set: () => true });
class El {
  constructor() { this.style = { setProperty() {} }; this.dataset = {}; this.kids = []; this.on = {}; this.clientWidth = 393; this.clientHeight = 300; }
  addEventListener(t, f) { (this.on[t] ||= []).push(f); } removeEventListener() {}
  append(...a) { this.kids.push(...a); } appendChild(a) { this.kids.push(a); return a; } prepend(a) { this.kids.unshift(a); } remove() {}
  setAttribute() {} removeAttribute() {} getContext() { return g2d; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 393, height: 300 }; }
}
globalThis.document = { hidden: false, addEventListener() {}, createElement: () => new El(), documentElement: new El() };
globalThis.window = { devicePixelRatio: 2 };
const kit = await load('kit.js');
const BEATS = [{ label: 'One', s: 3 }, { label: 'Two', s: 4 }];
const mount = (o = {}) => { const s = kit.createScope({ stage: new El(), controls: new El(), ...o }); s.settled = true; return s; };

/* ---------- a paused story ---------- */
test('a paused story stops drawing: about 2 draws, then the page rests', () => {
  const s = mount(), st = s.story(BEATS); let n = 0, n2 = 0;
  s.loop(() => { n++; }); s.canvas2d(() => { n2++; });
  run(1000);
  assert.ok(n > 50, `while playing it draws every frame (${n})`);
  st.pause(); n = n2 = 0;
  const t = st.t; run(3000);
  assert.equal(st.t, t);
  assert.ok(n >= 1 && n <= 3, `${n} draws in 3 s of pause`);
  assert.ok(n2 >= 1 && n2 <= 3, `${n2} 2D draws in 3 s of pause`);
  assert.equal(queue.length, 0, 'no animation frame is booked');
  s.dispose();
});
test('paused: a seek, a control or a drag still redraws; play goes on where it stopped', () => {
  const s = mount(), st = s.story(BEATS); const seen = [];
  s.loop((t, dt) => { seen.push([st.t, dt]); });
  run(500); st.pause(); run(500);
  seen.length = 0; st.seek(1); run(300);
  assert.ok(seen.length >= 1 && seen.at(-1)[0] === 3, 'the picture of the tapped beat');
  assert.ok(seen.every((x) => x[1] === 0), 'a rest draw does not move time');
  seen.length = 0; s.invalidate(); run(300); assert.ok(seen.length >= 1, 'invalidate draws');
  seen.length = 0; st.play(); run(500);
  assert.ok(seen.length > 25 && st.t > 3.4 && st.t < 3.6, `plays on (${seen.length} draws, t ${st.t})`);
  s.dispose();
});
test('paused: the change of sides still glides to its end', () => {
  const s = mount(), st = s.story(BEATS); const mixes = [];
  s.loop(() => { mixes.push(s.mix); });
  run(500); st.pause(); run(500); mixes.length = 0;
  s.setSide('perfect'); run(1000);
  assert.ok(mixes.filter((m) => m > 0.02 && m < 0.98).length > 8, 'in steps, not in one jump');
  assert.equal(mixes.at(-1), 1);
  assert.equal(queue.length, 0, 'and then it rests');
  s.dispose();
});
test('paused: a visual with a movement of its own keeps it (alive), and a scope without a story too', () => {
  const s = mount(), st = s.story(BEATS); let a = 0, b = 0, on = true, last = 0;
  s.loop((t) => { a++; last = t; }, { alive: true }); s.canvas2d(() => { b++; }, { alive: () => on });
  run(500); st.pause(); run(100); a = b = 0; const t0 = last; run(1000);
  assert.ok(a > 50 && last > t0 + 0.8, `${a} draws, its time runs on`);
  assert.ok(b > 50); on = false; run(100); b = 0; run(1000); assert.equal(b, 0);
  s.dispose();
  const p = mount(); let c = 0; p.loop(() => { c++; }); run(1000); assert.ok(c > 50); p.dispose();
});
test('reduced motion: still, and it redraws on a tap', () => {
  const s = mount({ reducedMotion: true }), st = s.story(BEATS, { still: 2 }); let n = 0;
  s.loop(() => { n++; }, { alive: true });
  run(1000); assert.ok(n >= 1 && n <= 3, `${n} draws`);
  n = 0; st.seek(1); run(500); assert.ok(n >= 1 && n <= 3);
  s.dispose();
});
test('coming back from a pause does not cost picture quality', async () => {
  for (const f of ['cells/soft.js', 'skin/rig.js']) {
    const { pace } = await import(pathToFileURL(path.join(process.env.JS_DIR ? path.join(dir, '..') : root, 'sections', f)).href);
    let pr = 2;
    const st = { t: 1, playing: true }, p = pace({ getPixelRatio: () => pr, setPixelRatio: (x) => { pr = x; } }, st);
    const play = (n, ms) => { for (let i = 0; i < n; i++) { now += ms; st.t += ms / 1000; p(); } };
    play(30, 16); st.playing = false; now += 16; p(); now += 16; p(); now += 3000; st.playing = true; play(5, 16);
    assert.equal(pr, 2, f + ': the first frame after a pause is not a slow frame');
    play(12, 60); assert.ok(pr < 2, f + ': a slow machine still gets fewer pixels');
  }
});

/* ---------- a dropped download ---------- */
test('again: a dropped download is asked for twice more, then the error is passed on', async () => {
  const { again } = await load('again.js');
  let n = 0;
  assert.equal(await again(async () => { if (++n < 3) throw new Error('drop'); return 'ok'; }, undefined, [1, 1]), 'ok');
  assert.equal(n, 3);
  n = 0; await assert.rejects(again(async () => { n++; throw new Error('missing'); }, undefined, [1, 1]), /missing/); assert.equal(n, 3);
  n = 0; await assert.rejects(again(async () => { n++; throw new Error('drop'); }, () => true, [1, 1])); assert.equal(n, 1, 'nobody waits: no second try');
});

/* ---------- the point under a finger ---------- */
// The real model, and the slow way (every triangle, the same rules as three.js's raycaster) as the truth.
test('touch grid: the same point as testing every triangle, under 5 ms', async () => {
  const { gridSteps, rayGrid } = await load('touch-grid.js');
  const { MeshoptDecoder } = await import(pathToFileURL(path.join(root, 'vendor/meshopt_decoder.module.js')).href);
  await MeshoptDecoder.ready;
  const THREE = await import(pathToFileURL(path.join(root, 'vendor/three.module.min.js')).href);
  // the drawn meshes, in metres
  const meshes = [];
  for (const name of ['human.glb', 'lungs.glb']) {
    const f = readFileSync(path.join(root, 'assets/model', name)), jl = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + jl).toString('utf8')), bin = f.subarray(28 + jl);
    const view = (k) => { const v = j.bufferViews[k], m = v.extensions?.EXT_meshopt_compression ?? v.extensions?.KHR_meshopt_compression; if (!m) return { b: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), s: v.byteStride }; const out = new Uint8Array(m.count * m.byteStride); MeshoptDecoder.decodeGltfBuffer(out, m.count, m.byteStride, bin.subarray(m.byteOffset || 0, (m.byteOffset || 0) + m.byteLength), m.mode, m.filter); return { b: out, s: m.byteStride }; };
    const read = (k) => {
      const a = j.accessors[k], { b, s } = view(a.bufferView), T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], w = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
      const out = new Float64Array(a.count * w), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), size = T.BYTES_PER_ELEMENT, stride = s || size * w, get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType], top = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType];
      for (let i = 0; i < a.count; i++) for (let c = 0; c < w; c++) { let v = dv[get]((a.byteOffset || 0) + i * stride + c * size, true); if (a.normalized) v = Math.max(v / top, -1); out[i * w + c] = v; }
      return out;
    };
    const world = (k, up) => { const n = j.nodes[k], m = new THREE.Matrix4(); if (n.matrix) m.fromArray(n.matrix); else m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1]))); m.premultiply(up); if (n.mesh !== undefined && n.extras?.role && n.extras.role !== 'pick') for (const p of j.meshes[n.mesh].primitives) { const q = read(p.attributes.POSITION), v = new THREE.Vector3(), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i += 3) { v.set(q[i], q[i + 1], q[i + 2]).applyMatrix4(m); pos[i] = v.x; pos[i + 1] = v.y; pos[i + 2] = v.z; } meshes.push({ skin: n.extras.id === 'skin', pos, idx: Uint32Array.from(read(p.indices)) }); } for (const c of n.children || []) world(c, m); };
    for (const k of j.scenes[j.scene || 0].nodes) world(k, new THREE.Matrix4());
  }
  const total = meshes.reduce((s, m) => s + m.idx.length / 3, 0);
  assert.ok(total > 200000 && meshes.some((m) => m.skin), `the real model: ${meshes.length} meshes, ${total} triangles`);
  const clock = () => Number(process.hrtime.bigint()) / 1e6, tb = clock();
  let longest = 0;
  for (const m of meshes) { const w = gridSteps(m.pos, m.idx); for (;;) { const a = clock(), r = w.next(); longest = Math.max(longest, clock() - a); if (r.done) { m.grid = r.value; break; } } }
  const built = clock() - tb;
  for (const m of meshes) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); m.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); }
  const cam = new THREE.PerspectiveCamera(32, 393 / 300, 0.01, 40), rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const rnd = kit.rng(7), told = [];
  const inner = meshes.filter((m) => !m.skin), glass = meshes.filter((m) => m.skin);
  for (const [name, target, far] of [['whole body', [0.1, 0.86, 0], 3.6], ['head', [0, 1.62, 0], 0.6], ['belly', [0, 1.05, 0], 0.6], ['hand', [0.4, 0.8, 0], 0.3]]) {
    const fast = [], slow = []; let hits = 0, worst = 0;
    for (let k = 0; k < 120; k++) {
      const th = rnd() * 6.28, ph = 0.15 + rnd() * 2.8;
      cam.position.set(target[0] + far * Math.sin(ph) * Math.sin(th), target[1] + far * Math.cos(ph), target[2] + far * Math.sin(ph) * Math.cos(th)); cam.lookAt(...target); cam.updateMatrixWorld();
      rc.setFromCamera(ndc.set((rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2), cam);
      const { origin: o, direction: d } = rc.ray;
      const grid = (l) => { let t = Infinity; for (const m of l) t = Math.min(t, rayGrid(m.grid, o.x, o.y, o.z, d.x, d.y, d.z, t)); return t; };
      let a = clock(); let t = grid(inner); if (t === Infinity) t = grid(glass); fast.push(clock() - a);
      a = clock(); const h = rc.intersectObjects(inner.map((m) => m.mesh), false)[0] || rc.intersectObjects(glass.map((m) => m.mesh), false)[0]; slow.push(clock() - a);
      assert.equal(t < Infinity, !!h, `${name} ray ${k}: hit or no hit`);
      if (h) { hits++; worst = Math.max(worst, o.clone().addScaledVector(d, t).distanceTo(h.point)); }
    }
    const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1];
    const f = mid(fast), s = mid(slow);
    told.push(`${name}: ${s.toFixed(1)} -> ${f.toFixed(3)} ms, worst ${fast.at(-1).toFixed(2)} ms, ${hits} hits, off by ${(worst * 1000).toExponential(1)} mm`);
    assert.ok(hits > 15, `${name}: ${hits} hits`); assert.ok(worst < 0.001, `${name}: ${worst * 1000} mm off`); assert.ok(f < 5, `${name}: ${f} ms`);
  }
  console.log(told.join('\n') + `\nsorting: ${built.toFixed(0)} ms in all, longest slice ${longest.toFixed(1)} ms`);
});
