// The Perfect Human: the page around the 3D figure (list of parts, detail panel, help sheet).
// Contract with the 3D module and the content file: docs/v1-plan.md.
//
// 2026-11-29, Tim: "Just build the repository with the simple 3D human design that you can select the
// specific parts of the body and it will talk to you about it." Read as: pick a part (in 3D or by name)
// and the page shows text about it (direction.md), so both ways of picking end in the same state.

// One build stamp: index.html puts ?v= on this file, and it is passed on so a new build never pairs
// with a cached data or scene file.
const V = new URL(import.meta.url).searchParams.get('v') || '';
const Q = V ? '?v=' + encodeURIComponent(V) : '';
const { PARTS, TIERS, INTRO } = await import('../data/parts.js' + Q);

const KEY = 'perfect-human:v1';
const byId = new Map(PARTS.map((p) => [p.id, p]));
const $ = (id) => document.getElementById(id);
const el = { app: $('app'), list: $('list'), panel: $('panel'), scene: $('scene'), note: $('sceneNote'), load: $('sceneLoad'), help: $('help'), about: $('helpAbout'), build: $('helpBuild') };
const wide = matchMedia('(min-width: 900px)');

const state = {
  picked: null,        // part id or null
  help: false,         // help sheet open
  build: V,            // build stamp shown in the help sheet (version.json replaces it once fetched)
  scene: 'loading',    // 'loading' | 'ok' | 'none'
};
let scene = null;      // the object js/scene.js returns, or null
let shown;             // which part the panel currently shows (undefined = never rendered)
let helpTimer = 0;
// 2026-11-30, Tim: "Maybe clicking on the specific organ would enter you into that section and a simple
// back arrow brings you back." A part with a section of visuals (js/sections.js, docs/sections-plan.md)
// opens it on a pick; every other part keeps the text panel. If the frame fails to load, all parts do.
let sections = null;
const hasSection = (id) => !!sections && sections.has(id);

/* ---------- helpers ---------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// esc() plus two no-break rules, so Tim's numbers never split across lines ("~2–" / "3x", "~60" / "Hz").
function txt(s) {
  return esc(s).replace(/(\d)–(?=\d)/g, '$1–⁠').replace(/(\d) (?=(?:Hz|cc|W|µm|billion)\b)/g, '$1 ');
}
function loadPick() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && typeof v.picked === 'string' && byId.has(v.picked) ? v.picked : null; // an id that no longer exists is ignored
  } catch { return null; }
}
function savePick() {
  // a section is remembered by the address (#/eyes), not here, so a plain visit never opens one by itself
  try { localStorage.setItem(KEY, JSON.stringify({ picked: hasSection(state.picked) ? null : state.picked })); } catch { /* storage blocked: the page still works */ }
}
// The 3D module may be missing or broken; nothing it does may break the page.
function sceneCall(name, ...args) {
  try { return scene && typeof scene[name] === 'function' ? scene[name](...args) : undefined; } catch { return undefined; }
}
const ICON_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

