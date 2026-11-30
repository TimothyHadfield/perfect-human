// Lungs: the section's one change, "One-way bird lungs." (docs/sections-plan.md is the contract.)
//
// Original: air goes in and out the same way (tidal), so each breath only partly renews the air in the
// dead-end air sacs. Perfect: bird-style. Air sacs work as bellows and push air through a rigid lung in
// one direction on the breath in and on the breath out. How the flow runs is from the sources listed in
// docs/visual-sources.md; no wording or number here is outside Tim's notes.

const MOUTH = [0, -64], CARINA = [0, -18], TRACHEA = 46;
const FRESH = [120, 232, 255], STALE = [128, 92, 150];
const TIDAL = 60;          // particles breathed in per breath (a drawing density, not a measurement)
const VIEW_W = 96, VIEW_H = 114, VIEW_CY = -5;   // the chest box the drawing is made in, and its centre line

export const demos = [{
  id: 'one-way',
  title: 'One-way bird lungs.',
  caption: { perfect: 'Oxygen and blood delivery must scale too.' },
  borrowed: ['Birds'],
  labels: ['Breathing', 'Slow', 'Fast', 'Fresh air', 'Used air'],
  mount,
}];

/* ---------- geometry, in chest units ---------- */
function build(kit) {
  const { rng, splinePoints, inPolygon, track } = kit;
  const outA = [[-13, -36], [-22, -31], [-31, -17], [-37, 2], [-39, 20], [-36, 33], [-26, 29], [-15, 25.5], [-8, 25], [-6, 10], [-6, -6], [-6.5, -20], [-8.5, -31]];
  // the other lung makes room for the heart (the cardiac notch)
  const outB = [[13, -36], [22, -31], [31, -17], [37, 2], [39, 20], [36, 33], [27, 29.5], [19.5, 27], [15, 21], [14, 9], [10, -3], [6.5, -18], [8.5, -31]];
  const lungs = [outA, outB].map((pts) => ({ pts, poly: splinePoints(pts, true, 6) }));

  // one airway tree per lung: a branch to each lobe, each forking down to the air sacs at its tips
  function tree(poly, hil, lobes, seed) {
    const r = rng(seed), segs = [], leaves = [];
    const ok = (x, y) => inPolygon(x, y, poly) && inPolygon(x + 2.2, y, poly) && inPolygon(x - 2.2, y, poly) && inPolygon(x, y + 2.2, poly) && inPolygon(x, y - 2.2, poly);
    const near = (x, y) => leaves.some((l) => Math.hypot(l.x - x, l.y - y) < 3.1);
    function grow(x, y, ang, len, depth, w, pts) {
      let x2 = 0, y2 = 0, found = false;
      search: for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
        for (const lf of [1, 0.7]) {
          x2 = x + Math.cos(ang + da) * len * lf; y2 = y + Math.sin(ang + da) * len * lf;
          if (ok(x2, y2)) { found = true; ang += da; break search; }
        }
      }
      if (!found) return;
      segs.push([x, y, x2, y2, w]);
      const p2 = pts.concat([[x2, y2]]);
      if (depth === 0) { if (!near(x2, y2)) leaves.push({ x: x2, y: y2, pts: p2 }); return; }
      const sp = 0.4 + r() * 0.3;
      grow(x2, y2, ang - sp, len * (0.74 + r() * 0.1), depth - 1, w * 0.76, p2);
      grow(x2, y2, ang + sp * (0.8 + r() * 0.5), len * (0.74 + r() * 0.1), depth - 1, w * 0.76, p2);
    }
    for (const [tx, ty, len, depth] of lobes) grow(hil[0], hil[1], Math.atan2(ty - hil[1], tx - hil[0]), len, depth, 2.3, [MOUTH, CARINA, hil]);
    return { segs, leaves };
  }
  const tA = tree(lungs[0].poly, [-8.5, -8], [[-17, -24, 8.5, 3], [-30, -4, 9.5, 4], [-22, 20, 10.5, 4]], 5);
  const tB = tree(lungs[1].poly, [9.5, -9], [[18, -25, 8.5, 3], [31, -5, 9.5, 4], [29, 19, 10.5, 4]], 9);
  const segs = [[0, -18, -8.5, -8, 3.4], [0, -18, 9.5, -9, 3.4], ...tA.segs, ...tB.segs];
  const r = rng(3);
  const leaves = [...tA.leaves, ...tB.leaves].map((l) => ({
    x: l.x, y: l.y, track: track(l.pts),
    sacs: Array.from({ length: 7 }, (_, i) => (i === 0 ? [0, 0, 1.25] : [Math.cos(i * 1.05 + r() * 0.5) * 1.6, Math.sin(i * 1.05 + r() * 0.5) * 1.6, 0.9 + r() * 0.4])),
  }));

  // bird-style: a rigid lung of parallel tubes, with air sacs behind (below) and in front (above) of it
  const bird = [-1, 1].map((sg) => {
    const xs = Array.from({ length: 9 }, (_, k) => sg * (11.5 + k * 2.3));
    return {
      sg, xs,
      block: [[sg * 8, -26], [sg * 20, -28], [sg * 32, -24], [sg * 33.5, -4], [sg * 32, 16], [sg * 20, 19], [sg * 8.5, 17], [sg * 7.6, -4]],
      M: track([[0, -18], [sg * 5.2, -13], [sg * 7, 0], [sg * 9, 16], [sg * 13, 25]]),
      L: xs.map((x) => track([[sg * 13, 25], [x, 17.5], [x, -25.5]])),
      toA: xs.map((x) => track([[x, -25.5], [sg * 20.5, -31], [sg * 24, -36.5]])),
      V: xs.map((x) => track([[x, -25.5], [sg * 11, -29.5], [sg * 5.8, -27], [sg * 5.4, -19.5], [sg * 3.2, -15], [0, -19]])),
      VA: track([[sg * 23, -37], [sg * 13, -31.5], [sg * 5.8, -27], [sg * 5.4, -19.5], [sg * 3.2, -15], [0, -19]]),
      P: [sg * 22, 38.5, 13.5, 10.5],   // rear air sac: centre x, y, radii
      A: [sg * 26, -41, 7.2, 6],        // front air sac
    };
  });
  return { lungs, segs, leaves, bird, T: track([MOUTH, CARINA]) };
}

