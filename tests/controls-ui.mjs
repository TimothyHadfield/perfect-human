// Headless check of how the body is turned, moved and zoomed (js/scene.js), and of the same hands on the story
// views (ctx.cam3 in js/kit.js). Real mouse / wheel events in both engines; touches are real PointerEvents.
//
//   node tests/controls-ui.mjs [--engine webkit|chrome] [--root <dir>] [--only <text>] [--shots <dir>]
//
// --root runs it against another checkout. A checkout from before these controls gets the measuring hooks
// (_hit, _project, _cam, _place) put into the copy that is served, so every check can be seen to fail there.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const ROOT = path.resolve(argOf('root') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const engine = argOf('engine') || 'webkit', only = argOf('only'), shots = argOf('shots');
const OLD_HOOKS = `
    _hit(x, y) { camera.updateMatrixWorld(); ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1); raycaster.setFromCamera(ndc, camera);
      const h = raycaster.intersectObjects(fig.recs.filter((r) => r.kind === 'solid').map((r) => r.mesh), false)[0] || raycaster.intersectObjects(fig.recs.filter((r) => r.kind === 'shell').map((r) => r.mesh), false)[0];
      return h ? h.point.toArray() : null; },
    _project(p) { camera.updateMatrixWorld(); return project(new THREE.Vector3(...p)); },
    _cam() { const d = camera.position.clone().sub(controls.target); sph.setFromVector3(d); return { pos: camera.position.toArray(), target: controls.target.toArray(), radius: d.length(), theta: sph.theta, phi: sph.phi, gap: 1, pivot: controls.target.toArray(), fit }; },
    _place(t, r, th, ph) { ease = null; placeCamera({ target: new THREE.Vector3(...t), radius: r, theta: th, phi: ph }); controls.update(); invalidate(); },
`;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let body = await readFile(file);
    if (rel === '/js/scene.js') { const t = body.toString('utf8'); if (!t.includes('_place(')) body = Buffer.from(t.replace('    _bounds() {', () => OLD_HOOKS + '    _bounds() {')); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch (e) { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
let passed = 0, failed = 0;
const check = (where, name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} [${where}] ${name}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };
const r2 = (x) => Math.round(x * 100) / 100;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

async function scenePage(browser, ctxOpts, w, h) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`${ORIGIN}/dev/scene-test.html?w=${w}&h=${h}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).catch((e) => { console.log(errs.join('\n')); throw e; });
  const S = {
    ctx, page, errs, w, h,
    ev: (fn, a) => page.evaluate(fn, a),
    cam: () => page.evaluate(() => window.__scene._cam()),
    hit: (x, y) => page.evaluate(([a, b]) => window.__scene._hit(a, b), [x, y]),
    at: (p) => page.evaluate((q) => window.__scene._project(q), p),
    picked: () => page.evaluate(() => window.__picked.splice(0)),
    settle: async (ms = 250) => { await page.waitForTimeout(ms); await page.waitForFunction(() => window.__scene._idle(), null, { timeout: 20000, polling: 40 }); },
    place: async (t, r, th, ph) => { await page.evaluate((a) => window.__scene._place(...a), [t, r, th, ph]); await S.settle(120); },
    home: async () => { const f = await page.evaluate(() => { window.__scene.select('knees'); window.__scene.select(null); return 1; }); await S.settle(900); await S.picked(); return f; },
    drag: async (x, y, dx, dy, o = {}) => {
      await page.mouse.move(x, y);
      if (o.key) await page.keyboard.down(o.key);
      await page.mouse.down({ button: o.button || 'left' });
      await page.mouse.move(x + dx, y + dy, { steps: o.steps || 10 });
      if (!o.flick) await page.waitForTimeout(120);       // the hand stops before it lets go
      if (o.before) await o.before();
      await page.mouse.up({ button: o.button || 'left' });
      if (o.key) await page.keyboard.up(o.key);
      await S.settle(200);
    },
    wheel: async (x, y, dy, n = 1) => { await page.mouse.move(x, y); for (let i = 0; i < n; i++) { if (ctxOpts.isMobile) await page.evaluate(([a, b, d]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(); c.dispatchEvent(new WheelEvent('wheel', { deltaY: d, clientX: r.left + a, clientY: r.top + b, bubbles: true, cancelable: true })); }, [x, y, dy]); else await page.mouse.wheel(0, dy); await page.waitForTimeout(30); } await S.settle(450); },
    // fingers: [[ [x,y], [x,y], ... ] path of finger 1, path of finger 2]
    touch: async (paths) => { await page.evaluate(async (ps) => {
      const c = document.querySelector('#stage canvas'), box = c.getBoundingClientRect();
      const fire = (type, i, p) => c.dispatchEvent(new PointerEvent(type, { pointerId: 100 + i, pointerType: 'touch', isPrimary: i === 0, bubbles: true, cancelable: true, clientX: box.left + p[0], clientY: box.top + p[1], button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 }));
      ps.forEach((p, i) => fire('pointerdown', i, p[0]));
      for (let k = 1; k < ps[0].length; k++) { ps.forEach((p, i) => fire('pointermove', i, p[k])); await new Promise((r) => setTimeout(r, 16)); }
      await new Promise((r) => setTimeout(r, 120));
      ps.forEach((p, i) => fire('pointerup', i, p[p.length - 1]));
    }, paths); await S.settle(250); },
  };
  return S;
}
const line = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
// Places to look at closely: [name, target, how far, from which side, from how high]
const SPOTS = [
  ['knee', [-0.1, 0.46, 0.0], 0.6, 0.2, 1.4],
  ['spine from behind', [0.0, 1.2, -0.06], 0.75, Math.PI, 1.45],
  ['top of the head', [0.0, 1.68, 0.0], 0.6, 0.2, 0.05],
  ['sole', [-0.1, 0.02, 0.0], 0.7, 0.3, Math.PI - 0.05],
  ['eye', [0.03, 1.6, 0.06], 0.3, 0.15, 1.5],
];

async function scene(browser, where, ctxOpts, w, h, phone) {
  const S = await scenePage(browser, ctxOpts, w, h);
  const { page } = S, cx = Math.floor(w / 2), cy = Math.floor(h / 2);
  try {
    const home = await S.cam();
    // --- left drag turns; hand speed ---
    await S.drag(cx, cy, 100, 0);
    let c = await S.cam();
    const perPx = (home.theta - c.theta) / 100 * 180 / Math.PI;
    check(where, 'left drag turns, at a calm speed (0.25 to 0.5 degrees per px)', perPx > 0.25 && perPx < 0.5, `${r2(perPx)} deg/px`);
    check(where, 'a drag never selects', (await S.picked()).length === 0);
    await S.home();
    // --- it follows the hand at once (no lag behind it) ---
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy, { steps: 6 });
    const early = (home.theta - (await S.cam()).theta); await page.waitForTimeout(700);
    const late = (home.theta - (await S.cam()).theta); await page.mouse.up(); await S.settle();
    check(where, 'the view keeps up with the hand', early / late > 0.97, `${Math.round(100 * early / late)}% there when the hand stops`);
    // --- any angle: straight down, straight up, right round ---
    await S.home(); await S.drag(cx, cy, 0, h * 0.45); await S.drag(cx, cy, 0, h * 0.45); await S.drag(cx, cy, 0, h * 0.45); await S.drag(cx, cy, 0, h * 0.45);
    c = await S.cam(); check(where, 'dragging down ends straight above', c.phi < 0.02, `phi ${r2(c.phi)}`);
    for (let i = 0; i < 8; i++) await S.drag(cx, cy, 0, -h * 0.45);
    c = await S.cam(); check(where, 'dragging up ends straight below', c.phi > Math.PI - 0.02, `phi ${r2(c.phi)}`);
    // --- right drag moves: the point grabbed stays under the hand, nothing turns ---
    for (const [label, o] of [['right drag', { button: 'right' }], ['middle drag', { button: 'middle' }], ['Shift + left drag', { key: 'Shift' }], ['Ctrl + left drag', { key: 'Control' }]]) {
      await S.place([0, 1.0, 0], 1.6, 0.2, 1.4);
      const a = await S.cam(), p = await S.hit(cx, cy);
      await S.drag(cx, cy, 45, 30, o);
      const b = await S.cam(), q = await S.at(p);
      check(where, `${label} moves the body with the hand`, dist(q, { x: cx + 45, y: cy + 30 }) < 1.5 && Math.abs(a.theta - b.theta) + Math.abs(a.phi - b.phi) < 1e-6, `grabbed point ${r2(dist(q, { x: cx + 45, y: cy + 30 }))} px off the hand, turned ${r2(Math.abs(a.theta - b.theta) + Math.abs(a.phi - b.phi))}`);
      check(where, `${label} never selects`, (await S.picked()).length === 0);
    }
    const menu = await S.ev(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }); document.querySelector('#stage canvas').dispatchEvent(e); return e.defaultPrevented; });
    check(where, 'no context menu over the body', menu);
    await page.mouse.move(cx, cy); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' });
    check(where, 'a right click selects nothing', (await S.picked()).length === 0);
    // --- the wheel zooms towards the pointer: what is under it stays there ---
    for (const [fx, spot] of [['head', [0, 1.64, 0]], ['shin', [-0.1, 0.3, 0]], ['chest', [0.05, 1.25, 0]]]) {
      await S.home();
      const aim = await S.at(spot), x = Math.round(aim.x), y = Math.round(aim.y), p = await S.hit(x, y);
      if (!p) { check(where, `zoom towards the pointer at ${fx}`, false, 'test aimed at empty space'); continue; }
      const r0 = (await S.cam()).radius;
      await S.wheel(x, y, -100, 6);
      const q = await S.at(p), r1 = (await S.cam()).radius;
      check(where, `zoom in: the spot under the pointer stays there (${fx})`, dist(q, { x, y }) < 1 && r1 < r0 * 0.6, `${r2(dist(q, { x, y }))} px off, distance ${r2(r0)} to ${r2(r1)}`);
      await S.wheel(x, y, 100, 2);
      const q2 = await S.at(p);
      check(where, `zoom out: it still does (${fx})`, dist(q2, { x, y }) < 1.5, `${r2(dist(q2, { x, y }))} px off`);
    }
    // --- smooth: a wheel step is spread over several frames ---
    await S.home();
    const steps = await S.ev(async ([x, y]) => {
      const c = document.querySelector('#stage canvas'), b = c.getBoundingClientRect(), out = [];
      c.dispatchEvent(new WheelEvent('wheel', { deltaY: -200, clientX: b.left + x, clientY: b.top + y, bubbles: true, cancelable: true }));
      let last = 0; const t0 = performance.now();
      while (performance.now() - t0 < 900) { await new Promise((r) => requestAnimationFrame(r)); const n = window.__scene._cam().radius; if (Math.abs(n - last) > 1e-4) out.push(n); last = n; }
      return out;
    }, [cx, h * 0.3]);
    check(where, 'a wheel step glides (four frames or more)', new Set(steps.map((s) => s.toFixed(3))).size >= 4, `${new Set(steps.map((s) => s.toFixed(3))).size} different positions`);
    const still = await S.ev(() => { const e = new WheelEvent('wheel', { deltaY: -10, bubbles: true, cancelable: true, clientX: 50, clientY: 50 }); document.querySelector('#stage canvas').dispatchEvent(e); return e.defaultPrevented; });
    check(where, 'the wheel never scrolls the page', still);
    await S.settle(500);
    // --- close up everywhere: near enough, never inside, and turning keeps the spot in place ---
    for (const [name, t, r, th, ph] of SPOTS) {
      await S.place(t, r, th, ph);
      const p = await S.hit(cx, cy);
      if (!p) { check(where, `close up: ${name}`, false, 'test aimed at empty space'); continue; }
      await S.wheel(cx, cy, -120, 30);
      const a = await S.cam(), d = Math.hypot(a.pos[0] - p[0], a.pos[1] - p[1], a.pos[2] - p[2]);
      check(where, `close up: ${name}: gets within 13 cm and stops outside the skin`, d < 0.13 && a.gap > 0.02, `${r2(d * 100)} cm from it, ${r2(a.gap * 100)} cm off the skin`);
      const s0 = await S.at(p);
      let worst = 0, inside = 1;
      await S.page.mouse.move(cx, cy); await S.page.mouse.down();
      for (const [dx, dy] of [[12, 0], [30, 6], [60, 12], [90, 20], [60, -20], [0, -40], [-60, 0]]) {
        await S.page.mouse.move(cx + dx, cy + dy, { steps: 3 }); await page.waitForTimeout(350);
        worst = Math.max(worst, dist(await S.at(p), s0)); inside = Math.min(inside, (await S.cam()).gap);
      }
      await S.page.mouse.up(); await S.settle(200);
      check(where, `close up: ${name}: turning keeps it where it is on the screen`, worst < 1.5, `${r2(worst)} px at most`);
      check(where, `close up: ${name}: turning never goes into the body`, inside > 0.02, `${r2(inside * 100)} cm off the skin at least`);
    }
    check(where, 'none of that selected anything', (await S.picked()).length === 0);
    // --- a big move over the body from close up never goes through it ---
    await S.place([0, 1.1, 0.12], 0.1, 0, 1.5);
    let least = 1;
    for (const [dx, dy] of [[w * 0.4, 0], [w * 0.4, 0], [-w * 0.45, 0], [0, h * 0.4], [0, h * 0.4], [0, -h * 0.45]]) { await S.drag(cx, cy, dx, dy, { button: 'right' }); least = Math.min(least, (await S.cam()).gap); }
    check(where, 'moving along the body from close up stays outside it', least > 0.02, `${r2(least * 100)} cm off the skin at least`);
    // --- far limit, never lost ---
    await S.home(); await S.wheel(cx, cy, 120, 40);
    c = await S.cam(); check(where, 'zooming out stops at the far limit', c.radius < c.fit * 1.4 && c.radius > c.fit, `${r2(c.radius / c.fit)} times the whole figure`);
    for (let i = 0; i < 8; i++) await S.drag(cx, cy, w * 0.45, h * 0.4, { button: 'right', steps: 4 });
    c = await S.ev(() => window.__scene._bounds());
    check(where, 'moved as far as it goes, the body is still on screen', c.left < w - 20 && c.top < h - 20 && c.right > 20 && c.bottom > 20 && c.right > w * 0.49 + 0, `${Math.round(c.left)},${Math.round(c.top)} to ${Math.round(c.right)},${Math.round(c.bottom)} of ${w}x${h}`);
    // --- two clicks on empty space bring it back ---
    const empty = await S.ev(([W, H]) => { for (const [x, y] of [[4, 4], [W - 5, 4], [4, H - 5], [W - 5, H - 5]]) if (!window.__scene._hit(x, y)) return [x, y]; return null; }, [w, h]);
    if (empty) { await page.mouse.click(...empty); await page.waitForTimeout(60); await page.mouse.click(...empty); await S.settle(900); }
    c = await S.cam();
    check(where, 'a double click on empty space goes back to the whole figure', !!empty && Math.abs(c.radius - home.radius) < 0.01 && Math.hypot(...c.target.map((v, i) => v - home.target[i])) < 0.01 && (await S.picked()).length === 0, `distance ${r2(c.radius)} (home ${r2(home.radius)})`);
    // --- selecting still flies; a drag interrupts the flight ---
    await S.ev(() => window.__scene.select('eyes'));
    await page.waitForTimeout(250);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 20, cy, { steps: 4 });
    const m1 = await S.cam(); await page.waitForTimeout(600); const m2 = await S.cam();
    await page.mouse.up(); await S.settle();
    check(where, 'a drag interrupts the flight', Math.abs(m1.radius - m2.radius) < 0.02 && m2.radius > 0.6, `distance ${r2(m1.radius)} then ${r2(m2.radius)}`);
    await S.home(); await S.ev(() => window.__scene.select('eyes')); await S.settle(900);
    c = await S.cam(); check(where, 'a pick still flies to its part', c.radius < 1 && Math.abs(c.target[1] - 1.596) < 0.03, `distance ${r2(c.radius)}`);
    // --- frames only while something moves ---
    const f0 = await S.ev(() => window.__scene._stats().frames); await page.waitForTimeout(500);
    check(where, 'nothing is drawn while nothing moves', (await S.ev(() => window.__scene._stats().frames)) - f0 === 0);
    // --- fingers ---
    if (phone) {
      await S.place([0, 1.0, 0], 1.8, 0.2, 1.4);
      let a = await S.cam(), p = await S.hit(cx, cy);
      await S.touch([line([cx, cy], [cx + 70, cy + 30])]);
      let b = await S.cam(), q = await S.at(p);
      check(where, 'one finger turns, about the spot under it', Math.abs(a.theta - b.theta) > 0.3 && dist(q, { x: cx, y: cy }) < 1.5, `turned ${r2(a.theta - b.theta)}, spot ${r2(dist(q, { x: cx, y: cy }))} px off`);
      await S.place([0, 1.0, 0], 1.8, 0.2, 1.4);
      a = await S.cam(); p = await S.hit(cx, cy);
      await S.touch([line([cx - 40, cy], [cx - 10, cy + 25]), line([cx + 40, cy], [cx + 70, cy + 25])]);
      b = await S.cam(); q = await S.at(p);
      check(where, 'two fingers move it with them', dist(q, { x: cx + 30, y: cy + 25 }) < 3 && Math.abs(a.theta - b.theta) < 1e-6 && Math.abs((b.pos[0] - a.pos[0]) * Math.sin(a.phi) * Math.sin(a.theta) + (b.pos[1] - a.pos[1]) * Math.cos(a.phi) + (b.pos[2] - a.pos[2]) * Math.sin(a.phi) * Math.cos(a.theta)) < 0.03, `${r2(dist(q, { x: cx + 30, y: cy + 25 }))} px off the fingers`);
      await S.place([0, 1.0, 0], 1.8, 0.2, 1.4);
      const gx = cx, gy = cy - 40; p = await S.hit(gx, gy); a = await S.cam();
      await S.touch([line([gx - 25, gy], [gx - 75, gy]), line([gx + 25, gy], [gx + 75, gy])]);
      b = await S.cam(); q = await S.at(p);
      check(where, 'a pinch zooms towards the fingers', !!p && dist(q, { x: gx, y: gy }) < 3 && Math.abs(b.radius / a.radius - 1 / 3) < 0.08, `${p ? r2(dist(q, { x: gx, y: gy })) : '?'} px off, distance x ${r2(b.radius / a.radius)} (fingers x3 apart)`);
      check(where, 'fingers dragging never select', (await S.picked()).length === 0);
      await S.home();
      const g = await S.ev(() => window.__scene.screenPos('gut'));
      await page.touchscreen.tap(g.x, g.y); await page.waitForTimeout(200);
      check(where, 'a tap still selects', (await S.picked()).join() === 'gut');
    }
    check(where, 'no console errors or exceptions', S.errs.length === 0, S.errs.join(' | '));
    if (argOf('speed')) console.log('cam', JSON.stringify(await S.cam()));
  } finally { await S.ctx.close(); }
}

// The real page and one story view.
async function site(browser, where, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message || e)));
  try {
    await page.goto(ORIGIN + '/index.html');
    await page.waitForFunction(() => window.__scene && window.__scene.ready, null, { timeout: 30000 });
    await page.evaluate(() => window.__scene.ready); await page.waitForTimeout(800);
    const r = await page.evaluate(() => { const b = document.getElementById('scene').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    if (ctxOpts.hasTouch !== true) {
      await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2); await page.mouse.down({ button: 'right' }); await page.mouse.move(r.x + r.w / 2, 4, { steps: 8 });
      await page.mouse.move(r.x + r.w / 2 - 30, r.y + r.h / 2 - 20, { steps: 8 }); await page.mouse.up({ button: 'right' });
      check(where, 'a right drag on the real page opens nothing', (await page.evaluate(() => location.hash)) === '', '');
    }
    if (shots) for (const [name, t, d, th, ph] of SPOTS) {
      await page.evaluate((a) => window.__scene._place(...a), [t, d, th, ph]);
      await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
      if (ctxOpts.hasTouch !== true) for (let i = 0; i < (name === 'eye' ? 3 : 1); i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(60); }
      else if (name === 'eye') await page.evaluate((a) => window.__scene._place(...a), [t, 0.17, th, ph]);
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(shots, `${where.replace(/ /g, '-')}-${name.replace(/ /g, '-')}.png`) });
    }
    check(where, 'no exceptions', errs.length === 0, errs.join(' | '));
  } finally { await ctx.close(); }
}

// A story view: it turns all the way round and stays where it is left.
async function story(browser, where, ctxOpts) {
  const phone = !!ctxOpts.hasTouch, ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message || e)));
  const ready = () => page.waitForFunction(() => { const s = window.__sections && window.__sections.state(); return s && s.open && s.ready; }, null, { timeout: 60000 });
  try {
    await page.goto(ORIGIN + '/index.html?story=1#/lungs'); await ready();
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__sections.story().pause());
    const st = await page.evaluate(() => { const r = document.querySelector('.sec-stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const x = Math.round(st.x + st.w * 0.25), y = Math.round(st.y + st.h * 0.5), S = async (fn, arg) => page.evaluate(fn, arg);
    const look = () => S(() => { const o = window.__cam3; return o ? { yaw: o.yaw, pitch: o.pitch, x: o.x, y: o.y, zoom: o.zoom, m: o.m ? [...o.m] : null } : null; });
    const drag = async (x0, y0, dx, dy, button = 'left') => { await page.mouse.move(x0, y0); await page.mouse.down({ button }); await page.mouse.move(x0 + dx, y0 + dy, { steps: 6 }); await page.mouse.up({ button }); };
    const zero = async () => { await S(() => { const o = window.__cam3; if (o.reset) o.reset(); else { o.yaw = o.pitch = o.x = o.y = 0; o.zoom = 1; } }); await page.waitForTimeout(80); };
    const rest = (o) => !!o && Math.abs(o.yaw) + Math.abs(o.pitch) + Math.abs(o.x) + Math.abs(o.y) + Math.abs(o.zoom - 1) < 1e-3, J = (o) => JSON.stringify(o);
    const wheel = (px, py) => S(([p, q]) => { const e = new WheelEvent('wheel', { deltaY: -240, clientX: p, clientY: q, bubbles: true, cancelable: true }); document.querySelector('.sec-stage').dispatchEvent(e); return e.defaultPrevented; }, [px, py]);
    const twice = async () => { for (let k = 0; k < 2; k++) { if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await page.waitForTimeout(60); } await page.waitForTimeout(900); };
    const shot = async (n) => { const half = ctxOpts.viewport.width >= 900; return page.screenshot({ clip: { x: st.x + (n && half ? st.w / 2 : 0), y: st.y, width: half ? st.w / 2 : st.w, height: st.h } }); };
    await S(() => window.__sections.story().go(3)); await page.waitForTimeout(300);
    const before = [await shot(0), await shot(1)];
    await drag(x, y, 60, 0);
    const a = await look(); await page.waitForTimeout(200);
    check(where, 'left drag turns', a && Math.abs(a.yaw) > 0.2 && Math.abs(a.x) < 1e-6, J(a));
    check(where, 'every half shown turns', !before[0].equals(await shot(0)) && !before[1].equals(await shot(1)));
    await page.waitForTimeout(5500);
    let o = await look();
    check(where, 'left alone, the view stays where it was put', !!o && Math.abs(o.yaw - a.yaw) < 1e-9, J(a.yaw) + ' then ' + J(o && o.yaw));
    await S(() => window.__sections.story().play()); await page.waitForTimeout(3000);
    o = await look(); await S(() => window.__sections.story().pause());
    check(where, 'the story playing on keeps it too', !!o && Math.abs(o.yaw - a.yaw) < 1e-9, J(o && o.yaw));
    await zero(); for (let k = 0; k < 14; k++) await drag(x, y, 90, 0);
    o = await look(); check(where, 'it turns all the way round', o.yaw < -2 * Math.PI, J(o.yaw));
    await zero(); for (let k = 0; k < 8; k++) await drag(x, y, 0, 100);
    o = await look(); check(where, 'it tips up to straight down on it, nearly', o.pitch > 1.2 && o.pitch < 1.6, J(o.pitch));
    const top = o.pitch; await drag(x, y, 0, -20); o = await look();
    check(where, 'and comes back at once from there', top - o.pitch > 0.1, J(top - o.pitch));
    await zero(); for (let k = 0; k < 8; k++) await drag(x, y, 0, -100);
    o = await look(); check(where, 'and up to it from below', o.pitch < -1.2 && o.pitch > -1.8, J(o.pitch));
    await twice(); o = await look(); check(where, phone ? 'a double tap brings it back' : 'a double click brings it back', rest(o), J(o));
    await drag(x, y, 40, 20, 'right'); o = await look();
    check(where, 'right drag moves it with the hand', Math.abs(o.x - 80 / st.h) < 0.01 && Math.abs(o.y - 40 / st.h) < 0.01 && !o.yaw, J(o));
    const m = o.m; await drag(x, y, 80, 30); o = await look();
    check(where, 'turning keeps the spot it was moved to in the middle', !!m && m.join() === o.m.join() && Math.abs(o.yaw) > 0.3, J(o));
    await twice(); await twice(); o = await look(); check(where, 'a moved view comes back as well', rest(o), J(o));
    for (const [label, fx] of ctxOpts.viewport.width >= 900 ? [['left half', 0.1], ['right half', 0.6]] : [['view', 0.2]]) {
      await zero();
      const half = ctxOpts.viewport.width >= 900 ? st.w / 2 : st.w, px = st.x + st.w * fx, py = st.y + st.h * 0.3, took = await wheel(px, py);
      o = await look();
      const mx = (((px - st.x) % half) - half / 2) * 2 / st.h, my = (0.3 - 0.5) * 2;
      check(where, 'the wheel zooms about the spot under it: ' + label, took && o.zoom < 0.75 && Math.abs(o.x + mx * (1 - o.zoom)) < 0.02 && Math.abs(o.y + my * (1 - o.zoom)) < 0.02, J({ ...o, want: [-mx * (1 - o.zoom), -my * (1 - o.zoom)] }));
    }
    await zero(); await drag(x, y, 60, 0);
    await S(() => { const s = window.__sections.story(); s.go(s.total); }); await page.waitForTimeout(100);
    await S(() => document.querySelector('.k-play').click()); await page.waitForTimeout(250);
    o = await look(); check(where, 'Replay brings it back', rest(o), J(o));
    await page.goto('about:blank'); await page.goto(ORIGIN + '/index.html?story=1#/gut'); await ready(); await page.waitForTimeout(800);
    await S(() => window.__sections.story().pause()); await drag(x, y, 60, 0); const left = await look();
    await S(() => document.querySelector('[data-sec="next"]').click()); await page.waitForTimeout(400); await page.waitForFunction(() => window.__sections.state().i === 1); await ready();
    await page.waitForTimeout(300); o = await look();
    check(where, 'the next story starts as it was made', !!left && Math.abs(left.yaw) > 0.2 && !!o && rest(o), J([left && left.yaw, o]));
    const menu = await S(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.querySelector('.sec-stage').dispatchEvent(e); return e.defaultPrevented; });
    check(where, 'no context menu', menu || !o);
    // the wheel or finger over a picture must never stand between him and something to read
    const scroll = await S(() => {
      const st = document.querySelector('.sec-stage'), can = (e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1, all = [...document.querySelectorAll('#section *, #section')].filter((e) => e.getClientRects().length);
      const free = all.filter(can).map((e) => { const w = new WheelEvent('wheel', { deltaY: 60, bubbles: true, cancelable: true }); e.dispatchEvent(w); return [e.className, w.defaultPrevented]; });
      return { around: all.filter((e) => can(e) && e.contains(st)).length, page: document.documentElement.scrollHeight - innerHeight, free, off: ['.sec-top', '.sec-title', '.sec-caption'].filter((q) => { const e = document.querySelector(q); if (!e || !e.getClientRects().length) return false; const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.top < -1; }) };
    });
    check(where, 'nothing to scroll lies behind the picture, and lists beside it still scroll', !scroll.around && scroll.page <= 0 && !scroll.off.length && scroll.free.every((f) => !f[1]), J(scroll));
    check(where, 'no exceptions', errs.length === 0, errs.join(' | '));
  } finally { await ctx.close(); }
}

const browser = await (engine === 'chrome' ? pw.chromium.launch({ channel: 'chrome', headless: true, args: process.env.SOFT ? [] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }) : pw.webkit.launch({ headless: true }));
try {
  const phone = { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } };
  if (engine === 'chrome') delete phone.defaultBrowserType;
  const want = (n) => !only || n.includes(only);
  if (want('scene phone')) await scene(browser, 'scene phone', phone, 393, 300, true);
  if (want('scene laptop')) await scene(browser, 'scene laptop', { viewport: { width: 1440, height: 900 } }, 900, 800, false);
  if (want('page phone') && shots) await site(browser, 'page phone', phone);
  if (want('page laptop')) await site(browser, 'page laptop', { viewport: { width: 1440, height: 900 } });
  if (want('story laptop')) await story(browser, 'story laptop', { viewport: { width: 1440, height: 900 } });
  if (want('story small')) await story(browser, 'story small laptop', { viewport: { width: 1366, height: 768 } });
  if (want('story phone')) await story(browser, 'story phone', phone);
} finally { await browser.close(); server.close(); }
console.log(`\n${passed}/${passed + failed} passed, ${failed} failed (${engine})`);
process.exit(failed ? 1 : 0);