/* ---------- render ---------- */
function renderList() {
  if (!el.list.childElementCount) { // built once, so a focused name is never re-created
    el.list.innerHTML = PARTS.map((p) => `<button type="button" class="part" data-part="${esc(p.id)}">${esc(p.name)}</button>`).join('');
  }
  for (const b of el.list.children) {
    if (b.dataset.part === state.picked) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
}

const bullets = (items) => `<ul class="bullets">${items.map((t) => `<li>${txt(t)}</li>`).join('')}</ul>`;

function renderPanel() {
  const text = hasSection(state.picked) ? null : state.picked; // a part with a section opens it instead of this panel
  el.app.classList.toggle('picked', !!text);
  if (shown === text) return; // same part: nothing re-renders, nothing moves
  shown = text;
  const p = byId.get(text);
  if (!p) { // laptop only (on a phone this area is the list)
    el.panel.innerHTML = `<div class="empty"><p class="intro">${esc(INTRO)}</p><p class="hint">Pick a part</p></div>`;
    return;
  }
  // Sections with nothing in them are left out: where Tim's notes are silent the page stays silent.
  const today = p.today.length ? `<section class="col today"><h3>Human today</h3>${bullets(p.today)}</section>` : '';
  const perfect = p.perfect.length ? `<section class="col perfect"><h3>Perfect human</h3>${bullets(p.perfect)}</section>` : '';
  const borrowed = p.borrowed.length
    ? `<section class="block"><h3>Borrowed from</h3><ul class="chips">${p.borrowed.map((b) => `<li><b>${esc(b.animal)}</b>${txt(b.what)}</li>`).join('')}</ul></section>` : '';
  const trade = p.tradeoffs.length ? `<section class="block"><h3>Trade-offs</h3>${bullets(p.tradeoffs)}</section>` : '';
  el.panel.innerHTML = `<div class="detail" data-detail="${esc(p.id)}">
    <div class="detail-head">
      <button type="button" class="icon-btn" data-action="back" aria-label="Back to all parts">${ICON_BACK}</button>
      <h2>${esc(p.name)}</h2>
    </div>
    <div class="detail-body">
      <ul class="tiers">${p.tiers.map((t) => `<li>${esc(TIERS[t] || '')}</li>`).join('')}</ul>
      <p class="summary">${txt(p.summary)}</p>
      ${today || perfect ? `<div class="compare">${today}${perfect}</div>` : ''}
      ${borrowed}${trade}
    </div>
  </div>`;
}

function renderStage() {
  el.note.hidden = state.scene !== 'none';
  if (el.load) el.load.hidden = state.scene !== 'loading';
}

function renderHelp() {
  el.about.textContent = INTRO;
  el.build.textContent = state.build ? 'Build ' + state.build : '';
  clearTimeout(helpTimer);
  if (state.help) {
    el.help.classList.remove('closing');
    el.help.hidden = false;
  } else if (!el.help.hidden) {
    el.help.classList.add('closing'); // slides away, then leaves the page
    helpTimer = setTimeout(() => { el.help.hidden = true; el.help.classList.remove('closing'); }, 160);
  }
}

/* ---------- actions ---------- */
// The one way a part gets picked, from the list (fromScene false) or from a tap in 3D (fromScene true).
function pick(id, fromScene) {
  if (id !== null && !byId.has(id)) return;
  if (id === state.picked) { // picking the picked part changes nothing, unless its section could not load before: try again
    if (hasSection(id) && !sections.part) { savePick(); renderPanel(); sections.sync(id); }
    return;
  }
  const before = state.picked;
  state.picked = id;
  savePick();
  // A 3D tap has already highlighted the part itself; only tell the scene when it doesn't know yet.
  if (!fromScene || sceneCall('selected') !== id) sceneCall('select', id);
  el.app.classList.toggle('went-back', id === null);
  renderList();
  renderPanel();
  if (sections) sections.sync(id); // opens that part's section (after the camera has eased to it), or leaves one
  if (id === null) {
    // "When you click back on something it should always go to what you were on right before."
    el.list.querySelector(`[data-part="${before}"]`)?.focus({ preventScroll: true });
  } else if (!fromScene && !wide.matches && !hasSection(id)) {
    el.panel.querySelector('[data-action="back"]')?.focus({ preventScroll: true }); // phone: the list just left the screen
  }
}

// The open help sheet is one step in the browser's history ({ phHelp: true }), so Back closes it instead of
// leaving the site; closing it any other way takes that step back. Sections have their own step (js/sections.js).
let steppingBack = false;
const onHelpStep = () => !!(history.state && history.state.phHelp);
function helpStep() {
  if (state.help) { if (!onHelpStep()) history.pushState({ phHelp: true }, ''); }
  else if (onHelpStep() && !steppingBack) { steppingBack = true; history.back(); }
}
addEventListener('popstate', () => {
  if (steppingBack) { steppingBack = false; helpStep(); }   // reopened while its last step was still going back: a new step
  else if (!onHelpStep()) setHelp(false);
});

function setHelp(open) {
  if (state.help === open) return;
  state.help = open;
  renderHelp();
  helpStep();
  if (open) el.help.querySelector('[data-action="close-help"].icon-btn')?.focus({ preventScroll: true });
  else document.querySelector('[data-action="help"]')?.focus({ preventScroll: true });
}

/* ---------- events (delegated) ---------- */
document.addEventListener('click', (e) => {
  const t = e.target instanceof Element ? e.target : null;
  if (!t) return;
  const part = t.closest('[data-part]');
  if (part) { pick(part.dataset.part, false); return; }
  const act = t.closest('[data-action]')?.dataset.action;
  if (act === 'back') pick(null, false);
  else if (act === 'help') setHelp(true);
  else if (act === 'close-help') setHelp(false);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (state.help) setHelp(false);
    else if (state.picked) pick(null, false);
    return;
  }
  if (state.help && e.key === 'Tab') { // the sheet has one control; keep the keyboard inside it
    e.preventDefault();
    el.help.querySelector('.icon-btn')?.focus();
    return;
  }
  const cur = document.activeElement;
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && cur instanceof HTMLElement && cur.parentElement === el.list) {
    const next = e.key === 'ArrowDown' ? cur.nextElementSibling : cur.previousElementSibling;
    if (next instanceof HTMLElement) { e.preventDefault(); next.focus(); }
  }
});

