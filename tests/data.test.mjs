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
// Pelvis and Knees were designed from published sources: their extra numbers and animals are listed there
// with the sources (docs/pelvis-knees-plan.md), and are allowed on those two parts only.
const pk = readFileSync(path.join(root, 'docs/pelvis-knees-plan.md'), 'utf8').split('\n');
const pkLine = (name) => pk.find((l) => l.startsWith('**On-screen ' + name)).split(':').slice(1).join(':');
const pkNums = pkLine('numbers').match(/\d+(?:[.,]\d+)*/g), pkAnimals = pkLine('animals').toLowerCase();
// The spine's own list: "Cleared for the screen" in docs/spine-plan.md (publication years left out).
const spineText = readFileSync(path.join(root, 'docs', 'spine-plan.md'), 'utf8').split('## Cleared for the screen')[1].replace(/\b(19|20)\d\d\b/g, '').toLowerCase();
const spineNums = spineText.match(/\d+(?:[.,]\d+)*/g);
const sourced = (id) => id === 'pelvis' || id === 'knees';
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
  for (const [id, s] of all) for (const n of s.match(NUM) || []) assert.ok(known.has(n) || (sourced(id) && pkNums.includes(n)) || (id === 'spine' && spineNums.includes(n)), `${id}: number ${n} is not in the notes: ${s}`);
});

test('every borrowed animal is in the notes', () => {
  const low = notes.toLowerCase();
  for (const p of PARTS) for (const b of p.borrowed) {
    for (const w of b.animal.toLowerCase().split(/[^a-z]+/).filter((x) => x && x !== 'and')) {
      assert.ok(low.includes(w.replace(/s$/, '')) || (sourced(p.id) && pkAnimals.includes(w.replace(/s$/, ''))) || (p.id === 'spine' && spineText.includes(w.replace(/s$/, ''))), `${p.id}: animal "${b.animal}" (${w}) is not in the notes`);
    }
  }
});

test('no emoji, and the intro is short', () => {
  for (const p of PARTS) for (const s of strings(p)) assert.ok(!/\p{Extended_Pictographic}/u.test(s), `${p.id}: emoji in: ${s}`);
  assert.ok(typeof INTRO === 'string' && INTRO.trim().length > 20 && INTRO.length <= 220, 'intro is one or two sentences');
});

/* ---------- sections: the visuals (docs/sections-plan.md) ---------- */
// A section's words are checked like data/parts.js: titles and captions are Tim's lines word for word,
// every other word on screen is declared in `labels` or `help`, and no number is outside the notes.
// SECTIONS_DIR=<path> points the test at another copy of sections/ (used to watch it fail on a broken copy).
const { readdirSync, existsSync, statSync } = await import('node:fs');
const secDir = process.env.SECTIONS_DIR ? path.resolve(process.env.SECTIONS_DIR) : path.join(root, 'sections');
const { SECTIONS } = await import(pathToFileURL(path.join(secDir, 'index.js')).href);

// Parts whose section is built, and parts still open. A builder who finishes a part moves its id from
// OPEN to BUILT here (and changes its line in sections/index.js). Nothing is skipped silently.
const BUILT = ['brain', 'eyes', 'senses', 'lungs', 'throat', 'ears', 'gut', 'skin', 'limbs', 'cells', 'pelvis', 'spine', 'knees'];
const OPEN = [];

const built = [];
for (const id of BUILT) {
  if (!SECTIONS[id]) continue;   // reported by the manifest test below
  const mod = await import(pathToFileURL(path.join(secDir, SECTIONS[id])).href);   // must load without a browser: no DOM at the top level
  const files = [path.join(secDir, SECTIONS[id])];
  const sub = path.join(secDir, id);
  if (existsSync(sub)) for (const f of readdirSync(sub)) if (f.endsWith('.js')) files.push(path.join(sub, f));
  built.push({ id, part: PARTS.find((p) => p.id === id), demos: mod.demos, files });
}
const capsOf = (d) => (d.caption == null ? [] : typeof d.caption === 'string' ? [d.caption] : Object.values(d.caption));
const wordsOf = (d) => [d.title, ...capsOf(d), ...(d.labels || []), ...(d.help ? [d.help] : [])];
const DEMO_KEYS = ['id', 'title', 'caption', 'borrowed', 'help', 'labels', 'split', 'sides', 'mount'];

test('sections: the manifest lists the 13 parts, and built/open match the lists in this test', () => {
  assert.deepEqual(Object.keys(SECTIONS), IDS);
  assert.deepEqual([...BUILT, ...OPEN].sort(), [...IDS].sort(), 'every part is either built or open');
  for (const id of BUILT) assert.ok(typeof SECTIONS[id] === 'string' && existsSync(path.join(secDir, SECTIONS[id])), `${id}: built, so sections/index.js names its file`);
  for (const id of OPEN) assert.equal(SECTIONS[id], null, `${id}: still open, so it keeps the text panel`);
});

