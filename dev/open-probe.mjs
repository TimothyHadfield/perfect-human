// How long does opening a section hold the page up? Opens a part several times (fresh page each) and prints the
// blocked stretches of the main thread; in Chromium also the functions that used the time.
//   node dev/open-probe.mjs <site root> <webkit|chromium> <part> [times] [prof]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const [rootArg, engine, part, times = '3', prof = ''] = process.argv.slice(2);
const root = path.resolve(rootArg);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  try { let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (rel.endsWith('/')) rel += 'index.html'; const body = await readFile(path.join(root, rel)); res.writeHead(200, { 'content-type': MIME[path.extname(rel)] || 'application/octet-stream' }); res.end(body); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await pw[engine].launch(engine === 'chromium' ? { headless: true, channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-shader-disk-cache', '--disable-gpu-program-cache'] } : { headless: true });
const o = engine === 'webkit' ? { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } } : { viewport: { width: 1440, height: 900 } };
for (let n = 0; n < +times; n++) {
  const ctx = await browser.newContext(o);
  await ctx.addInitScript(() => {
    // Every long stretch, named after the GL / page calls that took the time inside it.
    const P = window.__op = { busy: 0, gaps: [], on: false, calls: {}, t0: 0 };
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const k of Object.getOwnPropertyNames(C.prototype)) {
      const d = Object.getOwnPropertyDescriptor(C.prototype, k);
      if (typeof d.value !== 'function') continue;
      const f = d.value;
      C.prototype[k] = function (...a) { if (!P.on) return f.apply(this, a); const t = performance.now(), r = f.apply(this, a), dt = performance.now() - t; if (dt > 2) { const e = P.calls[k] || (P.calls[k] = [0, 0, 0]); e[0]++; e[1] += dt; e[2] = Math.max(e[2], dt); if (dt > 80) P.gaps.push([Math.round(performance.now() - P.t0), k, Math.round(dt)]); } return r; };
    }
    let last = performance.now();
    const beat = new MessageChannel();
    beat.port1.onmessage = () => { const t = performance.now(); P.last = t; const from = Math.max(last, P.t0); if (P.on && t - from > 80) P.gaps.push([Math.round(t - P.t0), 'BLOCKED', Math.round(t - from)]); if (t - last > 250) P.busy = t; last = t; setTimeout(() => beat.port2.postMessage(0), 0); };
    beat.port2.postMessage(0);
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(90000);
  await page.goto(base);
  await page.waitForFunction(() => '__scene' in window && !!window.__sections);
  await page.evaluate(() => window.__scene && window.__scene.ready);
  // the body page itself is busy for seconds after loading (a busy laptop, software drawing): wait for 1.5 s without a long stretch
  await page.waitForFunction(() => performance.now() - window.__op.busy > 1500 && performance.now() > 3000, null, { polling: 100, timeout: 40000 }).catch(() => console.log('   (the page never went quiet)'));
  if (n === 0) console.log(await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'); const s = (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?') + '  parallel compile: ' + !!g.getExtension('KHR_parallel_shader_compile'); g.getExtension('WEBGL_lose_context').loseContext(); return s; }));
  let cdp = null;
  if (prof && engine === 'chromium') { cdp = await ctx.newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  await page.evaluate((p) => { const P = window.__op; P.t0 = performance.now(); P.on = true; document.querySelector(`#list [data-part="${p}"]`).click(); }, part);
  await page.waitForFunction(() => window.__sections.state().ready);
  const ready = await page.evaluate(() => Math.round(performance.now() - window.__op.t0));
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ gaps: window.__op.gaps, calls: window.__op.calls }));
  console.log(`open ${n + 1}: ready ${ready} ms, longest blocked ${Math.max(0, ...r.gaps.filter((g) => g[1] === 'BLOCKED').map((g) => g[2]))} ms   ` + r.gaps.map((g) => `${g[1]} ${g[2]}@${g[0]}`).join('  '));
  console.log('   calls: ' + Object.entries(r.calls).sort((a, b) => b[1][1] - a[1][1]).slice(0, 6).map(([k, e]) => `${k} x${e[0]} ${Math.round(e[1])} (max ${Math.round(e[2])})`).join('  '));
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    const self = new Map(), by = new Map(profile.nodes.map((q) => [q.id, q]));
    profile.samples.forEach((id, i) => { const f = by.get(id).callFrame, k = f.functionName + ' ' + f.url.split('/').pop().split('?')[0] + ':' + f.lineNumber; self.set(k, (self.get(k) || 0) + profile.timeDeltas[i] / 1000); });
    console.log('   ' + [...self].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${Math.round(v)}`).join('\n   '));
  }
  await ctx.close();
}
await browser.close(); server.close();
