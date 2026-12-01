// Every cell: what the stories after the first one share. A sheet of tissue to stand the soft cells of
// soft.js in, and thin bright tracks for radiation.

export const ROSE = [[0.86, 0.47, 0.42], [0.9, 0.55, 0.46], [0.82, 0.42, 0.44], [0.88, 0.5, 0.5]];
export const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// a sheet one cell thick, wider at the back so it fills the view, over a deeper and darker layer
export function sheet(r, { x0 = 0, cols = 6, back = 9, front = 5, wide = 4.2, taper = 0.42, under = 9 } = {}) {
  const base = [], deep = [];
  for (let j = -back; j <= front; j++) for (let i = -cols; i <= cols; i++) {
    const x = (i + (j & 1) * 0.5) * 0.98 + (r() - 0.5) * 0.2, z = j * 0.86 + (r() - 0.5) * 0.2;
    if (Math.abs(x) < wide - z * taper) base.push({ x: x + x0, y: (r() - 0.5) * 0.16, z, R: 0.6 + r() * 0.07, seed: r() });
  }
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = (i + (j & 1) * 0.5) * 1.02 + (r() - 0.5) * 0.2, c = { x: x0 + x, y: -0.95, z: j * 0.9 - 0.4, R: 0.66, seed: r() }; if (Math.abs(x) < under) deep.push(c); }
  const near = (x, z) => base.reduce((b, c, i) => (Math.hypot(c.x - x, c.z - z) < Math.hypot(base[b].x - x, base[b].z - z) ? i : b), 0);
  return { base, deep, near };
}

// set(list): { a: [x, y, z], b: [x, y, z], w (half width), head (0 at a, 1 at b, more once it has left), al }
export function rays(THREE, { max = 40, color = [1.0, 0.93, 0.69] } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
  g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aK', K); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Vector3(...color) } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA, aB; attribute vec2 aK; varying vec2 vQ, vK;
      void main() { vec4 a = viewMatrix * vec4(aA.xyz, 1.0), b = viewMatrix * vec4(aB.xyz, 1.0); vec4 p = mix(a, b, position.x);
        vec2 d = b.xy / max(-b.z, 0.05) - a.xy / max(-a.z, 0.05); d = normalize(d + vec2(1e-6, 0.0));
        p.xy += vec2(-d.y, d.x) * position.y * aA.w; vQ = position.xy; vK = aK; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `precision highp float; uniform vec3 uCol; varying vec2 vQ, vK;
      void main() { float h = vK.x, tail = vQ.x < h ? exp(-(h - vQ.x) * 2.4) : 0.0, e = (vQ.x - h) / 0.022, head = exp(-e * e);
        float core = exp(-vQ.y * vQ.y * 7.0); gl_FragColor = vec4(uCol * (tail * 0.5 + head * 1.5) * core * vK.y, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 7;
  const set = (list) => {
    const n = Math.min(max, list.length);
    for (let i = 0; i < n; i++) { const t = list[i]; A.setXYZW(i, t.a[0], t.a[1], t.a[2], t.w); B.setXYZW(i, t.b[0], t.b[1], t.b[2], 0); K.setXY(i, t.head, t.al); }
    A.needsUpdate = B.needsUpdate = K.needsUpdate = true; g.instanceCount = n; mesh.visible = n > 0;
  };
  return { mesh, set };
}

// one track of radiation at story time s: born at t0, crosses in a quarter of a second, glows a little longer
export const track = (s, t0, a, b, w) => { const k = s - t0; return k > 0 && k < 0.8 ? { a, b, w, head: k / 0.25, al: 1 - Math.min(1, Math.max(0, (k - 0.2) / 0.6)) ** 1.5 } : null; };

// A run of divisions from one cell: n cells in the end, a round of divisions every `beat` seconds from t0.
// A cell made by an earlier division of the same run is named by [the number of that division].
export function line(start, n, t0, beat, spin) {
  const ev = []; let list = [start], t = t0, k = spin;
  while (list.length < n) {
    const nx = [];
    for (const i of list) { if (list.length + nx.length >= n) break; const a = k++ * 2.4; ev.push({ t: t + (k % 5) * 0.11, i, dir: [Math.cos(a), k % 3 === 0 ? 0.8 : 0.25, Math.sin(a)] }); nx.push([ev.length - 1]); }
    list = list.concat(nx); t += beat;
  }
  return ev;
}
// several runs put in one time order for grow() in soft.js: a new cell gets the next number after the m0 there at the start
export function plan(groups, m0) {
  const all = groups.flat().sort((a, b) => a.t - b.t), num = new Map(); let m = m0;
  for (const e of all) num.set(e, m++);
  for (const g of groups) for (const e of g) e.n = Array.isArray(e.i) ? num.get(g[e.i[0]]) : e.i;
  return all.map((e) => ({ t: e.t, i: e.n, dir: e.dir }));
}