test('sections: every demo has the contract shape', () => {
  for (const { id, demos } of built) {
    assert.ok(Array.isArray(demos) && demos.length > 0, `${id}: exports demos`);
    const ids = new Set();
    for (const d of demos) {
      assert.match(d.id, /^[a-z][a-z0-9-]*$/, `${id}: demo id "${d.id}"`);
      assert.ok(!ids.has(d.id), `${id}: demo id "${d.id}" twice`); ids.add(d.id);
      assert.equal(typeof d.mount, 'function', `${id}/${d.id}: mount`);
      for (const k of Object.keys(d)) assert.ok(DEMO_KEYS.includes(k), `${id}/${d.id}: unknown key "${k}"`);
      for (const s of wordsOf(d)) assert.ok(typeof s === 'string' && s.trim(), `${id}/${d.id}: empty text`);
    }
  }
});

test('sections: every change of a built part has a visual, and every title is one of its lines', () => {
  for (const { id, part, demos } of built) {
    for (const line of part.perfect) assert.equal(demos.filter((d) => d.title === line).length, 1, `${id}: one demo for "${line}"`);
    for (const d of demos) assert.ok(part.perfect.includes(d.title) || part.tradeoffs.includes(d.title), `${id}/${d.id}: title is not a line of data/parts.js: ${d.title}`);
  }
});

test('sections: captions are lines of the part, and every trade-off and "today" line is on a screen', () => {
  for (const { id, part, demos } of built) {
    const lines = bullets(part);
    for (const d of demos) for (const c of capsOf(d)) assert.ok(lines.includes(c), `${id}/${d.id}: caption is not a line of data/parts.js: ${c}`);
    const shown = new Set(demos.flatMap((d) => [d.title, ...capsOf(d)]));
    for (const t of part.tradeoffs) assert.ok(shown.has(t), `${id}: trade-off not shown anywhere: ${t}`);
    for (const t of part.today) assert.ok(shown.has(t), `${id}: "today" line not shown anywhere: ${t}`);
  }
});

test('sections: borrowed animals are the part\'s own, and all of them are shown', () => {
  for (const { id, part, demos } of built) {
    const animals = part.borrowed.map((b) => b.animal);
    for (const d of demos) for (const a of d.borrowed || []) assert.ok(animals.includes(a), `${id}/${d.id}: "${a}" is not in this part's borrowed list`);
    const used = new Set(demos.flatMap((d) => d.borrowed || []));
    for (const a of animals) assert.ok(used.has(a), `${id}: borrowed animal "${a}" is on no screen`);
  }
});

test('sections: labels are 1-3 words, help sentences are short, no emoji', () => {
  for (const { id, part, demos } of built) {
    const lines = bullets(part);
    for (const d of demos) {
      for (const l of d.labels || []) if (!lines.includes(l)) assert.ok(l.trim().split(/\s+/).length <= 3, `${id}/${d.id}: label over 3 words: ${l}`);
      for (const sent of (d.help || '').split(/(?<=[.!?])\s+/).filter(Boolean)) assert.ok(sent.split(/\s+/).length < 15, `${id}/${d.id}: help sentence of 15+ words: ${sent}`);
      for (const s of wordsOf(d)) assert.ok(!/\p{Extended_Pictographic}/u.test(s), `${id}/${d.id}: emoji in: ${s}`);
    }
  }
});

test('sections: every number on a section screen is in the notes', () => {
  const known = new Set(notes.match(NUM));
  for (const { id, demos } of built) for (const d of demos) for (const s of wordsOf(d)) {
    for (const n of s.match(NUM) || []) assert.ok(known.has(n) || (sourced(id) && pkNums.includes(n)) || (id === 'spine' && spineNums.includes(n)), `${id}/${d.id}: number ${n} is not in the notes: ${s}`);
  }
});

test('sections: every piece of text in a section\'s code is declared (title, caption, labels or help)', () => {
  // Anything quoted in the code that reads like words (starts with a capital, a digit or "~" and has a
  // small letter) must be declared, so that the checks above see it. Shader code (in backticks) has no text.
  for (const { id, part, demos, files } of built) {
    const declared = new Set([...demos.flatMap(wordsOf), ...part.borrowed.map((b) => b.animal)]);
    for (const f of files) {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1').replace(/`(?:[^`\\]|\\.)*`/g, '``');
      for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
        const s = (m[1] ?? m[2]).replace(/\\'/g, "'");
        if (!/^[A-Z0-9~]/.test(s) || !/[a-z]/.test(s) || s === '2d') continue;   // '2d' is the canvas kind, not text
        assert.ok(declared.has(s), `${id}: "${s}" in ${path.basename(f)} is on screen but not declared in a demo's labels`);
      }
    }
  }
});

test('sections: every photo is small, credited, and used', () => {
  const dir = path.join(root, 'assets/sections');
  if (!existsSync(dir)) return;
  const credits = readFileSync(path.join(root, 'docs/visual-sources.md'), 'utf8');
  const code = built.flatMap((b) => b.files).map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const part of readdirSync(dir)) for (const f of readdirSync(path.join(dir, part))) {
    const rel = `${part}/${f}`;
    assert.ok(statSync(path.join(dir, part, f)).size <= 150 * 1024, `${rel}: over 150 KB`);
    assert.ok(credits.includes(`assets/sections/${rel}`), `${rel}: no source and licence in docs/visual-sources.md`);
    assert.ok(code.includes(`'${rel}'`), `${rel}: no section uses it`);
  }
});
