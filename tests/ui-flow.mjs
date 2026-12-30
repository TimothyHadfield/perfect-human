// Page flow check in a headless browser (never opens a window).   node tests/ui-flow.mjs [webkit|chromium]
// Serves this folder on a random local port, answers the request for js/scene.js with a small stub that
// follows the contract in docs/v1-plan.md, and walks the page at 393x659 (iPhone Safari's real visible
// size) and 1440x900: no page scroll, list -> detail -> back, 3D tap, help sheet, reload, and the page
// without a working 3D module. Runs WebKit (Safari's engine) then Chromium, one browser at a time.
// Sections (docs/sections-plan.md): this file answers sections/index.js with a fixed list in which only
// Lungs has a section, so the text-panel checks below stay true however many sections get built. It checks
// that a pick of Lungs opens the section and that the back arrow and the browser's Back return to the
// body. Every real section and demo is checked by tests/sections-ui.mjs.
// Playwright comes from ~/.claude/tools (or PLAYWRIGHT_DIR). Exits 1 if any check fails. Takes about a minute.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { PARTS, TIERS, INTRO } from '../data/parts.js';

// Chromium draws on the real graphics chip, as a visitor's browser does (drawing in software is many times slower).  SOFT=1: in software.
const gpu = (e) => (e === 'chromium' && process.platform === 'win32' && !process.env.SOFT ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_DIR || path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
// SITE_ROOT=<folder> serves another copy of the site (used to watch the checks fail on a broken copy).
const root = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = JSON.parse(readFileSync(path.join(root, 'version.json'), 'utf8')).version;
const STAMP = 'test-stamp-7';
const KEY = 'perfect-human:v1';
const NOTE = "3D view isn't available on this device";
const part = (id) => PARTS.find((p) => p.id === id);
// The fixed list of sections for this file: Lungs only (its real module, sections/lungs.js, is served).
const MANIFEST = 'export const SECTIONS = ' + JSON.stringify(Object.fromEntries(PARTS.map((p) => [p.id, p.id === 'lungs' ? 'lungs.js' : null]))) + ';';

/* ---------- tiny static server ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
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

/* ---------- the stub 3D module (test only; the site never ships it) ---------- */
const stub = (mode) => `
export const PART_IDS = ${JSON.stringify(PARTS.map((p) => p.id))};
export function createScene(container, opts) {
  if (${JSON.stringify(mode)} === 'throws') throw new Error('stub: createScene failed');
  const ok = ${JSON.stringify(mode)} !== 'notok';
  const calls = []; let sel = null;
  if (ok) { const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100%;height:100%'; container.appendChild(c); }
  window.__stub = { calls, opts, tap(id) { sel = id; opts.onSelect(id); } };   // tap = the user tapped that part in 3D
  return { ok, select(id) { calls.push(id); sel = id; }, selected() { return sel; }, resize() {}, screenPos() { return { x: 0, y: 0 }; }, dispose() {} };
}`;

const SIZES = [
  { name: 'phone', phone: true, opts: { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } } },
  { name: 'laptop', phone: false, opts: { viewport: { width: 1440, height: 900 } } },
];

/* ---------- page helpers ---------- */
const boxOf = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(','); }, sel);
const seen = (page, sel) => page.evaluate((s) => { // on screen, inside the viewport
  const e = document.querySelector(s); if (!e || !e.getClientRects().length) return false;
  const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
}, sel);
const scrollOf = (page) => page.evaluate(() => { const d = document.documentElement, b = document.body; return { down: Math.max(d.scrollHeight, b.scrollHeight) - innerHeight, side: Math.max(d.scrollWidth, b.scrollWidth) - innerWidth }; });
// Wait until every slide/fade has really finished (a fixed wait was too short once, on a busy laptop).
const settle = (page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))).then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)))));

