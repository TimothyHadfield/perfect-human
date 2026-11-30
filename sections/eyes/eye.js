// The eye in cross-section, shared by the Eyes demos (sections/eyes.js).
//
// Units: the eyeball has radius 1 and sits at the origin. The x axis is the line of sight: light comes
// in at -x (the cornea) and lands on the retina at +x. The caller places it:
//   g.save(); g.translate(cx, cy); g.rotate(turn); g.scale(R, R); drawEye(g, { px: 1 / R, ... }); g.restore();
// Anatomy as in any ophthalmology atlas; sources are listed in docs/visual-sources.md.

const TAU = Math.PI * 2;
export const NODAL = -0.45;      // straight-through rays cross here
export const RETINA = 0.9;       // radius of the retina's inner face
export const LENS_X = -0.6;

// Where light from `angle` off the line of sight (radians, + = from the -y side) lands on the retina.
export function image(angle, r = RETINA) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const t = -NODAL * c + Math.sqrt(NODAL * NODAL * c * c - NODAL * NODAL + r * r);
  return [NODAL + t * c, t * s];
}
// A point out in the world at that angle, `far` eye radii away.
export const source = (angle, far = 3) => [NODAL - far * Math.cos(angle), -far * Math.sin(angle)];

// The lens outline: round = 0 (flat, focused far) ... 1 (round, focused near).
export function lensPath(round = 0.3) {
  const hl = 0.43 - 0.07 * round, f = 0.085 + 0.1 * round, b = 0.15 + 0.1 * round, p = new Path2D();
  p.moveTo(LENS_X, -hl);
  p.bezierCurveTo(LENS_X - f * 1.4, -hl * 0.55, LENS_X - f * 1.4, hl * 0.55, LENS_X, hl);
  p.bezierCurveTo(LENS_X + b * 1.4, hl * 0.55, LENS_X + b * 1.4, -hl * 0.55, LENS_X, -hl);
  p.closePath();
  return p;
}

