// Why does a section screen mount again? (headless WebKit)   node dev/remount-probe.mjs [--root <dir>]
// Prints, for ears/echo opened alone, after senses, and paused: every lost or restored graphics context and every new story.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)(path.join(os.homedir(), '.claude/tools/node_modules/playwright'));
const i = process.argv.indexOf('--root'), ROOT = path.resolve(i > 0 ? process.argv[i + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await pw.webkit.launch({ headless: true });
try {
  for (const way of [['ears/echo'], ['senses/infrared', 'senses/magnetic', 'senses/cortex', 'ears/echo'], ['cells/' /* the first screen */, 'ears/echo']]) {
    const ctx = await browser.newContext({ ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } }), page = await ctx.newPage();
    page.on('console', (m) => console.log('   console', m.type(), m.text().slice(0, 200)));
    await page.addInitScript(() => {
      window.__log = []; const t0 = performance.now(), say = (s) => window.__log.push(((performance.now() - t0) / 1000).toFixed(2) + ' ' + s);
      const add = (cv) => { if (cv.__seen) return; cv.__seen = 1; const at = location.hash || 'body'; for (const e of ['webglcontextlost', 'webglcontextrestored']) cv.addEventListener(e, () => say(`${e} (canvas of ${at}, on the page: ${cv.isConnected})`)); };
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { const g = get.call(this, k, ...a); if (/webgl/.test(k) && !this.__seen) { say('context made for ' + (location.hash || 'body')); add(this); } return g; };
      let last = null; setInterval(() => { const s = window.__sections && window.__sections.story(); if (s && s !== last) { last = s; say('new story, ready ' + window.__sections.state().ready + ' ' + location.hash); } }, 20);
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction(() => window.__scene && window.__scene._stats && window.__scene._stats().loaded);
    for (const at of way) {
      await page.evaluate((h) => { location.hash = h; }, '#/' + at);
      await page.waitForFunction((d) => { const s = window.__sections.state(); return s.open && s.ready && (s.part + '/' + s.demo).startsWith(d); }, at);
      await page.evaluate(() => { window.__log.push('-- ready'); const s = window.__sections.story(); if (s) s.pause(); });
      await page.waitForTimeout(3000);
    }
    console.log('== ' + way.join(' > ') + '\n' + (await page.evaluate(() => window.__log)).join('\n'));
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }
console.log('0 failed');
