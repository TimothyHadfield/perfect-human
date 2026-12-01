// Sections check in a headless browser (never opens a window).   Contract: docs/sections-plan.md
//   node tests/sections-ui.mjs [webkit|chromium] [part]
// Serves this folder on a random local port, answers js/scene.js with the same small stub as
// tests/ui-flow.mjs, and checks every section that sections/index.js names, in WebKit (Safari's engine)
// at 393x659 and in Chromium at 1440x900, one browser at a time:
//   ways in/out  list pick, 3D tap, back arrow, the browser's Back and Forward, Escape, a link straight to
//                a change, reload, an unknown link, a part without a section, a section that fails to load
//   every demo   mounts, fits its screen with no page scroll and nothing cut off, switches Original/Perfect
//                without anything moving, survives a resize, pauses when the tab is hidden, and after
//                leaving nothing is left behind (no animation frame, WebGL context, timer or listener)
//   stills       with "reduce motion" on nothing moves, and Original and Perfect are visibly different
//                pictures (pixel compare of the stage)
//   stories      a screen that uses ctx.story plays by itself, freezes when paused, goes to a tapped beat,
//                keeps its time when the side is flipped, and shows its `still` moment with reduced motion
// ONLY=ways,links,demos,stories,stills runs only those groups (all by default). DEMO=<id> runs one screen only.
// SHOTS=<folder> also saves a screenshot of every demo, each side, both sizes, and for a story a FILM STRIP
// (<part>-<demo>-<size>-strip.png: start, middle of every beat, end, each side). Look at them: a passing
// test does not mean a good visual. SITE_ROOT=<folder> serves another copy of the site (to watch a check
// fail on a broken copy). Playwright comes from ~/.claude/tools (or PLAYWRIGHT_DIR). Exits 1 on any failure.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';

// Chromium draws on the real graphics chip, as a visitor's browser does (drawing in software is many times slower).  SOFT=1: in software.
const gpu = (e) => (e === 'chromium' && process.platform === 'win32' && !process.env.SOFT ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_DIR || path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const root = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null;
const args = process.argv.slice(2);
const onlyEngine = args.find((a) => a === 'webkit' || a === 'chromium');
const onlyPart = args.find((a) => a !== 'webkit' && a !== 'chromium');
const GROUPS = (process.env.ONLY || 'ways,links,demos,stories,stills').split(',').map((x) => x.trim());
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);

const { PARTS } = await load('data/parts.js');
const { SECTIONS } = await load('sections/index.js');
const part = (id) => PARTS.find((p) => p.id === id);
// What is built: the parts the list names, with their demos (the modules load in Node; they touch no page there).
const BUILT = [];
for (const p of PARTS) {
  if (!SECTIONS[p.id] || (onlyPart && p.id !== onlyPart)) continue;
  const m = await load('sections/' + SECTIONS[p.id]);
  BUILT.push({ id: p.id, name: p.name, file: SECTIONS[p.id], demos: m.demos.filter((d) => !process.env.DEMO || process.env.DEMO.split(',').includes(d.id)).map((d) => ({ labels: d.labels || [], id: d.id, title: d.title, caption: d.caption, borrowed: d.borrowed || [], help: d.help || '', sides: d.sides !== false, split: d.split !== false })) });
}
for (const b of BUILT.slice()) if (!b.demos.length) BUILT.splice(BUILT.indexOf(b), 1);
if (!BUILT.length) { console.log('no section to check' + (onlyPart ? ' for "' + onlyPart + '"' : '')); process.exit(1); }
const PLAIN = PARTS.find((p) => !SECTIONS[p.id]);            // a part that keeps the text panel (none left once all 13 are built)
const MULTI = BUILT.find((b) => b.demos.length > 1) || BUILT[0];
const OTHER = BUILT.find((b) => b !== MULTI) || null;

/* ---------- tiny static server ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(root, rel);
    if (!file.startsWith(root)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

/* ---------- the stub 3D module (test only), as in tests/ui-flow.mjs ---------- */
const STUB = `
export const PART_IDS = ${JSON.stringify(PARTS.map((p) => p.id))};
export function createScene(container, opts) {
  const calls = []; let sel = null;
  const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100%;height:100%'; container.appendChild(c);
  window.__stub = { calls, opts, tap(id) { sel = id; opts.onSelect(id); } };
  return { ok: true, select(id) { calls.push(id); sel = id; }, selected() { return sel; }, resize() {}, screenPos() { return { x: 0, y: 0 }; }, dispose() {} };
}`;

// Counts what a page really does, whatever the kit's own book-keeping says: animation frames asked for,
// WebGL contexts still alive, timers still set, listeners on the window/document. Runs before the site.
const PROBE = () => {
  const p = window.__probe = { raf: 0, gl: [], timers: new Set(), listeners: 0 };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => { p.raf++; return raf(f); };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = getContext.call(this, type, ...a);
    // held weakly: a strong list kept every lost context from being collected, and WebKit's limit of 16 counts those too
    if (c && /^(webgl|experimental-webgl)/.test(type) && !p.gl.some((r) => r.deref() === c)) p.gl.push(new WeakRef(c));
    return c;
  };
  p.liveGl = () => p.gl.filter((r) => { const c = r.deref(); return c && !c.isContextLost(); }).length;
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  window.setInterval = (...a) => { const id = si(...a); p.timers.add(id); return id; };
  window.clearInterval = (id) => { p.timers.delete(id); return ci(id); };
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const wide = (t) => t === window || t === document || t === document.documentElement || t === document.body;
  const cap = (o) => (typeof o === 'boolean' ? o : !!(o && o.capture));
  const known = new Map();
  const bag = (t, type, o) => { const k = type + '|' + cap(o); if (!known.has(t)) known.set(t, new Map()); const m = known.get(t); if (!m.has(k)) m.set(k, new Set()); return m.get(k); };
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (fn && wide(this) && !(o && typeof o === 'object' && (o.once || o.signal))) { const s = bag(this, type, o); if (!s.has(fn)) { s.add(fn); p.listeners++; } }
    return add.call(this, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    if (fn && wide(this)) { const s = bag(this, type, o); if (s.delete(fn)) p.listeners--; }
    return rem.call(this, type, fn, o);
  };
};

