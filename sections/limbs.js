// Arms and legs: every change as a short story that plays by itself (docs/story-plan.md), on the real
// arm and hand of the body model. Titles and captions are Tim's lines, word for word (data/parts.js).
// The drawing is in sections/limbs/*.js and loads only when a screen is opened.

const Q = new URL(import.meta.url).search;
const from = (file, name) => async (ctx) => (await import('./limbs/' + file + Q))[name](ctx);

export const demos = [{
  id: 'regen',
  title: 'Axolotl-style regeneration.',
  borrowed: ['Axolotl'],
  labels: ['Injury', 'Clot', 'Heal', 'Touch', 'Scar', 'Bud', 'Bone', 'Nail'],
  help: 'Watch one lost fingertip heal in both bodies. Drag to turn the view.',
  mount: from('regen.js', 'regen'),
}, {
  id: 'electro',
  title: 'Eel-style electrocytes.',
  borrowed: ['Eel'],
  labels: ['Signal', 'Stack', 'Discharge', 'Fire', 'Nerve', 'Muscle', 'Electrocytes', 'Voltage'],
  help: 'Watch one nerve signal reach the forearm in both bodies. Press Fire to send it again.',
  mount: from('electro.js', 'electro'),
}, {
  id: 'risk',
  title: 'Regeneration vs. cancer risk.',
  sides: false,
  labels: ['Regrow', 'Rogue cell', 'Outgrows', 'Dividing cells', 'Regrown', 'Still dividing'],
  help: 'Watch the fingertip grow back, and one of its cells that does not stop. Drag to turn the view.',
  mount: from('regen.js', 'risk'),
}];
