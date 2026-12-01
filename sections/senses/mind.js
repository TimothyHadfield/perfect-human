// Extra senses, the trade-off: "Adding major senses means ~30–50% more cortex."
// The site's own brain (BodyParts3D, CC BY 4.0, credited in the "?" sheet) inside its own skull. New
// regions light up on the cortex one by one, the cortex swells with each, and the skull has no room left.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

// where the new regions sit, as shares of the cortex's half-size from its middle (x = the body's left, y up, z front)
const SPOTS = [[0.5, 0.4, 0.72], [0.9, -0.2, 0.12], [0.42, 0.88, -0.12], [0.45, 0.2, -0.86], [0.78, 0.55, 0.3], [-0.35, 0.86, 0.34]];
const HUES = [[1.0, 0.42, 0.02], [0.0, 0.62, 1.0], [0.5, 0.18, 1.0], [0.05, 0.85, 0.3], [1.0, 0.08, 0.4], [0.08, 0.3, 1.0]];
const FIRST = 2.5, EVERY = 0.92;      // when the first region lights (s), and the gap to the next
const GROW = 0.12;                    // the cortex's gain in width: 1.12 across is 1.4 times the volume

const { thrift } = await import('./cam.js' + new URL(import.meta.url).search);

export async function cortex(ctx) {
  const { lerp, smooth } = ctx.kit;
  const st = ctx.story([{ label: 'Today', s: 2.2 }, { label: 'New senses', s: 6 }, { label: 'No room', s: 3, turn: true }], { hold: 1.6, still: 9.9 });
  const s3 = await ctx.three({ fov: 30, near: 0.05, far: 30 });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  thrift(ctx, renderer);
  const inner = await ctx.body(s3, { show: ['brain'] });
  if (!inner) { ctx.stage.dataset.nogl = '1'; return null; }
  const box = inner.box('brain.cortex'), C = box.getCenter(new THREE.Vector3()), H = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const neck = C.y - 0.215;
  const outer = await ctx.body(s3, { lights: false, ghost: { skull: { gain: 0.95, base: 0.05, power: 1.5 }, skin: { keep: (x, y) => y > neck, gain: 0.3, base: 0.012, power: 2.4 } } });
  if (ctx.dead) return null;

  // the cortex swells about its own middle
  const grow = new THREE.Group();
  grow.position.copy(C);
  const cx = inner.mesh['brain.cortex'];
  cx.position.set(-C.x, -C.y, -C.z);
  grow.add(cx); scene.add(grow);

  // the new regions: light from within the surface, each its own colour
  const spot = new Float32Array(SPOTS.length * 4), hue = new Float32Array(HUES.flat());
  SPOTS.forEach((p, i) => { spot[i * 4] = C.x + p[0] * H.x; spot[i * 4 + 1] = C.y + p[1] * H.y; spot[i * 4 + 2] = C.z + p[2] * H.z; });
  const N = SPOTS.length;
  cx.material.onBeforeCompile = (sh) => {
    sh.uniforms.uSpot = { value: spot }; sh.uniforms.uHue = { value: hue };
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = `varying vec3 vObj; uniform vec4 uSpot[${N}]; uniform vec3 uHue[${N}];\n` + sh.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>\nvec3 kGlow = vec3(0.0); float kLit = 0.0;\nfor (int i = 0; i < ${N}; i++) { vec3 dd = vObj - uSpot[i].xyz; float gl = uSpot[i].w * exp(-dot(dd, dd) / 0.0009); kGlow += uHue[i] * gl; kLit += gl; }\ndiffuseColor.rgb *= 1.0 - 0.92 * clamp(kLit, 0.0, 1.0);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += kGlow * 1.25;');
  };

  // the room behind: a soft warm glow, so the head never hangs in plain black
  const wall = new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { uHot: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uHot; varying vec3 vP; void main() { vec3 n = normalize(vP); float h = n.y; vec3 c = mix(vec3(0.17, 0.15, 0.15), vec3(0.04, 0.04, 0.05), smoothstep(-0.5, 0.7, h)); c += vec3(0.11, 0.02, 0.01) * uHot * (1.0 - abs(h)); gl_FragColor = vec4(c, 1.0); }' }));
  wall.position.copy(C); wall.renderOrder = -1; scene.add(wall);

  const skull = outer && outer.mesh['skull.bone'], calm = new THREE.Color(0xc2cde2), hot = new THREE.Color(1.0, 0.36, 0.24);
  const cam = ctx.cam3(camera, [
    { at: 0, pos: [C.x + 0.4, C.y + 0.06, C.z + 0.46], look: [C.x, C.y - 0.03, C.z + 0.01], fov: 30 },
    { at: 2.2, pos: [C.x + 0.4, C.y + 0.08, C.z + 0.4], look: [C.x, C.y - 0.02, C.z], fov: 30 },
    { at: 4.6, pos: [C.x + 0.4, C.y + 0.15, C.z + 0.15], look: [C.x, C.y + 0.005, C.z], fov: 30 },
    { at: 7.6, pos: [C.x + 0.33, C.y + 0.24, C.z - 0.18], look: [C.x, C.y + 0.005, C.z], fov: 30 },
    { at: 9.6, pos: [C.x + 0.5, C.y + 0.08, C.z + 0.25], look: [C.x, C.y - 0.025, C.z], fov: 30 },
    { at: 11.2, pos: [C.x + 0.52, C.y + 0.07, C.z + 0.33], look: [C.x, C.y - 0.03, C.z], fov: 30 },
  ], { yaw: 1.4, pitch: 0.5 });

  ctx.loop(() => {
    const t = st.t;
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const on = smooth(FIRST + i * EVERY, FIRST + i * EVERY + 0.8, t);
      sum += on;
      spot[i * 4 + 3] = on * (0.8 + 0.12 * Math.sin(t * 3.1 + i * 1.7)) + 0.7 * on * (1 - smooth(FIRST + i * EVERY + 0.3, FIRST + i * EVERY + 1.5, t));   // a flash as it wakes, then a steady glow
    }
    const press = smooth(0.45, 1, sum / N), beat = 0.5 + 0.5 * Math.sin(t * 7.5);
    const strain = press * (0.35 + 0.65 * st.span(8.2, 8.9)) * (0.72 + 0.28 * beat);
    const k = 1 + GROW * sum / N + 0.006 * press * st.span(8.2, 8.9) * beat;
    grow.scale.set(k, lerp(k, 1 + (k - 1) * 0.8, press), k);      // pressed against the vault, it gives a little in height
    if (skull) {
      const u = skull.material.uniforms;
      u.uColor.value.copy(calm).lerp(hot, strain); u.uGain.value = 0.95 + 0.85 * strain; u.uBase.value = 0.05 + 0.1 * strain;
    }
    wall.material.uniforms.uHot.value = strain;
    cam.apply(t);
    s3.render();
  });
  return null;
}
