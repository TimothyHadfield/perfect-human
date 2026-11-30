// Lists every BodyParts3D element file in a folder: id, FMA concept, English name, bounds, triangle count.
//   node index-parts.mjs <folder with FJ*.obj> <out.tsv>
// The header of each OBJ carries its name and FMA id, so this table is all the build script needs
// to pick meshes by anatomical name.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) { console.error('usage: node index-parts.mjs <obj folder> <out.tsv>'); process.exit(1); }

const rows = ['file\tfma\tname\tminx\tminy\tminz\tmaxx\tmaxy\tmaxz\tvolume_cm3\tverts\ttris'];
for (const f of readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.obj')).sort()) {
  const text = readFileSync(path.join(dir, f), 'latin1');           // one file at a time
  const head = text.slice(0, 1200);
  const fma = (head.match(/# Concept ID : (\S+)/) || [])[1] || '';
  const name = ((head.match(/# English name : (.+)/) || [])[1] || '').trim();
  const b = head.match(/# Bounds\(mm\): \(([-\d.]+),([-\d.]+),([-\d.]+)\)-\(([-\d.]+),([-\d.]+),([-\d.]+)\)/) || [];
  const vol = (head.match(/# Volume\(cm3\): ([-\d.]+)/) || [])[1] || '';
  let v = 0, t = 0;
  for (let i = 0; i < text.length; i++) {
    if (i === 0 || text.charCodeAt(i - 1) === 10) {
      const c = text.charCodeAt(i), d = text.charCodeAt(i + 1);
      if (c === 118 && d === 32) v++; else if (c === 102 && d === 32) t++;
    }
  }
  rows.push([path.basename(f, path.extname(f)), fma, name, ...b.slice(1, 7), vol, v, t].join('\t'));
}
writeFileSync(out, rows.join('\n') + '\n');
console.log(`${rows.length - 1} files -> ${out}`);
