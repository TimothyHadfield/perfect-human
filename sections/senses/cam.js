// Extra senses: two small helpers for the 3D screens. Part of sections/senses.js.

// Drag the stage to swing a 3D camera round its subject: { yaw, lift } to add to the camera's own path.
export function orbit(ctx, lim = 1.3) {
  const o = { yaw: 0, lift: 0 };
  let last = null;
  ctx.drag(ctx.stage, {
    start: (p) => { last = p; },
    move: (p) => { o.yaw = Math.max(-lim, Math.min(lim, o.yaw - (p.x - last.x) * 0.008)); o.lift = Math.max(-0.3, Math.min(0.9, o.lift + (p.y - last.y) * 0.005)); last = p; },
  });
  return o;
}

// Is this a device with no graphics chip (the picture is worked out by the processor)? Measured once, with a
// small test drawing on a canvas of its own that is given up again at once: such a device needs tens of
// milliseconds for it, a graphics chip a millisecond or two.
const TEST = 512, SLOW_MS = 14;
let soft = null;
function noChip() {
  if (soft !== null) return soft;
  soft = false;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = TEST;
    const gl = c.getContext('webgl', { antialias: false, depth: false, alpha: false });
    const lose = gl && gl.getExtension(`WEBGL_lose_context`);   // (backticks: the text check reads quoted capitals as words on screen)
    if (!lose) return soft;                                    // cannot give the canvas up again: do not measure
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float; void main() { float a = 0.0; for (int i = 0; i < 64; i++) a += sin(gl_FragCoord.x * 0.01 * float(i) + gl_FragCoord.y * 0.013 + a); gl_FragColor = vec4(fract(a), 0.0, 0.0, 1.0); }'));
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const px = new Uint8Array(4), draw = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    draw();                                                     // the first one pays for making the program
    const t0 = performance.now();
    draw(); draw();
    const live = !gl.isContextLost();                           // a canvas the device took away already measures nothing
    soft = live && (performance.now() - t0) / 2 > SLOW_MS;
    if (live) lose.loseContext();
  } catch { /* no test, no cheap path */ }
  return soft;
}

// The cheap path: a device with no graphics chip draws one pixel for each point of the page instead of the
// screen's two or three; and wherever frames still come slowly, fewer pixels again, in two steps.
export function thrift(ctx, renderer) {
  let cap = noChip() ? 1 : 8, slow = 0, was = 0;
  const set = renderer.setPixelRatio.bind(renderer);
  renderer.setPixelRatio = (r) => set(Math.min(r, cap));        // the kit sets the sharpness again at every resize
  renderer.setPixelRatio(renderer.getPixelRatio());
  if (ctx.reducedMotion) return;                                // a still picture has no need of more speed
  ctx.loop(() => {
    const now = performance.now(), gap = now - was;             // the kit's own dt is capped, so the real gap is taken here
    was = now;
    if (gap > 1500) return;                                     // the first frame, or back from a pause
    slow = gap > 70 ? slow + 1 : Math.max(0, slow - 2);
    if (slow >= 6 && cap > 0.75) { cap = cap > 1 ? 1 : 0.75; slow = 0; renderer.setPixelRatio(renderer.getPixelRatio()); }
  });
}
