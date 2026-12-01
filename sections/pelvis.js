// Pelvis. Sources, whose line is whose, and what is speculation: docs/pelvis-knees-plan.md.
// Birth is shown as bones and a head passing through.
const Q = new URL(import.meta.url).search;
const from = (file, name) => async (ctx) => (await import('./pelvis/' + file + Q))[name](ctx);

const TIM = 'Head size at birth is a hard limit: wider pelvis, or babies born less developed.';
export const demos = [
  {
    id: 'redesigned', title: 'Redesigned pelvis.',
    caption: { original: 'A conflict between birth and upright walking.', perfect: 'Redesigned pelvis.' },
    labels: ['Enter', 'Turn', 'Out', 'Walk', '9.5 cm', '10.0 cm', 'Tight fit', 'Joint opens', 'Joint closed', 'Head squeezed', 'Speculative', 'Exaggerated', 'Speculative · exaggerated'],
    help: 'An average head against the average narrowest width. The redesign is our guess from published work.',
    mount: from('birth.js', 'redesigned'),
  },
  {
    id: 'joint', title: 'Front joint that opens at birth, as in guinea pigs: up to 23 mm.',
    caption: { original: 'The front joint opens only about 3 mm.', perfect: 'While the joint is open, walking hurts, and the pelvic floor is easier to injure.' },
    borrowed: ['Guinea pig'],
    labels: ['Closed', 'Open', 'Compare', 'Standing', 'Person', 'Guinea pig', 'Joint opens', '9.5 cm', '10.0 cm', '3 mm', '23 mm', '11 mm', '20 mm', 'Canal', 'Head', 'Painful', 'Firm', 'Estimate:', 'about 6 mm', 'more room', 'Speculative'],
    help: 'Guinea pigs open 23 mm. In people today, a wide gap is an injury.',
    mount: from('birth.js', 'joint'),
  },
  {
    id: 'floor', title: 'Thicker pelvic floor.',
    caption: { original: 'The pelvic floor holds up the organs, and has to let a head through.', perfect: 'A thicker floor sags less, but birth needs a harder push.' },
    labels: ['Load', 'Step', 'Push', 'Pelvic floor', 'Organs', 'Sag', 'Push needed', 'Not to scale', 'Speculative', 'Exaggerated', 'Speculative · exaggerated'],
    help: 'From a computer model. The sag is drawn larger than life.',
    mount: from('floor.js', 'floor'),
  },
  {
    id: 'limit', title: TIM, sides: false,
    caption: 'Disputed: energy supply in pregnancy, not the pelvis, may set when birth comes.',
    labels: ['Full term', 'Wider pelvis', 'Born earlier', 'Smaller head', 'Speculative', 'Speculative · exaggerated'],
    help: 'Two ways to make room. Researchers disagree on what sets the limit.',
    mount: from('birth.js', 'limit'),
  },
  {
    id: 'walking', title: 'Disputed: a wider pelvis may not make walking harder.', sides: false,
    labels: ['Lever idea', 'Wider', 'Measured', 'Narrow', 'Wide', 'Weight', 'Muscle', 'Expected cost', 'Walking cost', 'No difference found', 'Not to scale', 'Exaggerated'],
    help: 'The lever idea said wider hips cost more. Measured walkers showed no link.',
    mount: from('walk.js', 'walking'),
  },
];