const SIZES = {
  webkit: { name: 'phone', phone: true, opts: { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } }, other: { width: 430, height: 739 } },
  chromium: { name: 'laptop', phone: false, opts: { viewport: { width: 1440, height: 900 } }, other: { width: 1024, height: 700 } },
};

/* ---------- reading a screenshot (PNG -> pixels) without any package ---------- */
function png(buf) {
  let p = 8, w = 0, h = 0, type = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), name = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (name === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8 || d[12] !== 0 || (type !== 2 && type !== 6)) throw new Error('png: unexpected format'); }
    else if (name === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const bpp = type === 6 ? 4 : 3, stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[dst + x - bpp] : 0, b = y ? px[dst + x - stride] : 0, c = x >= bpp && y ? px[dst + x - stride - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}
// Share of pixels (0..1) that clearly differ between two boxes of the same size (a from image A, b from image B).
function differ(A, ax, B, bx, w, h) {
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * A.w + ax + x) * A.bpp, j = (y * B.w + bx + x) * B.bpp;
      if (Math.max(Math.abs(A.px[i] - B.px[j]), Math.abs(A.px[i + 1] - B.px[j + 1]), Math.abs(A.px[i + 2] - B.px[j + 2])) > 28) n++;
    }
  }
  return n / (w * h);
}
// Share of pixels that differ from the picture's most common colour: 0 means a blank stage.
function painted(A) {
  const seen = new Map();
  for (let i = 0; i < A.w * A.h; i += 7) { const k = (A.px[i * A.bpp] >> 3) << 10 | (A.px[i * A.bpp + 1] >> 3) << 5 | (A.px[i * A.bpp + 2] >> 3); seen.set(k, (seen.get(k) || 0) + 1); }
  let top = 0, all = 0;
  for (const v of seen.values()) { all += v; if (v > top) top = v; }
  return 1 - top / all;
}
const DIFFER_MIN = 0.01;    // Original and Perfect: at least 1 pixel in 100 clearly different
const PAINTED_MIN = 0.02;   // a stage is "blank" when under 2% of it differs from its background

/* ---------- page helpers ---------- */
const norm = (s) => String(s || '').replace(/⁠/g, '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const boxOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return 'missing'; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(','); }, sel);
const seen = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s); if (!e || !e.getClientRects().length) return false;
  const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
}, sel);
const scrollOf = (page) => page.evaluate(() => { const d = document.documentElement, b = document.body; return { down: Math.max(d.scrollHeight, b.scrollHeight) - innerHeight, side: Math.max(d.scrollWidth, b.scrollWidth) - innerWidth }; });
const state = (page) => page.evaluate(() => window.__sections.state());
const hash = (page) => page.evaluate(() => location.hash);
const probe = (page) => page.evaluate(() => ({ raf: window.__probe.raf, gl: window.__probe.liveGl(), timers: window.__probe.timers.size, listeners: window.__probe.listeners }));
const rafIn = async (page, ms) => { const a = (await probe(page)).raf; await page.waitForTimeout(ms); return (await probe(page)).raf - a; };
const waitDemo = (page, p, d, ms = 60000) => page.waitForFunction(([pp, dd]) => { const s = window.__sections && window.__sections.state(); return !!s && s.open && s.part === pp && (!dd || s.demo === dd) && s.ready; }, [p, d], { timeout: ms });
// A press of Back is taken at once, but the section is hidden by a timer, and a timer waits while a screen that
// has just been asked for is still being built: measured up to 6.7 s for Skin on the test machine under load.
const waitBody = (page) => page.waitForFunction(() => { const e = document.querySelector('#section'); return !window.__sections.state().open && (!e || e.hidden); }, null, { timeout: 20000 });
const waitMix = (page, to) => page.waitForFunction((v) => window.__sections.state().mix === v, to, { timeout: 4000 });
const frames = (page, n = 2) => page.evaluate((k) => new Promise((r) => { const step = () => (k-- > 0 ? requestAnimationFrame(step) : r()); step(); }), n);
// Wait until every slide/fade has really finished (the section zooms in; a box measured mid-way is off).
const settle = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))).then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)))));
const stop = (e) => 'stopped: ' + String(e.message || e).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3).join(' / ');

async function open(browser, size, { reduced = false, url = base, routes } = {}) {
  const o = { ...size.opts, reducedMotion: reduced ? 'reduce' : 'no-preference' };
  if (browser.browserType().name() !== 'webkit') delete o.defaultBrowserType;
  const ctx = await browser.newContext(o);
  await ctx.addInitScript(PROBE);
  await ctx.route('**/js/scene.js*', (route) => route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: STUB }));
  if (routes) await routes(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errs = [];
  page.on('pageerror', (e) => errs.push('exception: ' + String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 240)); });
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`HTTP ${r.status()} ${r.url()}`); });
  await page.goto(url);
  await page.waitForFunction(() => '__scene' in window && !!window.__sections, null, { timeout: 10000 });
  return { ctx, page, errs };
}
let checks = 0;
const checker = () => { const fail = []; return { fail, ok(cond, msg) { checks++; if (!cond) fail.push(msg); } }; };
const quiet = (s) => s.loops + s.gl + s.listeners + s.canvases + s.observers + s.scopes === 0 && !s.running;

