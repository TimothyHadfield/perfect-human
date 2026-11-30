// Dev helper: which element files make up a BodyParts3D concept?
//   node query-concept.mjs <raw folder> "<concept name or FMA id>" ["<another>" ...]
// <raw folder> holds isa_element_parts.txt / partof_element_parts.txt and the two index TSVs
// written by index-parts.mjs (isa-index.tsv, partof-index.tsv).
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const [raw, ...wants] = process.argv.slice(2);
const index = new Map();
for (const tree of ['partof', 'isa']) {
  const f = path.join(raw, `${tree}-index.tsv`);
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, 'utf8').split('\n').slice(1)) {
    const c = line.split('\t');
    if (c[0] && !index.has(c[0])) index.set(c[0], { name: c[2], tris: +c[11], tree });
  }
}
for (const tree of ['partof', 'isa']) {
  const f = path.join(raw, `${tree}_element_parts.txt`);
  if (!existsSync(f)) continue;
  const rows = readFileSync(f, 'utf8').split('\n').slice(1).map((l) => l.trim().split('\t')).filter((c) => c.length >= 3);
  for (const want of wants) {
    const hit = rows.filter((c) => c[0] === want || c[1].toLowerCase() === want.toLowerCase());
    if (!hit.length) { console.log(`[${tree}] ${want}: not a concept`); continue; }
    const files = [...new Set(hit.map((c) => c[2]))];
    const known = files.filter((x) => index.has(x));
    const tris = known.reduce((s, x) => s + index.get(x).tris, 0);
    console.log(`[${tree}] ${want} (${hit[0][0]}): ${files.length} files, ${known.length} indexed, ${tris} tris`);
    const names = new Map();
    for (const x of known) { const n = index.get(x).name; names.set(n, (names.get(n) || 0) + index.get(x).tris); }
    console.log('   ' + [...names].map(([n, t]) => `${n} ${(t / 1000).toFixed(1)}k`).join('; '));
    const missing = files.filter((x) => !index.has(x));
    if (missing.length) console.log('   not indexed: ' + missing.slice(0, 20).join(',') + (missing.length > 20 ? ' …' : ''));
  }
}