addEventListener('resize', () => sceneCall('resize'));

/* ---------- start ---------- */
state.picked = loadPick();
try {
  const m = await import('./sections.js' + Q);
  sections = m.createSections({
    parts: PARTS, app: el.app,
    pick: (id) => pick(id, false), picked: () => state.picked,
    refresh: () => { renderList(); renderPanel(); },      // a section that failed to load: back to the text panel
    sceneOk: () => state.scene === 'ok',
    rest: (on) => { if (scene && scene.rest) scene.rest(on); },
  });
  window.__sections = sections; // for headless tests
} catch { sections = null; }
if (hasSection(state.picked)) state.picked = null; // remembered before this part had a section
renderList();
renderPanel();
renderStage();
renderHelp();
helpStep(); // reloaded with help open: it starts closed, so drop its step
if (sections) sections.start(); // a link or a reload with #/eyes in the address goes straight into that section

// The stamp Tim reads to know his phone has the new build. Fetched once, never from a render.
fetch(new URL('../version.json', import.meta.url).href + '?t=' + Date.now(), { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => { if (j && typeof j.version === 'string') { state.build = j.version; renderHelp(); } })
  .catch(() => {});

// The 3D figure. If the module is missing, throws, or reports no WebGL (ok === false), the 3D area
// shows one quiet line and the list and detail keep working.
const mod = await import('./scene.js' + Q).catch(() => null);
try {
  if (mod && typeof mod.createScene === 'function') {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#56c7b0';
    scene = mod.createScene(el.scene, { onSelect: (id) => pick(id, true), accent });
  }
} catch {
  scene = null;
  el.scene.replaceChildren();
}
window.__scene = scene; // for headless tests (plan: "The page sets window.__scene = scene")
if (state.picked) sceneCall('select', state.picked); // the pick restored from last time
sceneCall('resize');
// 2026-11-30: the figure is a real anatomical model now, so it is a download. Until it is on screen the
// 3D area shows a small loading ring (state.scene stays 'loading'); the list and detail work meanwhile.
// scene.ready resolves false when the model could not be loaded. A scene without `ready` is ready at once.
let loaded = true;
if (scene && scene.ok !== false && scene.ready && typeof scene.ready.then === 'function') {
  loaded = await Promise.resolve(scene.ready).catch(() => false);
}
state.scene = scene && scene.ok !== false && loaded !== false ? 'ok' : 'none';
renderStage();