/* ---------- the two simulations ---------- */
function mammal(M, kit) {
  const r = kit.rng(11), ps = [];
  const fresh = (leaf) => ({ leaf, pool: false, s: 0, fresh: 1, a: r() * kit.TAU, rr: Math.sqrt(r()), ph: r() * kit.TAU, off: r() * 2 - 1 });
  for (let i = 0; i < M.leaves.length * 3; i++) { const p = fresh(i % M.leaves.length); p.pool = true; p.fresh = r() * 0.3; ps.push(p); }
  let carry = 0;
  return {
    ps,
    step(dt, q, f) {
      const U = 100 * Math.PI * f;
      if (q > 0) { carry += q * TIDAL * Math.PI * f * dt; while (carry >= 1) { carry--; ps.push(fresh((r() * M.leaves.length) | 0)); } }
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i], L = M.leaves[p.leaf].track.len;
        if (p.pool) {
          p.fresh = Math.max(0, p.fresh - dt * f * 1.3);                       // gas exchange uses the air up
          if (q < 0 && r() < -q * Math.PI * f * 0.2 * dt) { p.pool = false; p.s = L; }   // only part of each sac's air leaves per breath
        } else {
          p.s += q * U * dt;                                                   // the same tubes, both ways
          if (p.s >= L) { p.pool = true; p.s = L; } else if (p.s < 0) { ps[i] = ps[ps.length - 1]; ps.pop(); }
        }
      }
    },
  };
}

