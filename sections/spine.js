// Spine: five self-playing stories on the body model's own vertebrae and discs. The redesign is ours, put
// together from published papers and awaiting Tim's OK: sources, quotes, costs in docs/spine-plan.md.
// The drawing is in sections/spine/*.js and loads only when a screen is opened.

const Q = new URL(import.meta.url).search;
const from = (name) => async (ctx) => (await import('./spine/stories.js' + Q))[name](ctx);

export const demos = [{
  id: 'whole',
  title: 'Redesigned spine.',
  caption: { original: 'The lower back\'s curve makes its vertebrae slide on each other.', perfect: 'The curve stays: it holds the trunk over the hips.' },
  labels: ['Stand', 'Curve', 'Slide', 'Hold', 'Weight', 'Squeeze', 'Exaggerated'],
  help: 'Follow the body\'s weight down to the lowest vertebra. Drag to turn the view.',
  mount: from('whole'),
}, {
  id: 'load',
  title: 'Wider discs, the same height.',
  caption: { original: 'A bent-over lift squeezes a disc to 2.3 MPa, against 0.5 MPa standing.', perfect: 'Wider discs bend less.' },
  labels: ['Stand', 'Bend', 'Lift', 'Disc', 'Disc pressure', '0.5 MPa', '1.1 MPa', '2.3 MPa', 'Estimate: 0.4 MPa', 'Estimate: 0.9 MPa', 'Estimate: 1.8 MPa', 'Nerve', 'Computer model', 'Exaggerated'],
  help: 'The same lift in both bodies. Pressures were measured in one person.',
  mount: from('load'),
}, {
  id: 'feed',
  title: 'More blood vessels at each disc.',
  caption: { original: 'Discs have no blood supply; their cells live on what seeps in.', perfect: 'Bone open to more vessels is weaker.' },
  borrowed: ['Cow'],
  labels: ['Cut', 'Feed', 'Years', 'Press', 'Disc', 'Vessels', 'Cells', 'Untested in people', 'Exaggerated'],
  help: 'One disc, cut through the middle. Drag to turn the view.',
  mount: from('feed'),
}, {
  id: 'joints',
  title: 'Wider-set joints that also interlock.',
  caption: { original: 'Arching far back can crack the lowest vertebra\'s arch.', perfect: 'Interlocking joints make the back stiffer.' },
  borrowed: ['Armadillo'],
  labels: ['Arch', 'Pinch', 'Crack', 'Lean', 'Extra joints', 'Untested in people', 'Exaggerated'],
  help: 'The lower back from behind. Drag to turn the view.',
  mount: from('joints'),
}, {
  id: 'shape',
  title: 'Vertebra shape is a balance: ape-like ones herniate more, overshot ones crack more.',
  sides: false,
  labels: ['Ape-like', 'Balance', 'Overshot', 'Round, short arch', 'Heart-shaped', 'Narrow-set joints', 'Disc breaks in', 'Arch cracks', 'Exaggerated'],
  help: 'One vertebra from above, at both ends of the human range.',
  mount: from('shape'),
}];
