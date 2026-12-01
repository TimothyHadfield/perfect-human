// The spine's drawn values against the values cited in docs/spine-plan.md. Run: node tests/spine.test.mjs
// SECTIONS_DIR=<folder> checks a broken copy (it must fail).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.resolve(process.env.SECTIONS_DIR || path.join(root, 'sections'));
const load = (f) => import(pathToFileURL(path.join(dir, f)).href);
const rig = await load('spine/rig.js'), st = await load('spine/stories.js'), { demos } = await load('spine.js');
const plan = readFileSync(path.join(root, 'docs', 'spine-plan.md'), 'utf8');
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

test('wider discs: the drawn area is the cited one (1512 to 1885 mm2)', () => {
  assert.deepEqual(rig.AREA, [1512, 1885]);
  for (const n of rig.AREA) assert.ok(plan.includes(String(n)));
  near(rig.GROW ** 2, 1885 / 1512, 1e-9, 'growth each way, squared');
});
test('wider discs: widening adds width and depth, never height', () => {
  for (const a of [0, 0.4, -0.7]) {
    const L = { c: [0, 1, 0], uy: Math.cos(a), uz: Math.sin(a), fy: -Math.sin(a), fz: Math.cos(a), back: -0.02 };
    const w = rig.widen(L, 0.02, 1.01, 0.01, 1);
    near(w[1] * L.uy + w[2] * L.uz, 0, 1e-9, 'height added');
    near(w[0], 0.02 * (rig.GROW - 1), 1e-9, 'width added');
    const depth = rig.along(L, 1.01, 0.01) - L.back; near(w[1] * L.fy + w[2] * L.fz, depth * (rig.GROW - 1), 1e-9, 'depth added, from the back edge');
  }
});
test('lift: pressures are the measured 0.5, 1.1 and 2.3 MPa; the perfect ones are those over the area ratio', () => {
  assert.deepEqual(st.PRESSURE, [0.5, 1.1, 2.3]);
  const want = ['0.5 MPa', '1.1 MPa', '2.3 MPa', ...[0.5, 1.1, 2.3].map((p) => `Estimate: ${(p * 1512 / 1885).toFixed(1)} MPa`)];
  assert.deepEqual(st.MPA.flat(), want);
  const L = demos.find((d) => d.id === 'load').labels;
  for (const w of want) assert.ok(L.includes(w), w);
  for (const p of st.PRESSURE) assert.ok(plan.includes(p + ' MPa'));
});
test('lift: the meter starts at standing, passes bent forward, ends at the lift, on both sides', () => {
  for (const [side, f] of [[0, 1], [1, 1512 / 1885]]) {
    near(st.pressureAt(0, side), 0.5 * f, 1e-9, 'standing'); near(st.pressureAt(5.1, side), 1.1 * f, 1e-9, 'bent'); near(st.pressureAt(9, side), 2.3 * f, 1e-9, 'lifting');
  }
});
test('curve: slide and squeeze are the weight split along and across the disc', () => {
  for (const a of [0, 0.3, 0.7]) { const [sl, sq] = st.split(1, a); near(sl, Math.sin(a), 1e-9, 'slide'); near(sq, Math.cos(a), 1e-9, 'squeeze'); near(Math.hypot(sl, sq), 1, 1e-9, 'sum'); }
  // the angle comes from the disc's own points: a slab tilted by a known angle
  const pos = []; for (let x = -10; x <= 10; x++) for (let y = -2; y <= 2; y++) { const f = x / 1000, u = y / 1000, t = 0.55; pos.push(0, -f * Math.sin(t) + u * Math.cos(t), f * Math.cos(t) + u * Math.sin(t)); }
  near(rig.tiltOf(pos, pos.map((_, k) => k).slice(0, pos.length / 3)), 0.55, 1e-6, 'tilt');
});
test('joints: they sit wider step by step from L3 to the sacrum, the order Ward & Latimer describe', () => {
  const w = [...rig.APART].reverse().concat(rig.APART_S1);
  for (let k = 1; k < w.length; k++) assert.ok(w[k] > w[k - 1], w.join());
});
test('speculation is labelled on the screen', () => {
  const src = readFileSync(path.join(dir, 'spine', 'stories.js'), 'utf8'), body = (n) => src.slice(src.indexOf('export async function ' + n), src.indexOf('export async function ', src.indexOf('export async function ' + n) + 10) + 1 || undefined);
  for (const [n, s] of [['load', 'Computer model'], ['feed', 'Untested in people'], ['joints', 'Untested in people'], ['whole', 'Exaggerated'], ['shape', 'Exaggerated']]) assert.ok(body(n).includes(`'${s}'`), n + ': ' + s);
  // movement drawn larger than life is said on both sides of the three stories that draw it so
  for (const n of ['load', 'feed', 'joints']) assert.match(body(n), /^    o\.notes\(i \? '[^']+' : '', smooth\(/m, n);
  assert.ok(src.includes("if (is) this.note(ex > 0.5 ? is + ' · exaggerated' : is); else this.note('Exaggerated', ex);"));
});