/* ---------- ways in and out ---------- */
async function ways(browser, size) {
  const { fail, ok } = checker();
  const { ctx, page, errs } = await open(browser, size);
  const calls = () => page.evaluate(() => window.__stub.calls.slice());
  const picked = () => page.evaluate(() => ({ detail: document.querySelector('[data-detail]')?.dataset.detail || null, current: document.querySelector('#list [aria-current]')?.dataset.part || null, scene: window.__scene.selected() }));
  const atBody = async (how) => {
    await waitBody(page).catch(() => ok(false, `${how}: the section did not close`));
    const p = await picked();
    ok(await hash(page) === '' && !p.detail && !p.current && p.scene === null, `${how}: not back at the body with nothing picked (${await hash(page)} ${JSON.stringify(p)})`);
    ok(await page.evaluate(() => !document.getElementById('app').inert), `${how}: the body screen is still switched off`);
    ok(await seen(page, '#list [data-part="brain"]'), `${how}: the list of parts is not showing`);
  };
  try {
    const M = MULTI, d0 = M.demos[0];
    // the jump: a dot on the phone, a line of the list on the laptop
    const jump = (i) => page.click(`#section ${size.phone || M.demos.length < 3 ? '.sec-dot' : '.sec-item'}[data-i="${i}"]`);
    const stage0 = await boxOf(page, '.stage');
    const len0 = await page.evaluate(() => history.length);

    // from the list: the camera goes to the organ first, then the section comes in
    const n0 = (await calls()).length;
    await page.click(`#list [data-part="${M.id}"]`);
    const early = await page.evaluate(() => ({ in: !!document.querySelector('#section.in'), hash: location.hash }));
    ok(!early.in, 'list pick: the section came in at once, before the camera could reach the organ');
    ok(early.hash === '#/' + M.id, 'list pick: the address is not #/' + M.id + ' (' + early.hash + ')');
    ok(JSON.stringify((await calls()).slice(n0)) === JSON.stringify([M.id]), 'list pick: scene.select was not called once with the part: ' + JSON.stringify((await calls()).slice(n0)));
    await page.waitForSelector('#section.in', { timeout: 15000 });
    await waitDemo(page, M.id, d0.id);
    await settle(page);
    ok(await page.evaluate(() => !document.querySelector('[data-detail]')), 'list pick: the text panel opened as well');
    ok(await page.evaluate(() => document.getElementById('app').inert), 'list pick: the body screen behind the section can still be used');
    ok(norm(await page.textContent('#section .sec-part')) === M.name, 'section: the part name is not at the top');
    ok(norm(await page.textContent('#section .sec-title')) === norm(d0.title), 'section: the title is not the first change line');
    ok(await page.evaluate(() => { const r = document.querySelector('[data-sec="back"]').getBoundingClientRect(); return r.left < 20 && r.top < 20 && r.width >= 44 && r.height >= 44; }), 'section: the back arrow is not a 44px button at the top left');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perfect-human:v1') || '{}').picked == null), 'section: a part with a section was remembered as the text pick');
    const dots = await page.$$eval('#section .sec-dot', (l) => l.length), items = await page.$$eval('#section .sec-item', (l) => l.map((x) => x.textContent));
    ok(dots === M.demos.length && JSON.stringify(items.map(norm)) === JSON.stringify(M.demos.map((d) => norm(d.title))), 'section: the jump (dots, list) does not name every change');
    if (M.demos.length > 1) {
      if (size.phone) ok(await seen(page, '#section .sec-dot') && await seen(page, '[data-sec="next"]') && !(await seen(page, '#section .sec-item')), 'phone: dots and next are not showing (or the laptop list is)');
      else ok(await seen(page, M.demos.length < 3 ? '#section .sec-dot' : '#section .sec-item') && await seen(page, '[data-sec="next"]'), 'laptop: the list of changes at the left is not showing');
      ok(await page.evaluate(() => document.querySelector('[data-sec="prev"]').disabled && !document.querySelector('[data-sec="next"]').disabled), 'section: previous should be off on the first change');

      // next / jump: one change per screen, and the browser's history does not grow
      const wrap0 = await boxOf(page, '.sec-stage-wrap'), len1 = await page.evaluate(() => history.length);
      // the old picture stays a moment and melts into the new one, then its copy is gone
      const melt = await page.evaluate(() => { document.querySelector('[data-sec="next"]').click(); const g = document.querySelector('#section .sec-ghost'); if (!g) return null; const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let n = 0; for (let i = 0; i < d.length; i += 4000) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; });
      ok(melt !== null, 'next: the old picture is dropped at once instead of melting into the new one');
      ok(melt === null || melt > 5, 'next: the melting copy of the old picture is blank');
      if (process.env.SHOTS) { await page.waitForTimeout(160); await page.screenshot({ path: path.join(SHOTS, 'frame-melt-' + size.name + '.png') }); }
      await waitDemo(page, M.id, M.demos[1].id);
      await page.waitForFunction(() => !document.querySelector('#section .sec-ghost'), null, { timeout: 3000 }).catch(() => ok(false, 'next: the copy of the old picture is never removed'));
      ok(await hash(page) === `#/${M.id}/${M.demos[1].id}`, 'next: the address does not name the change: ' + await hash(page));
      ok(norm(await page.textContent('#section .sec-title')) === norm(M.demos[1].title), 'next: the title did not change');
      if (d0.sides && M.demos[1].sides) ok(await boxOf(page, '.sec-stage-wrap') === wrap0, 'next: the visual changed size or place');
      const last = M.demos.length - 1;
      await jump(last);
      await waitDemo(page, M.id, M.demos[last].id);
      ok(await page.evaluate(() => document.querySelector('[data-sec="next"]').disabled), 'jump: next should be off on the last change');
      await page.keyboard.press('ArrowLeft');
      await waitDemo(page, M.id, M.demos[last - 1].id).catch(() => ok(false, 'keyboard: the left arrow did not go to the previous change'));
      ok(await page.evaluate(() => history.length) === len1, 'moving between changes added to the browser history (Back must leave in one step)');
      ok((await state(page)).scopes === 1, 'moving between changes left an old visual running: ' + JSON.stringify(await state(page)));
    }
    // the "?" explains how to use a visual without moving anything
    const hi = M.demos.findIndex((d) => d.help);
    if (hi >= 0) {
      await jump(hi);
      await waitDemo(page, M.id, M.demos[hi].id);
      const wrap1 = await boxOf(page, '.sec-stage-wrap');
      ok(!(await seen(page, '#section .sec-tip')), 'help: the how-to text shows before "?" is pressed');
      await page.click('[data-sec="help"]');
      ok(await seen(page, '#section .sec-tip') && norm(await page.textContent('#section .sec-tip')) === norm(M.demos[hi].help), 'help: "?" did not show the how-to text');
      ok(await boxOf(page, '.sec-stage-wrap') === wrap1, 'help: the visual moved when "?" opened');
      await page.keyboard.press('Escape');
      ok(!(await seen(page, '#section .sec-tip')) && (await state(page)).open, 'help: Escape should close the how-to text and stay in the section');
    }

    // the back arrow: one step, back at the body as it was
    await page.click('[data-sec="back"]');
    await atBody('back arrow');
    ok(await boxOf(page, '.stage') === stage0, 'back arrow: the 3D area is not where it was');
    ok(await page.evaluate(() => document.activeElement?.dataset?.part) === M.id, 'back arrow: focus did not return to the name you were on');
    ok(quiet(await state(page)), 'back arrow: something is still running: ' + JSON.stringify(await state(page)));
    ok(await page.evaluate(() => history.length) === len0 + 1, 'the visit added more than one step to the browser history');

    // a tap on the organ in 3D; the browser's own Back and Forward
    await page.evaluate((id) => window.__stub.tap(id), M.id);
    await page.waitForSelector('#section.in', { timeout: 15000 });
    await waitDemo(page, M.id, d0.id);
    await page.goBack();
    await atBody("browser's Back");
    await page.goForward();
    await waitDemo(page, M.id, d0.id).catch(() => ok(false, "browser's Forward did not open the section again"));
    ok((await picked()).scene === M.id, "browser's Forward: the body behind does not show the part");
    await page.keyboard.press('Escape');
    await atBody('Escape');

    // two quick presses of the back arrow leave the section, not the site
    await page.click(`#list [data-part="${M.id}"]`);
    await page.waitForSelector('#section.in', { timeout: 15000 });
    await page.evaluate(() => { const b = document.querySelector('[data-sec="back"]'); b.click(); b.click(); });
    await atBody('double back');
    ok((await page.evaluate(() => location.href)).startsWith(base), 'double back: left the site');

    // a second pick while the first section is on its way in wins, and one Back still leaves
    if (OTHER) {
      await page.evaluate(([a, b]) => { window.__stub.tap(a); window.__stub.tap(b); }, [M.id, OTHER.id]);
      await waitDemo(page, OTHER.id, OTHER.demos[0].id).catch(() => ok(false, 'two quick picks: did not end in the second part'));
      await page.goBack();
      await atBody('two quick picks, then Back');
    }

    // a part without a section keeps the text panel; from there a section still opens and Back returns to the body
    if (PLAIN) {
      await page.click(`#list [data-part="${PLAIN.id}"]`);
      await page.waitForSelector(`[data-detail="${PLAIN.id}"]`, { timeout: 3000 });
      ok(await hash(page) === '' && !(await state(page)).open && await page.evaluate(() => !document.querySelector('#section.in')), 'a part without a section opened a section');
      ok(norm(await page.textContent('#panel h2')) === PLAIN.name, 'a part without a section: the text panel does not name it');
      await page.evaluate((id) => window.__stub.tap(id), M.id);
      await waitDemo(page, M.id, d0.id);
      await page.goBack();
      await atBody('text panel, then a section, then Back');
      await page.evaluate((h) => { location.hash = h; }, '#/' + PLAIN.id);
      await page.waitForTimeout(200);
      ok(!(await state(page)).open, 'a link to a part without a section opened a section');
    }
    ok(errs.length === 0, 'errors: ' + errs.join(' | '));
  } catch (e) { fail.push(stop(e)); }
  await ctx.close();
  return fail;
}

