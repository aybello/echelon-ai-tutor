import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  blue,
  brass,
  cyan,
  frost,
  ink,
  iron,
  ocean,
  plinth,
  q,
  stand,
  tau,
  yellow,
  zinc,
  type Point,
} from "../municipality/supplyTools";
import { Machine, cradle } from "./machineKit";

const vanes = 7;
const radius = (u: number) => 0.312 + 0.842 * u;
const sweep = (vane: number, u: number) =>
  (vane * tau) / vanes + 0.945 * u ** 1.56;

// Local coordinates on the rotating wheel keep the water and vapour between
// the vanes. Sizes and travel times are enlarged for inspection.
function passageFlow(m: Machine, wheel: T.Mesh) {
  const water = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 6).scale(0.083, 0.035, 0.035),
    new T.MeshBasicMaterial({ color: 0xcdffff }),
    vanes
  );
  const perVane = 5;
  const bubbles = new T.InstancedMesh(
    new T.SphereGeometry(1, 12, 8),
    new T.MeshPhongMaterial({
      color: 0x69dfff,
      emissive: 0x0c476a,
      specular: 0xffffff,
      shininess: 16,
    }),
    vanes * perVane
  );
  const pulses = new T.InstancedMesh(
    new T.RingGeometry(0.76, 1, 24),
    new T.MeshBasicMaterial({
      color: 0xf0ffff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
    vanes * perVane
  );
  water.name = "Passage water";
  bubbles.name = "Vapour bubbles";
  pulses.name = "Collapse rings";
  for (const mesh of [water, bubbles, pulses]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.visible = false;
    wheel.add(mesh);
  }

  const matrix = new T.Matrix4();
  m.movements.push(state => {
    water.visible = m.cut.visible && state.flow > 0 && state.fault !== "trip";
    bubbles.visible = pulses.visible = water.visible && state.cavitating;
    if (!water.visible) return;
    const time = m.waterTime * 0.53;
    for (let j = 0; j < vanes; j++) {
      const u = (time + j * 0.371) % 1;
      const r = radius(u);
      const a = sweep(j, u) + 0.64;
      // Align each streak to the tangent of the curved passage.
      const tangent = a + Math.atan2(r * 0.945 * 1.56 * u ** 0.56, 0.842);
      matrix
        .makeRotationZ(tangent)
        .setPosition(r * Math.cos(a), r * Math.sin(a), 0.22);
      water.setMatrixAt(j, matrix);
    }
    water.instanceMatrix.needsUpdate = true;
    if (!bubbles.visible) return;

    bubbles.count = pulses.count = 0;
    for (let j = 0; j < vanes; j++) {
      for (let k = 0; k < perVane; k++) {
        const phase = (time + (j * 3) / vanes + k / perVane) % 1;
        const large = k % 2 === 0;
        // Grow in the low-pressure eye, then implode as pressure recovers.
        // Only the larger collapses leave a short expanding pressure ring.
        const collapse = 0.78;
        const pulse = phase >= collapse;
        if (pulse && (!large || phase > 0.91)) continue;
        const u = Math.min(phase, collapse) * (0.71 + 0.04 * k);
        const r = radius(u);
        const a = sweep(j, u) + (large ? 0.37 : 0.49);
        const scale = pulse
          ? 0.045 + (phase - collapse) * 0.92
          : (large ? 0.091 : 0.052) *
            Math.min(1, phase / 0.24, (collapse - phase) / 0.09);
        if (scale === 0) continue;
        matrix
          .makeScale(scale, scale, scale)
          .setPosition(
            r * Math.cos(a),
            r * Math.sin(a),
            0.192 + 0.125 * (1 - phase) ** 4
          );
        const mesh = pulse ? pulses : bubbles;
        mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    bubbles.instanceMatrix.needsUpdate = true;
    pulses.instanceMatrix.needsUpdate = true;
  });
}

export function impeller() {
  const m = new Machine(),
    k = m.fixed,
    i = m.inside,
    e = m.outside;
  const x = -0.72,
    y = 2.14,
    z = -0.28;
  plinth(k, 5.3);
  cradle(k, x, 0.305, z - 0.33, 2.83, 1.15);
  k.box(x, 0.786, z - 0.33, 2.18, 0.279, 1.32, blue);
  k.cyl(x, y, -0.99, 1.32, 0.57, ocean, 64, q);
  k.cyl(x, y, -1.48, 0.62, 0.6, blue, 48, q);
  k.cyl(x, y, -1.95, 0.23, 0.61, zinc, 36, q);
  k.cyl(x, y, z, 1.65, 0.91, blue, 64, q);
  k.ring(x, y, 0.18, 1.55, 0.14, ocean);
  e.cyl(x, y, 0.45, 1.573, 0.59, blue, 64, q);
  e.cyl(x, y, 0.91, 1.25, 0.38, ocean, 64, q, 0, 0, 0.65);
  e.cyl(x, y, 1.145, 0.68, 0.14, iron, 48, q);
  for (let l = 0; l < 18; l++) {
    const a = (l * tau) / 18;
    const X = x + 1.53 * Math.cos(a),
      Y = y + 1.53 * Math.sin(a);
    e.cyl(X, Y, 0.755, 0.084, 0.08, zinc, 6, q);
    if (l > 5 && l < 14) i.cyl(X, Y, 0.305, 0.057, 0.06, ink, 6, q);
  }
  // The collector grows clockwise from the tongue to the tangent outlet.
  const path: Point[] = [];
  const outside: Point[] = [],
    inside: Point[] = [];
  for (let j = 0; j <= 50; j++) {
    const a = q - (j * tau) / 50,
      r = 1.29 + j * 0.006;
    const at = (radius: number): Point => [
      x + Math.cos(a) * radius,
      y + Math.sin(a) * radius,
      0.289,
    ];
    path.push(at(r));
    outside.push(at(2 * r - 1.21));
    inside.push(at(1.21));
  }
  const shape = new T.Shape(
    outside.concat(inside.reverse()).map(p => new T.Vector2(p[0], p[1]))
  );
  i.add(
    new T.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: false,
    }).translate(0, 0, 0.221),
    cyan
  );
  k.pipe(outside, 0.09, blue, 78);
  k.pipe(
    outside.map(([xx, yy]): Point => [xx, yy, 0.138]),
    0.099,
    ocean,
    78
  );
  i.pipe(inside, 0.038, zinc, 72);
  const dy = y + 1.59;
  m.bore(x, 4.94, dy, 0.29, 0.408);
  for (const X of [1.45, 4.68]) m.flange(X, dy, 0.29, 0.408);
  k.box(3.85, 1.79, -0.89, 0.15, 3.09, 0.15, iron);
  k.box(3.85, 0.34, -0.89, 0.62, 0.17, 0.57, zinc);
  k.box(3.85, 3.25, -0.26, 0.21, 0.18, 1.47, iron);
  k.ring(3.85, dy, 0.29, 0.436, 0.038, zinc, 0, q);
  path.push([x + 0.9, dy, 0.35], [4.89, dy, 0.35]);
  m.current(
    path.map(([X, Y, Z]) => [X, Y, Z + 0.105]),
    22,
    0.049
  );
  // Open shroud and backward-swept vanes. Water enters axially and leaves radially.
  const rotor = new Kit();
  rotor.cyl(0, 0, 0, 1.187, 0.109, 0xae6020, 72, q);
  rotor.ring(0, 0, 0.053, 1.155, 0.037, brass);
  for (let j = 0; j < vanes; j++) {
    const at = (r: number, a: number) =>
      new T.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    const blade: T.Vector2[] = [];
    for (let u = 0; u <= 16; u++) {
      const v = u / 16;
      blade.push(at(radius(v), sweep(j, v)));
    }
    for (let u = 16; u >= 0; u--) {
      const v = u / 16;
      blade.push(at(radius(v), sweep(j, v) + 0.06 / radius(v)));
    }
    rotor.add(
      new T.ExtrudeGeometry(new T.Shape(blade), {
        depth: 0.206,
        bevelThickness: 0.021,
        bevelSize: 0.012,
        bevelSegments: 2,
      }).translate(0, 0, 0.062),
      yellow
    );
  }
  rotor.cyl(0, 0, 0.094, 0.238, 0.15, ink, 48, q, 0, 0, 0.17);
  rotor.cyl(0, 0, 0.18, 0.12, 0.113, zinc, 6, q);
  const wheel = rotor.build(m.cut, true);
  wheel.position.set(x, y, 0.263);
  m.movements.push(() => (wheel.rotation.z = -2.55 * m.rotorTime));
  passageFlow(m, wheel);
  const inletZ = 1.91;
  m.bore(-5, -1.69, y, inletZ, 0.516);
  for (const X of [-4.776, -2.07]) m.flange(X, y, inletZ, 0.516);
  stand(k, -3.59, y, inletZ, 0.516);
  e.pipe(
    [
      [-1.73, y, inletZ],
      [-1.14, y, 1.884],
      [x, y, 1.586],
      [x, y, 1.051],
    ],
    0.515,
    blue,
    36
  );
  i.pipe(
    [
      [-1.721, y, inletZ],
      [-1.352, y, 1.868],
      [-1.017, y, 1.728],
      [x, y, 1.235],
      [x, y, 0.643],
    ],
    0.111,
    cyan,
    36
  );
  m.current(
    [
      [-4.928, y, inletZ + 0.042],
      [-1.591, y, inletZ + 0.042],
      [-1.02, y + 0.087, 1.838],
      [x + 0.073, y + 0.103, 1.265],
      [x + 0.07, y + 0.09, 0.556],
    ],
    10,
    0.069
  );
  // Enlarged shaft seal mounted separately to show the two lapped faces.
  const sx = 3.06,
    sy = 1.52,
    sz = 0.77;
  cradle(k, sx, 0.62, sz, 3.2, 1.29);
  k.box(sx, 0.988, sz, 2.93, 0.29, 1.05, ocean);
  m.shell(sx, sy, sz, 0.716, 2.89, blue, q);
  m.flange(1.78, sy, sz, 0.702);
  k.cyl(sx, sy, sz, 0.164, 3.56, iron, 48, 0, 0, q);
  for (const [X, r, w, color] of [
    [1.923, 0.393, 0.239, brass],
    [2.822, 0.487, 0.242, brass],
    [3.032, 0.461, 0.173, ink],
    [3.209, 0.461, 0.174, frost],
    [3.415, 0.542, 0.234, iron],
    [3.546, 0.525, 0.037, yellow],
    [3.75, 0.669, 0.314, ocean],
    [4.01, 0.428, 0.225, zinc],
    [4.345, 0.278, 0.2, brass],
  ]) {
    i.cyl(X, sy, sz, r, w, color, 36, 0, 0, q);
  }
  const spring = new Kit(),
    coil: Point[] = [];
  for (let n = 0; n <= 116; n++)
    coil.push([
      -0.328 + (0.655 * n) / 116,
      0.306 * Math.sin(n * 0.324),
      0.306 * Math.cos(n * 0.324),
    ]);
  spring.pipe(coil, 0.045, zinc, 128);
  spring.box(0.413, 0.412, 0, 0.16, 0.16, 0.096, yellow);
  const moving = spring.build(m.cut, true);
  moving.position.set(2.371, sy, sz);
  m.movements.push(() => (moving.rotation.x = -2.55 * m.rotorTime));
  return m.assemble([
    [-1.583, y, 1.63],
    [x + 0.264, y - 0.666, 0.54],
    [x - 1.411, y + 0.718, 0.43],
    [3.133, sy, 1.074],
    [2.81, dy, 0.4],
  ]);
}
