// The Perfect Human: the frame every part's section plugs into. Contract: docs/sections-plan.md.
//
// 2026-11-30, Tim: "Every single change and whatnot should have clear visuals showing everything, not
// just wording. Bringing the user to different sections of the cite or something could help organize all
// this. Maybe clicking on the specific organ would enter you into that section and a simple back arrow
// brings you back."
//
// The frame owns the chrome (back arrow, title, Original | Perfect switch, moving between changes,
// caption) and the address (#/eyes, #/eyes/flicker). A part's module (sections/<id>.js) owns only its
// demos; it is fetched the first time that section is opened. A part has a section when sections/index.js
// names a file for it; every other part keeps the text panel.

const V = new URL(import.meta.url).searchParams.get('v') || '';
const Q = V ? '?v=' + encodeURIComponent(V) : '';
const kit = await import('./kit.js' + Q);
const { SECTIONS } = await import('../sections/index.js' + Q);

const SIDES = ['original', 'perfect'];
const SIDE_NAMES = ['Original', 'Perfect'];
const ENTER_MS = 500;     // the camera eases to the organ first (js/scene.js takes about 0.6 s), then the section comes in
const LEAVE_MS = 340;
const RETRY_MS = 10000;   // a section whose file could not be loaded shows the text panel this long, or until the signal is back
const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.3 1-1.3 1.9"/><path d="M12 16.9v.1"/></svg>',
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Same two no-break rules as js/app.js, so Tim's numbers never split across lines.
const txt = (s) => esc(s).replace(/(\d)–(?=\d)/g, '$1–⁠').replace(/(\d) (?=(?:Hz|cc|W|µm|billion)\b)/g, '$1 ');