async function open(browser, size, mode, init) {
  const o = { ...size.opts };
  if (browser.browserType().name() !== 'webkit') delete o.defaultBrowserType;
  const ctx = await browser.newContext(o);
  if (init) await ctx.addInitScript(init.fn, init.arg);
  await ctx.route('**/js/scene.js*', (route) => (mode === 'missing'
    ? route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' })
    : route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: stub(mode) })));
  // version.json is answered with a stamp found nowhere else, so the help sheet must really read that file
  await ctx.route('**/version.json*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: STAMP }) }));
  await ctx.route('**/sections/index.js*', (route) => route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: MANIFEST }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errs = [];
  page.on('pageerror', (e) => errs.push('exception: ' + String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !/\/js\/scene\.js/.test(r.url())) errs.push(`HTTP ${r.status()} ${r.url()}`); });
  await page.goto(base);
  await page.waitForFunction(() => '__scene' in window, null, { timeout: 8000 });
  await settle(page);
  return { ctx, page, errs };
}

/* ---------- the main walk, with a working (stub) 3D module ---------- */
async function flow(browser, size) {
  const fail = [];
  const ok = (cond, msg) => { if (!cond) fail.push(msg); };
  const { ctx, page, errs } = await open(browser, size, 'ok');
  const calls = () => page.evaluate(() => window.__stub.calls.slice());
  const noScroll = async (when) => { const s = await scrollOf(page); ok(s.down <= 0 && s.side <= 0, `page scrolls ${when}: down ${s.down}, sideways ${s.side}`); };
  try {
    // nothing picked
    await noScroll('with nothing picked');
    ok(await page.evaluate(() => { const s = getComputedStyle(document.body); return s.overflowY === 'hidden' && s.position === 'fixed'; }), 'body is not fixed with overflow hidden (the page could be dragged)');
    // the files on disk carry one stamp: version.json and the ?v= on the css and js links
    const stamps = await page.evaluate(() => [document.querySelector('link[rel="stylesheet"]').getAttribute('href'), document.querySelector('script[type="module"]').getAttribute('src')].map((u) => new URL(u, location.href).searchParams.get('v')));
    ok(stamps.every((s) => s === BUILD), `?v= stamps ${stamps.join(', ')} differ from version.json ${BUILD}`);
    const names = await page.$$eval('#list [data-part]', (bs) => bs.map((b) => b.textContent.trim()));
    ok(JSON.stringify(names) === JSON.stringify(PARTS.map((p) => p.name)), 'list names: ' + names.join('|'));
    const cut = await page.$$eval('#list [data-part]', (bs) => bs.filter((b) => { // every name fully on screen, not clipped by the list box or shortened
      const r = b.getBoundingClientRect(), q = b.parentElement.getBoundingClientRect();
      return !(r.height >= 44 && r.top >= q.top - 0.5 && r.bottom <= q.bottom + 0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && b.scrollWidth <= b.clientWidth + 1);
    }).map((b) => b.dataset.part));
    ok(cut.length === 0, 'names cut off, shortened or under 44px: ' + cut.join(','));
    ok(await page.evaluate(() => typeof window.__stub.opts.accent === 'string' && window.__stub.opts.accent.length > 0 && typeof window.__stub.opts.onSelect === 'function'), 'createScene did not get onSelect + accent');
    ok(await page.evaluate(() => window.__scene && typeof window.__scene.select === 'function'), 'window.__scene not set');
    ok(await page.evaluate(() => document.getElementById('sceneNote').hidden), '"not available" line shown although the 3D module works');
    ok((await calls()).length === 0, 'scene.select called before anything was picked');
    if (!size.phone) {
      const t = await page.textContent('#panel');
      ok(t.includes(INTRO) && t.includes('Pick a part'), 'laptop: empty panel lacks the intro + "Pick a part"');
    }
    const stage0 = await boxOf(page, '.stage');
    const sizes = await page.evaluate(() => { const v = (s) => document.querySelector(s).getBoundingClientRect(); return { stage: v('.stage').height, stageW: v('.stage').width, list: v('#list').width, vh: innerHeight, vw: innerWidth }; });
    if (size.phone) ok(sizes.stage >= 0.4 * sizes.vh, `phone: 3D area only ${sizes.stage}px of ${sizes.vh}`);
    else ok(sizes.stageW >= 0.5 * sizes.vw, `laptop: 3D area only ${sizes.stageW}px wide of ${sizes.vw}`);

    // pick from the list
    await page.click('#list [data-part="gut"]');
    await page.waitForSelector('[data-detail="gut"]', { timeout: 3000 });
    await settle(page);
    ok((await page.textContent('#panel h2')).trim() === 'Gut', 'detail title is not Gut');
    ok(JSON.stringify(await calls()) === '["gut"]', 'scene.select("gut") not called once: ' + JSON.stringify(await calls()));
    ok(await boxOf(page, '.stage') === stage0, `3D area changed size on pick: ${stage0} -> ${await boxOf(page, '.stage')}`);
    await noScroll('with a part picked');
    ok(await seen(page, '[data-action="back"]'), 'back arrow not on screen');
    ok(await seen(page, '#panel h2'), 'detail title not on screen');
    ok(await page.evaluate(() => { const b = document.querySelector('.detail-body'), p = document.querySelector('.compare .perfect'); return b.getBoundingClientRect().height >= 150 && p.getBoundingClientRect().top < b.getBoundingClientRect().bottom; }), 'detail text not visible without scrolling');
    if (size.phone) ok(!(await seen(page, '#list')), 'phone: list still showing behind the detail');
    else {
      ok(await seen(page, '#list [data-part="cells"]'), 'laptop: list not visible beside the detail');
      ok(await page.getAttribute('#list [data-part="gut"]', 'aria-current') === 'true', 'laptop: picked name not highlighted');
    }
    const g = part('gut');
    const heads = await page.$$eval('#panel h3', (hs) => hs.map((h) => h.textContent.trim()));
    ok(JSON.stringify(heads) === JSON.stringify(['Human today', 'Perfect human', 'Trade-offs']), 'gut sections (it has no animals, so no "Borrowed from"): ' + heads.join('|'));
    ok((await page.$$eval('.col.today li', (l) => l.length)) === g.today.length && (await page.$$eval('.col.perfect li', (l) => l.length)) === g.perfect.length, 'gut bullet counts differ from the data');
    const tags = await page.$$eval('.tiers li', (l) => l.map((x) => x.textContent.trim()));
    ok(JSON.stringify(tags) === JSON.stringify(g.tiers.map((t) => TIERS[t])), 'gut tier tags: ' + tags.join('|'));
    const sideBySide = await page.evaluate(() => { const a = document.querySelector('.col.today').getBoundingClientRect(), b = document.querySelector('.col.perfect').getBoundingClientRect(); return Math.abs(a.top - b.top) < 1 && b.left > a.right - 1; });
    ok(sideBySide, '"Human today" is not next to "Perfect human"');

    // picking the picked part again: nothing happens
    await page.evaluate(() => { document.querySelector('[data-detail]').__same = true; });
    if (!size.phone) { await page.click('#list [data-part="gut"]'); await settle(page); }
    await page.evaluate(() => window.__stub.tap('gut'));
    await settle(page);
    ok(await page.evaluate(() => document.querySelector('[data-detail="gut"]')?.__same === true), 'picking the picked part re-rendered the detail');
    ok(JSON.stringify(await calls()) === '["gut"]', 'picking the picked part called scene.select again: ' + JSON.stringify(await calls()));

    // a tap in 3D arrives through onSelect
    await page.evaluate(() => window.__stub.tap('eyes'));
    await page.waitForSelector('[data-detail="eyes"]', { timeout: 3000 });
    await settle(page);
    const e = part('eyes');
    ok((await page.textContent('#panel h2')).trim() === 'Eyes', '3D tap: detail title is not Eyes');
    const eh = await page.$$eval('#panel h3', (hs) => hs.map((h) => h.textContent.trim()));
    ok(JSON.stringify(eh) === JSON.stringify(['Human today', 'Perfect human', 'Borrowed from', 'Trade-offs']), 'eyes sections: ' + eh.join('|'));
    const chips = await page.$$eval('.chips li', (l) => l.map((x) => x.querySelector('b').textContent.trim()));
    ok(JSON.stringify(chips) === JSON.stringify(e.borrowed.map((b) => b.animal)), 'eyes animal chips: ' + chips.join('|'));
    ok((await page.textContent('#panel')).includes(e.tradeoffs[0]), 'eyes trade-off text missing');
    ok(await page.evaluate(() => window.__scene.selected()) === 'eyes', 'page and scene disagree after a 3D tap');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perfect-human:v1')).picked) === 'eyes', '3D tap not remembered');
    ok(await boxOf(page, '.stage') === stage0, '3D area changed size on a 3D tap');
    await noScroll('after a 3D tap');
    if (!size.phone) ok(await page.getAttribute('#list [data-part="eyes"]', 'aria-current') === 'true' && await page.getAttribute('#list [data-part="gut"]', 'aria-current') === null, 'laptop: highlight did not follow the 3D tap');
    const inner = await page.evaluate(() => { const b = document.querySelector('.detail-body'); return { scrolls: b.scrollHeight > b.clientHeight, wide: b.scrollWidth > b.clientWidth + 1 }; });
    ok(!inner.wide, 'detail text overflows sideways');
    // a 3D tap the scene has not highlighted yet still ends in the same state (page tells the scene)
    await page.evaluate(() => window.__stub.opts.onSelect('skin'));
    await page.waitForSelector('[data-detail="skin"]', { timeout: 3000 });
    ok(await page.evaluate(() => window.__scene.selected()) === 'skin', 'onSelect alone left the scene on another part');
    ok(await page.evaluate(() => { try { window.__stub.opts.onSelect('tail'); return !!document.querySelector('[data-detail="skin"]'); } catch { return false; } }), 'an unknown id from the scene broke the page');

    // sections with nothing in them are hidden
    await page.evaluate(() => window.__stub.tap('spine'));
    await page.waitForSelector('[data-detail="spine"]', { timeout: 3000 });
    const sh = await page.$$eval('#panel h3', (hs) => hs.map((h) => h.textContent.trim()));
    const wantH = [['today', 'Human today'], ['perfect', 'Perfect human'], ['borrowed', 'Borrowed from'], ['tradeoffs', 'Trade-offs']].filter(([k]) => part('spine')[k].length).map(([, h]) => h);
    ok(JSON.stringify(sh) === JSON.stringify(wantH), 'spine should show only its filled sections: ' + sh.join('|'));
    await settle(page);

    // back
    const before = (await calls()).length;
    await page.click('[data-action="back"]');
    await page.waitForFunction(() => !document.querySelector('[data-detail]'), null, { timeout: 3000 });
    await settle(page);
    const after = await calls();
    ok(after.length === before + 1 && after[after.length - 1] === null, 'back did not call scene.select(null): ' + JSON.stringify(after.slice(before)));
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('perfect-human:v1')).picked) === null, 'back did not clear the remembered pick');
    ok(await seen(page, '#list [data-part="brain"]') && await seen(page, '#list [data-part="cells"]'), 'back: list not showing');
    ok(await page.evaluate(() => !document.querySelector('#list [aria-current]')), 'back: a name is still highlighted');
    ok(await page.evaluate(() => document.activeElement?.dataset?.part) === 'spine', 'back: focus did not return to the name you were on');
    if (size.phone) ok(!(await seen(page, '#panel')), 'phone: detail still showing after back');
    else ok((await page.textContent('#panel')).includes('Pick a part'), 'laptop: empty panel not back');
    ok(await boxOf(page, '.stage') === stage0, '3D area changed size on back');
    await noScroll('after back');

    // help sheet: opens, shows the build stamp, closes three ways
    ok(!(await seen(page, '#help .sheet')), 'help sheet open at start');
    for (const how of ['x', 'esc', 'backdrop']) {
      await page.click('[data-action="help"]');
      await page.waitForSelector('#help .sheet', { state: 'visible', timeout: 3000 });
      await settle(page);
      if (how === 'x') {
        const t = await page.textContent('#help');
        ok(t.includes('Build ' + STAMP), 'help: build stamp from version.json missing (want "Build ' + STAMP + '")');
        for (const w of ['Drag to turn', 'Pinch or scroll to zoom', 'Tap a part or its name', INTRO]) ok(t.includes(w), 'help: missing "' + w.slice(0, 30) + '"');
        const s = await page.evaluate(() => { const r = document.querySelector('#help .sheet').getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, w: r.width, t: r.top }; });
        if (size.phone) ok(Math.abs(s.l) < 1 && Math.abs(s.r) < 1 && Math.abs(s.b) < 1, 'phone: help is not a bottom sheet ' + JSON.stringify(s));
        else ok(Math.abs(s.w - 450) < 1 && Math.abs(s.l - s.r) < 1 && s.t > 50 && s.b > 50, 'laptop: help is not a 450px centred card ' + JSON.stringify(s));
        ok(await boxOf(page, '.stage') === stage0, '3D area changed size when help opened');
        await noScroll('with help open');
        await page.click('#help .icon-btn');
      } else if (how === 'esc') await page.keyboard.press('Escape');
      else await page.mouse.click(8, 8);
      await page.waitForSelector('#help', { state: 'hidden', timeout: 3000 }).catch(() => ok(false, 'help did not close by ' + how));
    }
    ok(await page.evaluate(() => document.activeElement?.dataset?.action) === 'help', 'help: focus did not return to the ? button');

    // Back closes help and stays on the site, with the picked part still picked; a reload with help open leaves no dead step
    await page.waitForTimeout(150);
    ok(await page.evaluate(() => history.state) === null, 'help: closing it left its history step behind (the next Back would do nothing)');
    await page.evaluate(() => window.__stub.tap('gut'));
    await page.waitForSelector('[data-detail="gut"]', { timeout: 3000 });
    await settle(page);
    await page.click('[data-action="help"]');
    await page.waitForSelector('#help .sheet', { state: 'visible', timeout: 3000 });
    await page.goBack({ timeout: 3000 }).catch(() => {});
    ok(page.url() === base, "help: the browser's Back left the site: " + page.url());
    await page.waitForSelector('#help', { state: 'hidden', timeout: 3000 }).catch(() => ok(false, "help: the browser's Back did not close it"));
    ok(await seen(page, '[data-detail="gut"]'), 'help: Back also dropped the picked part');
    await page.click('[data-action="help"]');
    await page.reload();
    await page.waitForFunction(() => '__scene' in window, null, { timeout: 8000 });
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => history.state) === null && !(await seen(page, '#help .sheet')), 'help: a reload with help open left a dead Back step');
    await settle(page);
    await page.click('[data-action="back"]');
    await page.waitForFunction(() => !document.querySelector('[data-detail]'), null, { timeout: 3000 });
    await settle(page);

    // keyboard: the list works without a pointer
    await page.focus('#list [data-part="brain"]');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForSelector('[data-detail="eyes"]', { timeout: 3000 }).catch(() => ok(false, 'keyboard: arrow + Enter did not pick Eyes'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[data-detail]'), null, { timeout: 3000 }).catch(() => ok(false, 'keyboard: Esc did not go back'));

    // tap targets
    const small = await page.$$eval('.part, .icon-btn', (bs) => bs.filter((b) => b.getClientRects().length && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44)).length);
    ok(small === 0, small + ' controls under 44px');

    // a part with a section: the pick opens its section, not the text panel, and one back arrow returns to the body
    const secState = () => page.evaluate(() => window.__sections.state());
    const hash = () => page.evaluate(() => location.hash);
    const gone = () => page.waitForSelector('#section', { state: 'hidden', timeout: 3000 });
    const n0 = (await calls()).length;
    await page.click('#list [data-part="lungs"]');
    await page.waitForSelector('#section.in', { timeout: 3000 });   // it comes in once the camera has had time to reach the organ
    await page.waitForFunction(() => window.__sections.state().ready, null, { timeout: 10000 });
    await settle(page);
    ok(await hash() === '#/lungs', 'section: the address is not #/lungs: ' + await hash());
    ok(await page.evaluate(() => !document.querySelector('[data-detail]')), 'section: the text panel opened as well');
    ok(JSON.stringify((await calls()).slice(n0)) === '["lungs"]', 'section: scene.select("lungs") not called once (the camera must go to the organ): ' + JSON.stringify((await calls()).slice(n0)));
    ok((await page.textContent('#section .sec-part')).trim() === 'Lungs' && (await page.textContent('#section .sec-title')).trim() === part('lungs').perfect[0], 'section: part name or the change line from the notes is missing');
    ok(await seen(page, '[data-sec="back"]') && await seen(page, '.sec-stage canvas'), 'section: back arrow or the visual is not on screen');
    ok(await page.evaluate(() => { const r = document.querySelector('[data-sec="back"]').getBoundingClientRect(); return r.left < 20 && r.top < 20 && r.width >= 44 && r.height >= 44; }), 'section: the back arrow is not a 44px button at the top left');
    await noScroll('with a section open');
    await page.click('[data-sec="back"]');
    await gone();
    await settle(page);
    const left = await calls();
    ok(await hash() === '' && left[left.length - 1] === null && await page.evaluate(() => !document.querySelector('[data-detail]') && !document.querySelector('#list [aria-current]')), 'section: the back arrow did not return to the body with nothing picked');
    ok(await seen(page, '#list [data-part="brain"]') && await boxOf(page, '.stage') === stage0, 'section: the body screen is not as it was after the back arrow');
    ok(await page.evaluate(() => document.activeElement?.dataset?.part) === 'lungs', 'section: focus did not return to the name you were on');
    const idle = await secState();
    ok(idle.loops + idle.gl + idle.listeners + idle.canvases + idle.observers + idle.scopes === 0, 'section: something is still running after leaving: ' + JSON.stringify(idle));
    // a tap on the organ in 3D opens it too, and the browser's own Back leaves it
    await page.evaluate(() => window.__stub.tap('lungs'));
    await page.waitForSelector('#section.in', { timeout: 3000 });
    ok(await hash() === '#/lungs', 'section: a 3D tap did not open #/lungs');
    await page.goBack();
    await gone();
    ok(await hash() === '' && await page.evaluate(() => window.__scene.selected()) === null && await seen(page, '#list [data-part="brain"]'), "section: the browser's Back did not return to the body");
    await settle(page);

    // reload restores the last pick, and tells the scene
    await page.click('#list [data-part="throat"]');
    await page.waitForSelector('[data-detail="throat"]', { timeout: 3000 });
    await page.reload();
    await page.waitForFunction(() => '__scene' in window, null, { timeout: 8000 });
    await settle(page);
    ok(await seen(page, '[data-detail="throat"]'), 'reload: Throat not restored');
    ok(JSON.stringify(await calls()) === '["throat"]', 'reload: scene.select("throat") not called once: ' + JSON.stringify(await calls()));
    ok(await boxOf(page, '.stage') === stage0, '3D area differs after reload with a pick');
    await noScroll('after reload');
    ok(errs.length === 0, 'errors: ' + errs.join(' | '));
  } catch (e) { fail.push('stopped: ' + String(e.message || e).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3).join(' / ')); }   // with what it was waiting for
  await ctx.close();
  return fail;
}