function birdSim(M, kit) {
  const r = kit.rng(23), ps = [];
  const mk = (st, sd, o = {}) => ({ st, sd, k: (r() * 9) | 0, s: 0, fresh: 1, a: r() * kit.TAU, rr: Math.sqrt(r()), ph: r() * kit.TAU, off: r() * 2 - 1, stay: false, ...o });
  for (let sd = 0; sd < 2; sd++) {
    for (let i = 0; i < 28; i++) ps.push(mk('P', sd, { stay: i < 12 }));
    for (let i = 0; i < 20; i++) ps.push(mk('A', sd, { stay: i < 9, fresh: 0.22 }));
    for (let i = 0; i < 34; i++) { const p = mk('L', sd); p.s = r() * M.bird[sd].L[p.k].len; ps.push(p); }
  }
  let carry = 0;
  return {
    ps,
    step(dt, q, f) {
      const U = 100 * Math.PI * f, inh = Math.max(q, 0), exh = Math.max(-q, 0);
      if (q > 0) { carry += q * TIDAL * Math.PI * f * dt; while (carry >= 1) { carry--; ps.push(mk('T', r() < 0.5 ? 0 : 1)); } }
      const leave = exh * Math.PI * f * 1.7 * dt;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i], B = M.bird[p.sd];
        switch (p.st) {
          case 'T':                                                            // the windpipe is the only two-way tube
            p.s += q * U * dt;
            if (p.s < 0) { ps[i] = ps[ps.length - 1]; ps.pop(); } else if (p.s >= TRACHEA) { p.st = 'M'; p.s = 0; }
            break;
          case 'M':
            p.s += inh * U * dt;
            if (p.s >= B.M.len) { p.s = 0; p.st = r() < 0.5 ? 'P' : 'L'; }     // into the rear air sac, or straight on through the lung
            break;
          case 'P': if (!p.stay && r() < leave) { p.st = 'L'; p.s = 0; } break;  // breath out: the rear sac empties through the lung
          case 'L': {
            const tr = B.L[p.k], s0 = tr.len - 43;
            p.s += 54 * f * 1.25 * (0.5 + 0.5 * Math.abs(q)) * dt;             // through the lung the same way on both breaths
            p.fresh = 1 - 0.8 * kit.clamp((p.s - s0) / 43);
            if (p.s >= tr.len) { p.s = 0; p.st = q >= 0 ? 'toA' : 'V'; }
            break;
          }
          case 'toA': p.s += (0.25 + inh) * U * 0.5 * dt; if (p.s >= B.toA[p.k].len) { p.st = 'A'; p.s = 0; } break;
          case 'A': if (!p.stay && r() < leave) { p.st = 'VA'; p.s = 0; } break;
          case 'V': p.s += exh * U * dt; if (p.s >= B.V[p.k].len) { p.st = 'T'; p.s = TRACHEA - 0.01; } break;
          case 'VA': p.s += exh * U * dt; if (p.s >= B.VA.len) { p.st = 'T'; p.s = TRACHEA - 0.01; } break;
        }
      }
    },
  };
}

/* ---------- drawing ---------- */
function tube(g, pts, w, wall = 'rgba(206,222,240,.5)', lumen = 'rgba(13,17,26,.92)') {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.strokeStyle = wall; g.lineWidth = w + 0.9; g.stroke();
  g.strokeStyle = lumen; g.lineWidth = Math.max(0.2, w - 0.15); g.stroke();
}

function paintBody(g) {
  // the chest: neck, shoulders, a soft light from the front
  const torso = new Path2D();
  torso.moveTo(-9.5, -72); torso.bezierCurveTo(-9.5, -54, -13, -48, -30, -44); torso.bezierCurveTo(-45, -41, -52, -35, -54, -22);
  torso.lineTo(-58, 72); torso.lineTo(58, 72); torso.lineTo(54, -22);
  torso.bezierCurveTo(52, -35, 45, -41, 30, -44); torso.bezierCurveTo(13, -48, 9.5, -54, 9.5, -72); torso.closePath();
  const sk = g.createRadialGradient(0, -8, 4, 0, -4, 78);
  sk.addColorStop(0, '#232c3d'); sk.addColorStop(0.55, '#182030'); sk.addColorStop(1, '#0d1119');
  g.fillStyle = sk; g.fill(torso);
  g.strokeStyle = 'rgba(150,180,222,.26)'; g.lineWidth = 0.55; g.stroke(torso);
  // spine and the back of the ribs, far behind
  g.save(); g.clip(torso);
  g.fillStyle = 'rgba(190,205,228,.055)';
  for (let y = -66; y < 66; y += 6.2) { g.beginPath(); g.roundRect(-3.6, y, 7.2, 4.9, 1.4); g.fill(); }
  g.strokeStyle = 'rgba(190,205,228,.045)'; g.lineWidth = 2.4; g.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const y = -36 + i * 7.4, rx = 34 + Math.min(i, 5) * 1.5;
    for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * 3.5, y); g.quadraticCurveTo(sg * rx * 0.7, y - 3, sg * (rx + 5), y + 6); g.stroke(); }
  }
  g.restore();
}

