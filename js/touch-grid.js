// Where a ray meets a big triangle mesh, fast. The triangles are sorted once into a coarse grid of boxes; a ray
// then tests only the triangles in the boxes it passes, nearest first. Same rules as three.js's raycaster on a
// front-sided material (triangles seen from behind don't count), same point. No three.js here, so it runs in Node.

// A generator, so the sorting can be done in small slices while the page is idle: it yields often and returns the
// grid. pos = x, y, z of every vertex; idx = three vertex numbers per triangle.
export function* gridSteps(pos, idx) {
  const n = idx.length;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, edges = 0;
  for (let i = 0; i < n; i += 3) {
    if (i % 12000 === 0) yield;
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    for (const k of [a, b, c]) {
      const x = pos[k], y = pos[k + 1], z = pos[k + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    edges += Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]);
  }
  let h = Math.max(1e-6, 2 * edges / (n / 3)), nx, ny, nz;
  for (;;) {
    const pad = h * 0.01;
    nx = Math.floor((x1 - x0 + 2 * pad) / h) + 1; ny = Math.floor((y1 - y0 + 2 * pad) / h) + 1; nz = Math.floor((z1 - z0 + 2 * pad) / h) + 1;
    if (nx * ny * nz <= 400000) { x0 -= pad; y0 -= pad; z0 -= pad; break; }
    h *= 1.2;
  }
  // every triangle goes into each box its own box touches: first count, then fill
  const slack = h * 1e-4, start = new Uint32Array(nx * ny * nz + 1);
  const cell = (v, o, m) => { const k = Math.floor((v - o) / h); return k < 0 ? 0 : k >= m ? m - 1 : k; };
  const each = (i, put) => {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ax = cell(Math.min(pos[a], pos[b], pos[c]) - slack, x0, nx), bx = cell(Math.max(pos[a], pos[b], pos[c]) + slack, x0, nx);
    const ay = cell(Math.min(pos[a + 1], pos[b + 1], pos[c + 1]) - slack, y0, ny), by = cell(Math.max(pos[a + 1], pos[b + 1], pos[c + 1]) + slack, y0, ny);
    const az = cell(Math.min(pos[a + 2], pos[b + 2], pos[c + 2]) - slack, z0, nz), bz = cell(Math.max(pos[a + 2], pos[b + 2], pos[c + 2]) + slack, z0, nz);
    for (let z = az; z <= bz; z++) for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) put((z * ny + y) * nx + x, i);
  };
  for (let i = 0; i < n; i += 3) { if (i % 1500 === 0) yield; each(i, (k) => { start[k + 1]++; }); }
  for (let k = 0; k < start.length - 1; k++) start[k + 1] += start[k];
  yield;
  const at = start.slice(), items = new Uint32Array(start[start.length - 1]);
  for (let i = 0; i < n; i += 3) { if (i % 1500 === 0) yield; each(i, (k, t) => { items[at[k]++] = t; }); }
  return { pos, idx, h, x0, y0, z0, nx, ny, nz, start, items };
}

// How far along the ray (o + t * d) the first front-facing triangle is, or Infinity. Nothing beyond `far` counts.
export function rayGrid(g, ox, oy, oz, dx, dy, dz, far = Infinity) {
  const { pos, idx, h, nx, ny, nz, start, items } = g;
  // the stretch of the ray inside the grid
  let t0 = 0, t1 = far;
  for (const [o, d, lo, m] of [[ox, dx, g.x0, nx], [oy, dy, g.y0, ny], [oz, dz, g.z0, nz]]) {
    const hi = lo + m * h;
    if (d === 0) { if (o < lo || o > hi) return Infinity; continue; }
    const a = (lo - o) / d, b = (hi - o) / d;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  }
  if (t0 > t1) return Infinity;
  const into = (v, lo, m) => { const k = Math.floor((v - lo) / h); return k < 0 ? 0 : k >= m ? m - 1 : k; };
  let x = into(ox + dx * t0, g.x0, nx), y = into(oy + dy * t0, g.y0, ny), z = into(oz + dz * t0, g.z0, nz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const wall = (o, d, lo, k) => (d === 0 ? Infinity : (lo + (k + (d > 0 ? 1 : 0)) * h - o) / d);
  let best = Infinity;
  for (;;) {
    const c = (z * ny + y) * nx + x;
    for (let j = start[c]; j < start[c + 1]; j++) {
      const i = items[j], a = idx[i] * 3, b = idx[i + 1] * 3, e = idx[i + 2] * 3;
      const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
      const ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, vx = pos[e] - ax, vy = pos[e + 1] - ay, vz = pos[e + 2] - az;
      const mx = uy * vz - uz * vy, my = uz * vx - ux * vz, mz = ux * vy - uy * vx;
      const det = -(dx * mx + dy * my + dz * mz);
      if (det <= 0) continue;                                // seen from behind, or edge on
      const qx = ox - ax, qy = oy - ay, qz = oz - az;
      const p = -(dx * (qy * vz - qz * vy) + dy * (qz * vx - qx * vz) + dz * (qx * vy - qy * vx));
      if (p < 0) continue;
      const r = -(dx * (uy * qz - uz * qy) + dy * (uz * qx - ux * qz) + dz * (ux * qy - uy * qx));
      if (r < 0 || p + r > det) continue;
      const t = (qx * mx + qy * my + qz * mz) / det;
      if (t >= 0 && t < best && t <= far) best = t;
    }
    const tx = wall(ox, dx, g.x0, x), ty = wall(oy, dy, g.y0, y), tz = wall(oz, dz, g.z0, z), out = Math.min(tx, ty, tz);
    if (best <= out || out > t1) return best;                // nothing in a later box can be nearer
    if (tx === out) { x += sx; if (x < 0 || x >= nx) return best; }
    else if (ty === out) { y += sy; if (y < 0 || y >= ny) return best; }
    else { z += sz; if (z < 0 || z >= nz) return best; }
  }
}