/* ---------- storage edge cases ---------- */
async function storage(browser, size) {
  const fail = [];
  // a remembered id that no longer exists, then junk, then storage that throws
  for (const [name, init] of [
    ['old id', { fn: ([k]) => { try { localStorage.setItem(k, JSON.stringify({ picked: 'tail' })); } catch {} }, arg: [KEY] }],
    ['junk', { fn: ([k]) => { try { localStorage.setItem(k, '{not json'); } catch {} }, arg: [KEY] }],
    ['blocked', { fn: () => { const boom = () => { throw new Error('storage blocked'); }; Storage.prototype.getItem = boom; Storage.prototype.setItem = boom; }, arg: null }],
  ]) {
    const { ctx, page, errs } = await open(browser, size, 'ok', init);
    try {
      if (await page.$('[data-detail]')) fail.push(`${name}: a part is picked at start`);
      if ((await page.$$('#list [data-part]')).length !== 13) fail.push(`${name}: list missing`);
      await page.click('#list [data-part="knees"]');
      await page.waitForSelector('[data-detail="knees"]', { timeout: 3000 });
      if (errs.length) fail.push(`${name}: errors: ${errs.join(' | ')}`);
    } catch (e) { fail.push(`${name}: stopped: ${String(e.message || e).split('\n')[0]}`); }
    await ctx.close();
  }
  return fail;
}