function paintRibs(g) {
  // the front of the rib cage, laid faintly over everything (what gives the chest its depth)
  g.lineCap = 'round';
  for (const sg of [-1, 1]) {
    g.strokeStyle = 'rgba(214,224,240,.085)'; g.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const y = -30 + i * 7.6, rx = 33 + Math.min(i, 5) * 1.6;
      g.beginPath(); g.moveTo(sg * (rx + 6), y - 1);
      g.bezierCurveTo(sg * (rx + 7), y + 7, sg * rx * 0.62, y + 11 + i * 0.5, sg * 4.2, y + 6.5 + i * 0.9);
      g.stroke();
    }
    g.strokeStyle = 'rgba(214,224,240,.11)'; g.lineWidth = 2.9;
    g.beginPath(); g.moveTo(sg * 3.5, -37.5); g.quadraticCurveTo(sg * 24, -38, sg * 46, -45.5); g.stroke();   // collar bone
  }
  g.fillStyle = 'rgba(214,224,240,.06)';
  g.beginPath(); g.roundRect(-3.3, -38, 6.6, 54, 3); g.fill();                                               // breastbone
}

function paintTrachea(g) {
  tube(g, [[0, -72], [0, -19]], 6.2);
  g.strokeStyle = 'rgba(226,236,248,.34)'; g.lineWidth = 1.25; g.lineCap = 'round';
  for (let y = -68.75; y < -21; y += 3.25) { g.beginPath(); g.moveTo(-3.3, y); g.quadraticCurveTo(0, y + 0.9, 3.3, y); g.stroke(); }   // cartilage rings
}

function paintHeart(g, kit) {
  const heart = kit.spline([[-4.5, 4], [0.5, -1.5], [7.5, -0.5], [13.5, 5], [16.5, 14], [13.5, 23], [8.5, 27.5], [2, 23], [-4, 13]], true);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(150,50,62,.55)'; g.lineWidth = 3.4;                       // the great vessels leaving the top
  g.beginPath(); g.moveTo(3.5, 0); g.bezierCurveTo(3, -7, -1, -11, -5, -8.5); g.stroke();
  g.strokeStyle = 'rgba(96,72,128,.5)'; g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(-1, 1); g.lineTo(-1.6, -9); g.stroke();
  const hg = g.createRadialGradient(3, 8, 1, 6, 13, 17);
  hg.addColorStop(0, '#b44a56'); hg.addColorStop(0.6, '#8a2c40'); hg.addColorStop(1, '#561a30');
  g.fillStyle = hg; g.fill(heart);
  g.strokeStyle = 'rgba(40,8,20,.55)'; g.lineWidth = 0.5; g.stroke(heart);
  g.strokeStyle = 'rgba(255,190,170,.2)'; g.lineWidth = 0.5;                       // a vessel across its surface
  g.beginPath(); g.moveTo(2, 1); g.bezierCurveTo(5, 9, 6, 16, 9, 26); g.stroke();
}

