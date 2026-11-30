// Extra senses: small drawing helpers shared by the demos in sections/senses.js.
// Everything here is drawn in code; nothing is printed that is not declared in a demo's labels.

const TAU = Math.PI * 2;

export function label(g, kit, s, x, y, { size = 12, color = '#9aa3b5', align = 'left', weight = 500 } = {}) {
  g.font = kit.font(size, weight); g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y);
}
export function panel(g, x, y, w, h, r = 12, a = 0.86) {
  g.fillStyle = `rgba(16,20,30,${a})`; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.stroke();
}

// A limb as a tapering, rounded stroke through points, lit along its middle so it reads as round.
function limb(g, pts, w0, w1, base, light) {
  const n = pts.length - 1;
  for (const [col, k] of [[base, 1], [light, 0.42]]) {
    g.strokeStyle = col;
    for (let i = 0; i < n; i++) {
      g.lineWidth = (w0 + (w1 - w0) * (i / Math.max(1, n - 1))) * k;
      g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
    }
  }
}

// A person seen from above, swimming face down with the arms at the sides (a glide with a small kick).
// Local units: x is forward, the chest is at the origin. L = body length in px. kick = phase of the legs.
export function swimmer(g, L, kick, o = {}) {
  const skin = o.skin || '#b98f76', lit = o.lit || '#dab59c', suit = '#1d3345';
  g.lineCap = 'round'; g.lineJoin = 'round';
  // legs
  for (const s of [-1, 1]) {
    const k = Math.sin(kick + (s > 0 ? 0 : Math.PI));
    limb(g, [[-0.16 * L, s * 0.048 * L], [-0.33 * L, s * (0.05 + 0.008 * k) * L], [-0.5 * L, s * (0.04 + 0.016 * k) * L], [-0.6 * L, s * (0.036 + 0.02 * k) * L]], 0.082 * L, 0.036 * L, skin, lit);
  }
  // arms: from the shoulder back along the body
  for (const s of [-1, 1]) {
    limb(g, [[0.15 * L, s * 0.092 * L], [0.0, s * 0.118 * L], [-0.13 * L, s * 0.108 * L], [-0.19 * L, s * 0.1 * L]], 0.052 * L, 0.032 * L, skin, lit);
  }
  // torso: wide at the shoulders, narrower at the hips
  const body = new Path2D();
  body.moveTo(0.2 * L, 0);
  body.bezierCurveTo(0.21 * L, 0.07 * L, 0.17 * L, 0.105 * L, 0.1 * L, 0.098 * L);
  body.bezierCurveTo(-0.02 * L, 0.085 * L, -0.12 * L, 0.07 * L, -0.2 * L, 0.066 * L);
  body.lineTo(-0.2 * L, -0.066 * L);
  body.bezierCurveTo(-0.12 * L, -0.07 * L, -0.02 * L, -0.085 * L, 0.1 * L, -0.098 * L);
  body.bezierCurveTo(0.17 * L, -0.105 * L, 0.21 * L, -0.07 * L, 0.2 * L, 0);
  body.closePath();
  const tg = g.createLinearGradient(0, -0.1 * L, 0, 0.1 * L);
  tg.addColorStop(0, '#8d6a56'); tg.addColorStop(0.5, lit); tg.addColorStop(1, '#8d6a56');
  g.fillStyle = tg; g.fill(body);
  // the spine's furrow and the shoulder blades, faintly
  g.strokeStyle = 'rgba(90,60,45,.45)'; g.lineWidth = Math.max(1, 0.008 * L);
  g.beginPath(); g.moveTo(0.16 * L, 0); g.lineTo(-0.12 * L, 0); g.stroke();
  g.strokeStyle = 'rgba(90,60,45,.22)';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(0.09 * L, s * 0.048 * L, 0.045 * L, 0.028 * L, s * 0.3, 0, TAU); g.stroke(); }
  // shorts
  g.save(); g.beginPath(); g.rect(-0.3 * L, -0.12 * L, 0.2 * L, 0.24 * L); g.clip();
  g.fillStyle = suit; g.fill(body);
  for (const s of [-1, 1]) { g.strokeStyle = suit; g.lineWidth = 0.086 * L; g.beginPath(); g.moveTo(-0.17 * L, s * 0.048 * L); g.lineTo(-0.3 * L, s * 0.05 * L); g.stroke(); }
  g.restore();
  // head: hair seen from above
  const hx = 0.275 * L;
  const hg = g.createRadialGradient(hx + 0.012 * L, -0.012 * L, 0.004 * L, hx, 0, 0.062 * L);
  hg.addColorStop(0, '#6b4f3c'); hg.addColorStop(1, '#2c2019');
  g.fillStyle = skin; g.beginPath(); g.ellipse(hx + 0.012 * L, 0, 0.056 * L, 0.046 * L, 0, 0, TAU); g.fill();
  g.fillStyle = hg; g.beginPath(); g.ellipse(hx - 0.004 * L, 0, 0.054 * L, 0.049 * L, 0, 0, TAU); g.fill();
  for (const s of [-1, 1]) { g.fillStyle = skin; g.beginPath(); g.ellipse(hx + 0.004 * L, s * 0.05 * L, 0.012 * L, 0.007 * L, 0, 0, TAU); g.fill(); }
}

