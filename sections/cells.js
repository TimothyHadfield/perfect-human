// "Every cell": one screen per change in data/parts.js (same order), then the trade-off.
// The pictures live in sections/cells/: soft.js (the lit, soft cells all screens are built from), sheet.js (a sheet
// of tissue to stand them in, radiation tracks, runs of divisions),
// cancer.js, radiation.js, longevity.js and guards.js (one story each).
// What each one shows, its sources and the numbers behind it: docs/visual-sources.md.
const Q = new URL(import.meta.url).search;
// each story is loaded when its own screen opens
const story = (name, fn) => async (ctx) => { const m = await import(`./cells/${name}.js${Q}`); return ctx.dead ? null : m[fn](ctx); };

export const demos = [
  {
    id: 'cancer', title: 'Cancer resistance: elephant TP53 copies and naked mole rat hyaluronan.',
    borrowed: ['Elephant', 'Naked mole rat'],
    labels: ['Error', 'TP53', 'Crowding', 'Tissue', 'Damage'],
    mount: story('cancer', 'cancer'),
  },
  {
    id: 'radiation', title: 'Radiation: the tardigrade Dsup protein.',
    borrowed: ['Tardigrade'],
    labels: ['Storm', 'DNA', 'Hits', 'Outcome', 'Radiation', 'Dsup protein'],
    mount: story('radiation', 'radiation'),
  },
  {
    id: 'longevity', title: 'Longevity like the bowhead whale, Greenland shark and bats.',
    borrowed: ['Bowhead whale, Greenland shark and bats'],
    labels: ['Young', 'Years', 'Repair', 'Later', 'Damage', 'Waste', 'Repair crew'],
    mount: story('longevity', 'longevity'),
  },
  {
    id: 'guards', title: 'Cancer suppression vs. aging.', caption: 'Regeneration vs. cancer risk.', sides: false,
    labels: ['Lax', 'Tumor', 'Strict', 'Aging', 'Damage', 'Guard'],
    mount: story('guards', 'guards'),
  },
];
