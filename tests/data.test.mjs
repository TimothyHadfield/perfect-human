// Content checks for data/parts.js.   node tests/data.test.mjs
// The contract is docs/v1-plan.md; the only source of facts is docs/source-notes.md.
// PARTS_FILE=<path> points the test at another copy (used to watch it fail on a broken copy).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.env.PARTS_FILE ? path.resolve(process.env.PARTS_FILE) : path.join(root, 'data/parts.js');
const { TIERS, PARTS, INTRO } = await import(pathToFileURL(file).href);

// Only Tim's own text counts as the source (the file's header has dates in it).
const raw = readFileSync(path.join(root, 'docs/source-notes.md'), 'utf8');
const notes = raw.slice(raw.indexOf('CONTEXT:'));
assert.ok(notes.length > 1000, 'source notes found');

// The plan's part ids, in the plan's order.
const IDS = ['brain', 'eyes', 'senses', 'ears', 'throat', 'lungs', 'gut', 'spine', 'pelvis', 'knees', 'limbs', 'skin', 'cells'];
const NUM = /\d+(?:[.,]\d+)*/g;
const MAX = 160;

const bullets = (p) => [...p.today, ...p.perfect, ...p.tradeoffs];
const strings = (p) => [p.name, p.summary, ...bullets(p), ...p.borrowed.flatMap((b) => [b.animal, b.what])];

test('tiers are the three from the plan', () => {
  assert.deepEqual(Object.keys(TIERS), ['1', '2', '3']);
  for (const k of [1, 2, 3]) assert.ok(typeof TIERS[k] === 'string' && TIERS[k].trim(), `tier ${k} has a label`);
});

test('the 13 part ids, once each, in the plan order', () => {
  assert.deepEqual(PARTS.map((p) => p.id), IDS);
});

test('every part has the plan shape', () => {
  for (const p of PARTS) {
    assert.ok(typeof p.name === 'string' && p.name.trim(), `${p.id}: name`);
    assert.ok(typeof p.summary === 'string' && p.summary.trim(), `${p.id}: summary`);
    assert.ok(Array.isArray(p.tiers) && p.tiers.length > 0, `${p.id}: tiers not empty`);
    for (const t of p.tiers) assert.ok([1, 2, 3].includes(t), `${p.id}: tier ${t}`);
    assert.equal(new Set(p.tiers).size, p.tiers.length, `${p.id}: tier listed twice`);
    for (const k of ['today', 'perfect', 'tradeoffs', 'borrowed']) assert.ok(Array.isArray(p[k]), `${p.id}: ${k} is a list`);
    assert.ok(p.perfect.length > 0, `${p.id}: perfect not empty`);
    for (const b of bullets(p)) assert.ok(typeof b === 'string' && b.trim(), `${p.id}: empty bullet`);
    for (const b of p.borrowed) {
      assert.ok(typeof b.animal === 'string' && b.animal.trim(), `${p.id}: borrowed animal`);
      assert.ok(typeof b.what === 'string' && b.what.trim(), `${p.id}: borrowed what (${b.animal})`);
    }
  }
});

test(`no text over ${MAX} characters`, () => {
  for (const p of PARTS) for (const s of strings(p)) assert.ok(s.length <= MAX, `${p.id}: ${s.length} chars: ${s}`);
});

test('every number in the content is in the notes', () => {
  const known = new Set(notes.match(NUM));
  const all = [...PARTS.flatMap((p) => strings(p).map((s) => [p.id, s])), ['intro', INTRO]];
  for (const [id, s] of all) for (const n of s.match(NUM) || []) assert.ok(known.has(n), `${id}: number ${n} is not in the notes: ${s}`);
});

test('every borrowed animal is in the notes', () => {
  const low = notes.toLowerCase();
  for (const p of PARTS) for (const b of p.borrowed) {
    for (const w of b.animal.toLowerCase().split(/[^a-z]+/).filter((x) => x && x !== 'and')) {
      assert.ok(low.includes(w.replace(/s$/, '')), `${p.id}: animal "${b.animal}" (${w}) is not in the notes`);
    }
  }
});

test('no emoji, and the intro is short', () => {
  for (const p of PARTS) for (const s of strings(p)) assert.ok(!/\p{Extended_Pictographic}/u.test(s), `${p.id}: emoji in: ${s}`);
  assert.ok(typeof INTRO === 'string' && INTRO.trim().length > 20 && INTRO.length <= 220, 'intro is one or two sentences');
});
