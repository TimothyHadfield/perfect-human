// Every cell: the soft cells all four screens are built from.
// A cell is a ball pressed flat where it meets its neighbors (a rounded power cell, worked out on the
// graphics card from its neighbors' positions), and it is lit all the way through: a ray is followed into
// it, past grains in the cytoplasm, to a nucleus that hangs inside. Cells out of focus lose their edges.
// Everything is set from the story's time, so a seek always gives the same picture.

const NB = 14, W = 20, K = 9;

// a tiling texture: r = clouds, g = grains, b = threads (chromatin), a = fine noise
export function grain(THREE, rng, S = 256) {
  const r = rng(77), d = new Uint8Array(S * S * 4);
  const layer = (n) => { const g = Array.from({ length: n * n }, () => r()); return (x, y) => { const fx = x * n, fy = y * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const at = (a, b) => g[((b + n) % n) * n + (a + n) % n]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }; };
  const A = [4, 8, 16, 32].map(layer), B = [7, 13, 26].map(layer), C = [64, 128].map(layer);
  const G = new Float32Array(S * S);
  for (let k = 0; k < 420; k++) {
    const x = r() * S, y = r() * S, q = 1.6 + r() * r() * 4.5, h = 0.35 + 0.65 * r();
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const m = Math.hypot(i, j) / q; if (m < 1) { const p = ((Math.floor(y) + j + S) % S) * S + (Math.floor(x) + i + S) % S; G[p] = Math.max(G[p], h * (1 - m * m)); } }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, p = (y * S + x) * 4;
    const c = A[0](u, v) * 0.45 + A[1](u, v) * 0.28 + A[2](u, v) * 0.17 + A[3](u, v) * 0.1;
    const t = Math.abs(B[0](u, v) - 0.5) * 1.2 + Math.abs(B[1](u, v) - 0.5) * 0.9 + Math.abs(B[2](u, v) - 0.5) * 0.4;
    d[p] = c * 255; d[p + 1] = G[y * S + x] * 255; d[p + 2] = Math.max(0, 1 - t * 2.6) * 255; d[p + 3] = (C[0](u, v) * 0.6 + C[1](u, v) * 0.4) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// a lit ball or tube look shared by the solid things (organelles, DNA): wrapped light, rim, wet highlight
export const LIT = `
uniform vec3 uKey, uRim, uFog; uniform vec4 uDof; uniform sampler2D uTex;
vec3 cLit(vec3 col, vec3 N, vec3 V, float wet) {
  float d = clamp(dot(N, uKey) * 0.6 + 0.4, 0.0, 1.0), fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
  vec3 H = normalize(uKey + V); float sp = pow(clamp(dot(N, H), 0.0, 1.0), 46.0);
  return col * (vec3(0.2, 0.2, 0.28) + vec3(1.0, 0.94, 0.86) * d) + col * vec3(0.5, 0.7, 1.0) * fr * 0.55 * (0.5 + 0.5 * dot(N, uRim)) + wet * sp * vec3(0.8, 0.85, 0.9);
}
float cBlur(float dist) { return clamp(abs(dist - uDof.x) / uDof.y, 0.0, 1.0); }
vec3 cFog(vec3 c, float dist) { return mix(c, uFog, smoothstep(uDof.z, uDof.w, dist)); }
`;

export function makeLook(THREE, ctx, { fog = [0.05, 0.016, 0.03], key = [-0.45, 0.8, 0.45], rim = [0.5, 0.35, -0.8] } = {}) {
  const U = {
    uKey: { value: new THREE.Vector3(...key).normalize() }, uRim: { value: new THREE.Vector3(...rim).normalize() },
    uFog: { value: new THREE.Vector3(...fog) }, uDof: { value: new THREE.Vector4(6, 6, 8, 20) }, uTex: { value: grain(THREE, ctx.kit.rng) }, uT: { value: 0 },
  };
  return U;
}

/* ---------- the cells ---------- */
// Each cell given to set(): { x, y, z, R, sq, c: [r, g, b], a, bleb, seed, hot, nx, ny, nz, nr, dull, cond, lit, gold, nc }
export function cells(THREE, ctx, U, { max = 260, seg = 40 } = {}) {
  const tex = new THREE.DataTexture(new Float32Array(W * max * 4), W, max, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const base = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.66));
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uC: { value: tex } }, transparent: true, depthWrite: false,
    vertexShader: `precision highp float; precision highp sampler2D; uniform sampler2D uC; uniform float uT;
      out vec3 vP, vN, vO; flat out vec4 vA, vCol, vB, vNuc, vE; out float vPress;
      vec4 tx(int i) { return texelFetch(uC, ivec2(i, gl_InstanceID), 0); }
      float lump(vec3 d, float s) { return pow(max(0.0, sin(d.x * 4.1 + s) * sin(d.y * 3.7 + s * 1.7) + 0.6 * sin(d.z * 4.6 + s * 0.6) * sin(d.x * 3.1 - s)), 1.6); }
      void main() {
        vA = tx(0); vCol = tx(1); vB = tx(2); vNuc = tx(3); vE = tx(4);
        vec3 d = normalize(position); vec3 s = vec3(1.0, 1.0 / vB.x, 1.0);
        vec3 e = d * s; float le = length(e) / vA.w;
        float G = pow(le, ${K}.0); vec3 gr = e * s / (vA.w * vA.w) * pow(le, ${K - 2}.0); float P = 0.0;
        for (int j = 0; j < ${NB}; j++) { vec3 w = tx(5 + j).xyz; float q = dot(d, w); if (q > 0.0) { float k = pow(q, ${K - 1}.0); P += k * q; gr += k * w; } }
        vPress = P / (P + G); G += P;
        float r = pow(G, -1.0 / ${K}.0);
        r *= 1.0 + (0.014 * sin(uT * 1.5 + vB.z * 9.0 + d.x * 3.0 + d.y * 2.0) + 0.01 * sin(uT * 2.1 + vB.z * 5.0 - d.z * 4.0)) * (1.0 - vPress);
        vec3 N = normalize(gr);
        if (vB.y > 0.001) { float s0 = vB.z * 30.0 + uT * 0.9, l0 = lump(d, s0); vec3 a = normalize(cross(d, vec3(0.31, 0.9, 0.2))), b = cross(d, a);
          N = normalize(N - vB.y * 0.75 * ((lump(normalize(d + a * 0.06), s0) - l0) * a + (lump(normalize(d + b * 0.06), s0) - l0) * b) / 0.06); r *= 1.0 + vB.y * 0.75 * (l0 - 0.15); }
        vO = d * r; vP = vA.xyz + vO; vN = N;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: `precision highp float; ${LIT} uniform float uT;
      in vec3 vP, vN, vO; flat in vec4 vA, vCol, vB, vNuc, vE; in float vPress;
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float dist = length(cameraPosition - vP), bl = cBlur(dist), lod = bl * 4.0;
        float nv = clamp(dot(N, V), 0.0, 1.0), fr = pow(1.0 - nv, 2.1);
        vec3 rd = normalize(-V - N * 0.16);
        float R = vA.w; vec3 o = vO; float sd = vB.z * 7.0;
        vec3 q1 = (o + rd * 0.12 * R) / R, q2 = (o + rd * 0.55 * R) / R;
        vec4 t1 = texture2D(uTex, q1.xy * 0.36 + q1.z * vec2(0.23, -0.17) + sd, lod), t2 = texture2D(uTex, q2.xy * 0.42 + q2.z * vec2(-0.19, 0.21) + sd * 1.7 + uT * 0.004, lod + 0.6);
        float cloud = t1.r * 0.5 + t2.r * 0.5, gr = max(t1.g, t2.g * 0.7);
        vec3 base = vCol.rgb; float dull = vE.x;
        base = mix(base, vec3(dot(base, vec3(0.4))) * vec3(1.05, 0.98, 0.78), dull * 0.8);
        float wrap = clamp(dot(N, uKey) * 0.55 + 0.45, 0.0, 1.0);
        vec3 deep = base * base * 0.42;
        vec3 c = mix(deep, base, smoothstep(0.2, 0.75, cloud) * 0.5 + 0.3 * wrap);
        c *= 0.3 + 0.85 * wrap; c += base * gr * 0.3 * (0.4 + wrap) * (1.0 - bl);
        c = mix(c, vec3(0.3, 0.2, 0.06), smoothstep(0.45, 0.8, gr) * dull * 0.85);
        // light that comes through from behind
        float through = pow(clamp(dot(-V, uRim) * 0.5 + 0.5, 0.0, 1.0), 3.0);
        c += base * vec3(1.15, 0.8, 0.75) * (0.28 + 0.5 * through) * pow(1.0 - nv, 1.1) * (1.0 - 0.6 * dull);
        c *= 1.0 - 0.62 * smoothstep(0.3, 0.95, vPress);
        // the nucleus, hanging inside
        if (vNuc.w > 0.001) {
          vec3 oc = o - vNuc.xyz; oc.y /= mix(1.0, vB.x, 0.7); vec3 r2 = rd; float b = dot(oc, r2), h2 = dot(oc, oc) - b * b, imp = sqrt(max(h2, 0.0)) / vNuc.w;
          float edge = 0.05 + 0.55 * bl;
          c *= 1.0 - 0.4 * smoothstep(1.75, 1.0, imp);
          c += vec3(1.0, 0.16, 0.06) * vB.w * exp(-imp * imp * 1.1) * 0.75;
          c += vec3(1.0, 0.72, 0.2) * vE.w * exp(-imp * imp * 0.9) * 0.8;
          float m = smoothstep(1.0 + edge, 1.0 - edge, imp);
          if (m > 0.0) {
            float nz = sqrt(max(0.0, 1.0 - imp * imp)); vec3 nN = normalize(oc + r2 * (-b - nz * vNuc.w));
            vec2 nu = nN.xy * 0.2 + nN.z * vec2(0.05, 0.08) + sd * 2.3;
            vec4 ch = texture2D(uTex, nu, lod); float thr = texture2D(uTex, nu * 2.1 + 0.31, lod).b;
            vec3 nc = mix(vec3(0.34, 0.22, 0.56), vec3(0.62, 0.1, 0.16), vB.w * 0.8); nc = mix(nc, vec3(0.26, 0.24, 0.22), dull * 0.7);
            vec3 n = nc * (0.3 + 0.85 * clamp(dot(nN, uKey) * 0.55 + 0.45, 0.0, 1.0));
            n *= 0.6 + 0.7 * ch.r; n += nc * vec3(1.0, 0.9, 1.1) * ch.b * 0.55 + vec3(0.65, 0.6, 1.0) * thr * thr * (0.22 + 0.75 * vE.z);
            vec2 nl = nN.xy - vec2(0.28 * sin(sd * 9.0), 0.24 * cos(sd * 5.0)); n = mix(n, nc * vec3(0.4, 0.3, 0.5), smoothstep(0.34, 0.2, length(nl)) * 0.75 * (1.0 - vE.z));
            n += nc * vec3(0.7, 0.75, 1.1) * pow(1.0 - nz, 2.5) * 0.8;
            n += vec3(1.0, 0.25, 0.08) * vB.w * (0.35 + 0.5 * thr) + vec3(1.0, 0.75, 0.25) * vE.w * 0.55;
            n += 0.35 * pow(clamp(dot(nN, normalize(uKey + V)), 0.0, 1.0), 24.0) * (1.0 - bl);
            c = mix(c, n + base * 0.06, m * 0.88);
          }
        }
        // the wet outer skin
        vec3 H = normalize(uKey + V); float wet = 1.0 - bl;
        c += mix(base, vec3(0.85, 0.9, 1.0), 0.45) * fr * (0.34 + 0.4 * clamp(dot(N, uRim), 0.0, 1.0)) * (1.0 - 0.5 * dull) * (1.0 - 0.6 * smoothstep(0.4, 1.0, vPress));
        c += (pow(clamp(dot(N, H), 0.0, 1.0), 70.0) * 0.75 * wet + pow(clamp(dot(N, H), 0.0, 1.0), 12.0) * 0.12) * (1.0 - 0.65 * dull) * vec3(1.0, 0.96, 0.92);
        c *= 1.0 + vE.y;
        float a = mix(mix(0.86, 1.0, fr), smoothstep(0.0, 0.85, nv) * 0.92, bl) * smoothstep(0.0, 0.1 + 0.5 * bl, nv);
        c = cFog(c, dist);
        gl_FragColor = vec4(c, a * vCol.a);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  const order = [], D = new Float32Array(max), nb = new Float32Array(NB * 4);
  const set = (list, camera) => {
    const A = tex.image.data, n = Math.min(max, list.length), cp = camera.position;
    order.length = 0;
    for (let i = 0; i < n; i++) { const c = list[i]; D[i] = (c.x - cp.x) ** 2 + (c.y - cp.y) ** 2 + (c.z - cp.z) ** 2; order.push(i); }
    order.sort((a, b) => D[b] - D[a]);
    for (let row = 0; row < n; row++) {
      const i = order[row], c = list[i], R = c.R; let p = row * W * 4, cnt = 0, worst = 1e9, wi = 0;
      const put = (a, b, d, e) => { A[p++] = a; A[p++] = b; A[p++] = d; A[p++] = e; };
      put(c.x, c.y, c.z, R); put(c.c[0], c.c[1], c.c[2], c.a ?? 1); put(c.sq ?? 1, c.bleb || 0, c.seed || 0, c.hot || 0);
      put(c.nx || 0, c.ny || 0, c.nz || 0, (c.nr ?? 0.42) * R); put(c.dull || 0, c.lit || 0, c.cond || 0, c.gold || 0);
      worst = -1;
      if (!c.free) for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const o = list[j]; if (o.free) continue;
        const dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z, q = dx * dx + dy * dy + dz * dz, rs = R + o.R;
        if (q > rs * rs) continue;
        const d = Math.sqrt(q) || 1e-4; let h = (q + R * R - o.R * o.R) / (2 * d);
        if (h >= R * 1.02) continue;
        h = Math.max(h, R * 0.1) * (c.gap ?? 0.985);
        const f = 1 / (h * d);
        if (cnt < NB) { nb.set([dx * f, dy * f, dz * f, h], cnt * 4); cnt++; if (cnt === NB) { worst = -1; for (let k = 0; k < NB; k++) if (nb[k * 4 + 3] > worst) { worst = nb[k * 4 + 3]; wi = k; } } } else if (h < worst) { nb.set([dx * f, dy * f, dz * f, h], wi * 4); worst = -1; for (let k = 0; k < NB; k++) if (nb[k * 4 + 3] > worst) { worst = nb[k * 4 + 3]; wi = k; } }
      }
      for (let k = 0; k < NB; k++) put(k < cnt ? nb[k * 4] : 0, k < cnt ? nb[k * 4 + 1] : 0, k < cnt ? nb[k * 4 + 2] : 0, 0);
    }
    g.instanceCount = n; tex.needsUpdate = true; mesh.visible = n > 0;
  };
  return { mesh, set, mat, dispose: () => tex.dispose() };
}

