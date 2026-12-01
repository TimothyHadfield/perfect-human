// One page session: open every section through the list, step through every change with the next arrow, leave
// with the back arrow, and count WebGL contexts the whole way (made, still held by the page, not lost).
//   node ctxprobe.mjs <site root> <webkit|chromium> [real|stub] [parts,comma] [out.png]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const [rootArg, engine, mode = 'real', partsArg = '', out = ''] = process.argv.slice(2);
const root = path.resolve(rootArg);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  try { let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (rel.endsWith('/')) rel += 'index.html'; const body = await readFile(path.join(root, rel)); res.writeHead(200, { 'content-type': MIME[path.extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body); } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const { PARTS } = await load('data/parts.js');
const { SECTIONS } = await load('sections/index.js');
const want = partsArg && partsArg !== 'all' ? partsArg.split(',') : null;
const BUILT = [];
for (const p of PARTS) { if (!SECTIONS[p.id] || (want && !want.includes(p.id))) continue; const m = await load('sections/' + SECTIONS[p.id]); BUILT.push({ id: p.id, demos: m.demos.map((d) => d.id) }); }
const STUB = `export const PART_IDS = ${JSON.stringify(PARTS.map((p) => p.id))};
export function createScene(container, opts) { let sel = null; const c = document.createElement('canvas'); container.appendChild(c); return { ok: true, ready: Promise.resolve(true), select(id) { sel = id; }, selected() { return sel; }, resize() {}, screenPos() { return { x: 0, y: 0 }; }, dispose() {} }; }`;

const PROBE = () => {
  const P = window.__ctx = { made: 0, collected: 0, refs: [], lostEvents: [], maxHeld: 0 };
  const reg = new FinalizationRegistry(() => { P.collected++; });
  const seen = new WeakSet();
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = orig.call(this, type, ...a);
    if (c && /^(webgl|experimental-webgl)/.test(type) && !seen.has(c)) {
      seen.add(c);
      const id = ++P.made;
      const who = (new Error().stack || '').split('\n').map((l) => (/(scene|kit|cam|three[\w.]*)\.js/.exec(l) || [])[0]).filter(Boolean);
      const tag = who.includes('scene.js') ? 'body' : who.includes('cam.js') ? 'cam' : who.some((w) => w.startsWith('three')) ? 'three' : 'shader';
      reg.register(c, id);
      P.refs.push({ id, tag, ref: new WeakRef(c) });
      this.addEventListener('webglcontextlost', () => { P.lostEvents.push(id + ':' + tag); });
      const n = P.count(); if (n.held > P.maxHeld) P.maxHeld = n.held;
    }
    return c;
  };
  P.count = () => { let held = 0, live = 0, body = 'gone'; for (const r of P.refs) { const c = r.ref.deref(); if (!c) continue; held++; const lost = c.isContextLost(); if (!lost) live++; if (r.tag === 'body') body = lost ? 'LOST' : 'live'; } return { made: P.made, held, live, collected: P.collected, body, maxHeld: P.maxHeld }; };
};

const phone = engine === 'webkit';
const launch = engine === 'chromium' ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] } : {};
const browser = await pw[engine].launch({ headless: true, ...launch });
const o = phone ? { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } } : { viewport: { width: 1440, height: 900 } };
if (!phone) delete o.defaultBrowserType;
const reduce = mode.includes('reduce'), byHash = mode.includes('hash');
if (reduce) o.reducedMotion = 'reduce';
const ctx = await browser.newContext(o);
await ctx.addInitScript(PROBE);
if (mode.includes('hold')) await ctx.addInitScript(() => { window.__keep = []; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const c = g.apply(this, a); if (c && /webgl/.test(a[0])) window.__keep.push(c); return c; }; });   // worst case: nothing is ever collected
if (mode.includes('stub')) await ctx.route('**/js/scene.js*', (route) => route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: STUB }));
const page = await ctx.newPage();
page.setDefaultTimeout(60000);
let many = 0; const errs = [];
page.on('console', (m) => { const t = m.text(); if (/too many active WebGL/.test(t)) many++; else if (m.type() === 'error' && !/context already lost/.test(t)) errs.push(t.slice(0, 160)); });
page.on('pageerror', (e) => errs.push('exception: ' + String(e.message || e).slice(0, 160)));
await page.goto(base);
await page.waitForFunction(() => '__scene' in window && !!window.__sections, null, { timeout: 30000 });
if (mode.includes('real')) await page.evaluate(() => (window.__scene && window.__scene.ready) || null).catch(() => {});
await page.waitForTimeout(1500);
const count = () => page.evaluate(() => window.__ctx.count());
const line = (what, c) => console.log(`${what.padEnd(22)} made ${String(c.made).padStart(3)}  held by the page ${String(c.held).padStart(3)}  not lost ${String(c.live).padStart(2)}  collected ${String(c.collected).padStart(3)}  body ${c.body}  "too many" ${many}`);
line('page loaded', await count());
const waitDemo = (p, d) => page.waitForFunction(([pp, dd]) => { const s = window.__sections.state(); return s.open && s.part === pp && s.demo === dd && s.ready; }, [p, d], { timeout: 90000 });
const waitBody = () => page.waitForFunction(() => { const e = document.querySelector('#section'); return !window.__sections.state().open && (!e || e.hidden); }, null, { timeout: 30000 });
let screens = 0;
for (const b of BUILT) {
  await page.click(`#list [data-part="${b.id}"]`);
  await waitDemo(b.id, b.demos[0]);
  screens++;
  for (let i = 1; i < b.demos.length; i++) {
    await page.waitForTimeout(250);
    if (byHash) await page.evaluate((h) => { location.hash = h; }, '#/' + b.id + '/' + b.demos[i]); else await page.click('[data-sec="next"]');
    await waitDemo(b.id, b.demos[i]);
    screens++;
  }
  await page.waitForTimeout(250);
  const inside = await count();
  await page.click('[data-sec="back"]');
  await waitBody();
  await page.waitForTimeout(600);
  const c = await count();
  line(`${b.id} (${b.demos.length}), closed`, c);
  if (inside.live > c.live + 0) console.log(`   while open: not lost ${inside.live}`);
}
console.log(`${screens} screens opened in one page`);
// Does anything on the page still hold the old contexts? Ask for a collection (Chromium), or make garbage until one happens.
if (engine === 'chromium') await page.evaluate(async () => { for (let i = 0; i < 6; i++) { window.gc(); await new Promise((r) => setTimeout(r, 120)); } });
else await page.evaluate(async () => { for (let i = 0; i < 40; i++) { let junk = []; for (let k = 0; k < 40; k++) junk.push(new Array(50000).fill(i + k)); junk = null; await new Promise((r) => setTimeout(r, 50)); } });
await page.waitForTimeout(800);
const end = await count();
line('after a collection', end);
console.log('context-lost events (id:kind): ' + (await page.evaluate(() => window.__ctx.lostEvents.length)) + '   kinds held now: ' + (await page.evaluate(() => window.__ctx.refs.filter((r) => r.ref.deref()).map((r) => r.id + ':' + r.tag).join(' '))));
if (errs.length) console.log('other errors: ' + [...new Set(errs)].slice(0, 5).join(' | '));
if (out) { await page.waitForTimeout(700); await writeFile(out, await page.screenshot()); console.log('picture -> ' + out); }
await ctx.close(); await browser.close(); server.close();
