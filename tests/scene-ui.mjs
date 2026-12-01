// Headless check of js/scene.js through dev/scene-test.html, and of the real page around it.
// Never opens a window.
//
//   node tests/scene-ui.mjs [--engine webkit|chrome] [--shots <dir>] [--only <text>] [--mutate <name>] [--root <dir>]
//
// Serves this repo with a tiny static server, opens the dev page in headless WebKit (Safari's
// engine; Playwright from ~/.claude/tools) and checks, at a phone-sized 3D container (393x300)
// and a laptop one (900x800):
//   - PART_IDS is exactly the 13 ids of docs/v1-plan.md, in order
//   - the model has loaded (scene.ready is true) and is within the triangle budget
//   - the whole figure fits inside the container (also at a tall-narrow and a very wide shape)
//   - for every id, a real click at screenPos(id) fires onSelect with exactly that id
//     (only `spine` may need select('spine') first: from the front it hides behind the gut and lungs)
//   - a tap on empty space changes nothing, and a drag turns the figure but never selects
//   - select(id) changes selected() and never fires onSelect; the camera eases instead of jumping
//   - the picked part lights up, the rest dims, and what stands in front of it turns see-through
//   - a touch tap selects (phone context); resizing the container keeps the figure in view
//   - without WebGL: ok is false, nothing throws; dispose() removes the canvas
//   - when the model files cannot be loaded: ready is false, ok turns false, nothing throws
//   - no console errors or uncaught exceptions anywhere
// and on the real page (index.html):
//   - the list is there and the 3D area shows its loading ring while the model is still coming
//   - once loaded: ring gone, no "not available" note, a tap in 3D opens that part's text
//   - model files missing: the "3D view isn't available" note shows and the list still works
// If headless WebKit has no WebGL on this machine the same checks run in Chrome, and the output says so.
// Exits 1 when any check fails.
//
// --mutate <name> serves a deliberately broken copy (see MUTATIONS); the run must then FAIL. That is
// how each newer check was seen to fail before it was trusted. --root <dir> runs against another
// checkout (for example the one before the real model).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const ROOT = path.resolve(argOf('root') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const shotsDir = argOf('shots');
let engine = argOf('engine') || 'webkit';
const TRIANGLE_BUDGET = 350000;      // the brief's "about 350k triangles on screen"

// Broken copies, by name: [file, text to find, replacement].
const MUTATIONS = {
  'no-fallback': ['/js/scene.js', 'failed = true;', ''],                                   // a failed model load no longer turns ok false
  'skin-wins': ['/js/scene.js', "(id === 'skin' ? 0 : id === 'limbs' ? 1 : 2)", "(id === 'skin' ? 2 : id === 'limbs' ? 1 : 0)"],   // the skin shell swallows every tap
  'no-see-through': ['/js/scene.js', 'const fadeT = through && through[name] !== undefined ? 1 : 0;', 'const fadeT = 0;'],          // nothing moves out of the way
  'no-highlight': ['/js/scene.js', 'const selT = name === selectedId ? 1 : 0;', 'const selT = 0;'],                                  // the picked part does not light up
  'no-small-targets': ['/js/scene.js', "pickable('eyes', sphereLo", "void ('eyes', sphereLo"],                                       // the eyes lose their generous tap target
  'tap-dead': ['/js/app.js', 'if (sections) sections.sync(id);', ''],                                                               // a pick never opens its section
  'no-loading-ring': ['/js/app.js', "if (el.load) el.load.hidden = state.scene !== 'loading';", ''],                                 // the page shows nothing while loading
  'no-wait': ['/js/app.js', 'loaded = await Promise.resolve(scene.ready).catch(() => false);', ''],                                 // the page does not wait for the model
};
const mutate = argOf('mutate');
if (mutate && !MUTATIONS[mutate]) { console.error('unknown --mutate, use one of: ' + Object.keys(MUTATIONS).join(', ')); process.exit(2); }