/* ---------- small lights: guards, sparks, dust ---------- */
// set(list): { x, y, z, s (radius), c: [r, g, b], a, core, solid } ; additive, drawn over the cells they are in.
// solid: a dot that covers what is behind it, so it keeps its own color on bright tissue instead of washing out to white
export function motes(THREE, U, { max = 1500, depthTest = false, order = 6 } = {}) {
  const tex = new THREE.DataTexture(new Float32Array(2 * max * 4), 2, max, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uC: { value: tex } }, transparent: true, depthWrite: false, depthTest, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `precision highp float; precision highp sampler2D; uniform sampler2D uC; uniform vec4 uDof; out vec2 vQ; flat out vec4 vC;
      void main() { vec4 a = texelFetch(uC, ivec2(0, gl_InstanceID), 0); vC = texelFetch(uC, ivec2(1, gl_InstanceID), 0); vQ = position.xy;
        vec4 mv = viewMatrix * vec4(a.xyz, 1.0); float bl = clamp(abs(-mv.z - uDof.x) / uDof.y, 0.0, 1.0); float s = a.w * (1.0 + bl * 1.6); float dim = (1.0 - smoothstep(uDof.z, uDof.w, -mv.z)) / (1.0 + 4.0 * bl * bl); if (vC.a < 0.0) vC.a *= dim; else vC.rgb *= dim;
        mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision highp float; in vec2 vQ; flat in vec4 vC; void main() { float d = length(vQ); if (d > 1.0) discard; float gl = (1.0 - d) * (1.0 - d) * 0.5; float co = smoothstep(0.36, 0.14, d) * vC.a;
      if (vC.a < 0.0) { float a = smoothstep(0.62, 0.46, d) * -vC.a; gl_FragColor = vec4(vC.rgb * (a * (0.8 + 0.35 * smoothstep(0.4, 0.0, length(vQ - vec2(-0.15, 0.18)))) + 0.25 * gl), a); return; }
      gl_FragColor = vec4(vC.rgb * gl + mix(vC.rgb, vec3(1.0), 0.55) * co * min(1.0, dot(vC.rgb, vec3(0.5))), 0.0); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; g.instanceCount = 0;
  const set = (list) => { const A = tex.image.data, n = Math.min(max, list.length); for (let i = 0; i < n; i++) { const m = list[i], k = m.a ?? 1, p = i * 8; A[p] = m.x; A[p + 1] = m.y; A[p + 2] = m.z; A[p + 3] = m.s; A[p + 4] = m.c[0] * k; A[p + 5] = m.c[1] * k; A[p + 6] = m.c[2] * k; A[p + 7] = m.solid ? -Math.min(1, k) : m.core ?? 1; } g.instanceCount = n; tex.needsUpdate = true; mesh.visible = n > 0; };
  return { mesh, set, dispose: () => tex.dispose() };
}

/* ---------- long soft threads ---------- */
// One thread per curve: points move in the vertex shader (a slow drift). uGrow 0..1 fades them in, uTight pulls them.
export function threads(THREE, U, curves, { radius = 0.02, color = [0.4, 0.9, 0.85], seg = 46, sway = 0.05, order = 3, depthTest = false } = {}) {
  const P = [], N = [], S = [], I = [], R = 6;
  curves.forEach((pts, ci) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), fr = cv.computeFrenetFrames(seg), b = P.length / 3;
    for (let i = 0; i <= seg; i++) { const p = cv.getPoint(i / seg), t = Math.sin(Math.PI * i / seg) ** 0.5; for (let j = 0; j <= R; j++) { const a = j / R * Math.PI * 2, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); P.push(p.x, p.y, p.z); N.push(n.x * t, n.y * t, n.z * t); S.push(i / seg, ci); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < R; j++) { const a = b + i * (R + 1) + j, c = a + R + 1; I.push(a, c, a + 1, c, c + 1, a + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I);
  const u = { uGrow: { value: 1 }, uTight: { value: 0 }, uAt: { value: new THREE.Vector4(0, 0, 0, 1) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...u }, transparent: true, depthWrite: false, depthTest,
    vertexShader: `attribute vec2 aS; uniform float uT, uTight; uniform vec4 uAt; varying vec3 vP, vN; varying float vS, vH;
      void main() { vS = aS.x; vec3 p = position; float k = aS.y * 1.7; p += ${sway.toFixed(3)} * vec3(sin(uT * 0.6 + k + aS.x * 7.0), 0.6 * sin(uT * 0.5 + k * 1.3 + aS.x * 5.0), sin(uT * 0.7 + k * 0.7 + aS.x * 6.0));
        float d = length(p - uAt.xyz); vH = exp(-d * d / (uAt.w * uAt.w)); vN = normal; vP = p + normal * ${radius.toFixed(4)} * (1.0 + 0.7 * uTight * vH); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragmentShader: `precision highp float; ${LIT} uniform float uGrow, uTight; varying vec3 vP, vN; varying float vS, vH;
      void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float dist = length(cameraPosition - vP), bl = cBlur(dist); vec3 col = vec3(${color.map((x) => x.toFixed(3)).join(', ')});
        vec3 c = cLit(col, N, V, 0.5) + col * vH * uTight * 0.8; float a = (0.34 + 0.5 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 1.5)) * (1.0 - 0.65 * bl) * uGrow * smoothstep(0.0, 0.12, vS) * smoothstep(1.0, 0.88, vS);
        gl_FragColor = vec4(cFog(c, dist), a); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order;
  return { mesh, u };
}

/* ---------- what lies behind: out-of-focus tissue, never black ---------- */
export function backdrop(THREE, U, { near = [0.2, 0.05, 0.07], far = [0.05, 0.016, 0.03], glow = [0.5, 0.16, 0.12] } = {}) {
  const v3 = (c) => `vec3(${c.map((x) => x.toFixed(4)).join(', ')})`;
  const u = { uSlide: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uA: { value: 1 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...U, ...u }, depthWrite: false, depthTest: false, transparent: true,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.999, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D uTex; uniform float uT, uAsp, uA; uniform vec2 uSlide; varying vec2 vQ;
      vec2 h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(vec2(p.x * p.y, p.x + p.y)); }
      void main() { vec2 p = vQ * vec2(uAsp, 1.0); vec3 c = mix(${v3(far)}, ${v3(near)}, smoothstep(1.0, -1.0, vQ.y)); c += ${v3(glow)} * 0.5 * exp(-dot(p - vec2(-0.5, 0.75), p - vec2(-0.5, 0.75)) * 1.1);
        for (int L = 0; L < 2; L++) { float s = L == 0 ? 2.2 : 3.6; vec2 q = p * s + uSlide * (L == 0 ? 1.0 : 0.6) + float(L) * 7.3; vec2 n = floor(q), f = fract(q);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 gp = vec2(float(i), float(j)); vec2 r = h2(n + gp); vec2 o = gp + 0.2 + 0.6 * r + 0.05 * sin(uT * 0.4 + r.x * 30.0) - f; float d = length(o); float w = 0.32 + 0.3 * r.y;
            float disc = smoothstep(w, w * 0.62, d); c += ${v3(glow)} * disc * (0.1 + 0.2 * r.x) * (0.75 + 0.5 * smoothstep(0.2, w, d)) ; } }
        gl_FragColor = vec4(c, uA); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10;
  return { mesh: m, u };
}

/* ---------- a patch of tissue, simulated once and played back ---------- */
// cells0: [{ x, y, z, R, home: 1 }]; events: [{ t, i, dir }] (cell i divides: the new cell gets the next number);
// radius(i, t, r) may change a cell's size (a dying cell shrinks). Returns at(t) -> Float32Array-like accessors.
export function grow(cells0, events, { total, radius = null, rogue = null, fps = 20, stiff = 0.06, rest = 0.9, floor = -0.15, pull = 0.004, seed = null } = {}) {
  const n = cells0.length + events.length, X = new Float64Array(n * 3), H = new Float64Array(n * 3), R0 = new Float64Array(n), R = new Float64Array(n), born = new Float64Array(n).fill(-9), grown = new Float64Array(n).fill(-9), par = new Int32Array(n).fill(-1);
  cells0.forEach((c, i) => { X.set([c.x, c.y, c.z], i * 3); H.set([c.x, c.y, c.z], i * 3); R0[i] = c.R; });
  let m = cells0.length, ev = 0;
  const F = Math.ceil(total * fps) + 2, rec = new Float32Array(F * n * 4);
  const sorted = [...events].sort((a, b) => a.t - b.t);
  const isRogue = (i) => (par[i] >= 0 ? isRogue(par[i]) : rogue ? rogue.includes(i) : false);
  const rg = new Uint8Array(n);
  for (let i = 0; i < m; i++) rg[i] = isRogue(i) ? 1 : 0;
  for (let f = 0; f < F; f++) {
    const t = f / fps;
    while (ev < sorted.length && sorted[ev].t <= t) {
      const e = sorted[ev++], i = e.i, d = e.dir, L = Math.hypot(...d) || 1, q = 0.13 * R0[i], j = m++;
      for (let k = 0; k < 3; k++) { X[j * 3 + k] = X[i * 3 + k] + d[k] / L * q; H[j * 3 + k] = H[i * 3 + k] + d[k] / L * q * 4; X[i * 3 + k] -= d[k] / L * q; }
      R0[j] = R0[i]; par[j] = i; born[j] = t; grown[i] = grown[j] = t; rg[j] = rg[i];
    }
    for (let i = 0; i < m; i++) { const a = t - grown[i]; let r = R0[i] * (a < 0 || grown[i] < 0 ? 1 : 0.86 + 0.14 * Math.min(1, Math.max(0, (a - 0.5) / 1.2))); if (radius) r = radius(i, t, r); R[i] = r; }
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) {
        const dx = X[j * 3] - X[i * 3], dz = X[j * 3 + 2] - X[i * 3 + 2], dy = X[j * 3 + 1] - X[i * 3 + 1], want = (R[i] + R[j]) * rest, q = dx * dx + dy * dy + dz * dz;
        if (q >= want * want || R[i] < 0.02 || R[j] < 0.02) continue;
        const d = Math.sqrt(q) || 1e-4, fresh = par[j] === i || par[i] === j ? Math.min(1, (t - Math.max(born[i], born[j])) / 1.1) : 1, k = (want - d) / d * 0.16 * (0.25 + 0.75 * fresh), wi = rg[i] && !rg[j] ? 0.35 : 0.5, wj = rg[j] && !rg[i] ? 0.35 : 0.5;
        X[i * 3] -= dx * k * wi; X[i * 3 + 1] -= dy * k * wi; X[i * 3 + 2] -= dz * k * wi; X[j * 3] += dx * k * wj; X[j * 3 + 1] += dy * k * wj; X[j * 3 + 2] += dz * k * wj;
      }
      for (let i = 0; i < m; i++) {
        const st = rg[i] ? 0.0 : stiff;
        for (let k = 0; k < 3; k++) X[i * 3 + k] += (H[i * 3 + k] - X[i * 3 + k]) * (k === 1 && !rg[i] ? Math.max(st, 0.12) : st);
        if (rg[i]) { for (let k = 0; k < 3; k++) X[i * 3 + k] += (H[i * 3 + k] - X[i * 3 + k]) * pull; if (X[i * 3 + 1] < floor) X[i * 3 + 1] += (floor - X[i * 3 + 1]) * 0.3; }
      }
    }
    for (let i = 0; i < n; i++) { const p = (f * n + i) * 4; rec[p] = X[i * 3]; rec[p + 1] = X[i * 3 + 1]; rec[p + 2] = X[i * 3 + 2]; rec[p + 3] = i < m ? R[i] : 0; }
  }
  return {
    n, born, grown, par, rogue: rg,
    at(t, i, out) { const f = Math.min(F - 1.001, Math.max(0, t * fps)), a = Math.floor(f), k = f - a, p = (a * n + i) * 4, q = p + n * 4, alive = rec[p + 3] > 0.001, next = rec[q + 3] > 0.001; if (!alive || !next) { out.R = alive ? rec[p + 3] : 0; out.x = rec[p]; out.y = rec[p + 1]; out.z = rec[p + 2]; return out; } out.x = rec[p] + (rec[q] - rec[p]) * k; out.y = rec[p + 1] + (rec[q + 1] - rec[p + 1]) * k; out.z = rec[p + 2] + (rec[q + 2] - rec[p + 2]) * k; out.R = rec[p + 3] + (rec[q + 3] - rec[p + 3]) * k; return out; },
  };
}

// Slow machines draw fewer pixels while the story plays (never in Safari, where a canvas that changes size can go black).
export function pace(renderer, st, { slow = 42, least = 0.45 } = {}) {
  if (/applewebkit/i.test(navigator.userAgent) && !/chrome|chromium/i.test(navigator.userAgent)) return () => {};
  let last = 0, t0 = -1, n = 0, was = false;               // was: it played at the last call (the wait of a pause is no slow frame)
  return () => {
    const now = performance.now(), gap = now - last, t = st.t, ran = was;
    was = st.playing;
    if (last && ran && (t !== t0 || t < 0.05) && gap < 8000) { n = gap > slow ? n + (gap > 300 ? 9 : gap > 150 ? 3 : 1) : Math.max(0, n - 1); if (n > 8) { n = 0; const pr = renderer.getPixelRatio(); if (pr > least) renderer.setPixelRatio(Math.max(least, pr * (gap > 300 ? 0.5 : 0.75))); } }
    last = now; t0 = t;
  };
}
export async function ready(ctx, { renderer, scene, camera }) {
  const list = renderer.compile(scene, camera), done = (m) => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); };
  for (let k = 0; k < 200 && !ctx.dead && (k < 18 || ![...list].every(done)); k++) await new Promise((r) => setTimeout(r, 25));
  return !ctx.dead;
}
