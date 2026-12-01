// Brain: round tubes in 3D. A nerve fibre and the layers of its sheath, blood vessels with the blood
// moving inside, the membrane of an axon. One geometry builder and one material; everything a tube
// can do is a uniform, so a screen sets it per frame from the story time.

// The bend of the real arm at the elbow, shared by the tubes and the body's own material (model.js):
// everything below uElbow turns about the left-right axis through it by uBend radians (forward and up).
export const BEND = `
uniform float uBend; uniform vec3 uElbow;
vec3 bendV(vec3 d, float a) { float c = cos(a), s = sin(a); return vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s); }
float bendW(vec3 p) { return uBend * (1.0 - smoothstep(uElbow.y - 0.025, uElbow.y + 0.025, p.y)); }`;
// The same in JS, for points that ride on the arm.
export function bent(p, bend, elbow, out = [0, 0, 0]) {
  const k = Math.min(1, Math.max(0, (elbow[1] + 0.025 - p[1]) / 0.05)), a = bend * k * k * (3 - 2 * k), c = Math.cos(a), s = Math.sin(a);
  const y = p[1] - elbow[1], z = p[2] - elbow[2];
  out[0] = p[0]; out[1] = elbow[1] + y * c + z * s; out[2] = elbow[2] + z * c - y * s;
  return out;
}