// opts: { parts, app (element), pick(id), picked(), refresh(), sceneOk() }
export function createSections(opts) {
  const byId = new Map(opts.parts.map((p) => [p.id, p]));
  const broken = new Set();          // parts whose module failed to load: they fall back to the text panel
  const mods = new Map();            // part id -> Promise<demos[]>
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const st = { part: null, demos: null, i: -1, side: 0, scope: null, handle: null, split: false, open: false, ready: false, tip: false };
  const safari = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)\//.test(navigator.userAgent);
  let sizeTimer = 0;
  let root = null, el = null, sw = null, seq = 0, mountSeq = 0, timer = 0, routing = false, ro = null;

  const has = (id) => !!id && !!SECTIONS[id] && byId.has(id) && !broken.has(id);

  function load(id) {
    if (!mods.has(id)) {
      mods.set(id, import('../sections/' + SECTIONS[id] + Q).then((m) => {
        if (!Array.isArray(m.demos) || !m.demos.length) throw new Error('sections/' + SECTIONS[id] + ' exports no demos');
        return m.demos;
      }));
    }
    return mods.get(id);
  }

  /* ---------- the screen (built once, on the first open) ---------- */
  function build() {
    root = document.createElement('div');
    root.className = 'sec';
    root.id = 'section';
    root.hidden = true;
    root.innerHTML = `
      <header class="sec-top">
        <button type="button" class="icon-btn" data-sec="back" aria-label="Back to the body">${ICON.back}</button>
        <h2 class="sec-part"></h2>
        <span class="sec-kicker" hidden>Trade-off</span>
        <button type="button" class="icon-btn sec-help" data-sec="help" aria-label="How to use this" aria-expanded="false" hidden>${ICON.help}</button>
      </header>
      <nav class="sec-list" aria-label="Changes"></nav>
      <h3 class="sec-title" aria-live="polite"></h3>
      <div class="sec-stage-wrap">
        <div class="sec-stage"></div>
        <div class="sec-halves" hidden><div class="sec-half"><b>Original</b><span></span></div><div class="sec-half"><b>Perfect</b><span></span></div></div>
        <p class="sec-tip" hidden></p>
      </div>
      <div class="sec-switch"></div>
      <div class="sec-controls"></div>
      <div class="sec-caption"><p class="sec-cap"></p><p class="sec-from"></p></div>
      <div class="sec-nav">
        <button type="button" class="icon-btn" data-sec="prev" aria-label="Previous change">${ICON.back}</button>
        <div class="sec-dots"></div>
        <button type="button" class="icon-btn" data-sec="next" aria-label="Next change">${ICON.next}</button>
      </div>`;
    const q = (s) => root.querySelector(s);
    el = {
      part: q('.sec-part'), kicker: q('.sec-kicker'), help: q('.sec-help'), list: q('.sec-list'), title: q('.sec-title'),
      wrap: q('.sec-stage-wrap'), stage: q('.sec-stage'), halves: q('.sec-halves'), tip: q('.sec-tip'),
      sw: q('.sec-switch'), controls: q('.sec-controls'), cap: q('.sec-cap'), from: q('.sec-from'), dots: q('.sec-dots'),
      prev: q('[data-sec="prev"]'), next: q('[data-sec="next"]'), back: q('[data-sec="back"]'),
    };
    sw = kit.segmented(el.sw, { label: 'Which human', options: SIDE_NAMES, value: 0, onChange: (i) => setSide(i) });
    root.addEventListener('click', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (st.tip && !t.closest('[data-sec="help"]')) setTip(false);
      const act = t.closest('[data-sec]')?.dataset.sec;
      if (act === 'back') back();
      else if (act === 'prev') go(st.i - 1);
      else if (act === 'next') go(st.i + 1);
      else if (act === 'help') setTip(!st.tip);
      else if (act === 'go') go(+t.closest('[data-sec]').dataset.i);
    });
    document.body.appendChild(root);
    // The stage is the only thing that changes size (rotation, window resize); the demo follows it.
    ro = new ResizeObserver(() => fitStage());
    ro.observe(el.stage);
  }

  const wantsSplit = (demo, w, h) => demo.split !== false && demo.sides !== false && w >= 760 && w / h >= 1.5;

  function fitStage() {
    if (!st.scope || !st.open) return;
    const w = el.stage.clientWidth, h = el.stage.clientHeight;
    if (w < 1 || h < 1) return;
    const demo = st.demos[st.i];
    if (wantsSplit(demo, w, h) !== st.split) { mount(st.i); return; }   // crossed between one view and two: start the demo again
    st.scope.fit(w, h);
    try { if (st.handle && st.handle.resize) st.handle.resize(w, h); } catch (e) { console.error(e); }
    // Safari's engine shows a WebGL picture on and off after its canvas changes size (measured 2026-11-30): build it again
    // once the turn has settled. Other browsers redraw fine, and keep their place in the story.
    if (safari && st.scope.gl && (w !== st.w || h !== st.h)) {
      const scope = st.scope;
      clearTimeout(sizeTimer);
      sizeTimer = setTimeout(() => { if (st.scope === scope && st.open) mount(st.i); }, 350);
    }
  }

  /* ---------- one demo on the stage ---------- */
  function unmount() {
    mountSeq++;
    const { scope, handle } = st;
    st.scope = null; st.handle = null; st.ready = false;
    if (el) delete el.stage.dataset.ready;
    try { if (handle && handle.destroy) handle.destroy(); } catch (e) { console.error(e); }
    if (scope) scope.dispose();
    if (el) { el.stage.replaceChildren(); el.controls.replaceChildren(); delete el.stage.dataset.nogl; }
  }

  // The outgoing picture stays for a moment as a copy that fades and drifts off, so one screen melts into the next.
  function keepPicture(dir) {
    if (reduced.matches || !st.scope || !st.ready) return;
    const w = el.stage.clientWidth, h = el.stage.clientHeight, list = [...el.stage.querySelectorAll('canvas')];
    if (!list.length || w < 1) return;
    for (const old of el.wrap.querySelectorAll('.sec-ghost')) old.remove();
    const c = document.createElement('canvas');
    c.className = 'sec-ghost'; c.width = w; c.height = h; c.style.setProperty('--dir', dir);
    try { kit.drawNow(); const g = c.getContext('2d'); for (const k of list) g.drawImage(k, 0, 0, w, h); } catch { return; }
    c.addEventListener('animationend', () => { c.width = c.height = 0; c.remove(); });
    el.wrap.insertBefore(c, el.halves);
  }

  const capOf = (demo, side) => (typeof demo.caption === 'string' ? demo.caption : (demo.caption && demo.caption[side]) || '');

  function paintText() {
    const part = byId.get(st.part), demo = st.demos[st.i];
    const trade = part.tradeoffs.includes(demo.title);
    el.kicker.hidden = !trade;
    el.title.innerHTML = txt(demo.title);
    el.title.classList.toggle('long', demo.title.length > 62);
    el.help.hidden = !demo.help;
    el.tip.textContent = demo.help || '';
    const sides = demo.sides !== false;
    root.classList.toggle('split', st.split);
    root.classList.toggle('no-sides', !sides);
    el.halves.hidden = !st.split;
    const perSide = demo.caption && typeof demo.caption === 'object';
    if (st.split) {
      el.halves.children[0].lastElementChild.innerHTML = perSide ? txt(capOf(demo, 'original')) : '';
      el.halves.children[1].lastElementChild.innerHTML = perSide ? txt(capOf(demo, 'perfect')) : '';
      el.cap.innerHTML = perSide ? '' : txt(capOf(demo, 'perfect'));
    } else {
      el.cap.innerHTML = txt(capOf(demo, sides ? SIDES[st.side] : 'perfect'));
    }
    const from = (demo.borrowed || []).filter((a) => part.borrowed.some((b) => b.animal === a));
    el.from.innerHTML = from.length ? `<span>Borrowed from</span> ${from.map(esc).join(' · ')}` : '';
    el.prev.disabled = st.i <= 0;
    el.next.disabled = st.i >= st.demos.length - 1;
    for (const d of root.querySelectorAll('[data-sec="go"]')) {
      if (+d.dataset.i === st.i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    }
  }

  function paintNav() {
    const part = byId.get(st.part);
    el.part.textContent = part.name;
    const isTrade = (d) => part.tradeoffs.includes(d.title);
    let seenTrade = false;
    el.list.innerHTML = st.demos.map((d, i) => {
      const head = isTrade(d) && !seenTrade ? '<h4>Trade-offs</h4>' : '';
      if (isTrade(d)) seenTrade = true;
      return `${head}<button type="button" class="sec-item" data-sec="go" data-i="${i}">${txt(d.title)}</button>`;
    }).join('');
    el.dots.innerHTML = st.demos.map((d, i) => `<button type="button" class="sec-dot${isTrade(d) ? ' trade' : ''}" data-sec="go" data-i="${i}" aria-label="${esc(d.title)}"></button>`).join('');
  }

  async function mount(i) {
    unmount();
    const my = mountSeq;
    st.i = i;
    const demo = st.demos[i];
    const w = el.stage.clientWidth, h = el.stage.clientHeight;
    st.w = w; st.h = h;
    st.split = wantsSplit(demo, w, h);
    if (demo.sides === false) st.side = 0;
    setTip(false);
    paintText();
    sw.set(st.side);
    const scope = kit.createScope({
      stage: el.stage, controls: el.controls, side: SIDES[st.side], split: st.split, reducedMotion: reduced.matches,
      asset: (p) => new URL('../assets/sections/' + p, import.meta.url).href + Q,
    });
    scope.accent = kit.tokens().accent;
    scope.part = byId.get(st.part);
    scope.onContextRestored = () => { if (st.scope === scope) mount(st.i); };
    st.scope = scope;
    root.classList.add('loading');
    el.stage.classList.remove('swap');
    void el.stage.offsetWidth;
    el.stage.classList.add('swap');           // the new picture fades in; the box itself never moves
    try {
      const handle = await demo.mount(scope);
      if (my !== mountSeq) { try { if (handle && handle.destroy) handle.destroy(); } catch { /* already gone */ } return; }
      st.handle = handle || null;
    } catch (e) {
      console.error('section visual failed', e);
      if (my !== mountSeq) return;
      root.classList.remove('loading');
    }
    // "Ready" = mounted, every photo loaded, and a frame drawn since. The tests wait for this.
    let zeroAt = -1;
    const check = () => {
      if (my !== mountSeq) return;
      if (scope.pending === 0) {
        if (zeroAt < 0) { zeroAt = scope.frames; scope.invalidate(); }
        else if (scope.frames > zeroAt || el.stage.dataset.nogl) { st.ready = true; scope.settled = true; scope.invalidate(); el.stage.dataset.ready = '1'; root.classList.remove('loading'); return; }
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }

  function setSide(i) {
    if (i === st.side) return;
    st.side = i;
    sw.set(i);
    if (!st.scope) return;
    st.scope.setSide(SIDES[i]);
    try { if (st.handle && st.handle.setSide) st.handle.setSide(SIDES[i]); } catch (e) { console.error(e); }
    paintText();
  }

  function setTip(open) {
    st.tip = !!open && !!el && !el.help.hidden;
    if (!el) return;
    el.tip.hidden = !st.tip;
    el.help.setAttribute('aria-expanded', st.tip ? 'true' : 'false');
  }

  // Moving between the changes of one part. It replaces the address instead of adding to history, so the
  // browser's Back always leaves the section in one step ("a simple back arrow brings you back").
  function go(i) {
    if (!st.demos || i < 0 || i >= st.demos.length || i === st.i) return;
    keepPicture(i > st.i ? 1 : -1);
    mount(i);
    history.replaceState(history.state, '', '#/' + st.part + (i ? '/' + st.demos[i].id : ''));
  }

  /* ---------- opening and closing ---------- */
  function reveal() {
    clearTimeout(timer);
    root.hidden = false;
    void root.offsetWidth;
    root.classList.add('in');
    opts.app.inert = true;
    st.open = true;
    if (opts.rest) opts.rest(true);                           // the body behind it stops drawing
    el.back.focus({ preventScroll: true });
    if (st.scope) { st.scope.resume(); fitStage(); }
  }

  async function show(part, demoId, wait) {
    if (!root) build();
    if (st.part === part && (st.open || timer)) {             // already here (or on the way): maybe another change was asked for
      if (st.demos && demoId) { const k = st.demos.findIndex((d) => d.id === demoId); if (k >= 0 && k !== st.i) mount(k); }
      return;
    }
    const my = ++seq;
    clearTimeout(timer);
    unmount();
    st.part = part; st.demos = null; st.i = -1; st.side = 0;
    root.dataset.section = part;   // not data-part: js/app.js treats a click inside [data-part] as a pick of that part
    root.classList.add('loading');
    el.part.textContent = byId.get(part).name;
    el.title.textContent = ''; el.cap.textContent = ''; el.from.textContent = ''; el.list.textContent = ''; el.dots.textContent = '';
    el.kicker.hidden = true; el.help.hidden = true;
    const shown = new Promise((r) => { if (wait > 0) timer = setTimeout(() => { timer = 0; r(); }, wait); else r(); });
    const loaded = load(part).then((d) => d, (e) => { console.error('section failed to load', e); return null; });
    await shown;
    if (my !== seq) return;
    reveal();
    const demos = await loaded;
    await kit.breathe();                                      // the section is on screen before its picture is built
    if (my !== seq) return;
    if (!demos) {                                             // the module is missing or broken: this part goes back to the text panel
      broken.add(part);
      setTimeout(() => broken.delete(part), RETRY_MS);       // it may only have been the signal: the next tap tries again
      mods.delete(part);
      hide(true);
      history.replaceState(null, '', location.pathname + location.search);
      opts.refresh();
      return;
    }
    st.demos = demos;
    root.classList.toggle('few', demos.length < 3);          // one or two changes: no column for a list that would be mostly empty
    root.classList.toggle('single', demos.length === 1);     // one change: nothing to move between
    paintNav();
    const k = demoId ? demos.findIndex((d) => d.id === demoId) : 0;
    await mount(k >= 0 ? k : 0);
  }

  function hide(now) {
    seq++;
    // Already closed or on the way out (Back fires both popstate and hashchange): leave the closing timer alone,
    // or the faded-out section would stay mounted on top of the body.
    if (!root || (!st.open && !st.part)) { st.part = null; return; }
    clearTimeout(timer); timer = 0;
    const wasOpen = st.open;
    st.open = false; st.part = null;
    opts.app.inert = false;
    if (opts.rest) opts.rest(false);
    root.classList.remove('in');
    if (st.scope) st.scope.pause();
    const end = () => { timer = 0; root.hidden = true; unmount(); st.demos = null; st.i = -1; };
    if (now || !wasOpen || reduced.matches) end(); else timer = setTimeout(end, LEAVE_MS);
  }

  /* ---------- the address: #/eyes or #/eyes/flicker ---------- */
  function parse() {
    const m = /^#\/([a-z]+)(?:\/([a-z0-9-]+))?$/.exec(location.hash);
    return m && has(m[1]) ? { part: m[1], demo: m[2] || null } : null;
  }

  // The address changed (Back, Forward, a typed or shared link) or the page has just loaded.
  function fromUrl(initial) {
    const r = parse();
    routing = true;
    try {
      if (r) {
        if (opts.picked() !== r.part) opts.pick(r.part);
        show(r.part, r.demo, 0);
      } else {
        hide(initial);
        if (has(opts.picked())) opts.pick(null);   // back at the body, as it was: nothing picked
      }
    } finally { routing = false; }
  }

  // js/app.js calls this on every pick (list, 3D tap, Escape).
  function sync(id) {
    if (routing) return;
    if (has(id)) {
      if (st.part === id) return;
      // a second pick while the first section is still on its way in takes its place in history
      if (st.part && history.state && history.state.phSection) history.replaceState({ phSection: true }, '', '#/' + id);
      else history.pushState({ phSection: true }, '', '#/' + id);
      show(id, null, opts.sceneOk() && !reduced.matches ? ENTER_MS : 0);
    } else if (st.part) back();
  }

  let leaving = false;   // one Back per press: a double tap must not walk out of the site
  function back() {
    if (history.state && history.state.phSection) { if (!leaving) { leaving = true; history.back(); } }   // the same step the browser's Back takes
    else { history.replaceState(null, '', location.pathname + location.search); fromUrl(false); }   // came in by a link: no earlier page of ours
  }

  addEventListener('popstate', () => { leaving = false; fromUrl(false); });
  addEventListener('hashchange', () => fromUrl(false));
  addEventListener('online', () => broken.clear());
  document.addEventListener('keydown', (e) => {
    if (!st.open) return;
    if (e.key === 'Escape' && st.tip) { setTip(false); e.stopImmediatePropagation(); return; }
    if (e.target instanceof HTMLInputElement) return;         // a slider keeps its own arrow keys
    if (e.key === 'ArrowRight') go(st.i + 1);
    else if (e.key === 'ArrowLeft') go(st.i - 1);
  }, true);

  const api = {
    has, sync, back,
    start: () => fromUrl(true),
    get open() { return st.open; },
    get part() { return st.part; },      // the section that is open or on its way in
    // for headless tests
    story: () => (st.scope && st.scope.storyState) || null,
    state: () => ({ part: st.part, demo: st.demos && st.i >= 0 ? st.demos[st.i].id : null, i: st.i, count: st.demos ? st.demos.length : 0, side: SIDES[st.side], mix: st.scope ? st.scope.mix : null, split: st.split, open: st.open, ready: st.ready, story: (() => { const s = st.scope && st.scope.storyState; return s ? { t: s.t, beat: s.beat, playing: s.playing, total: s.total, starts: s.starts, still: s.still, labels: s.beats.map((b) => b.label) } : null; })(), ...kit.stats() }),
  };
  return api;
}
