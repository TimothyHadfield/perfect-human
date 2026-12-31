// Headless check that the site recovers by itself and does no needless work (review of 2026-12-31). Never opens a window.
//
//   node tests/recover-ui.mjs [--engine webkit|chrome] [--root <dir>] [--only light,model,section,body,rest,touch] [--shots <dir>]
//
//   light    the phone takes the graphics memory back and returns it: the body looks the same as before
//   model    the first download of lungs.glb drops: the body still appears, with no note
//   section  a section's file drops once: text first, and the next tap (signal back, or 10 s later) opens the section
//   body     a section's model download drops once: its picture still appears; if it never comes, a note shows
//   rest     every story, paused: the page draws nothing more (visuals with a movement of their own go on)
//   touch    the point under a finger: the same as testing every triangle, and in under 5 ms
//
// --root <dir> runs it against another checkout: every group fails on 780644e, the code before the fixes.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const ROOT = path.resolve(argOf('root') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const engine = argOf('engine') || 'webkit', only = (argOf('only') || 'light,model,section,body,rest,touch').split(','), shots = argOf('shots');
// Visuals that go on moving while their story is paused: water, stars, vessels (see { alive } in js/kit.js).
const ALIVE = ['senses/infrared', 'senses/magnetic', 'senses/electric', 'skin/color', 'skin/sweat'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
let drop = null;                                 // { part of an address, how many more requests to drop, seen }
const server = createServer(async (req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (drop && rel.includes(drop.path)) {           // cut halfway: a connection cut before the answer is asked for again by the browser itself
      drop.seen++;
      if (drop.left > 0) {
        drop.left--;
        const all = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[path.extname(file)], 'content-length': all.length, 'cache-control': 'no-store' });
        res.write(all.subarray(0, all.length >> 1), () => setTimeout(() => req.socket.destroy(), 50));
        return;
      }
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(file));
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} [${engine}] ${name}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };
const phone = engine === 'webkit';
const device = phone ? { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } } : { viewport: { width: 1440, height: 900 } };
const browser = await (engine === 'chrome' ? pw.chromium.launch({ channel: 'chrome', headless: true }) : pw.webkit.launch({ headless: true }));
const tab = async (url) => { const ctx = await browser.newContext(device), page = await ctx.newPage(); page.setDefaultTimeout(60000); await page.goto(ORIGIN + url); return { ctx, page }; };
// Average brightness, and the share of pixels unlike the most common colour, of a part of the screen (the browser reads its own screenshot).
const look = async (page, clip, file) => {
  const buf = await page.screenshot({ clip, ...(file && shots ? { path: path.join(shots, `recover-${engine}-${file}.png`) } : {}) });
  return page.evaluate(async (b) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, seen = new Map(); let s = 0, n = 0, top = 0;
    for (let i = 0; i < d.length; i += 4) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; const k = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3; const v = (seen.get(k) || 0) + 1; seen.set(k, v); if (v > top) top = v; }
    return { bright: s / n, painted: 1 - top / n };
  }, buf.toString('base64'));
};
const state = (page) => page.evaluate(() => window.__sections.state());
const body = (page) => page.waitForFunction(() => window.__scene && window.__scene._stats && window.__scene._stats().loaded, null, { timeout: 60000 });
const opened = (page, p, ms = 60000) => page.waitForFunction((id) => { const s = window.__sections && window.__sections.state(); return !!s && s.open && s.part === id && s.ready; }, p, { timeout: ms }).then(() => true, () => false);
const stageBox = (page) => page.evaluate(() => { const r = document.querySelector('.sec-stage').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
const text = (page, id) => page.waitForSelector(`[data-detail="${id}"]`, { timeout: 15000 }).then(() => true, () => false);

const groups = {
  async light() {
    const { ctx, page } = await tab('/dev/scene-test.html?w=390&h=390');
    await page.waitForFunction(() => window.__ready === true);
    await page.waitForTimeout(1200);
    const clip = { x: 0, y: 0, width: 390, height: 390 }, a = await look(page, clip, 'light-before');
    await page.evaluate(async () => {
      const gl = document.querySelector('#stage canvas').getContext('webgl2'), x = gl.getExtension('WEBGL_lose_context');
      x.loseContext(); await new Promise((r) => setTimeout(r, 400)); x.restoreContext(); await new Promise((r) => setTimeout(r, 1500));
    });
    await page.waitForTimeout(800);
    const b = await look(page, clip, 'light-after');
    check('light: after the graphics memory was taken and given back, the body is as bright as before (within 1%)', a.painted > 0.05 && Math.abs(b.bright / a.bright - 1) < 0.01 && Math.abs(b.painted - a.painted) < 0.01, { before: a, after: b });
    await ctx.close();
  },
  async model() {
    drop = { path: 'lungs.glb', left: 1, seen: 0 };
    const { ctx, page } = await tab('/index.html');
    await page.waitForFunction(() => window.__scene && (window.__scene.ok === false || (window.__scene._stats && window.__scene._stats().loaded)));
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ ok: window.__scene.ok, canvas: !!document.querySelector('#scene canvas'), note: !document.getElementById('sceneNote').hidden, ring: !document.getElementById('sceneLoad').hidden }));
    check('model: lungs.glb dropped once, the body is there, no note, no ring', r.ok && r.canvas && !r.note && !r.ring, { ...r, requests: drop.seen });
    drop = null; await ctx.close();
  },
  async section() {
    for (const how of ['the signal is back', '10 s later']) {
      drop = { path: '/sections/eyes.js', left: 1, seen: 0 };
      const { ctx, page } = await tab('/index.html');
      await body(page);
      await page.click('#list [data-part="eyes"]');
      check(`section (${how}): the file dropped, the text shows`, await text(page, 'eyes'));
      if (how === '10 s later') await page.waitForTimeout(10500); else await page.evaluate(() => window.dispatchEvent(new Event('online')));
      if (phone) await page.click('#panel [data-action="back"]');               // on a laptop the same name is tapped again
      await page.click('#list [data-part="eyes"]');
      const ok = await opened(page, 'eyes', 25000), s = await state(page);
      check(`section (${how}): the next tap opens it`, ok && await page.evaluate(() => location.hash) === '#/eyes', { open: s.open, part: s.part, requests: drop.seen });
      if (ok) {
        await page.click('[data-sec="back"]');
        await page.waitForFunction(() => !window.__sections.state().open);
        check(`section (${how}): back goes to the body, nothing picked`, await page.evaluate(() => location.hash === '' && !document.querySelector('[data-detail]') && !document.querySelector('#list [aria-current]')));
      }
      drop = null; await ctx.close();
    }
  },
  async body() {
    for (const [id, how] of [['eyes/blind-spot', 1], ['skin/color', 1], ['brain', 1], ['gut', 1], ['senses', 1], ['eyes/blind-spot', 99], ['skin/lateral', 99]]) {
      const { ctx, page } = await tab('/index.html');
      await body(page);
      drop = { path: 'human.glb', left: how, seen: 0 };
      await page.evaluate((h) => { location.hash = h; }, '#/' + id);
      const ready = await opened(page, id.split('/')[0]);
      await page.waitForTimeout(500);
      const note = await page.evaluate(() => document.querySelector('.sec-stage').dataset.nogl === '1');
      const canvases = await page.evaluate(() => document.querySelectorAll('.sec-stage canvas').length), l = await look(page, await stageBox(page), 'body-' + id.replace('/', '-') + '-' + how);
      if (how === 1) check(`body: ${id}, the model dropped once: the picture is there, no note`, ready && !note && canvases > 0 && l.painted > 0.1, { ready, note, painted: l.painted, requests: drop.seen });
      else check(`body: ${id}, the model never comes: a note instead of an empty stage`, ready && note, { ready, note, painted: l.painted });
      drop = null; await ctx.close();
    }
  },
  async rest() {
    const { SECTIONS } = await import(pathToFileURL(path.join(ROOT, 'sections/index.js')).href), list = [];
    for (const id in SECTIONS) { const m = await import(pathToFileURL(path.join(ROOT, 'sections', SECTIONS[id])).href); for (const d of m.demos) list.push(`${id}/${d.id}`); }
    const { ctx, page } = await tab('/index.html');
    await body(page);
    const busy = [], stopped = [], stuck = [], again = new Set(); let stories = 0;
    for (const at of list) {
      await page.evaluate((h) => { location.hash = h; }, '#/' + at);
      const ok = await page.waitForFunction((d) => { const s = window.__sections.state(); return s.open && s.ready && s.part + '/' + s.demo === d; }, at).then(() => true, () => false);
      if (!ok) { stuck.push(at + ' never ready'); continue; }
      const r = await page.evaluate(async () => {
        let st = null; const S = () => window.__sections.state(), nap = (ms) => new Promise((f) => setTimeout(f, ms));
        // a jump by address reaches the page as two events (popstate, hashchange), so the screen may mount twice: wait for the last one
        for (let same = 0, i = 0; same < 3 && i < 60; i++) { const s = window.__sections.story(); same = s === st && S().ready ? same + 1 : 0; st = s; await nap(150); }
        if (!st) return null;
        st.go(st.total * 0.5); await nap(250); st.pause(); await nap(400);
        const a = S().ticks; await nap(1000); const b = S().ticks, t = st.t, run = S().running;
        st.play(); for (let i = 0; i < 20 && S().ticks - b < 4; i++) await nap(250);
        return { ticks: b - a, run, on: st.t - t, more: S().ticks - b, mountedAgain: window.__sections.story() !== st };
      });
      if (!r) continue;
      if (r.mountedAgain && !again.has(at)) { again.add(at); console.log(`     ${at} was mounted again while it was measured: once more`); list.push(at); continue; }
      stories++;
      const alive = ALIVE.includes(at);
      if (!alive && (r.ticks > 4 || r.run)) busy.push(`${at} ${r.ticks}`);         // the last drawings of a still picture may come late on a busy machine
      if (alive && r.ticks < 3) stopped.push(`${at} ${r.ticks}`);
      if (!(r.on > 0) || r.more < 2) stuck.push(`${at} ${JSON.stringify(r)}`);
    }
    check(`rest: ${stories} stories paused for a second: a last frame or two, then the page rests, except the ${ALIVE.length} with a movement of their own`, stories > 30 && !busy.length, busy.join(', '));
    check('rest: those with a movement of their own go on', !stopped.length, stopped.join(', '));
    check('rest: play goes on from there', !stuck.length, stuck.join(' | '));
    await ctx.close();
  },
  async touch() {
    const { ctx, page } = await tab(`/dev/scene-test.html?w=${phone ? 393 : 900}&h=${phone ? 300 : 800}`);
    await page.waitForFunction(() => window.__ready === true);
    await page.waitForTimeout(6000);                                             // the sorting happens by itself while the page is idle
    const r = await page.evaluate(() => {
      const S = window.__scene, { width: w, height: h } = S._bounds(), out = [];
      for (const [name, t, far, th, ph] of [['whole body', [0.2, 0.86, 0], 4, 0.3, 1.44], ['head', [0, 1.6, 0], 0.7, 0.3, 1.4], ['belly', [0, 1.05, 0], 0.7, 0.1, 1.5], ['back', [0, 1.2, 0], 0.8, 3.1, 1.4], ['cell', [0.5, 1.4, 0], 0.5, 0.3, 1.4]]) {
        S._place(t, far, th, ph);
        const spots = []; for (let i = 1; i < 9; i++) for (let j = 1; j < 9; j++) spots.push([w * i / 9, h * j / 9]);
        const n = spots.length, t0 = performance.now(), fast = spots.map((p) => S._hit(...p)), t1 = performance.now(), slow = spots.map((p) => S._hit(...p, true)), t2 = performance.now();
        let off = 0, odd = 0, hits = 0;
        fast.forEach((a, i) => { const b = slow[i]; if (!a !== !b) odd++; else if (a) { hits++; off = Math.max(off, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } });
        out.push({ name, ms: +((t1 - t0) / n).toFixed(2), was: +((t2 - t1) / n).toFixed(1), hits, odd, offMm: +(off * 1000).toFixed(4) });
      }
      return out;
    });
    for (const x of r) check(`touch: ${x.name}: the same point within 1 mm, under 5 ms`, x.hits > 3 && !x.odd && x.offMm < 1 && x.ms < 5, x);
    await ctx.close();
  },
};
try {
  for (const g of only) { try { await groups[g](); } catch (e) { check(g + ' ran', false, String(e.message || e).slice(0, 300)); drop = null; } }
} finally { await browser.close(); server.close(); }
console.log(`${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