// A tube along a smooth path through pts ([x, y, z] in metres), n rings of m sides. The vertices hold the
// centre line; the shader pushes them out to the radius, so one geometry serves every layer of a fibre.
// Returns { geo, L (its length), at(s, out) (the point at share s of its length) }.
export function tube(T, pts, { n = 120, m = 10 } = {}) {
  const V = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
  const P = V.length > 2 ? new T.CatmullRomCurve3(V, false, 'centripetal').getSpacedPoints(n) : Array.from({ length: n + 1 }, (_, k) => V[0].clone().lerp(V[1], k / n));
  let L = 0;
  for (let k = 1; k <= n; k++) L += P[k].distanceTo(P[k - 1]);
  const pos = new Float32Array((n + 1) * (m + 1) * 3), rad = new Float32Array(pos.length), tan = new Float32Array(pos.length), along = new Float32Array((n + 1) * (m + 1) * 2);
  const t = new T.Vector3(), nrm = new T.Vector3(), b = new T.Vector3(), r = new T.Vector3();
  for (let k = 0; k <= n; k++) {
    t.copy(P[Math.min(n, k + 1)]).sub(P[Math.max(0, k - 1)]).normalize();
    if (!k) { nrm.set(Math.abs(t.x) < 0.6 ? 1 : 0, 0, Math.abs(t.x) < 0.6 ? 0 : 1); }
    nrm.addScaledVector(t, -nrm.dot(t)).normalize();                  // carried along the path without twisting
    b.crossVectors(t, nrm);
    for (let j = 0; j <= m; j++) {
      const a = j / m * 6.2832, o = (k * (m + 1) + j) * 3;
      r.copy(nrm).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
      pos[o] = P[k].x; pos[o + 1] = P[k].y; pos[o + 2] = P[k].z;
      rad[o] = r.x; rad[o + 1] = r.y; rad[o + 2] = r.z;
      tan[o] = t.x; tan[o + 1] = t.y; tan[o + 2] = t.z;
      along[(k * (m + 1) + j) * 2] = k / n; along[(k * (m + 1) + j) * 2 + 1] = j / m;
    }
  }
  const idx = new Uint32Array(n * m * 6);
  for (let k = 0, q = 0; k < n; k++) for (let j = 0; j < m; j++) {
    const a = k * (m + 1) + j, c = a + m + 1;
    idx[q++] = a; idx[q++] = a + 1; idx[q++] = c; idx[q++] = a + 1; idx[q++] = c + 1; idx[q++] = c;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('radial', new T.BufferAttribute(rad, 3));
  geo.setAttribute('tang', new T.BufferAttribute(tan, 3));
  geo.setAttribute('along', new T.BufferAttribute(along, 2));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  return {
    geo, L,
    at(s, out = [0, 0, 0]) {
      const f = Math.min(1, Math.max(0, s)) * n, k = Math.min(n - 1, Math.floor(f)), a = P[k], c = P[k + 1], u = f - k;
      out[0] = a.x + (c.x - a.x) * u; out[1] = a.y + (c.y - a.y) * u; out[2] = a.z + (c.z - a.z) * u;
      return out;
    },
  };
}

/* ---------- the one material ----------
   uR: the radius. uHops > 0 marks that many evenly spaced nodes along the tube: there it narrows to
   uNeck (a share of uR) with rounded shoulders (beads of myelin), or with uHole it is simply open for
   uGap metres each side (a window in a sleeve). uCutDir/uCutCos: the wedge of the tube facing that way is
   cut out, so the layers inside show. uA to uB along the tube (uMix). uFlow: cells streaming inside it.
   uSrc/uGlow: up to eight glows by place, as in model.js. uGlassy: only its outline shows. */
const VS = `
uniform float uR, uHops, uLen, uGap, uRound, uNeck, uHole;
attribute vec3 radial, tang; attribute vec2 along;
varying vec3 vN, vV, vP, vRad; varying vec2 vS;
${BEND}
float prof(float s) {
  if (uHops < 0.5 || uHole > 0.5) return 1.0;
  float f = fract(s * uHops), e = min(f, 1.0 - f) * uLen / uHops, t = clamp((e - uGap) / uRound, 0.0, 1.0);
  return mix(uNeck, 1.0, sqrt(1.0 - (1.0 - t) * (1.0 - t)));
}
void main() {
  float s = along.x, ds = 0.0015;
  float slope = (prof(s + ds) - prof(s - ds)) * uR / (2.0 * ds * uLen);
  vec3 p = position + radial * (uR * prof(s)), n = normalize(radial - tang * clamp(slope, -3.0, 3.0));
  if (uBend != 0.0) { float a = bendW(p); n = bendV(n, a); p = uElbow + bendV(p - uElbow, a); }
  vRad = radial; vP = p; vS = along;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
precision highp float;
uniform vec3 uA, uB, uInner, uCutDir; uniform vec2 uMix;
uniform float uAlpha, uGlassy, uCutCos, uFlow, uSpeed, uCells, uLanes, uTime, uHops, uLen, uGap, uHole, uLift;
uniform vec4 uSrc[8]; uniform vec4 uGlow[8];
varying vec3 vN, vV, vP, vRad; varying vec2 vS;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  if (dot(normalize(vRad), uCutDir) > uCutCos) discard;
  if (uHole > 0.5) { float f = fract(vS.x * uHops), e = min(f, 1.0 - f) * uLen / uHops; if (e < uGap) discard; }
  vec3 n = normalize(vN); bool back = !gl_FrontFacing; if (back) n = -n;
  vec3 v = normalize(vV), L = normalize(vec3(-0.45, 0.62, 0.64));
  float key = max(dot(n, L), 0.0), fill = 0.5 + 0.5 * n.y, fres = pow(1.0 - abs(dot(n, v)), 2.4);
  vec3 base = mix(uA, uB, smoothstep(uMix.x, uMix.y, vS.x));
  if (back) base = mix(base, uInner, 0.85);
  vec3 col = base * (0.2 + 0.24 * fill + 0.62 * key);
  col += vec3(0.5, 0.66, 1.0) * fres * 0.18;
  col += pow(max(dot(reflect(-L, n), v), 0.0), 28.0) * 0.25;
  if (back) col *= 0.62;
  if (uFlow > 0.001) {
    float lane = floor(vS.y * uLanes), q = fract(vS.x * uCells * (0.8 + 0.4 * hash1(lane)) - uTime * uSpeed * (0.8 + 0.4 * hash1(lane + 7.0)) + hash1(lane + 3.0));
    float cell = smoothstep(0.0, 0.16, q) * (1.0 - smoothstep(0.3, 0.52, q)) * (1.0 - smoothstep(0.16, 0.42, abs(fract(vS.y * uLanes) - 0.5)));
    col = mix(col, base * 1.75 + 0.14, cell * uFlow);
  }
  for (int i = 0; i < 8; i++) {
    if (uGlow[i].a < 0.002) continue;
    col += uGlow[i].rgb * (uGlow[i].a * smoothstep(uSrc[i].w, uSrc[i].w * 0.15, distance(vP, uSrc[i].xyz)));
  }
  col += base * uLift;
  gl_FragColor = vec4(col, mix(uAlpha, uAlpha * (fres * 0.85 + 0.12), uGlassy));
}`;
const rgb = (T, c) => new T.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);
// pipe(T, tube, { r, color, to, inner, alpha, glassy, cut, hops, gap, round, neck, hole, flow, cells, lanes, speed, depth, order })
// is a Mesh of that tube. Its uniforms are its settings: mesh.material.uniforms.
export function pipe(T, tb, o = {}) {
  const eight = (w) => Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, w));
  const see = (o.alpha ?? 1) < 1 || !!o.glassy;
  const mat = new T.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: see, depthWrite: !see, depthTest: o.depth !== false,
    side: o.cut != null || o.hole || o.double ? T.DoubleSide : T.FrontSide,
    uniforms: {
      uR: { value: o.r ?? 0.003 }, uHops: { value: o.hops ?? 0 }, uLen: { value: tb.L }, uGap: { value: o.gap ?? 0.002 }, uRound: { value: o.round ?? 0.004 }, uNeck: { value: o.neck ?? 1 }, uHole: { value: o.hole ? 1 : 0 },
      uA: { value: rgb(T, o.color ?? 0xcccccc) }, uB: { value: rgb(T, o.to ?? o.color ?? 0xcccccc) }, uMix: { value: new T.Vector2(0, 1) }, uInner: { value: rgb(T, o.inner ?? 0x1a2238) },
      uAlpha: { value: o.alpha ?? 1 }, uGlassy: { value: o.glassy ?? 0 }, uCutDir: { value: new T.Vector3(0, 1, 0) }, uCutCos: { value: o.cut ?? 2 },
      uFlow: { value: o.flow ?? 0 }, uSpeed: { value: o.speed ?? 1 }, uCells: { value: o.cells ?? 20 }, uLanes: { value: o.lanes ?? 5 }, uTime: { value: 0 }, uLift: { value: o.lift ?? 0 },
      uSrc: { value: eight(0.01) }, uGlow: { value: eight(0) }, uBend: { value: 0 }, uElbow: { value: new T.Vector3(0, 0, 0) },
    },
  });
  const mesh = new T.Mesh(tb.geo, mat);
  mesh.frustumCulled = false;
  if (o.order != null) mesh.renderOrder = o.order;
  return mesh;
}