function paintLungs(g, M, kit) {
  const r = kit.rng(41);
  // the heart, tucked between the lungs
  paintHeart(g, kit);
  M.lungs.forEach((lung, li) => {
    const p = kit.spline(lung.pts, true), sg = li ? 1 : -1;
    g.save(); g.clip(p);
    const lg = g.createRadialGradient(sg * 17, -10, 2, sg * 21, 0, 44);
    lg.addColorStop(0, '#dc98a0'); lg.addColorStop(0.5, '#b46676'); lg.addColorStop(1, '#6d3850');
    g.fillStyle = lg; g.fillRect(-45, -42, 90, 84);
    // spongy tissue: hundreds of tiny air sacs
    for (let i = 0; i < 1500; i++) {
      const x = sg * (4 + r() * 38), y = -38 + r() * 74, rad = 0.45 + r() * 0.75;
      g.beginPath(); g.arc(x, y, rad, 0, kit.TAU);
      g.fillStyle = `rgba(255,232,236,${0.03 + r() * 0.05})`; g.fill();
      g.strokeStyle = `rgba(90,30,50,${0.10 + r() * 0.12})`; g.lineWidth = 0.14; g.stroke();
    }
    // the lobes' dividing lines, and shade toward the edge so the lung reads as round
    g.strokeStyle = 'rgba(70,24,44,.5)'; g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(sg * 6, -16); g.quadraticCurveTo(sg * 22, -4, sg * 38, 16); g.stroke();
    if (!li) { g.beginPath(); g.moveTo(sg * 6.5, 2); g.quadraticCurveTo(sg * 20, 3, sg * 37, -2); g.stroke(); }
    for (const [w, a] of [[9, 0.10], [5.5, 0.13], [2.6, 0.18]]) { g.strokeStyle = `rgba(38,12,30,${a})`; g.lineWidth = w; g.stroke(p); }
    const hl = g.createRadialGradient(sg * 24, -18, 0, sg * 24, -18, 16);
    hl.addColorStop(0, 'rgba(255,255,255,.13)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl; g.fillRect(-45, -42, 90, 84);
    g.restore();
    g.strokeStyle = 'rgba(245,205,212,.4)'; g.lineWidth = 0.4; g.stroke(p);
  });
  // the airway tree, thick to thin, down to the clusters of air sacs at its tips
  for (const s of [...M.segs].sort((a, b) => a[4] - b[4])) tube(g, [[s[0], s[1]], [s[2], s[3]]], s[4], 'rgba(214,226,242,.46)');
  for (const l of M.leaves) {
    for (const a of l.sacs) {
      g.beginPath(); g.arc(l.x + a[0], l.y + a[1], a[2], 0, kit.TAU);
      g.fillStyle = 'rgba(24,12,24,.7)'; g.fill();
      g.strokeStyle = 'rgba(255,214,222,.5)'; g.lineWidth = 0.2; g.stroke();
    }
  }
}

function paintBirdLung(g, M, kit) {
  const r = kit.rng(77);
  for (const B of M.bird) {
    const p = kit.spline(B.block, true, 0.35), sg = B.sg;
    g.save(); g.clip(p);
    const lg = g.createLinearGradient(sg * 6, 0, sg * 34, 0);
    lg.addColorStop(0, '#a9475a'); lg.addColorStop(0.5, '#c25f68'); lg.addColorStop(1, '#7c3049');
    g.fillStyle = lg; g.fillRect(-36, -30, 72, 52);
    // blood-rich tissue between the tubes: a fine mesh
    for (let i = 0; i < 620; i++) {
      const x = sg * (6 + r() * 28), y = -28 + r() * 48;
      g.strokeStyle = `rgba(255,214,214,${0.05 + r() * 0.07})`; g.lineWidth = 0.16;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2.6, y + (r() - 0.5) * 1.2); g.stroke();
    }
    for (const [w, a] of [[7, 0.12], [3.5, 0.18]]) { g.strokeStyle = `rgba(40,10,28,${a})`; g.lineWidth = w; g.stroke(p); }
    g.restore();
    g.strokeStyle = 'rgba(250,205,210,.45)'; g.lineWidth = 0.4; g.stroke(p);
    // airways: main tube along the lung to the rear sac, the fan into the tubes, the collector on top
    for (let k = 0; k < 9; k++) tube(g, [[sg * 13, 25], [B.xs[k], 17.5]], 0.75, 'rgba(206,222,240,.34)');
    for (let k = 0; k < 9; k++) tube(g, [[B.xs[k], 17.5], [B.xs[k], -25.5]], 1.25, 'rgba(255,228,230,.5)', 'rgba(26,12,22,.9)');
    for (let k = 0; k < 9; k++) tube(g, [[B.xs[k], -25.5], [sg * 11, -29.5]], 0.6, 'rgba(206,222,240,.3)');
    tube(g, [[sg * 20.5, -30.5], [sg * 24, -36.5]], 2.1);
    tube(g, [[sg * 13, 25], [sg * 17, 31]], 2.6);
    tube(g, [[sg * 12, -30], [sg * 5.8, -27], [sg * 5.4, -19.5], [sg * 3.6, -15.6]], 2.2);   // the way out joins the way in just under the windpipe
    tube(g, B.M.points, 3.0);
  }
}

