// Headless check of js/scene.js through dev/scene-test.html. Never opens a window.
//
//   node tests/scene-ui.mjs [--engine webkit|chrome] [--shots <dir>] [--only phone|laptop|tall|wide|no-webgl]
//
// Serves this repo with a tiny static server, opens the dev page in headless WebKit (Safari's
// engine; Playwright from ~/.claude/tools) and checks, at a phone-sized 3D container (393x300)
// and a laptop one (900x800):
//   - PART_IDS is exactly the 13 ids of docs/v1-plan.md, in order
//   - the whole figure fits inside the container (also at a tall-narrow and a very wide shape)
//   - for every id, a real click at screenPos(id) fires onSelect with exactly that id
//     (only `spine` may need select('spine') first: from the front it hides behind the lungs)
//   - a tap on empty space changes nothing, and a drag turns the figure but never selects
//   - select(id) changes selected() and never fires onSelect; the camera eases instead of jumping
//   - a touch tap selects (phone context); resizing the container keeps the figure in view
//   - without WebGL: ok is false, nothing throws; dispose() removes the canvas
//   - no console errors or uncaught exceptions anywhere
// If headless WebKit has no WebGL on this machine the same checks run in Chrome, and the output says so.
// Exits 1 when any check fails.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const shotsDir = argOf('shots');
let engine = argOf('engine') || 'webkit';

// The contract: the ids in the plan's table, in the table's order.
const PLAN_IDS = [...readFileSync(path.join(ROOT, 'docs/v1-plan.md'), 'utf8')
  .split('## Part ids')[1].split('## ')[0].matchAll(/^\|\s*`([a-z]+)`\s*\|/gm)].map((m) => m[1]);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch (e) { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/dev/scene-test.html`;

const launch = (eng) => (eng === 'chrome' ? pw.chromium.launch({ channel: 'chrome', headless: true }) : pw.webkit.launch({ headless: true }));
const results = [];
let failed = 0;
const check = (where, name, pass, detail = '') => {
  results.push({ where, name, pass, detail });
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} [${where}] ${name}${detail ? '  ' + detail : ''}`);
};
const EASE_WAIT = 900;       // the ease is about 620 ms

async function open(browser, ctxOpts, query) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('exception: ' + String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`HTTP ${r.status()} ${r.url()}`); });
  await page.goto(BASE + query);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return { ctx, page, errs };
}
const sc = (page, fn, arg) => page.evaluate(fn, arg);
const home = async (page) => { await sc(page, () => { window.__scene.select(null); window.__picked.length = 0; }); await page.waitForTimeout(EASE_WAIT); };
const fits = (b) => b && b.left >= 2 && b.top >= 2 && b.right <= b.width - 2 && b.bottom <= b.height - 2;
const fmtB = (b) => (b ? `figure ${b.left.toFixed(0)},${b.top.toFixed(0)} to ${b.right.toFixed(0)},${b.bottom.toFixed(0)} in ${b.width}x${b.height}` : 'no bounds');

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
        await page.waitForTimeout(EASE_WAIT);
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
    await page.waitForTimeout(EASE_WAIT);
    await page.mouse.click(5, 5);
    await page.waitForTimeout(120);
    let st = await sc(page, () => ({ picked: [...window.__picked], sel: window.__scene.selected() }));
    check(where, 'tap on empty space does nothing', st.picked.length === 0 && st.sel === 'lungs', JSON.stringify(st));

    // --- a drag turns the figure and never selects ---
    await home(page);
    const lung = await sc(page, () => window.__scene.screenPos('lungs'));
    const before = await sc(page, () => window.__scene.screenPos('cells'));
    await page.mouse.move(lung.x, lung.y);
    await page.mouse.down();
    await page.mouse.move(lung.x + h * 0.5, lung.y + 4, { steps: 12 });   // half the height = most of a half turn
    await page.mouse.up();
    await page.waitForTimeout(900);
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
    await sc(page, () => window.__scene.select('knees'));
    await page.waitForTimeout(300);
    const b1 = await sc(page, () => window.__scene._bounds());
    await page.waitForTimeout(EASE_WAIT);
    const b2 = await sc(page, () => window.__scene._bounds());
    const hgt = (x) => x.bottom - x.top;
    check(where, 'select() eases the camera (part-way after 0.3 s, zoomed in at the end)',
      hgt(b1) > hgt(b0) + 4 && hgt(b1) < hgt(b2) - 4 && hgt(b2) > hgt(b0) * 1.5, `figure height ${hgt(b0).toFixed(0)} -> ${hgt(b1).toFixed(0)} -> ${hgt(b2).toFixed(0)} px`);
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
      await page.waitForTimeout(EASE_WAIT);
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
    await page.waitForTimeout(600);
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

let browser = await launch(engine);
try {
  // Does this engine have WebGL when headless? If WebKit doesn't, use Chrome and say so.
  {
    const { ctx, page } = await open(browser, { viewport: { width: 400, height: 400 } }, '');
    const ok = await sc(page, () => window.__scene.ok);
    await ctx.close();
    if (!ok && engine === 'webkit') {
      console.log('NOTE: headless WebKit has no WebGL here; running the 3D checks in Chrome instead.');
      await browser.close(); engine = 'chrome'; browser = await launch(engine);
    }
  }
  console.log(`engine: ${engine === 'chrome' ? 'Chrome' : 'WebKit (Safari engine)'}  root: ${ROOT}`);
  const phone = { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } };
  if (engine === 'chrome') delete phone.defaultBrowserType;
  const only = argOf('only');          // optional: run just the groups whose name contains this text
  const want = (name) => !only || name.includes(only);
  if (want('phone 393x300')) await fullRun(browser, 'phone 393x300', phone, 393, 300, true);
  if (want('laptop 900x800')) await fullRun(browser, 'laptop 900x800', { viewport: { width: 1440, height: 900 } }, 900, 800, false);
  if (want('tall 300x600')) await fitRun(browser, 'tall 300x600', 300, 600);
  if (want('wide 1200x360')) await fitRun(browser, 'wide 1200x360', 1200, 360);
  if (want('no-webgl')) await noGlRun(browser);
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? `, ${failed} FAILED` : ''} (${engine === 'chrome' ? 'Chrome' : 'WebKit'})`);
process.exit(failed ? 1 : 0);
