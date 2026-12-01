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