/* ---------- the page without a working 3D module ---------- */
async function no3d(browser, size, mode) {
  const fail = [];
  const ok = (cond, msg) => { if (!cond) fail.push(msg); };
  const { ctx, page, errs } = await open(browser, size, mode);
  try {
    ok(await seen(page, '#sceneNote') && (await page.textContent('#sceneNote')).trim() === NOTE, 'quiet line not shown');
    ok(await page.evaluate(() => !document.querySelector('#scene canvas')), 'a canvas was left in the 3D area');
    ok((await page.$$('#list [data-part]')).length === 13, 'list missing');
    const stage0 = await boxOf(page, '.stage');
    await page.click('#list [data-part="eyes"]');
    await page.waitForSelector('[data-detail="eyes"]', { timeout: 3000 });
    await settle(page);
    ok((await page.textContent('#panel h2')).trim() === 'Eyes', 'detail does not work');
    ok(await boxOf(page, '.stage') === stage0, '3D area changed size on pick');
    await page.click('[data-action="back"]');
    await page.waitForFunction(() => !document.querySelector('[data-detail]'), null, { timeout: 3000 });
    await settle(page); // the list slides back in
    ok(await seen(page, '#list [data-part="brain"]'), 'back does not work');
    await page.click('[data-action="help"]');
    await page.waitForSelector('#help .sheet', { state: 'visible', timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('#help', { state: 'hidden', timeout: 3000 });
    const s = await scrollOf(page);
    ok(s.down <= 0 && s.side <= 0, 'page scrolls');
    // a missing file makes the browser itself log the 404; nothing else may be logged, and nothing may throw
    const real = errs.filter((x) => !(mode === 'missing' && /^console: .*(Failed to load resource|404|scene\.js)/.test(x)));
    ok(real.length === 0, 'errors: ' + real.join(' | '));
  } catch (e) { fail.push('stopped: ' + String(e.message || e).split('\n')[0]); }
  await ctx.close();
  return fail;
}

/* ---------- run ---------- */
const only = process.argv[2];
let bad = 0;
const report = async (label, run) => {
  // a page that never starts is a failed check, not a crashed test run
  const fail = await run.catch((e) => ['stopped: ' + String(e.message || e).split('\n')[0]]);
  bad += fail.length; console.log(label.padEnd(34), fail.length ? 'FAIL\n   - ' + fail.join('\n   - ') : 'ok');
};
try {
  for (const engine of ['webkit', 'chromium']) {
    if (only && only !== engine) continue;
    const browser = await pw[engine].launch({ headless: true, ...gpu(engine) });
    try {
      for (const size of SIZES) {
        await report(`${engine} ${size.name} flow`, flow(browser, size));
        await report(`${engine} ${size.name} storage`, storage(browser, size));
        for (const mode of ['missing', 'notok', 'throws']) await report(`${engine} ${size.name} no 3D (${mode})`, no3d(browser, size, mode));
      }
    } finally { await browser.close(); }
  }
} finally { server.close(); }
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