// o: { px, lens: 0..1, pupil: 0.2, iris: '#5d86b3', disc: angle | null (where the nerve leaves through the retina),
//      behind: bool (octopus-style: the fibres leave from behind the retina, no gap), tapetum: bool,
//      foveas: [angles], nerve: bool, retina: colour }
export function drawEye(g, o = {}) {
  const px = o.px || 0.01, lens = o.lens == null ? 0.3 : o.lens, pupil = o.pupil == null ? 0.2 : o.pupil;
  const foveas = o.foveas || [0];
  g.lineCap = 'round'; g.lineJoin = 'round';

  // the optic nerve, drawn first so the eyeball covers its root
  if (o.nerve !== false) {
    const np = nervePath(o);
    if (o.behind) {                                   // fibres leave the back of the retina everywhere and gather behind the eye
      g.strokeStyle = 'rgba(226,200,130,.75)'; g.lineWidth = 1.3 * px;
      for (let a = -62; a <= 62; a += 7.75) {
        const r = (a * Math.PI) / 180;
        g.beginPath(); g.moveTo(Math.cos(r) * 0.97, Math.sin(r) * 0.97);
        g.quadraticCurveTo(1.1 + 0.1 * Math.cos(r), Math.sin(r) * 0.72 + 0.1, 1.3, 0.25);
        g.stroke();
      }
    }
    g.strokeStyle = '#8f7a4e'; g.lineWidth = 0.2; g.stroke(np);
    g.strokeStyle = '#dcc68c'; g.lineWidth = 0.2 - 3 * px; g.stroke(np);
    g.strokeStyle = 'rgba(120,96,50,.35)'; g.lineWidth = 1 * px;
    for (const k of [-0.05, 0, 0.05]) { g.save(); g.translate(0, k); g.stroke(np); g.restore(); }
  }

  // the white of the eye
  const sc = g.createRadialGradient(-0.3, -0.35, 0.2, 0, 0, 1.05);
  sc.addColorStop(0, '#f4f0ea'); sc.addColorStop(0.75, '#d9d2c8'); sc.addColorStop(1, '#a69c92');
  g.fillStyle = sc; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
  // inside: the clear jelly
  const vi = g.createRadialGradient(-0.2, 0, 0.1, 0, 0, 0.95);
  vi.addColorStop(0, '#16202f'); vi.addColorStop(1, '#0b111b');
  g.fillStyle = vi; g.beginPath(); g.arc(0, 0, 0.955, 0, TAU); g.fill();
  // blood layer, (mirror layer,) retina: around the back, stopping short of the lens
  const A = 2.2;
  g.lineCap = 'butt';
  g.strokeStyle = '#7a2c30'; g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.965, -A, A); g.stroke();
  if (o.tapetum) {
    g.strokeStyle = 'rgba(120,235,215,.95)'; g.lineWidth = 0.022; g.beginPath(); g.arc(0, 0, 0.945, -A + 0.1, A - 0.1); g.stroke();
    g.strokeStyle = 'rgba(160,255,240,.25)'; g.lineWidth = 0.07; g.beginPath(); g.arc(0, 0, 0.945, -A + 0.1, A - 0.1); g.stroke();
  }
  g.strokeStyle = o.retina || '#e2a36c'; g.lineWidth = 0.055; g.beginPath(); g.arc(0, 0, RETINA + 0.0275, -A + 0.04, A - 0.04); g.stroke();
  g.strokeStyle = 'rgba(255,236,200,.5)'; g.lineWidth = 1 * px; g.beginPath(); g.arc(0, 0, RETINA, -A + 0.04, A - 0.04); g.stroke();
  g.lineCap = 'round';
  // the sharp-sight pit(s)
  for (const a of foveas) {
    const p = image(a, RETINA + 0.012);
    g.fillStyle = '#f7d38a'; g.beginPath(); g.arc(p[0], p[1], 0.036, 0, TAU); g.fill();
    g.fillStyle = '#7d4a22'; g.beginPath(); g.arc(p[0], p[1], 0.014, 0, TAU); g.fill();
  }
  // where the nerve leaves through the retina: nothing there can catch light
  if (o.disc != null && !o.behind) {
    const p = image(o.disc, RETINA + 0.03), ang = Math.atan2(p[1], p[0]);
    g.save(); g.translate(p[0], p[1]); g.rotate(ang);
    g.fillStyle = '#dcc68c'; g.beginPath(); g.roundRect(-0.05, -0.085, 0.1, 0.17, 0.03); g.fill();
    g.fillStyle = '#0b111b'; g.beginPath(); g.ellipse(-0.055, 0, 0.022, 0.06, 0, 0, TAU); g.fill();
    g.restore();
  }

  // the front: clear cornea over the coloured iris
  const lx = -0.783, ly = 0.622;
  g.fillStyle = '#101a28';
  g.beginPath(); g.arc(-0.42, 0, 0.72, Math.atan2(ly, lx + 0.42), Math.atan2(-ly, lx + 0.42)); g.closePath(); g.fill();
  const co = g.createLinearGradient(-1.16, 0, -0.78, 0);
  co.addColorStop(0, 'rgba(190,225,255,.75)'); co.addColorStop(1, 'rgba(150,190,235,.3)');
  g.strokeStyle = co; g.lineWidth = 0.055;
  g.beginPath(); g.arc(-0.42, 0, 0.72 - 0.0275, Math.atan2(ly, lx + 0.42), Math.atan2(-ly, lx + 0.42)); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6 * px;                                   // a glint
  g.beginPath(); g.arc(-0.42, 0, 0.72, Math.PI + 0.35, Math.PI + 0.62); g.stroke();
  // ring muscle and the threads that hold the lens
  const hl = 0.43 - 0.07 * lens;
  for (const s of [-1, 1]) {
    g.fillStyle = '#8a4a44'; g.beginPath(); g.ellipse(-0.7, s * 0.67, 0.075, 0.05, s * 0.5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(230,236,246,.45)'; g.lineWidth = 0.8 * px;
    for (const k of [-0.03, 0, 0.03]) { g.beginPath(); g.moveTo(-0.69 + k, s * 0.63); g.lineTo(LENS_X + k * 0.6, s * (hl - 0.01)); g.stroke(); }
    g.strokeStyle = o.iris || '#5d86b3'; g.lineWidth = 0.07;
    g.beginPath(); g.moveTo(-0.775, s * 0.58); g.lineTo(-0.8, s * (pupil + 0.035)); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 0.025;
    g.beginPath(); g.moveTo(-0.755, s * 0.58); g.lineTo(-0.775, s * (pupil + 0.035)); g.stroke();
  }
  // the lens
  const lp = lensPath(lens);
  const lg = g.createLinearGradient(LENS_X - 0.25, -0.3, LENS_X + 0.3, 0.3);
  lg.addColorStop(0, 'rgba(225,240,255,.5)'); lg.addColorStop(0.5, 'rgba(170,205,245,.22)'); lg.addColorStop(1, 'rgba(210,230,255,.4)');
  g.fillStyle = lg; g.fill(lp);
  g.strokeStyle = 'rgba(225,240,255,.8)'; g.lineWidth = 1.2 * px; g.stroke(lp);
  // outline of the eyeball
  g.strokeStyle = 'rgba(60,52,46,.6)'; g.lineWidth = 1 * px;
  g.beginPath(); g.arc(0, 0, 1, Math.atan2(-ly, lx), Math.atan2(ly, lx)); g.stroke();
}

// The nerve's centre line, from the back of the eye outward (toward +x, +y).
export function nervePoints(o = {}) {
  if (o.behind) return [[1.3, 0.25], [1.5, 0.32], [1.8, 0.5], [2.2, 0.8]];
  const p = image(o.disc == null ? 0.26 : o.disc, 0.96);
  return [p, [p[0] + 0.3, p[1] + 0.13], [p[0] + 0.62, p[1] + 0.34], [p[0] + 1.0, p[1] + 0.68]];
}
function nervePath(o) {
  const q = nervePoints(o), p = new Path2D();
  p.moveTo(q[0][0], q[0][1]);
  p.bezierCurveTo(q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]);
  return p;
}
// A point k (0..1) along the nerve.
export function nerveAt(o, k) {
  const q = nervePoints(o), u = 1 - k;
  return [
    u * u * u * q[0][0] + 3 * u * u * k * q[1][0] + 3 * u * k * k * q[2][0] + k * k * k * q[3][0],
    u * u * u * q[0][1] + 3 * u * u * k * q[1][1] + 3 * u * k * k * q[2][1] + k * k * k * q[3][1],
  ];
}

// A cone of light from a point, through the pupil, to where it comes together.
//   from, to: [x, y] in eye units; half: half-width of the pupil; colour: 'r,g,b'
export function beam(g, from, to, half, colour, px, alpha = 1) {
  const x = LENS_X - 0.16;
  g.fillStyle = `rgba(${colour},${0.16 * alpha})`;
  g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(x, -half); g.lineTo(x, half); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x, -half); g.lineTo(to[0], to[1]); g.lineTo(x, half); g.closePath(); g.fill();
  g.strokeStyle = `rgba(${colour},${0.75 * alpha})`; g.lineWidth = 1.1 * px; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(x, s * half); g.lineTo(to[0], to[1]); g.stroke(); }
}