/* ---------- links, reload, and a section that cannot load ---------- */
async function links(browser, size) {
  const { fail, ok } = checker();
  const M = MULTI, d = M.demos[Math.min(2, M.demos.length - 1)];
  try {
    // straight to one change
    let { ctx, page, errs } = await open(browser, size, { url: `${base}#/${M.id}/${d.id}` });
    await waitDemo(page, M.id, d.id);
    ok(norm(await page.textContent('#section .sec-title')) === norm(d.title), 'link: did not open the change the address names');
    ok(await page.evaluate(() => window.__scene.selected()) === M.id, 'link: the body behind does not show the part');
    ok((await scrollOf(page)).down <= 0, 'link: the page scrolls');
    await page.reload();
    await page.waitForFunction(() => '__scene' in window && !!window.__sections, null, { timeout: 10000 });
    await waitDemo(page, M.id, d.id).catch(() => ok(false, 'reload: did not stay on the same change'));
    await page.click('[data-sec="back"]');           // no earlier page of ours: the arrow still goes to the body
    await waitBody(page).catch(() => ok(false, 'link, then back arrow: the section did not close'));
    ok(await hash(page) === '' && (await page.evaluate(() => location.href)).startsWith(base) && await seen(page, '#list [data-part="brain"]'), 'link, then back arrow: not at the body');
    ok(await page.evaluate(() => window.__scene.selected()) === null, 'link, then back arrow: a part is still picked');
    ok(errs.length === 0, 'link: errors: ' + errs.join(' | '));
    await ctx.close();

    // an address that names nothing real
    ({ ctx, page, errs } = await open(browser, size, { url: `${base}#/tail` }));
    await page.waitForTimeout(300);
    ok(!(await state(page)).open && await seen(page, '#list [data-part="brain"]'), 'unknown link: the body is not showing');
    await page.evaluate((h) => { location.hash = h; }, `#/${M.id}/no-such-change`);
    await waitDemo(page, M.id, M.demos[0].id).catch(() => ok(false, 'unknown change in a link: did not open the first change'));
    ok(errs.length === 0, 'unknown link: errors: ' + errs.join(' | '));
    await ctx.close();

    // the section's file cannot be fetched: that part falls back to the text panel, and the site still works
    ({ ctx, page, errs } = await open(browser, size, { routes: (c) => c.route(`**/sections/${M.file}*`, (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' })) }));
    await page.click(`#list [data-part="${M.id}"]`);
    await page.waitForSelector(`[data-detail="${M.id}"]`, { timeout: 6000 }).catch(() => ok(false, 'broken section: the text panel did not take over'));
    ok(await hash(page) === '' && !(await state(page)).open && await page.evaluate(() => { const e = document.querySelector('#section'); return !e || e.hidden; }), 'broken section: the empty section is still showing');
    ok(await page.evaluate(() => !document.getElementById('app').inert), 'broken section: the body screen is switched off');
    const real = errs.filter((x) => !/Failed to load resource|404|section failed to load|sections\//.test(x));
    ok(real.length === 0, 'broken section: errors: ' + real.join(' | '));
    await ctx.close();
  } catch (e) { fail.push(stop(e)); }
  return fail;
}

/* ---------- every demo, moving ---------- */
async function demos(browser, size) {
  const { fail, ok } = checker();
  const { ctx, page, errs } = await open(browser, size);
  try {
    const idle0 = await rafIn(page, 400), base0 = await probe(page);
    for (const b of BUILT) {
      const P = part(b.id);
      for (const d of b.demos) {
        const at = `${b.id}/${d.id}`, n0 = errs.length;
        try {
          await page.evaluate((h) => { location.hash = h; }, '#/' + at);
          await waitDemo(page, b.id, d.id);
          await page.waitForTimeout(350);   // the fade-in of a new picture
          let s = await state(page);
          const pr = await probe(page);
          ok(s.scopes === 1, `${at}: ${s.scopes} visuals are mounted (want 1)`);
          ok(pr.gl === s.gl && pr.gl <= 2, `${at}: ${pr.gl} WebGL contexts alive, the kit knows of ${s.gl} (use ctx.shader / ctx.three; 2 at most)`);
          const sc = await scrollOf(page);
          ok(sc.down <= 0 && sc.side <= 0, `${at}: the page scrolls (down ${sc.down}, sideways ${sc.side})`);
          // the frame: everything on screen, nothing cut off
          const lay = await page.evaluate(() => {
            const q = (x) => document.querySelector('#section ' + x), r = (e) => e.getBoundingClientRect();
            const stage = r(q('.sec-stage')), ctl = q('.sec-controls'), cr = r(ctl), cap = q('.sec-cap'), from = q('.sec-from'), title = q('.sec-title');
            const shown = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
            const rows = ['.sec-top', '.sec-title', '.sec-switch', '.sec-controls', '.sec-caption', '.sec-nav'].map((x) => (shown(q(x)) ? r(q(x)).height : 0));
            return {
              stage: [stage.width, stage.height], vw: innerWidth, vh: innerHeight, rows,
              canvases: [...document.querySelectorAll('#section .sec-stage canvas')].map((c) => { const k = r(c); return Math.abs(k.width - stage.width) < 1.5 && Math.abs(k.height - stage.height) < 1.5 && c.width > 1 && c.height > 1; }),
              spill: [...ctl.querySelectorAll('*')].filter((e) => { if (!e.getClientRects().length) return false; const k = r(e); return k.left < cr.left - 1 || k.right > cr.right + 1 || k.top < cr.top - 1 || k.bottom > cr.bottom + 1; }).length,
              small: [...ctl.querySelectorAll('button, input')].filter((e) => { if (!e.getClientRects().length) return false; const k = r(e), a = getComputedStyle(e, '::after'); const grow = a.content !== 'none' && a.position === 'absolute' ? -2 * parseFloat(a.top) || 0 : 0; return k.height + grow < 43.5; }).length,
              titleCut: title.scrollHeight > title.clientHeight + 1 || title.scrollWidth > title.clientWidth + 1,
              capCut: cap.scrollHeight > cap.clientHeight + 1 || from.scrollWidth > from.clientWidth + 1,
              list: shown(q('.sec-list')),
              text: q('.sec-title').parentElement.innerText, kicker: !q('.sec-kicker').hidden, helpBtn: !q('.sec-help').hidden,
              switchOn: shown(q('.sec-switch .k-seg')), halves: shown(q('.sec-halves')), halfNames: [...document.querySelectorAll('#section .sec-half b')].map((x) => x.textContent),
            };
          });
          if (!size.phone && b.demos.length < 3) ok(!lay.list && lay.stage[0] > lay.vw * 0.9, `${at}: a part with one or two changes gives up width to an almost empty list`);
          ok(lay.canvases.length >= 1 && lay.canvases.every(Boolean), `${at}: no canvas, or a canvas does not fill the stage`);
          if (size.phone) ok(lay.stage[1] >= 0.5 * lay.vh && Math.abs(lay.stage[0] - lay.vw) < 0.5, `${at}: the visual is not the biggest thing on the phone (${lay.stage.join('x')} of ${lay.vw}x${lay.vh})`);
          else ok(lay.stage[0] * lay.stage[1] >= 0.5 * lay.vw * lay.vh, `${at}: the visual takes under half the laptop screen (${lay.stage.join('x')})`);
          ok(lay.stage[1] > Math.max(...lay.rows), `${at}: a row of chrome is taller than the visual`);
          ok(lay.spill === 0, `${at}: ${lay.spill} control(s) stick out of the control area`);
          ok(lay.small === 0, `${at}: ${lay.small} control(s) under 44px tall`);
          ok(!lay.titleCut, `${at}: the title is cut off`);
          ok(!lay.capCut, `${at}: the caption or the "Borrowed from" line is cut off`);
          const text = norm(lay.text);
          ok(text.includes(norm(d.title)), `${at}: the title is not on screen`);
          ok(lay.kicker === P.tradeoffs.includes(d.title), `${at}: the "Trade-off" tag is wrong`);
          ok(lay.helpBtn === !!d.help, `${at}: the "?" button does not match the demo's help`);
          for (const a of d.borrowed) ok(text.includes(a), `${at}: borrowed animal "${a}" is not on screen`);
          const caps = typeof d.caption === 'string' ? [d.caption] : d.caption ? (s.split ? Object.values(d.caption) : [d.caption[d.sides ? s.side : 'perfect']]) : [];
          for (const c of caps.filter(Boolean)) ok(text.includes(norm(c)), `${at}: caption "${c.slice(0, 40)}" is not on screen`);
          ok(s.split === (d.sides && d.split && !size.phone && lay.stage[0] >= 760 && lay.stage[0] / lay.stage[1] >= 1.5), `${at}: both-sides view is ${s.split ? 'on' : 'off'} at ${lay.stage.join('x')}`);
          if (s.split) ok(lay.halves && lay.halfNames.join('|') === 'Original|Perfect' && !lay.switchOn, `${at}: both sides showing without their two names (or with the switch)`);
          else ok(lay.switchOn === d.sides, `${at}: the Original | Perfect switch is ${lay.switchOn ? 'showing' : 'missing'}`);

          // the switch: the other side arrives, and nothing moves
          if (d.sides && !s.split) {
            const before = await Promise.all(['.sec-stage-wrap', '.sec-controls', '.sec-caption', '.sec-nav', '.sec-switch'].map((x) => boxOf(page, '#section ' + x)));
            const to = s.side === 'perfect' ? 0 : 1;
            await page.click(`#section .sec-switch .k-seg-btn[data-i="${to}"]`);
            await waitMix(page, to).catch(() => ok(false, `${at}: the switch did not finish changing sides`));
            const after = await Promise.all(['.sec-stage-wrap', '.sec-controls', '.sec-caption', '.sec-nav', '.sec-switch'].map((x) => boxOf(page, '#section ' + x)));
            ok(JSON.stringify(before) === JSON.stringify(after), `${at}: something moved or changed size when the switch was tapped`);
            ok((await state(page)).side === (to ? 'perfect' : 'original'), `${at}: the switch did not change the side`);
            await page.waitForTimeout(120);
            ok((await state(page)).loops === s.loops, `${at}: the switch left an extra loop running`);
          }

          // a tab in the background draws nothing; it carries on when it is back
          const moving = await rafIn(page, 300);
          await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
          await page.waitForTimeout(60);
          const hiddenRaf = await rafIn(page, 300);
          await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
          ok(hiddenRaf === 0, `${at}: still drawing while the tab is hidden (${hiddenRaf} frames in 0.3 s)`);
          if (moving > 3) ok(await rafIn(page, 300) > 0, `${at}: did not start again when the tab came back`);

          // a resize (a turned phone, a narrower window), there and back
          const vp = page.viewportSize();
          s = await state(page);
          await page.setViewportSize(size.other);
          await page.waitForTimeout(350);
          await waitDemo(page, b.id, d.id).catch(() => ok(false, `${at}: not ready after a resize`));
          const fit = await page.evaluate(() => { const st = document.querySelector('#section .sec-stage').getBoundingClientRect(); return [...document.querySelectorAll('#section .sec-stage canvas')].every((c) => { const k = c.getBoundingClientRect(); return Math.abs(k.width - st.width) < 1.5 && Math.abs(k.height - st.height) < 1.5 && Math.abs(c.width / c.height - st.width / st.height) < 0.02; }); });
          ok(fit, `${at}: a canvas did not follow the stage on resize (stretched or the wrong size)`);
          const sc2 = await scrollOf(page);
          ok(sc2.down <= 0 && sc2.side <= 0, `${at}: the page scrolls at ${size.other.width}x${size.other.height}`);
          await page.setViewportSize(vp);
          await page.waitForTimeout(350);
          await waitDemo(page, b.id, d.id).catch(() => ok(false, `${at}: not ready after resizing back`));
          const s2 = await state(page), pr2 = await probe(page);
          ok(s2.scopes === 1 && s2.gl === s.gl && s2.canvases === s.canvases && s2.listeners === s.listeners && s2.loops === s.loops && pr2.gl === s2.gl, `${at}: a resize left something behind: ${JSON.stringify({ before: s, after: s2, glAlive: pr2.gl })}`);
          ok(s2.split === s.split, `${at}: both-sides view did not come back after the resize`);
        } catch (e) { fail.push(`${at}: ${stop(e)}`); }
        const mine = errs.slice(n0);
        ok(mine.length === 0, `${at}: errors: ${mine.join(' | ')}`);
      }
    }
    // leaving: nothing is left behind, by the kit's count and by the browser's
    await page.click('[data-sec="back"]');
    await waitBody(page).catch(() => ok(false, 'leaving: the section did not close'));
    await page.waitForTimeout(150);
    const idle = await rafIn(page, 500), end = await probe(page), s = await state(page);
    ok(quiet(s), 'after leaving, the kit still counts: ' + JSON.stringify(s));
    ok(idle <= idle0, `after leaving, ${idle} animation frames were asked for in 0.5 s (a loop outside ctx.loop is still running)`);
    ok(end.gl === 0, `after leaving, ${end.gl} WebGL context(s) are still alive`);
    ok(end.timers <= base0.timers, `after leaving, ${end.timers - base0.timers} timer(s) are still set`);
    ok(end.listeners <= base0.listeners, `after leaving, ${end.listeners - base0.listeners} listener(s) are still on the window or document (use ctx.on)`);
  } catch (e) { fail.push(stop(e)); }
  await ctx.close();
  return fail;
}

/* ---------- every story: plays, pauses, seeks, keeps its time when the side is flipped ---------- */
async function stories(browser, size) {
  const { fail, ok } = checker();
  const { ctx, page, errs } = await open(browser, size);
  const story = async () => (await state(page)).story;
  try {
    for (const b of BUILT) for (const d of b.demos) {
      const at = `${b.id}/${d.id}`, n0 = errs.length;
      try {
        await page.evaluate((h) => { location.hash = h; }, '#/' + at);
        await waitDemo(page, b.id, d.id);
        const s0 = await story();
        if (!s0) continue;                                   // an older screen without ctx.story
        await page.waitForFunction((t) => window.__sections.state().story.t > t + 0.25, s0.t, { timeout: 30000 }).catch(() => ok(false, `${at}: the story does not play by itself`));
        ok(s0.labels.length >= 3 && s0.labels.length <= 4 && s0.total >= 7.5 && s0.total <= 16.5, `${at}: a story is 3 or 4 beats and 8 to 16 seconds (${s0.labels.length}, ${s0.total})`);
        for (const l of s0.labels) ok(d.labels.includes(l) && l.trim().split(/\s+/).length <= 3, `${at}: beat name "${l}" is not in labels, or over 3 words`);
        if (size.phone) ok(await page.evaluate(() => [...document.querySelectorAll('#section .k-beat-name')].every((e) => !e.getClientRects().length || e.scrollWidth <= e.clientWidth + 1)), `${at}: a beat name is cut off on the phone`);
        // pause: t is frozen, nothing on the page moves (measured once the section has finished coming in)
        await settle(page);
        const rows = ['.sec-stage-wrap', '.k-story', '.sec-caption', '.sec-nav'], before = await Promise.all(rows.map((x) => boxOf(page, '#section ' + x)));
        await page.click('#section .k-play');
        const p0 = await story();
        await page.waitForTimeout(350);
        const p1 = await story();
        ok(!p1.playing && p1.t === p0.t, `${at}: pause does not freeze the story (${p0.t} -> ${p1.t})`);
        // a tapped beat: the story is there, and stays there while paused
        const last = s0.labels.length - 1;
        for (let i = last; i >= 0; i--) {
          await page.evaluate((k) => document.querySelectorAll('#section .k-beat')[k].click(), i);
          const s = await story();
          ok(s.beat === i && Math.abs(s.t - s.starts[i]) < 0.02, `${at}: tapping beat ${i + 1} went to beat ${s.beat + 1}, t ${s.t}`);
        }
        // flipping the side keeps the moment
        if (d.sides && !(await state(page)).split) {
          await page.evaluate((t) => window.__sections.story().go(t), s0.starts[1] + 0.4);
          const f0 = await story(), to = (await state(page)).side === 'perfect' ? 0 : 1;
          await page.click(`#section .sec-switch .k-seg-btn[data-i="${to}"]`);
          await waitMix(page, to).catch(() => ok(false, `${at}: the switch did not finish`));
          ok((await story()).t === f0.t, `${at}: flipping the side moved the story (${f0.t} -> ${(await story()).t})`);
        }
        await page.click('#section .k-play');
        const r0 = await story();
        await page.waitForFunction((t) => window.__sections.state().story.t > t + 0.1, r0.t, { timeout: 8000 }).catch(() => ok(false, `${at}: play did not go on`));
        const after = await Promise.all(rows.map((x) => boxOf(page, '#section ' + x)));
        ok(JSON.stringify(before) === JSON.stringify(after), `${at}: something moved when the story's controls were tapped`);
        // frame rate (printed, not judged: a headless browser draws WebGL in software)
        if (process.env.FPS) { await page.evaluate(() => window.__sections.story().go(0)); const n = await rafIn(page, 2000); console.log(`   fps ${at} ${size.name}: ${(n / 2).toFixed(0)}`); }
      } catch (e) { fail.push(`${at}: ${stop(e)}`); }
      const mine = errs.slice(n0);
      ok(mine.length === 0, `${at}: errors: ${mine.join(' | ')}`);
    }
  } catch (e) { fail.push(stop(e)); }
  await ctx.close();
  return fail;
}

// One picture of a whole story: a row per side (or per both sides), a column per moment.
async function strip(page, b, d, size, clip, s) {
  const st = s.story, dur = (i) => (st.starts[i + 1] ?? st.total) - st.starts[i];
  const times = [0.02, ...st.starts.map((t, i) => t + dur(i) / 2), st.total];
  const rows = s.split || !d.sides ? [null] : [0, 1], shots = [];
  for (const side of rows) {
    if (side !== null) { await page.click(`#section .sec-switch .k-seg-btn[data-i="${side}"]`); await waitMix(page, side); }
    for (const t of times) {
      await page.evaluate((x) => window.__sections.story().go(x), t);
      await frames(page, 4);
      shots.push((await page.screenshot({ clip, scale: 'css', type: 'jpeg', quality: 88 })).toString('base64'));
    }
  }
  if (rows.length > 1) { await page.click('#section .sec-switch .k-seg-btn[data-i="0"]'); await waitMix(page, 0); }
  await page.evaluate((x) => window.__sections.story().go(x), st.still);
  const cols = size.phone ? times.length : 2, w = size.phone ? 260 : 760;
  const p2 = await page.context().newPage();
  await p2.setViewportSize({ width: cols * (w + 4), height: 400 });
  await p2.setContent(`<body style="margin:0;background:#444;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px">${shots.map((x) => `<img style="width:100%;display:block" src="data:image/jpeg;base64,${x}">`).join('')}</body>`);
  await p2.waitForTimeout(150);
  await writeFile(path.join(SHOTS, `${b.id}-${d.id}-${size.name}-strip.png`), await p2.screenshot({ fullPage: true, scale: 'css' }));
  await p2.close();
}

/* ---------- every demo, still ("reduce motion" on): the two sides are different pictures ---------- */
async function stills(browser, size) {
  const { fail, ok } = checker();
  const { ctx, page, errs } = await open(browser, size, { reduced: true });
  const HIDE = '#section .sec-halves, #section .k-legend, #section .k-tag, #section .sec-tip { visibility: hidden !important; }';
  try {
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
    for (const b of BUILT) {
      for (const d of b.demos) {
        const at = `${b.id}/${d.id}`, n0 = errs.length;
        try {
          await page.evaluate((h) => { location.hash = h; }, '#/' + at);
          await waitDemo(page, b.id, d.id);
          await page.waitForTimeout(120);
          // a still is drawn twice, and on a busy machine the second draw comes late; one that never rests still fails below
          await page.waitForFunction(() => !window.__sections.state().running, null, { timeout: 3000 }).catch(() => {});
          const s = await state(page);
          const moving = await rafIn(page, 400);
          ok(moving === 0, `${at}: still animating with "reduce motion" on (${moving} frames in 0.4 s)`);
          const clip = await page.evaluate(() => { const r = document.querySelector('#section .sec-stage').getBoundingClientRect(); return { x: Math.ceil(r.left), y: Math.ceil(r.top), width: Math.floor(r.width) - 1, height: Math.floor(r.height) - 1 }; });
          if (s.story) ok(Math.abs(s.story.t - s.story.still) < 1e-3 && !s.story.playing, `${at}: with "reduce motion" the story does not rest at its still moment`);
          if (SHOTS && s.story) await strip(page, b, d, size, clip, s);
          const shot = async (name) => {
            if (SHOTS) await writeFile(path.join(SHOTS, `${b.id}-${d.id}-${size.name}-${name}.png`), await page.screenshot());
            return bare();
          };
          // Compare the pictures, not the labels over them. The labels are hidden, and where they sit is also
          // blanked in the pixels: WebKit sometimes takes the screenshot before the hiding is painted (measured:
          // the same still, shot twice, differed by exactly its legend), and a legend then counted as a change.
          const bare = async () => {
            const boxes = await page.evaluate(([x0, y0, sel]) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return [Math.floor(r.left - x0) - 1, Math.floor(r.top - y0) - 1, Math.ceil(r.right - x0) + 1, Math.ceil(r.bottom - y0) + 1]; }), [clip.x, clip.y, HIDE.split('{')[0]]);
            const style = await page.addStyleTag({ content: HIDE });
            const img = png(await page.screenshot({ clip, scale: 'css' }));
            await style.evaluate((e) => e.remove());
            for (const [l, t, r, b] of boxes) {
              if ((r - l) * (b - t) > img.w * img.h / 4) continue;      // a label, not a layer over the whole stage
              for (let y = Math.max(0, t); y < Math.min(img.h, b); y++) img.px.fill(0, (y * img.w + Math.max(0, l)) * img.bpp, (y * img.w + Math.max(0, Math.min(img.w, r))) * img.bpp);
            }
            return img;
          };
          if (s.split) {
            const A = await shot('split'), half = Math.floor(A.w / 2);
            ok(painted(A) >= PAINTED_MIN, `${at}: the stage is blank`);
            const diff = differ(A, 0, A, A.w - half, half, A.h);
            ok(diff >= DIFFER_MIN, `${at}: Original and Perfect look the same side by side (${(diff * 100).toFixed(2)}% of pixels differ)`);
          } else if (d.sides) {
            if (s.side !== 'original') { await page.click('#section .sec-switch .k-seg-btn[data-i="0"]'); await waitMix(page, 0); }
            await frames(page);
            const A = await shot('o');
            await page.click('#section .sec-switch .k-seg-btn[data-i="1"]');
            await waitMix(page, 1);
            await frames(page);
            const B = await shot('p');
            ok(painted(A) >= PAINTED_MIN && painted(B) >= PAINTED_MIN, `${at}: a side is blank`);
            const diff = differ(A, 0, B, 0, A.w, A.h);
            ok(diff >= DIFFER_MIN, `${at}: Original and Perfect look the same (${(diff * 100).toFixed(2)}% of pixels differ)`);
            await page.click('#section .sec-switch .k-seg-btn[data-i="0"]');
            await waitMix(page, 0);
            await frames(page);
            // with the labels hidden, as in the first picture: a legend over a bright picture is no change of the picture
            const back = differ(A, 0, await bare(), 0, A.w, A.h);
            ok(back < DIFFER_MIN / 4, `${at}: switching to Perfect and back does not return to the same Original picture (${(back * 100).toFixed(2)}% differ)`);
          } else {
            ok(painted(await shot('o')) >= PAINTED_MIN, `${at}: the stage is blank`);
          }
        } catch (e) { fail.push(`${at}: ${stop(e)}`); }
        const mine = errs.slice(n0);
        ok(mine.length === 0, `${at}: errors: ${mine.join(' | ')}`);
      }
    }
  } catch (e) { fail.push(stop(e)); }
  await ctx.close();
  return fail;
}

/* ---------- run ---------- */
let bad = 0;
const report = async (label, run) => {
  const fail = await run.catch((e) => [stop(e)]);
  bad += fail.length;
  console.log(label.padEnd(30), fail.length ? 'FAIL\n   - ' + fail.join('\n   - ') : 'ok');
};
console.log(`sections: ${BUILT.map((b) => `${b.id} (${b.demos.length})`).join(', ')}${PLAIN ? '' : '   [every part has a section: the text-panel check is skipped]'}`);
try {
  for (const engine of ['webkit', 'chromium']) {
    if (onlyEngine && onlyEngine !== engine) continue;
    const size = SIZES[engine];
    const browser = await pw[engine].launch({ headless: true, ...gpu(engine) });
    try {
      if (GROUPS.includes('ways')) await report(`${engine} ${size.name} ways in/out`, ways(browser, size));
      if (GROUPS.includes('links')) await report(`${engine} ${size.name} links`, links(browser, size));
      if (GROUPS.includes('demos')) await report(`${engine} ${size.name} demos`, demos(browser, size));
      if (GROUPS.includes('stories')) await report(`${engine} ${size.name} stories`, stories(browser, size));
      if (GROUPS.includes('stills')) await report(`${engine} ${size.name} stills`, stills(browser, size));
    } finally { await browser.close(); }
  }
} finally { server.close(); }
console.log(bad ? `${bad} failed (of ${checks} checks)` : `all ok (${checks} checks)`);
process.exit(bad ? 1 : 0);