function sac(g, c, k, kit) {
  const [x, y, rx, ry] = c;
  g.save(); g.translate(x, y); g.scale(k, k);
  const gr = g.createRadialGradient(-rx * 0.25, -ry * 0.3, 1, 0, 0, rx);
  gr.addColorStop(0, 'rgba(150,196,240,.07)'); gr.addColorStop(0.8, 'rgba(150,200,250,.16)'); gr.addColorStop(1, 'rgba(190,225,255,.34)');
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, kit.TAU);
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(205,230,255,.55)'; g.lineWidth = 0.4; g.stroke();
  g.beginPath(); g.ellipse(-rx * 0.38, -ry * 0.45, rx * 0.28, ry * 0.13, -0.5, 0, kit.TAU);   // the sheen of a thin wet membrane
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fill();
  g.restore();
}

function mount(ctx) {
  const kit = ctx.kit, { clamp, lerp, TAU } = kit;
  const M = build(kit);
  const sims = [mammal(M, kit), birdSim(M, kit)];
  let pace = 0.36, phase = 0, lastT = -1, q = 0, vol = 0, f = 0.2;
  ctx.slider({ label: 'Breathing', ends: ['Slow', 'Fast'], value: pace, onInput: (v) => { pace = v; } });
  ctx.legend([{ color: `rgb(${FRESH})`, label: 'Fresh air' }, { color: `rgb(${STALE})`, label: 'Used air' }]);
  const freq = () => lerp(0.11, 0.5, pace);

  // run both for a few breaths before the first frame, so the visitor walks into steady breathing
  for (let i = 0; i < 420; i++) { phase += 0.2 / 30; const qq = Math.sin(TAU * phase); sims[0].step(1 / 30, qq, 0.2); sims[1].step(1 / 30, qq, 0.2); }

  // static paint (tissue, bones) is made once per view size and then only copied
  // (a layer covers only its own box of the chest, on whole device pixels, so copying it is a plain blit)
  const layers = new Map();
  function layer(key, v, s, box, paint) {
    const id = `${Math.round(v.w)}x${Math.round(v.h)}@${v.dpr}`;
    let c = layers.get(key);
    if (!c || c.id !== id) {
      const el = (c && c.el) || document.createElement('canvas');
      const cx = v.w / 2, oy = v.h / 2 - VIEW_CY * s, d = v.dpr;
      const x0 = Math.max(0, Math.floor((cx + box[0] * s) * d)), y0 = Math.max(0, Math.floor((oy + box[1] * s) * d));
      const x1 = Math.min(Math.round(v.w * d), Math.ceil((cx + box[2] * s) * d)), y1 = Math.min(Math.round(v.h * d), Math.ceil((oy + box[3] * s) * d));
      el.width = Math.max(1, x1 - x0); el.height = Math.max(1, y1 - y0);
      const lg = el.getContext('2d');
      lg.setTransform(d * s, 0, 0, d * s, cx * d - x0, oy * d - y0);
      paint(lg);
      c = { id, el, x: x0 / d, y: y0 / d, w: el.width / d, h: el.height / d };
      layers.set(key, c);
    }
    return c;
  }
  const FULL = [-1e4, -1e4, 1e4, 1e4], CHEST = [-56, -48, 56, 40];
  const dot = [0, 0];
  const swell = (x, y) => { // the breathing chest: everything below the windpipe's fork swells
    dot[0] = x * (1 + 0.03 * vol); dot[1] = -22 + (y + 22) * (1 + 0.05 * vol);
    return dot;
  };
  const colour = (fr) => `${lerp(STALE[0], FRESH[0], fr) | 0},${lerp(STALE[1], FRESH[1], fr) | 0},${lerp(STALE[2], FRESH[2], fr) | 0}`;
  function particle(g, x, y, fr) {
    const c = colour(fr);
    if (fr > 0.3) { g.fillStyle = `rgba(${c},${0.24 * fr})`; g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill(); }   // fresh air glows
    g.fillStyle = `rgba(${c},${0.8 + 0.2 * fr})`; g.beginPath(); g.arc(x, y, 0.62, 0, TAU); g.fill();
  }

  ctx.canvas2d((g, v, t, dt) => {
    if (t !== lastT) {                       // one breath for both sides
      lastT = t; f = freq();
      phase += dt * f; q = Math.sin(TAU * phase); vol = (1 - Math.cos(TAU * phase)) / 2;
      sims[0].stepped = sims[1].stepped = false;
    }
    const sim = sims[v.i];
    if (!sim.stepped) { sim.stepped = true; if (dt > 0) sim.step(dt, q, f); }
    const s = Math.min(v.w / VIEW_W, v.h / VIEW_H), oy = v.h / 2 - VIEW_CY * s;
    const put = (L) => g.drawImage(L.el, L.x, L.y, L.w, L.h);
    put(layer('body', v, s, FULL, (lg) => {
      lg.save(); lg.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      const bg = lg.createRadialGradient(v.w / 2, v.h * 0.45, 10, v.w / 2, v.h * 0.5, Math.max(v.w, v.h) * 0.75);
      bg.addColorStop(0, '#0f1420'); bg.addColorStop(1, '#06080c');
      lg.fillStyle = bg; lg.fillRect(0, 0, v.w, v.h);
      lg.restore();
      paintBody(lg); paintTrachea(lg);
    }));
    const units = () => { g.save(); g.translate(v.w / 2, oy); g.scale(s, s); };

    if (!v.perfect) {
      // the breathing muscle under the lungs
      units();
      g.strokeStyle = 'rgba(176,96,96,.42)'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-45, 39 + 4 * vol); g.bezierCurveTo(-30, 24 + 6 * vol, -10, 27 + 6 * vol, 0, 31 + 6 * vol);
      g.bezierCurveTo(12, 29 + 6 * vol, 30, 25 + 6 * vol, 45, 39 + 4 * vol); g.stroke();
      g.restore();
      g.save();                                                                             // the lungs and ribs fill and empty
      g.translate(v.w / 2, oy - 22 * s); g.scale(1 + 0.03 * vol, 1 + 0.05 * vol); g.translate(-v.w / 2, 22 * s - oy);
      put(layer('lung', v, s, CHEST, (lg) => { paintLungs(lg, M, kit); paintRibs(lg); }));
      g.restore();
      units();
      for (const p of sim.ps) {
        const l = M.leaves[p.leaf];
        let x, y;
        if (p.pool) { const rr = p.rr * 2.3, a = p.a + 0.5 * Math.sin(t * 0.9 + p.ph); x = l.x + Math.cos(a) * rr; y = l.y + Math.sin(a) * rr; }
        else { const o = l.track.at(p.s, dot), hw = lerp(2.3, 0.3, clamp((p.s - 40) / 22)); x = o[0] + p.off * hw * Math.cos(p.ph); y = o[1] + p.off * hw * Math.sin(p.ph); }
        if (y > -22) { const o = swell(x, y); x = o[0]; y = o[1]; }
        particle(g, x, y, p.fresh);
      }
    } else {
      const kP = 1 + 0.14 * vol, kA = 1 + 0.14 * vol;
      units();
      for (const B of M.bird) { sac(g, B.P, kP, kit); sac(g, B.A, kA, kit); }
      g.restore();
      put(layer('bird', v, s, CHEST, (lg) => { paintBirdLung(lg, M, kit); paintRibs(lg); }));
      units();
      for (const p of sim.ps) {
        const B = M.bird[p.sd];
        let x, y, hw = 0.9;
        if (p.st === 'P' || p.st === 'A') {
          const c = p.st === 'P' ? B.P : B.A, k = p.st === 'P' ? kP : kA, a = p.a + 0.6 * Math.sin(t * 0.8 + p.ph);
          x = c[0] + Math.cos(a) * p.rr * c[2] * 0.86 * k; y = c[1] + Math.sin(a) * p.rr * c[3] * 0.86 * k; hw = 0;
        } else {
          const tr = p.st === 'T' ? M.T : p.st === 'M' ? B.M : p.st === 'L' ? B.L[p.k] : p.st === 'toA' ? B.toA[p.k] : p.st === 'V' ? B.V[p.k] : B.VA;
          const o = tr.at(p.s, dot); x = o[0]; y = o[1];
          hw = p.st === 'T' ? 2.3 : p.st === 'M' ? 1.1 : p.st === 'L' ? 0.32 : 0.6;
        }
        particle(g, x + p.off * hw * Math.cos(p.ph), y + p.off * hw * Math.sin(p.ph), p.fresh);
      }
    }
    g.restore();
  });

  return { destroy() { for (const c of layers.values()) c.el.width = c.el.height = 0; layers.clear(); } };
}
