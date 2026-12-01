// Extra senses: the reaching hand. The site's own body (rig.js: the BodyParts3D skin, CC BY 4.0), cut down
// to the skin of the left arm and drawn over a shader scene, seen from the back of the hand. The forearm
// is drawn long enough to leave the picture, so the cut at the shoulder never shows.
// Part of sections/senses.js. Numbers in here drive the picture and are never printed.

const Q = new URL(import.meta.url).search;
const { ARM, loadBody } = await import('./rig.js' + Q);
const { thrift } = await import('./cam.js' + Q);

const HEAT = `
vec3 kHeat(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.0, 0.0, 0.06), vec3(0.3, 0.0, 0.5), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.86, 0.1, 0.34), smoothstep(0.25, 0.5, t));
  c = mix(c, vec3(1.0, 0.55, 0.05), smoothstep(0.5, 0.72, t));
  c = mix(c, vec3(1.0, 0.9, 0.32), smoothstep(0.72, 0.9, t));
  return mix(c, vec3(1.0, 1.0, 0.92), smoothstep(0.9, 1.0, t));
}`;
const LONG = 3, FAR = 100;            // how far the forearm is drawn out; how far off the (near-flat) camera stands
export const HAND = 6.9;              // view heights per metre of arm, for a hand at "size 1" in the scenes' own measure

// const arm = await reachArm(ctx);  each frame:  arm.frame((side, aspect) => ({ ... }))  with, in the scene's
// own flat units (x right, y down): x, y the palm; fromX, fromY where the arm comes from; unit = view
// heights per metre; cx, cy, zoom the scene's camera; heat 0..1 (drawn as a heat picture); key and fill
// [r, g, b] light; glow [r, g, b]; dip = how far the fingers tip away (rad).
export async function reachArm(ctx, color = 0xd8a88c) {
  const s3 = await ctx.three({ fov: 2, near: 1, far: 2 * FAR });
  if (!s3) return null;
  const { THREE, renderer, scene, camera } = s3;
  const body = await loadBody(ctx, THREE, { bones: false, skin: 'solid', color, only: (b) => b >= ARM && b <= ARM + 2 });
  if (ctx.dead || !body || !body.shell) return null;
  scene.add(body.mesh, body.shell);
  renderer.toneMapping = THREE.NoToneMapping;
  thrift(ctx, renderer);
  const fill = new THREE.AmbientLight(0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 1);
  key.position.set(-0.55, 0.75, 1); scene.add(fill, key);
  const heat = { value: 0 }, glow = { value: new THREE.Color(0, 0, 0) };
  body.shell.material.onBeforeCompile = (sh) => {
    sh.uniforms.uHeat = heat; sh.uniforms.uGlow = glow;
    sh.fragmentShader = 'uniform float uHeat; uniform vec3 uGlow;\n' + HEAT + '\n' + sh.fragmentShader.replace('#include <colorspace_fragment>',
      '#include <colorspace_fragment>\n{ float face = abs(normalize(vNormal).z); gl_FragColor.rgb = mix(gl_FragColor.rgb + uGlow * (0.3 + 0.7 * (1.0 - face)), kHeat(0.55 + 0.27 * face), uHeat); }');
  };

  const P = body.pivots, bones = body.bones, root = bones[0], V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const along = V(P[ARM + 2]).sub(V(P[ARM + 1])).normalize();                    // down the forearm to the hand
  const palm0 = along.clone().multiplyScalar(0.085);                             // the middle of the palm, from the wrist
  bones[ARM + 1].scale.set(1, LONG, 1); bones[ARM + 2].scale.set(1, 1 / LONG, 1);
  // the back of the hand: the model stands palms forward, so the back of the hand faces behind the body
  const b0 = new THREE.Vector3().crossVectors(along, new THREE.Vector3(0, 0, 1)).normalize(), back = new THREE.Vector3().crossVectors(along, b0).normalize();
  const Mm = new THREE.Matrix4().makeBasis(along, back, new THREE.Vector3().crossVectors(along, back)).transpose();
  const Mw = new THREE.Matrix4(), F = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), S = new THREE.Vector3(), q = new THREE.Quaternion(), tip = new THREE.Quaternion(), palm = new THREE.Vector3();

  return {
    frame(get) {
      s3.sides((side, aspect) => {
        const o = get(side, aspect);
        F.set(o.x - o.fromX, -(o.y - o.fromY), 0).normalize(); S.crossVectors(F, Z);
        root.quaternion.setFromRotationMatrix(Mw.makeBasis(F, Z, S).multiply(Mm));
        root.quaternion.premultiply(tip.setFromAxisAngle(S, -(o.dip || 0)));
        root.scale.setScalar(o.unit);
        root.position.set(0, 0, 0); root.updateMatrixWorld(true);
        palm.copy(palm0).applyMatrix4(bones[ARM + 2].matrixWorld);
        root.position.set(o.x - palm.x, -o.y - palm.y, -palm.z); root.updateMatrixWorld(true);
        heat.value = o.heat || 0;
        glow.value.setRGB(...(o.glow || [0, 0, 0]));
        key.color.setRGB(...o.key); fill.color.setRGB(...o.fill);
        camera.position.set(o.cx, -o.cy, FAR); camera.rotation.set(0, 0, 0);
        camera.fov = Math.atan(0.5 / (o.zoom * FAR)) * 360 / Math.PI;
      });
    },
  };
}
