// Skin: three changes and a trade-off (docs/sections-plan.md is the contract, docs/story-plan.md the bar).
// Titles are Tim's lines, word for word. How each thing works is drawn from the sources in
// docs/visual-sources.md; numbers in this section drive the pictures and are never printed.

const Q = new URL(import.meta.url).search;
const load = (file, fn) => async (ctx) => {
  const m = await import(file + Q);
  return ctx.dead ? null : m[fn](ctx);
};

export const demos = [{
  id: 'color',
  title: 'Octopus-style color-changing skin.',
  borrowed: ['Octopus'],
  labels: ['Crossing', 'Color sacs', 'Hunter', 'Outcome'],
  mount: load('./skin/color.js', 'color'),
}, {
  id: 'sweat',
  title: 'Better sweating.',
  labels: ['Run', 'Sweat', 'Cooling', 'Outcome'],
  mount: load('./skin/sweat.js', 'sweat'),
}, {
  id: 'lateral',
  title: 'Lateral line flow sensing.',
  labels: ['Dark water', 'Wake', 'Sense organ', 'Found'],
  mount: load('./skin/lateral.js', 'lateral'),
}, {
  id: 'photosynthesis',
  title: 'Photosynthetic skin is ruled out: not enough surface area for the power needed.',
  sides: false,
  labels: ['Unroll', 'Sunlight', 'At rest', 'Hard work'],
  mount: load('./skin/photosynthesis.js', 'photosynthesis'),
}];