// The contract: the ids in the plan's table, in the table's order.
const PLAN_IDS = [...readFileSync(path.join(ROOT, 'docs/v1-plan.md'), 'utf8')
  .split('## Part ids')[1].split('## ')[0].matchAll(/^\|\s*`([a-z]+)`\s*\|/gm)].map((m) => m[1]);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let body = await readFile(file);
    if (mutate && rel === MUTATIONS[mutate][0]) {
      const [, find, put] = MUTATIONS[mutate], text = body.toString('utf8');
      if (!text.includes(find)) { console.error(`--mutate ${mutate}: the text to break is not in ${rel} any more; update MUTATIONS`); process.exit(2); }
      body = Buffer.from(text.replace(find, put), 'utf8');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch (e) { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const BASE = `${ORIGIN}/dev/scene-test.html`;
const PAGE = `${ORIGIN}/index.html`;

const launch = (eng) => (eng === 'chrome' ? pw.chromium.launch({ channel: 'chrome', headless: true }) : pw.webkit.launch({ headless: true }));
const results = [];
let failed = 0;
const check = (where, name, pass, detail = '') => {
  results.push({ where, name, pass, detail });
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} [${where}] ${name}${detail ? '  ' + detail : ''}`);
};
const EASE_WAIT = 900;       // the ease is about 620 ms

function listen(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push('exception: ' + String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`HTTP ${r.status()} ${r.url()}`); });
  return errs;
}
async function open(browser, ctxOpts, query) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errs = listen(page);
  await page.goto(BASE + query);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });   // set once the model is on screen (or known to be missing)
  await page.waitForTimeout(300);
  return { ctx, page, errs };
}
const sc = (page, fn, arg) => page.evaluate(fn, arg);
// Wait for an ease to finish: the usual time, then until the scene says nothing is moving any more
// (a headless browser without a graphics card can draw slowly, and a slow frame stretches the ease).
const settle = async (page, ms = EASE_WAIT) => {
  await page.waitForTimeout(ms);
  await page.waitForFunction(() => !window.__scene || !window.__scene._idle || window.__scene._idle(), null, { timeout: 15000, polling: 50 });
};
const home = async (page) => { await sc(page, () => { window.__scene.select(null); window.__picked.length = 0; }); await settle(page); };
const fits = (b) => b && b.left >= 2 && b.top >= 2 && b.right <= b.width - 2 && b.bottom <= b.height - 2;
const fmtB = (b) => (b ? `figure ${b.left.toFixed(0)},${b.top.toFixed(0)} to ${b.right.toFixed(0)},${b.bottom.toFixed(0)} in ${b.width}x${b.height}` : 'no bounds');
const r2 = (x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x);

async function fullRun(browser, where, ctxOpts, w, h, touch) {
  const { ctx, page, errs } = await open(browser, ctxOpts, `?w=${w}&h=${h}`);
  try {
    // --- contract ids ---
    const ids = await sc(page, () => window.__PART_IDS);
    check(where, 'plan table has 13 ids', PLAN_IDS.length === 13, PLAN_IDS.join(','));
    check(where, 'PART_IDS equals the plan ids, in order', JSON.stringify(ids) === JSON.stringify(PLAN_IDS), JSON.stringify(ids));
    check(where, 'scene.ok is true and the canvas fills the container', await sc(page, () => {
      const c = document.querySelector('#stage canvas'), s = document.getElementById('stage');
      return window.__scene.ok === true && !!c && c.clientWidth === s.clientWidth && c.clientHeight === s.clientHeight && getComputedStyle(c).touchAction === 'none';
    }));

    // --- the real model is there ---
    const model = await sc(page, () => ({ loaded: window.__loaded, stats: window.__scene._stats ? window.__scene._stats() : null }));
    check(where, 'scene.ready resolved true and the model is on screen', model.loaded === true && !!model.stats && model.stats.loaded === true, JSON.stringify({ loaded: model.loaded }));
    check(where, `the model is a real one and within the budget (100k to ${TRIANGLE_BUDGET / 1000}k triangles)`,
      !!model.stats && model.stats.triangles > 100000 && model.stats.triangles <= TRIANGLE_BUDGET, model.stats ? `${model.stats.triangles} triangles, loaded in ${Math.round(model.stats.loadMs)} ms + ${Math.round(model.stats.buildMs)} ms` : 'no stats');

    // --- fit ---
    const b = await sc(page, () => window.__scene._bounds());
    check(where, 'whole figure and cell bubble fit', fits(b), fmtB(b));
    check(where, 'figure is not tiny (fills 80% of the height or the width)', !!b && ((b.bottom - b.top) / b.height >= 0.8 || (b.right - b.left) / b.width >= 0.8), fmtB(b));
    if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `scene-${where}-home.png`) });

    // --- a click at screenPos(id) selects exactly that id ---
    const neededSelect = [];
    for (const id of PLAN_IDS) {
      await home(page);
      let pos = await sc(page, (i) => window.__scene.screenPos(i), id);
      if (pos && !pos.hit) {
        neededSelect.push(id);
        await sc(page, (i) => window.__scene.select(i), id);
        await settle(page);
        pos = await sc(page, (i) => { window.__picked.length = 0; return window.__scene.screenPos(i); }, id);
      }
      if (!pos || !pos.hit) { check(where, `click selects ${id}`, false, 'screenPos found no point that hits it: ' + JSON.stringify(pos)); continue; }
      await page.mouse.click(pos.x, pos.y);
      await page.waitForTimeout(120);
      const got = await sc(page, () => ({ picked: [...window.__picked], sel: window.__scene.selected() }));
      check(where, `click selects ${id}`, got.picked.length === 1 && got.picked[0] === id && got.sel === id,
        `at ${pos.x},${pos.y} -> onSelect ${JSON.stringify(got.picked)}, selected ${got.sel}`);
    }
    check(where, 'every part except spine can be hit from the whole-figure view', neededSelect.every((i) => i === 'spine'), 'needed select() first: ' + (neededSelect.join(',') || 'none'));

    // --- generous tap targets: at the whole-figure view a tap 3 px off still lands on the small parts ---
    if (touch) {
      for (const id of ['eyes', 'senses', 'ears', 'throat', 'knees']) {
        await home(page);
        const pos = await sc(page, (i) => window.__scene.screenPos(i, 3), id);
        const got = [];
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
          await home(page);
          await page.mouse.click(pos.x + dx, pos.y + dy);
          await page.waitForTimeout(100);
          got.push((await sc(page, () => [...window.__picked])).join('+') || 'nothing');
        }
        check(where, `${id}: taps 3 px off-centre still select it`, pos.hit && got.every((g) => g === id), `around ${pos.x},${pos.y} -> ${got.join(', ')}`);
      }
    }

    // --- empty space ---
    await home(page);
    await sc(page, () => { window.__scene.select('lungs'); });
    await settle(page);
    await page.mouse.click(5, 5);
    await page.waitForTimeout(120);
    let st = await sc(page, () => ({ picked: [...window.__picked], sel: window.__scene.selected() }));
    check(where, 'tap on empty space does nothing', st.picked.length === 0 && st.sel === 'lungs', JSON.stringify(st));

    // --- the picked part lights up, the rest dims, and what stands in front of it turns see-through ---
    const look = () => sc(page, () => { const u = (n) => (window.__scene._unit ? window.__scene._unit(n) : null); return { lungs: u('lungs'), gut: u('gut'), eyes: u('eyes'), ribs: u('ctx:ribs') }; });
    const lit = await look();
    check(where, 'picked lungs: lit in the accent colour, the gut dimmed', !!lit.lungs && lit.lungs.sel > 0.95 && lit.lungs.dim < 0.05 && lit.gut.dim > 0.95 && lit.gut.sel < 0.05,
      lit.lungs ? `lungs sel ${r2(lit.lungs.sel)}, gut dim ${r2(lit.gut.dim)}` : 'no _unit()');
    check(where, 'picked lungs: the ribs in front of them turn see-through', !!lit.ribs && lit.ribs.solid < 0.2, lit.ribs ? `ribs ${r2(lit.ribs.solid)} solid` : 'no _unit()');
    check(where, 'picked lungs: the bare eyeballs fade', !!lit.eyes && lit.eyes.fade > 0.95, lit.eyes ? `eyes fade ${r2(lit.eyes.fade)}` : 'no _unit()');
    await home(page);
    const unlit = await look();
    check(where, 'nothing picked: nothing lit or dimmed, the ribs back to normal', !!unlit.lungs && unlit.lungs.sel < 0.05 && unlit.gut.dim < 0.05 && unlit.ribs.solid > 0.45,
      unlit.lungs ? `lungs sel ${r2(unlit.lungs.sel)}, gut dim ${r2(unlit.gut.dim)}, ribs ${r2(unlit.ribs.solid)} solid` : 'no _unit()');
    // the spine is looked at from behind: from there the eyes cannot be tapped
    await sc(page, () => window.__scene.select('spine'));
    await settle(page);
    const back = await sc(page, () => ({ spine: window.__scene.screenPos('spine'), eyes: window.__scene.screenPos('eyes'), cells: window.__scene.screenPos('cells') }));
    // the cell bubble floats at the figure's left hand: seen from behind it is on the left of the screen
    check(where, 'picked spine: the camera goes round to the back', !!back.spine && back.spine.hit === true && back.cells.x < back.spine.x, JSON.stringify({ spine: back.spine, cells: back.cells }));
    check(where, 'from behind, the eyes cannot be tapped through the back of the head', !!back.eyes && back.eyes.hit === false, JSON.stringify(back.eyes));
    if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `scene-${where}-spine.png`) });

    // --- a drag turns the figure and never selects ---
    await home(page);
    const lung = await sc(page, () => window.__scene.screenPos('lungs'));
    const before = await sc(page, () => window.__scene.screenPos('cells'));
    await page.mouse.move(lung.x, lung.y);
    await page.mouse.down();
    await page.mouse.move(lung.x + Math.max(190, h * 0.5), lung.y + 4, { steps: 12 });   // about a quarter turn or more (since 2026-12-01 a phone's width is a half turn)
    await page.mouse.up();
    await settle(page);
    st = await sc(page, () => ({ picked: [...window.__picked], sel: window.__scene.selected(), cells: window.__scene.screenPos('cells') }));
    check(where, 'drag does not select', st.picked.length === 0 && st.sel === null, JSON.stringify({ picked: st.picked, sel: st.sel }));
    check(where, 'drag turns the figure (the cell bubble swings across)', before.x - st.cells.x > w * 0.12, `cell bubble x ${before.x} -> ${st.cells.x} of ${w}`);
    // out and back: the finger ends exactly where it started (on the lungs), but it was a drag
    await home(page);
    await page.mouse.move(lung.x, lung.y);
    await page.mouse.down();
    await page.mouse.move(lung.x + 40, lung.y, { steps: 5 });
    await page.mouse.move(lung.x, lung.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    st = await sc(page, () => ({ picked: [...window.__picked], sel: window.__scene.selected() }));
    check(where, 'drag out and back to the same spot does not select', st.picked.length === 0 && st.sel === null, JSON.stringify(st));
    // a tiny wobble (under 6 px) still counts as a tap
    await home(page);
    const knee = await sc(page, () => window.__scene.screenPos('knees'));
    await page.mouse.move(knee.x, knee.y); await page.mouse.down(); await page.mouse.move(knee.x + 2, knee.y + 2); await page.mouse.up();
    await page.waitForTimeout(120);
    st = await sc(page, () => ({ picked: [...window.__picked] }));
    check(where, 'a 3 px wobble still counts as a tap', st.picked.length === 1 && st.picked[0] === 'knees', JSON.stringify(st.picked));

    // --- select() API ---
    await home(page);
    const api = await sc(page, (list) => {
      const bad = [];
      for (const id of list) { window.__scene.select(id); if (window.__scene.selected() !== id) bad.push(id); }
      window.__scene.select('not-a-part');
      const afterBad = window.__scene.selected();
      window.__scene.select(null);
      return { bad, afterBad, afterNull: window.__scene.selected(), fired: [...window.__picked] };
    }, PLAN_IDS);
    check(where, 'select(id) sets selected() for all 13 ids', api.bad.length === 0, 'wrong for: ' + (api.bad.join(',') || 'none'));
    check(where, 'select() never fires onSelect', api.fired.length === 0, JSON.stringify(api.fired));
    check(where, 'select(unknown) is ignored, select(null) clears', api.afterBad === PLAN_IDS[PLAN_IDS.length - 1] && api.afterNull === null, JSON.stringify(api));

    // --- the camera eases, it does not jump ---
    await home(page);
    const b0 = await sc(page, () => window.__scene._bounds());
    const hgt = (x) => x.bottom - x.top;
    await sc(page, () => window.__scene.select('knees'));
    const mid = [];                                // the figure's height on screen, sampled while the camera moves
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(60); mid.push(hgt(await sc(page, () => window.__scene._bounds()))); }
    await settle(page);
    const b2 = await sc(page, () => window.__scene._bounds());
    const between = mid.filter((x) => x > hgt(b0) + 4 && x < hgt(b2) - 4);
    check(where, 'select() eases the camera (seen part-way, zoomed in at the end)',
      between.length >= 2 && hgt(b2) > hgt(b0) * 1.5, `figure height ${hgt(b0).toFixed(0)} -> ${between.slice(0, 4).map((x) => x.toFixed(0)).join(', ') || 'never part-way'} -> ${hgt(b2).toFixed(0)} px`);
    if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `scene-${where}-knees.png`) });
    await home(page);
    const b3 = await sc(page, () => window.__scene._bounds());
    check(where, 'select(null) eases back to the whole figure', fits(b3) && Math.abs(hgt(b3) - hgt(b0)) < 3, fmtB(b3));

    // --- touch ---
    if (touch) {
      const p = await sc(page, () => window.__scene.screenPos('gut'));
      await page.touchscreen.tap(p.x, p.y);
      await page.waitForTimeout(150);
      st = await sc(page, () => ({ picked: [...window.__picked], sel: window.__scene.selected() }));
      check(where, 'a touch tap selects', st.picked.length === 1 && st.picked[0] === 'gut' && st.sel === 'gut', JSON.stringify(st));
    }

    // --- container resize: the scene follows by itself and the figure stays in view ---
    for (const [rw, rh] of [[300, 600], [1200, 360], [w, h]]) {
      if (rw > ctxOpts.viewport.width || rh > ctxOpts.viewport.height) continue;
      await sc(page, ([a, c]) => { const s = document.getElementById('stage'); s.style.width = a + 'px'; s.style.height = c + 'px'; window.__scene.select(null); }, [rw, rh]);
      await settle(page);
      const rb = await sc(page, () => { const c = document.querySelector('#stage canvas'); return { b: window.__scene._bounds(), cw: c.clientWidth, ch: c.clientHeight }; });
      check(where, `after resize to ${rw}x${rh} the figure still fits`, rb.cw === rw && rb.ch === rh && fits(rb.b) && rb.b.width === rw, fmtB(rb.b));
    }

    // --- dispose ---
    const gone = await sc(page, () => { window.__scene.dispose(); window.__scene.dispose(); return !document.querySelector('#stage canvas'); });
    check(where, 'dispose() removes the canvas (twice is safe)', gone);
    await page.waitForTimeout(200);
    check(where, 'no console errors or exceptions', errs.length === 0, errs.join(' | '));
  } finally { await ctx.close(); }
}

async function fitRun(browser, where, w, h) {
  const { ctx, page, errs } = await open(browser, { viewport: { width: w, height: h } }, '');
  try {
    const b = await sc(page, () => window.__scene._bounds());
    check(where, 'whole figure and cell bubble fit', fits(b), fmtB(b));
    check(where, 'figure is not tiny (fills 80% of the height or the width)', !!b && ((b.bottom - b.top) / b.height >= 0.8 || (b.right - b.left) / b.width >= 0.8), fmtB(b));
    // turned sideways and tipped as far as the controls allow, it must still fit
    await page.mouse.move(w / 2, h / 2); await page.mouse.down();
    await page.mouse.move(w / 2 + Math.min(w, h) * 0.4, h / 2 + Math.min(w, h) * 0.45, { steps: 8 }); await page.mouse.up();
    await settle(page, 600);
    const t = await sc(page, () => window.__scene._bounds());
    check(where, 'still fits after turning and tipping the view', fits(t), fmtB(t));
    check(where, 'no console errors or exceptions', errs.length === 0, errs.join(' | '));
  } finally { await ctx.close(); }
}

async function noGlRun(browser) {
  const { ctx, page, errs } = await open(browser, { viewport: { width: 393, height: 659 } }, '?nogl=1&w=393&h=300');
  try {
    const r = await sc(page, () => {
      const s = window.__scene; s.select('eyes'); const a = s.selected(); s.resize(); const p = s.screenPos('eyes'); s.select(null); s.dispose();
      return { ok: s.ok, a, p, after: s.selected(), canvas: !!document.querySelector('#stage canvas'), fired: window.__picked.length };
    });
    check('no-webgl', 'ok is false, the API still works and nothing is drawn', r.ok === false && r.a === 'eyes' && r.p === null && r.after === null && !r.canvas && r.fired === 0, JSON.stringify(r));
    check('no-webgl', 'no console errors or exceptions', errs.length === 0, errs.join(' | '));
  } finally { await ctx.close(); }
}

// The model files cannot be loaded (deleted, offline, blocked): the scene must turn itself off cleanly.
const onlyTheMissingFile = (errs) => errs.filter((e) => !/\.glb|Failed to load resource|404|could not be loaded/i.test(e));
async function modelMissingRun(browser) {
  const where = 'model-missing';
  const { ctx, page, errs } = await open(browser, { viewport: { width: 393, height: 659 } }, '?model=missing&w=393&h=300&select=gut');
  try {
    const r = await sc(page, () => {
      const s = window.__scene; const a = s.selected(); s.select('eyes'); const b = s.selected(); s.resize(); const p = s.screenPos('eyes'); s.select(null); const after = s.selected(); s.dispose();
      return { ok: s.ok, loaded: window.__loaded, a, b, p, after, canvas: !!document.querySelector('#stage canvas'), fired: window.__picked.length };
    });
    check(where, 'ready resolves false and ok turns false', r.loaded === false && r.ok === false, JSON.stringify({ loaded: r.loaded, ok: r.ok }));
    check(where, 'nothing is drawn and the API still works', !r.canvas && r.a === 'gut' && r.b === 'eyes' && r.p === null && r.after === null && r.fired === 0, JSON.stringify(r));
    check(where, 'the missing file is the only thing reported (no exception)', errs.some((e) => /404/.test(e)) && onlyTheMissingFile(errs).length === 0, errs.join(' | '));
  } finally { await ctx.close(); }
}

// The real page: loading ring while the model comes, then the figure; and the note when it never comes.
async function pageRun(browser, where, ctxOpts) {
  // 1. the model arrives late
  {
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    const errs = listen(page);
    try {
      await page.route('**/assets/model/*.glb*', async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue().catch(() => {}); });
      await page.goto(PAGE);
      await page.waitForFunction(() => document.querySelectorAll('#list [data-part]').length > 0 && !!window.__scene, null, { timeout: 15000 });
      const early = await sc(page, () => {
        const ring = document.getElementById('sceneLoad');
        return { parts: document.querySelectorAll('#list [data-part]').length, ring: !!ring && !ring.hidden && getComputedStyle(ring).display !== 'none', note: document.getElementById('sceneNote').hidden };
      });
      check(where, 'while the model is still coming: the list is there and the 3D area shows its loading ring', early.parts === 13 && early.ring && early.note === true, JSON.stringify(early));
      const loaded = await page.evaluate(async () => (window.__scene && window.__scene.ready ? await window.__scene.ready : 'no ready'));
      await page.waitForTimeout(700);
      const late = await sc(page, () => {
        const ring = document.getElementById('sceneLoad');
        return { ok: window.__scene.ok, ring: !!ring && ring.hidden, note: document.getElementById('sceneNote').hidden, canvas: !!document.querySelector('#scene canvas'),
          scroll: document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1 };
      });
      check(where, 'once loaded: ring gone, no note, the figure is on screen, the page does not scroll', loaded === true && late.ok === true && late.ring && late.note === true && late.canvas && late.scroll, JSON.stringify({ loaded, ...late }));
      if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `page-${where}-home.png`) });
      // a tap on the figure opens that part's section. The body rests behind it (540404c), so it never reports
      // "nothing moving" and settle() can't be used here; the text panel stays for parts without a section (522a430).
      const pos = await sc(page, () => { const p = window.__scene.screenPos('gut'); const r = document.getElementById('scene').getBoundingClientRect(); return p ? { x: p.x + r.left, y: p.y + r.top, hit: p.hit } : null; });
      if (pos && pos.hit) await page.mouse.click(pos.x, pos.y);
      await page.waitForFunction(() => { const s = window.__sections.state(); return s.open && s.ready; }, null, { timeout: 40000 }).catch(() => {});
      const tapped = await sc(page, () => { const s = window.__sections.state(), r = document.getElementById('section'); return { open: s.open, part: s.part, ready: s.ready, hash: location.hash, seen: !!r && !r.hidden && getComputedStyle(r).visibility === 'visible', head: r ? r.innerText.trim().split('\n')[0] : '', sel: window.__scene.selected(), current: document.querySelector('#list [aria-current]')?.dataset.part || null }; });
      check(where, 'a tap on the gut in 3D opens the gut section', !!pos && pos.hit && tapped.open && tapped.ready && tapped.part === 'gut' && tapped.hash === '#/gut' && tapped.seen && tapped.head === 'Gut' && tapped.sel === 'gut' && tapped.current === 'gut', JSON.stringify({ pos, ...tapped }));
      if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `page-${where}-gut.png`) });
      check(where, 'no console errors or exceptions', errs.length === 0, errs.join(' | '));
    } finally { await ctx.close(); }
  }
  // 2. the model never arrives
  {
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    const errs = listen(page);
    try {
      await page.route('**/assets/model/*.glb*', (route) => route.fulfill({ status: 404, body: 'not found' }));
      await page.goto(PAGE);
      const shown = await page.waitForFunction(() => { const n = document.getElementById('sceneNote'); return !!n && !n.hidden; }, null, { timeout: 8000 }).then(() => true, () => false);
      const st = await sc(page, () => {
        const ring = document.getElementById('sceneLoad');
        return { note: document.getElementById('sceneNote').textContent.trim(), ring: !ring || ring.hidden, canvas: !!document.querySelector('#scene canvas'), ok: window.__scene ? window.__scene.ok : null };
      });
      check(where, "model files missing: the 3D area says it isn't available, with no ring and no canvas", shown && /3D view isn.t available/.test(st.note) && st.ring && !st.canvas && st.ok === false, JSON.stringify({ shown, ...st }));
      await page.click('#list [data-part="brain"]');
      await page.waitForFunction(() => { const s = window.__sections.state(); return s.open && s.ready; }, null, { timeout: 40000 }).catch(() => {});
      const after = await sc(page, () => { const s = window.__sections.state(), r = document.getElementById('section'); return { open: s.open, ready: s.ready, part: s.part, seen: !!r && !r.hidden && getComputedStyle(r).visibility === 'visible' }; });
      check(where, 'model files missing: the list still opens the section', after.open && after.ready && after.part === 'brain' && after.seen, JSON.stringify(after));
      check(where, 'model files missing: nothing else goes wrong', onlyTheMissingFile(errs).length === 0, errs.join(' | '));
    } finally { await ctx.close(); }
  }
}

let browser = await launch(engine);
try {
  // Does this engine have WebGL when headless? If WebKit doesn't, use Chrome and say so.
  {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 400 } });
    const page = await ctx.newPage();
    const ok = await page.evaluate(() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } });
    await ctx.close();
    if (!ok && engine === 'webkit') {
      console.log('NOTE: headless WebKit has no WebGL here; running the 3D checks in Chrome instead.');
      await browser.close(); engine = 'chrome'; browser = await launch(engine);
    }
  }
  console.log(`engine: ${engine === 'chrome' ? 'Chrome' : 'WebKit (Safari engine)'}  root: ${ROOT}${mutate ? `  BROKEN COPY: ${mutate} (this run is expected to fail)` : ''}`);
  const phone = { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } };
  if (engine === 'chrome') delete phone.defaultBrowserType;
  const only = argOf('only');          // optional: run just the groups whose name contains this text
  const want = (name) => !only || name.includes(only);
  if (want('phone 393x300')) await fullRun(browser, 'phone 393x300', phone, 393, 300, true);
  if (want('laptop 900x800')) await fullRun(browser, 'laptop 900x800', { viewport: { width: 1440, height: 900 } }, 900, 800, false);
  if (want('tall 300x600')) await fitRun(browser, 'tall 300x600', 300, 600);
  if (want('wide 1200x360')) await fitRun(browser, 'wide 1200x360', 1200, 360);
  if (want('no-webgl')) await noGlRun(browser);
  if (want('model-missing')) await modelMissingRun(browser);
  if (want('page phone')) await pageRun(browser, 'page phone', phone);
  if (want('page laptop')) await pageRun(browser, 'page laptop', { viewport: { width: 1440, height: 900 } });
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? `, ${failed} FAILED` : ''} (${engine === 'chrome' ? 'Chrome' : 'WebKit'})`);
process.exit(failed ? 1 : 0);