// A small fish seen from above. len in px, wag = phase of the tail.
export function fish(g, len, wag, a = 1) {
  const s = Math.sin(wag) * 0.22;
  g.save();
  g.globalAlpha *= a;
  const bg = g.createLinearGradient(0, -0.16 * len, 0, 0.16 * len);
  bg.addColorStop(0, '#5f7f86'); bg.addColorStop(0.5, '#cfe3e2'); bg.addColorStop(1, '#5f7f86');
  // tail fin
  g.save(); g.translate(-0.36 * len, 0); g.rotate(s);
  g.fillStyle = '#7fa3a6'; g.beginPath(); g.moveTo(0.04 * len, 0); g.quadraticCurveTo(-0.1 * len, -0.03 * len, -0.26 * len, -0.15 * len); g.quadraticCurveTo(-0.17 * len, 0, -0.26 * len, 0.15 * len); g.quadraticCurveTo(-0.1 * len, 0.03 * len, 0.04 * len, 0); g.fill();
  g.restore();
  // side fins
  g.fillStyle = 'rgba(150,190,190,.75)';
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0.12 * len, k * 0.1 * len); g.quadraticCurveTo(0.02 * len, k * 0.26 * len, -0.08 * len, k * 0.2 * len); g.quadraticCurveTo(0, k * 0.13 * len, 0.04 * len, k * 0.12 * len); g.fill(); }
  // body
  g.fillStyle = bg; g.beginPath();
  g.moveTo(0.5 * len, 0);
  g.bezierCurveTo(0.4 * len, -0.17 * len, 0.05 * len, -0.19 * len, -0.36 * len, -0.03 * len - s * 0.04 * len);
  g.lineTo(-0.36 * len, 0.03 * len - s * 0.04 * len);
  g.bezierCurveTo(0.05 * len, 0.19 * len, 0.4 * len, 0.17 * len, 0.5 * len, 0);
  g.fill();
  g.fillStyle = 'rgba(40,60,66,.55)'; g.beginPath(); g.ellipse(0.04 * len, 0, 0.3 * len, 0.035 * len, 0, 0, TAU); g.fill();
  g.fillStyle = '#10181c';
  for (const k of [-1, 1]) { g.beginPath(); g.arc(0.33 * len, k * 0.085 * len, Math.max(0.8, 0.028 * len), 0, TAU); g.fill(); }
  g.restore();
}

// A person walking, seen from above: hat, shoulders, swinging arms and feet. size = shoulder width in px.
export function walker(g, size, stride, moving = 1) {
  const sw = Math.sin(stride) * moving;
  g.lineCap = 'round';
  // feet
  g.fillStyle = '#4b3a2c';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * sw * 0.42 * size, s * 0.24 * size, 0.2 * size, 0.1 * size, 0, 0, TAU); g.fill(); }
  // arms
  g.strokeStyle = '#b98f76'; g.lineWidth = 0.17 * size;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, s * 0.46 * size); g.lineTo(-s * sw * 0.36 * size, s * 0.5 * size); g.stroke(); }
  // shoulders and pack
  const tg = g.createLinearGradient(0, -0.5 * size, 0, 0.5 * size);
  tg.addColorStop(0, '#5d7f96'); tg.addColorStop(0.5, '#a9c6d6'); tg.addColorStop(1, '#5d7f96');
  g.fillStyle = tg; g.beginPath(); g.ellipse(0, 0, 0.26 * size, 0.5 * size, 0, 0, TAU); g.fill();
  g.fillStyle = '#6a5136'; g.beginPath(); g.roundRect(-0.36 * size, -0.24 * size, 0.26 * size, 0.48 * size, 0.08 * size); g.fill();
  // hat
  const hg = g.createRadialGradient(0.07 * size, -0.05 * size, 0.02 * size, 0.04 * size, 0, 0.36 * size);
  hg.addColorStop(0, '#f6ecd2'); hg.addColorStop(0.45, '#e2d2a8'); hg.addColorStop(0.5, '#cdbb8e'); hg.addColorStop(1, '#b7a273');
  g.fillStyle = hg; g.beginPath(); g.arc(0.04 * size, 0, 0.35 * size, 0, TAU); g.fill();
}
