import * as T from "three";
import { Kit } from "./kit";
import type { Section } from "./section";

type Point = [number, number, number];
const { sin, cos, PI } = Math;
const Q = PI / 2;
const navy = 0x183650,
  dark = 0x233e50,
  iron = 0x4a647a,
  zinc = 0x9aaebc,
  pale = 0xc3d5dc,
  white = 0xf5faf9;
const concrete = 0xc4cacc,
  cap = 0xe0e7e7,
  blue = 0x146fc4,
  ocean = 0x145391,
  cyan = 0x11acda,
  water = 0x0d91bd;
const yellow = 0xffb82f,
  brass = 0xdb9132,
  red = 0xda472b,
  aqua = 0x3de0cb;

class Model {
  root = new T.Group();
  fixed = new Kit();
  exterior = new Kit();
  inside = new Kit();
  section = new T.Group();
  animations: Section["tick"][] = [];

  // A few tracers mark direction only. Pulse spacing is not a flow measurement.
  path(
    points: Point[],
    n: number,
    radius: number,
    colour = 0xe6ffff,
    speed = 0.72
  ) {
    const line = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const markers = new T.InstancedMesh(
      new T.SphereGeometry(radius, 8, 6),
      new T.MeshBasicMaterial({ color: colour }),
      n
    );
    markers.frustumCulled = false;
    this.section.add(markers);
    const obj = new T.Object3D(),
      p = new T.Vector3(),
      tangent = new T.Vector3(),
      up = new T.Vector3(0, 1, 0);
    const length = line.getLength();
    obj.scale.set(0.8, 1.8, 0.8);
    this.animations.push((seconds, level, cut) => {
      if (!cut) return;
      for (let i = 0; i < n; i++) {
        const u =
          ((seconds * speed * (0.86 + level * 0.6)) / length + i / n) % 1;
        line.getPointAt(u, p);
        line.getTangentAt(u, tangent);
        obj.position.copy(p);
        obj.quaternion.setFromUnitVectors(up, tangent);
        obj.updateMatrix();
        markers.setMatrixAt(i, obj.matrix);
      }
      markers.instanceMatrix.needsUpdate = true;
    });
  }

  glass(k: Kit, opacity: number) {
    const mesh = k.build(this.section, true);
    Object.assign(mesh.material, {
      transparent: true,
      opacity,
      depthWrite: false,
      side: T.DoubleSide,
    });
    mesh.material.forceSinglePass = true;
    return mesh;
  }

  finish(pins: Section["pins"]): Section {
    const shell = this.exterior.build(this.root);
    this.fixed.build(this.root);
    this.inside.build(this.section);
    this.root.add(this.section);
    const tick: Section["tick"] = (t, level, cut) => {
      shell.visible = !cut;
      this.section.visible = cut;
      this.animations.forEach(fn => fn(t, level, cut));
    };
    tick(0, 0, true);
    return { root: this.root, pins, tick };
  }
}

// Back half of a bored shell. The two thin faces show the thickness at the section plane.
function halfShell(
  k: Kit,
  [x, y, z]: Point,
  r: number,
  h: number,
  wall: number,
  color: number,
  angle = 0
) {
  const q = new T.LatheGeometry(
    [
      [r - wall, -h / 2],
      [r, -h / 2],
      [r, h / 2],
      [r - wall, h / 2],
      [r - wall, -h / 2],
    ].map(([u, v]) => new T.Vector2(u, v)),
    32,
    Q,
    PI
  );
  k.add(q.rotateZ(angle).translate(x, y, z), color);
  for (const s of [-1, 1]) {
    const f = s * (r - wall * 0.5);
    k.box(
      x + f * cos(angle),
      y + f * sin(angle),
      z,
      wall,
      h,
      0.012,
      color,
      0,
      0,
      angle
    );
  }
}

function gauge(k: Kit, x: number, y: number, z: number, r: number) {
  k.cyl(x, y, z, r, 0.096, navy, 32, Q);
  k.cyl(x, y, z + 0.05, r * 0.89, 0.012, white, 32, Q);
  for (let j = -5; j <= 5; j++) {
    const a = j * 0.43;
    k.box(
      x + r * 0.68 * sin(a),
      y + r * 0.68 * cos(a),
      z + 0.06,
      0.012,
      r * 0.16,
      0.01,
      iron,
      0,
      0,
      -a
    );
  }
  k.rod(
    [x, y, z + 0.07],
    [x + r * 0.29, y + r * 0.55, z + 0.07],
    0.012,
    red,
    8
  );
  k.cyl(x, y, z + 0.076, 0.026, 0.017, navy, 10, Q);
}

function plate(k: Kit, x: number, y: number, z: number, w: number, h: number) {
  k.box(x, y, z, w, h, 0.03, navy);
  k.box(x, y, z + 0.02, w * 0.87, h * 0.76, 0.016, 0x167c9b);
  for (let i = 0; i < 6; i++) {
    k.box(
      x + w * (0.116 * i - 0.285),
      y - 0.03 * h,
      z + 0.032,
      w * 0.075,
      h * (0.16 + 0.06 * (i % 4)),
      0.014,
      aqua
    );
  }
}

function pumpStation() {
  const m = new Model(),
    k = m.fixed,
    c = m.inside,
    f = m.exterior;
  const fluid = new Kit();
  k.box(0, 0.09, 0, 9.55, 0.18, 4.97, iron);
  k.box(0, 0.205, 0, 9.38, 0.07, 4.85, pale);
  // Wet well and overhead valve manifold.
  // The inlet and overhead pipes have a cut end at the model boundary.
  k.cyl(-4.972, 2.49, -0.36, 0.256, 0.014, navy, 36, 0, 0, Q);
  k.cyl(4.789, 3.62, -0.51, 0.099, 0.022, navy, 32, 0, 0, Q);
  for (const x of [-1.063, 0.885]) {
    k.cyl(x, 3.762, -0.522, 0.038, 0.258, zinc, 10);
    gauge(k, x, 3.939, -0.511, 0.17);
  }
  k.box(-1.32, 0.325, 0, 5.95, 0.18, 4.32, concrete);
  k.box(-1.32, 1.8, -2.04, 5.93, 2.79, 0.22, concrete);
  for (const x of [-4.17, 1.53]) {
    k.box(x, 1.8, -0.96, 0.22, 2.8, 1.94, concrete);
    f.box(x, 1.8, 1.04, 0.22, 2.8, 2.08, concrete);
    c.box(x, 1.8, 0.14, 0.22, 2.8, 0.27, concrete);
    for (let y = 0.75; y < 3.1; y += 0.48)
      k.box(x, y, -1.02, 0.23, 0.019, 1.78, zinc);
  }
  f.box(-1.32, 1.8, 2.04, 5.94, 2.8, 0.23, concrete);
  f.box(-1.32, 3.275, 0.18, 6.01, 0.16, 4.01, cap);
  for (let j = -3; j <= 3; j++)
    f.box(-1.32 + 0.8 * j, 1.8, 2.161, 0.014, 2.8, 0.012, zinc);
  k.box(-1.32, 3.275, -1.52, 6.01, 0.16, 1.37, cap);
  k.box(-1.32, 3.351, -2.165, 5.94, 0.14, 0.06, white);
  for (const x of [-4.09, -2.84, -1.48, -0.09, 1.4]) {
    k.box(x, 3.38, -1.94, 0.15, 0.05, 0.15, iron);
    k.cyl(x, 3.72, -1.94, 0.032, 0.68, yellow, 10);
  }
  for (const y of [3.75, 4.05])
    k.rod([-4.13, y, -1.94], [1.45, y, -1.94], 0.031, yellow);
  // The sawn water volume ends ahead of the pump section plane.
  fluid.box(-1.32, 1.145, -0.36, 5.46, 1.43, 3.06, 0x188eaa);
  const wet = m.glass(fluid, 0.24);
  k.cyl(-4.35, 2.49, -0.36, 0.318, 1.23, iron, 36, 0, 0, Q);
  k.cyl(-3.76, 2.49, -0.36, 0.352, 0.082, navy, 36, 0, 0, Q);
  k.cyl(-3.71, 2.49, -0.36, 0.267, 0.023, water, 36, 0, 0, Q);
  c.pipe(
    [
      [-3.71, 2.49, -0.36],
      [-3.45, 2.42, -0.36],
      [-3.27, 2.24, -0.36],
      [-3.1, 1.69, -0.36],
    ],
    0.174,
    water
  );
  m.path(
    [
      [-3.71, 2.52, -0.175],
      [-3.5, 2.48, -0.175],
      [-3.24, 2.18, -0.175],
      [-3.07, 1.73, -0.175],
      [-2.96, 1.53, -0.175],
    ],
    6,
    0.036
  );
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4;
    c.ball(
      -3.12 + cos(a) * 0.32,
      1.863,
      -0.34 + sin(a) * 0.32,
      0.08,
      0.04,
      0.08,
      0xb6eef4
    );
  }

  // Both pumps feed the same header. Check valves sit between each pump and its tee.
  const headerZ = -0.51;
  k.cyl(1.25, 3.62, headerZ, 0.142, 7.06, ocean, 28, 0, 0, Q);
  for (const x of [-2.26, -0.6, 1.4, 2.55, 4.59]) {
    k.cyl(x, 3.62, headerZ, 0.192, 0.1, navy, 28, 0, 0, Q);
    k.cyl(x, 3.62, headerZ, 0.195, 0.022, pale, 28, 0, 0, Q);
  }
  m.path(
    [
      [-2.18, 3.62, -0.35],
      [1, 3.62, -0.35],
      [4.71, 3.62, -0.35],
    ],
    12,
    0.046
  );
  for (const [i, x] of [-2.18, 0.04].entries()) {
    const sx = x + 0.58;
    // Hatch, guides, lift chain and cable.
    f.box(sx, 3.38, 0.73, 1.61, 0.078, 1.81, navy);
    for (const t of [-1, 1]) {
      f.box(sx + 0.39 * t, 3.43, 0.73, 0.75, 0.041, 1.73, zinc);
      f.box(sx + 0.14 * t, 3.47, 0.73, 0.046, 0.037, 0.31, iron);
      k.cyl(sx + 0.27 * t, 1.76, -0.105, 0.033, 2.66, zinc, 12);
    }
    k.box(sx, 3.095, -0.15, 0.73, 0.09, 0.21, iron);
    k.pipe(
      [
        [sx + 0.18, 1.73, 0.57],
        [sx + 0.46, 2.12, 0.33],
        [sx + 0.39, 2.77, 0.02],
        [sx + 0.13, 3.05, -0.1],
      ],
      0.033,
      navy
    );
    for (let j = 0; j < 12; j++)
      k.ring(
        sx,
        1.945 + j * 0.1,
        0.59,
        0.062,
        0.0105,
        zinc,
        0,
        (j % 2) * Q,
        0,
        12
      );
    k.ring(sx, 1.845, 0.59, 0.104, 0.023, iron);
    // Impeller and vertical motor.
    k.box(sx, 0.478, 0.57, 0.86, 0.115, 0.77, iron);
    k.cyl(sx, 0.6, 0.58, 0.3, 0.18, dark, 24);
    k.cyl(sx, 1.368, 0.58, 0.302, 0.695, blue, 28);
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8;
      k.cyl(
        sx + 0.312 * cos(a),
        1.35,
        0.58 + 0.312 * sin(a),
        0.019,
        0.49,
        ocean,
        8
      );
    }
    k.cyl(sx, 1.706, 0.58, 0.33, 0.1, navy, 28);
    k.cyl(sx, 1.777, 0.58, 0.266, 0.052, zinc, 28);
    k.cyl(sx, 1.058, 0.58, 0.356, 0.077, navy, 28);
    // Remove the front of the volute so the blades turn on the vertical motor shaft.
    f.cyl(sx, 0.811, 0.58, 0.46, 0.33, ocean, 36);
    halfShell(c, [sx, 0.811, 0.58], 0.46, 0.33, 0.044, ocean);
    c.cyl(sx, 0.64, 0.58, 0.461, 0.072, ocean, 36);
    c.cyl(sx, 0.875, 0.58, 0.084, 0.386, iron, 18);
    const rotor = new Kit();
    rotor.cyl(0, 0, 0, 0.105, 0.161, brass, 20);
    for (let a = 0; a < 5; a++) {
      const t = (a * 2 * PI) / 5;
      for (let i = 0; i < 4; i++) {
        const h = t + i * 0.141,
          r = 0.123 + i * 0.078;
        rotor.box(
          r * sin(h),
          0,
          r * cos(h),
          0.042,
          0.129,
          0.126,
          yellow,
          0,
          h + 0.439
        );
      }
    }
    const impeller = rotor.build(m.section, true);
    impeller.position.set(sx, 0.782, 0.58);
    // Check body with a bolted inspection cap and downstream isolation valve.
    k.pipe(
      [
        [sx, 0.836, 0.35],
        [sx, 0.836, -0.27],
        [x + 0.14, 0.836, headerZ],
        [x, 0.97, headerZ],
        [x, 1.29, headerZ],
      ],
      0.119,
      blue
    );
    k.cyl(x, 2.43, headerZ, 0.118, 2.36, blue, 24);
    for (const y of [1.28, 2.01, 2.53, 2.88, 3.49])
      k.cyl(x, y, headerZ, 0.16, 0.082, navy);
    k.cyl(x, 2.272, headerZ, 0.195, 0.37, blue);
    k.cyl(x, 2.277, headerZ + 0.13, 0.148, 0.26, navy, 24, Q);
    k.cyl(x, 2.277, headerZ + 0.27, 0.115, 0.022, i ? zinc : aqua, 24, Q);
    k.cyl(x, 3.05, headerZ, 0.179, 0.19, iron, 24);
    k.rod([x, 3.05, headerZ], [x + 0.32, 3.05, headerZ], 0.051, zinc);
    k.box(x + 0.27, 3.05, headerZ, 0.07, 0.42, 0.052, yellow);
    if (!i) {
      m.animations.push(t => {
        impeller.rotation.y = -t * 4.3;
      });
      m.path(
        [
          [x, 0.98, -0.33],
          [x, 2.17, -0.22],
          [x, 3.13, -0.3],
          [x, 3.61, -0.35],
        ],
        6,
        0.041
      );
    }
  }
  // Level transmitter aimed away from the inlet. Independent high level float.
  k.box(1.05, 3.13, -0.34, 0.39, 0.089, 1.27, iron);
  k.cyl(1.05, 2.978, 0.15, 0.14, 0.23, cyan, 24);
  k.cyl(1.05, 2.84, 0.15, 0.152, 0.07, navy);
  for (let i = 0; i < 3; i++)
    c.ring(1.05, 2.696 - i * 0.29, 0.15, 0.078 + i * 0.057, 0.014, cyan, Q);
  k.cyl(1.14, 2.73, -0.38, 0.016, 0.744, navy, 8);
  k.ball(1.14, 2.33, -0.38, 0.113, 0.153, 0.113, yellow);
  k.box(3.09, 0.352, -0.06, 2.43, 0.217, 2.62, concrete);
  k.box(3.09, 1.683, -0.37, 2.014, 2.44, 1.31, pale);
  k.box(3.09, 2.904, -0.37, 2.085, 0.095, 1.382, navy);
  k.box(3.09, 1.699, 0.285, 1.955, 2.282, 0.065, white);
  plate(k, 3.09, 2.285, 0.333, 1.32, 0.57);
  for (let j = 0; j < 2; j++) {
    for (let a = 0; a < 3; a++) {
      const x = 2.678 + 0.296 * a,
        y = 1.693 - 0.293 * j;
      k.cyl(x, y, 0.351, 0.089, 0.08, iron, 16, Q);
      k.cyl(x, y, 0.405, 0.061, 0.03, a === 0 && !j ? aqua : zinc, 16, Q);
    }
  }
  k.box(3.82, 1.55, 0.357, 0.077, 0.52, 0.13, iron);
  for (let j = 0; j < 5; j++)
    k.box(3.09, 0.813 + 0.073 * j, 0.353, 1.41, 0.038, 0.051, zinc);
  k.cyl(3.71, 3.023, -0.36, 0.127, 0.196, brass);
  k.cyl(3.71, 2.975, -0.36, 0.146, 0.067, iron);
  for (const x of [2.147, 4.133]) {
    k.cyl(x, 3.352, headerZ, 0.108, 0.071, zinc);
    k.cyl(x, 3.4, headerZ, 0.16, 0.076, iron);
    k.cyl(x, 1.943, headerZ, 0.055, 3.35, iron);
    k.box(x, 0.319, headerZ, 0.343, 0.14, 0.397, zinc);
  }
  for (const s of [-1, 1]) {
    const x = 3.107 + s * 1.028;
    k.cyl(x, 0.798, 1.126, 0.086, 1.104, yellow);
    k.cyl(x, 0.992, 1.126, 0.09, 0.132, iron);
  }
  m.animations.push(t => {
    wet.scale.y = 1 + 0.008 * sin(2.5 * t);
    wet.position.y = 0.415 * (1 - wet.scale.y);
  });
  return m.finish([
    [-3.67, 2.53, -0.31],
    [-1.52, 1.64, 0.87],
    [0.01, 2.38, -0.23],
    [3.11, 2.865, 0.43],
  ]);
}

// Both buried networks use the same street section. The front strip of pavement
// and backfill lifts away to show the mains, connections and support bedding.
function street(m: Model) {
  const k = m.fixed,
    c = m.inside,
    f = m.exterior;
  k.box(0, 0.088, 0, 9.9, 0.176, 5.56, iron);
  k.box(0, 0.247, 0, 9.83, 0.145, 5.49, 0xac8761);
  const layers = [
    [0.794, 0.95, 0xb6946d],
    [1.43, 0.33, 0xdab98f],
    [1.803, 0.416, 0xa57b59],
    [2.07, 0.118, 0xac9376],
    [2.177, 0.096, 0xbdc3bd],
    [2.265, 0.08, 0x718596],
  ];
  for (const [y, h, color] of layers) {
    k.box(0, y, -1.461, 9.83, h, 2.56, color);
    f.box(0, y, 1.28, 9.83, h, 2.92, color);
    for (const x of [-4.59, 4.59]) c.box(x, y, 1.28, 0.646, h, 2.92, color);
  }
  c.box(0, 0.38, 1.28, 8.54, 0.125, 2.92, 0xe6d1a8);
  for (let i = 0; i < 56; i++) {
    const x = 4.068 * cos(i * 0.616),
      z = 0.243 + 2.31 * ((i * 0.677) % 1);
    c.ball(x, 0.439, z, 0.077, 0.026, 0.051, i % 3 ? 0xc2b099 : 0x8f8172);
  }
  // Curb, asphalt and centreline.
  k.box(0, 2.319, -1.76, 9.83, 0.042, 1.957, 0x87b98b);
  k.box(0, 2.34, -0.805, 9.83, 0.13, 0.12, concrete);
  for (let j = -4; j <= 4; j++) {
    k.box(j * 1.09, 2.351, -1.025, 1.071, 0.091, 0.363, cap);
    f.box(j * 1.09, 2.311, 0.264, 0.649, 0.013, 0.057, white);
  }
  for (const x of [-4.59, 4.59])
    c.box(x, 2.311, 0.264, 0.432, 0.013, 0.057, white);
  // Grass verge along the near curb, where the hydrant stands.
  f.box(0, 2.324, 2.071, 9.833, 0.165, 1.329, 0x8bbb87);
  f.box(0, 2.365, 1.445, 9.833, 0.148, 0.117, cap);
  for (const x of [-4.59, 4.59]) {
    c.box(x, 2.324, 2.071, 0.646, 0.165, 1.329, 0x8bbb87);
    c.box(x, 2.365, 1.445, 0.646, 0.148, 0.117, cap);
  }
  // Small house with side service entry.
  const x = -2.819;
  k.box(x, 2.401, -1.814, 2.6, 0.174, 1.538, zinc);
  k.box(x, 3.067, -1.857, 2.264, 1.227, 1.31, white);
  for (const t of [-1, 1]) {
    k.box(x, 3.825, -1.857 + 0.371 * t, 2.615, 0.106, 0.87, navy, 0.395 * t);
    for (let j = 0; j < 10; j++)
      k.box(
        x - 1.111 + j * 0.247,
        3.889,
        -1.857 + 0.371 * t,
        0.025,
        0.01,
        0.838,
        iron,
        0.395 * t
      );
  }
  k.box(x, 3.666, -1.857, 2.263, 0.258, 0.642, concrete);
  const gable = new T.Shape();
  gable.moveTo(-0.663, 0);
  gable.lineTo(0, 0.272);
  gable.lineTo(0.663, 0);
  const wall = new T.ExtrudeGeometry(gable, {
    depth: 2.262,
    bevelEnabled: false,
  });
  k.add(wall.rotateY(Q).translate(x - 1.131, 3.646, -1.857), white);
  for (const t of [-1, 1]) {
    k.box(x + 0.738 * t, 3.147, -1.19, 0.527, 0.546, 0.072, navy);
    k.box(x + 0.738 * t, 3.147, -1.139, 0.45, 0.467, 0.051, 0x77c9ec);
    k.box(x + 0.738 * t, 3.147, -1.1, 0.032, 0.461, 0.03, white);
    k.box(x + 0.738 * t, 3.147, -1.1, 0.451, 0.032, 0.03, white);
  }
  k.box(x, 2.947, -1.184, 0.392, 0.927, 0.065, ocean);
  k.box(x, 3.211, -1.141, 0.281, 0.244, 0.028, 0x99d4e6);
  k.ball(x + 0.123, 2.922, -1.124, 0.034, 0.034, 0.034, brass);
  k.box(x, 2.425, -1.039, 0.612, 0.14, 0.279, concrete);
  for (const [u, v, s] of [
    [-4.49, -1.76, 0.774],
    [3.915, -1.904, 1.014],
    [4.587, -1.741, 0.659],
    [0.29, -1.736, 0.667],
    [-0.59, -1.99, 0.904],
  ]) {
    k.ball(u, 2.358, v, 0.336, 0.101, 0.348, 0x508459);
    k.cyl(u, 2.653, v, 0.057, 0.645, 0x846044, 9);
    for (let n = 0; n < 3; n++)
      k.cyl(
        u,
        2.84 + s * (0.156 + n * 0.269),
        v,
        s * (0.42 - 0.077 * n),
        s * 0.644,
        [0x1e6c57, 0x298469, 0x4a9970][n],
        9,
        0,
        0,
        0,
        0.026
      );
  }
  for (const x of [-4.45, 4.45]) {
    k.cyl(x, 2.528, -0.557, 0.09, 0.441, yellow);
    k.cyl(x, 2.62, -0.557, 0.093, 0.081, iron);
  }
}

function collection() {
  const m = new Model(),
    k = m.fixed,
    c = m.inside;
  street(m);
  const z = 0.783,
    x = 1.34,
    fall = 0.036;
  const height = (v: number) => 1.047 - fall * v;
  // A free surface below the pipe crown distinguishes this gravity sewer from
  // the continuously full pressure main in the distribution scene.
  for (const [left, right] of [
    [-4.95, x - 0.664],
    [x + 0.664, 4.95],
  ]) {
    const mid = (left + right) / 2,
      length = Math.hypot(right - left, height(right) - height(left));
    const turn = -Q - Math.atan(fall);
    halfShell(c, [mid, height(mid), z], 0.397, length, 0.082, 0xb86337, turn);
    // Surface chord and wetted cross section fill the bottom of the barrel.
    const waterShape = new T.Shape();
    waterShape.moveTo(0, -0.11);
    waterShape.lineTo(0, -0.326);
    waterShape.absarc(0, 0, 0.326, -Q, -Math.asin(0.11 / 0.326), false);
    waterShape.lineTo(0, -0.11);
    const volume = new T.ExtrudeGeometry(waterShape, {
      depth: length,
      bevelEnabled: false,
      curveSegments: 12,
    });
    volume
      .rotateY(Q)
      .rotateZ(-Math.atan(fall))
      .translate(left, height(left), z);
    c.add(volume, 0x1687a3);
    for (let j = left + 0.194; j < right - 0.1; j += 1.186)
      halfShell(c, [j, height(j), z], 0.438, 0.116, 0.065, 0x964928, turn);
  }
  for (const x of [-4.925, 4.925]) {
    k.cyl(x, height(x), z, 0.401, 0.032, 0xcb7944, 36, 0, 0, Q);
    k.cyl(
      x + Math.sign(x) * 0.02,
      height(x),
      z,
      0.312,
      0.031,
      dark,
      36,
      0,
      0,
      Q
    );
  }
  // Lateral enters obliquely in the direction of flow.
  const lateral: Point[] = [
    [-2.994, 1.533, -0.201],
    [-2.919, 1.493, 0.264],
    [-2.685, 1.432, 0.59],
    [-2.123, 1.231, 0.76],
  ];
  c.pipe(lateral, 0.159, 0xe4ad73);
  c.rod([-3.001, 1.53, -0.166], [-2.981, 1.523, -0.044], 0.195, 0xaa6334);
  c.pipe(
    [
      [-2.936, 1.646, -0.143],
      [-2.843, 1.602, 0.265],
      [-2.567, 1.511, 0.651],
      [-2.085, 1.269, 0.82],
    ],
    0.047,
    water
  );
  m.path(
    [
      [-2.927, 1.698, -0.1],
      [-2.811, 1.643, 0.264],
      [-2.537, 1.531, 0.721],
      [-2.015, 1.227, 0.77],
      [-1.751, 1.036, 0.79],
    ],
    5,
    0.04,
    0xd2fff9,
    0.39
  );
  // Manhole. Side openings meet the barrel, a depressed channel runs through the bench.
  c.cyl(x, 0.54, z, 0.871, 0.16, zinc, 48);
  for (const s of [-1, 1]) {
    c.box(x, 0.642, z + s * 0.512, 1.348, 0.244, 0.389, concrete, -0.114 * s);
  }
  c.box(
    x,
    height(x) - 0.195,
    z,
    1.393,
    0.181,
    0.62,
    0x1687a3,
    0,
    0,
    -Math.atan(fall)
  );
  halfShell(c, [x, 1.093, z], 0.805, 0.925, 0.112, concrete);
  halfShell(c, [x, 1.718, z], 0.805, 0.327, 0.112, cap);
  halfShell(c, [x, 1.917, z], 0.814, 0.084, 0.12, zinc);
  halfShell(c, [x, 2.016, z], 0.65, 0.172, 0.141, concrete);
  halfShell(c, [x, 2.169, z], 0.51, 0.195, 0.109, cap);
  for (let i = 0; i < 4; i++) {
    const y = 1.038 + i * 0.254;
    c.rod([x - 0.168, y, z - 0.551], [x + 0.168, y, z - 0.551], 0.023, yellow);
    for (const s of [-1, 1])
      c.rod(
        [x + 0.168 * s, y, z - 0.551],
        [x + 0.168 * s, y, z - 0.704],
        0.023,
        yellow
      );
  }
  k.cyl(x, 2.318, z, 0.537, 0.07, dark, 48);
  k.cyl(x, 2.355, z, 0.442, 0.032, iron, 48);
  k.ring(x, 2.372, z, 0.415, 0.018, navy, Q);
  for (let j = -3; j <= 3; j++) {
    const d = Math.sqrt(0.153 - j * j * 0.009);
    k.box(x, 2.376, z + 0.095 * j, 2 * d, 0.014, 0.026, zinc);
  }
  m.path(
    [
      [-4.266, height(-4.266) - 0.084, z - 0.102],
      [x, height(x) - 0.084, z - 0.102],
      [4.266, height(4.266) - 0.084, z - 0.102],
    ],
    17,
    0.043
  );
  return m.finish([
    [-2.86, 1.699, 0.236],
    [-0.799, 1.025, 0.96],
    [1.388, 0.833, 0.812],
    [1.378, 2.443, 0.776],
  ]);
}

function distribution() {
  const m = new Model(),
    k = m.fixed,
    c = m.inside;
  street(m);
  const y = 1,
    z = 0.862,
    x = 2.817;
  k.cyl(0, y, z, 0.31, 9.885, ocean, 32, 0, 0, Q);
  for (const s of [-1, 1]) {
    k.cyl(4.94 * s, y, z, 0.348, 0.056, navy, 32, 0, 0, Q);
    k.cyl(4.97 * s, y, z, 0.252, 0.026, cyan, 32, 0, 0, Q);
  }
  for (const x of [-3.76, -1.897, -0.66, 0.669, 1.868, 3.634]) {
    c.cyl(x, y, z, 0.368, 0.147, iron, 28, 0, 0, Q);
    c.cyl(x, y, z, 0.382, 0.048, pale, 28, 0, 0, Q);
    c.box(x, 0.56, z, 0.359, 0.229, 0.84, zinc);
  }
  // Long cutaway strip through a pressurized pipe.
  c.box(0, y, z + 0.31, 8.529, 0.236, 0.036, cyan);
  for (const s of [-1, 1])
    c.box(0, y + 0.115 * s, z + 0.339, 8.53, 0.025, 0.026, 0x97d3e7);
  m.path(
    [
      [-4.237, y, z + 0.371],
      [-1.57, y, z + 0.371],
      [4.231, y, z + 0.371],
    ],
    15,
    0.045
  );
  // A gate valve is fully open in this example. Its operating nut is accessible from grade.
  k.cyl(0, 2.313, z, 0.252, 0.069, iron, 28);
  k.cyl(0, 2.347, z, 0.188, 0.037, navy, 28);
  c.cyl(0, 1.918, z, 0.137, 0.782, iron, 28);
  c.cyl(0, 1.405, z, 0.347, 0.619, blue, 32);
  c.cyl(0, 1.663, z, 0.388, 0.108, navy);
  c.box(0, 1.498, z + 0.337, 0.472, 0.531, 0.044, brass);
  c.box(0, 1.498, z + 0.369, 0.356, 0.425, 0.024, 0xe4a146);
  c.cyl(0, 1.97, z + 0.15, 0.05, 0.489, brass, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    c.cyl(0.346 * cos(a), 1.732, z + 0.346 * sin(a), 0.036, 0.069, zinc, 6);
  }
  // Meter pit on the private service. The smaller service is the only live branch here.
  const sx = -2.823;
  c.cyl(sx, y, z, 0.353, 0.329, brass, 24, 0, 0, Q);
  c.pipe(
    [
      [sx, y, z],
      [sx, 1.419, 0.822],
      [sx, 1.584, 0.631],
      [sx, 1.584, -0.196],
    ],
    0.087,
    blue
  );
  c.cyl(sx, 1.576, 0.323, 0.184, 0.344, brass, 24, Q);
  c.cyl(sx, 1.723, 0.361, 0.151, 0.149, navy);
  gauge(c, sx, 1.792, 0.445, 0.171);
  m.path(
    [
      [sx, 1.12, 1.215],
      [sx, 1.481, 0.976],
      [sx + 0.164, 1.61, 0.712],
      [sx + 0.166, 1.595, 0.24],
      [sx + 0.121, 1.596, -0.136],
    ],
    6,
    0.032
  );
  halfShell(c, [sx, 1.759, 0.379], 0.357, 1.081, 0.037, concrete);
  k.cyl(sx, 2.31, 0.379, 0.353, 0.056, iron, 36);
  k.cyl(sx, 2.352, 0.379, 0.272, 0.054, zinc, 36);
  // Hydrant tee, lateral shutoff and shoe. The closed main valve is below
  // grade, leaving the barrel above it empty after drainage.
  const hz = 2.048;
  c.cyl(x, y, z, 0.358, 0.428, blue, 32, 0, 0, Q);
  c.cyl(x, y, 1.447, 0.156, 1.197, blue, 24, Q);
  c.cyl(x, 1.166, 1.414, 0.142, 0.357, ocean);
  c.cyl(x, 1.887, 1.414, 0.065, 1.092, iron);
  k.cyl(x, 2.441, 1.414, 0.146, 0.068, iron, 24);
  c.box(x, 0.654, hz, 0.78, 0.31, 0.646, concrete);
  c.ball(x, y, hz, 0.226, 0.239, 0.237, blue);
  c.cyl(x, 1.17, hz, 0.218, 0.319, blue);
  c.cyl(x, 1.18, hz, 0.258, 0.097, navy);
  c.cyl(x, 1.235, hz, 0.194, 0.042, brass);
  halfShell(c, [x, 1.803, hz], 0.206, 1.049, 0.047, red);
  c.cyl(x, 1.76, hz, 0.035, 1.1, zinc, 12);
  k.cyl(x, 2.419, hz, 0.284, 0.148, navy, 28);
  k.cyl(x, 2.318, hz, 0.216, 0.14, red, 26);
  k.cyl(x, 2.979, hz, 0.226, 1.046, red, 32);
  k.cyl(x, 2.55, hz, 0.269, 0.086, red);
  k.cyl(x, 3.409, hz, 0.273, 0.098, navy);
  k.cyl(x, 3.519, hz, 0.279, 0.141, red, 32, 0, 0, 0, 0.146);
  k.cyl(x, 3.626, hz, 0.088, 0.109, zinc, 5);
  for (const s of [-1, 1]) {
    k.cyl(x + s * 0.236, 3.155, hz, 0.123, 0.281, red, 24, 0, 0, Q);
    k.cyl(x + s * 0.378, 3.155, hz, 0.146, 0.092, yellow, 24, 0, 0, Q);
    k.cyl(x + s * 0.455, 3.155, hz, 0.059, 0.071, iron, 5, 0, 0, Q);
  }
  k.cyl(x, 2.955, hz + 0.243, 0.159, 0.24, red, 24, Q);
  k.cyl(x, 2.955, hz + 0.384, 0.19, 0.109, yellow, 24, Q);
  k.cyl(x, 2.955, hz + 0.461, 0.059, 0.071, iron, 5, Q);
  k.pipe(
    [
      [x, 2.934, hz + 0.491],
      [x - 0.144, 2.775, hz + 0.402],
      [x - 0.199, 2.748, hz + 0.213],
      [x - 0.221, 2.89, hz],
    ],
    0.016,
    dark
  );
  return m.finish([
    [-3.792, 1.015, 1.257],
    [0.032, 1.882, 1.293],
    [x, 3.807, 2.193],
    [sx, 2.437, 0.629],
  ]);
}

function laboratory() {
  const m = new Model(),
    k = m.fixed,
    c = m.inside,
    f = m.exterior;
  const glass = new Kit(),
    fluid = new Kit();
  // A washable bench, cupboards, backsplash and service sockets.
  k.box(0, 0.104, 0, 9.39, 0.21, 3.73, navy);
  k.box(0, 0.684, 0, 9.335, 1.014, 3.694, white);
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 1.539;
    k.box(
      x,
      0.689,
      1.86,
      1.512,
      0.966,
      0.043,
      j === 1 || j === 4 ? ocean : pale
    );
    k.box(
      x,
      0.689,
      1.884,
      1.413,
      0.867,
      0.016,
      j === 1 || j === 4 ? blue : white
    );
    k.box(x, 0.976, 1.922, 0.61, 0.056, 0.085, iron);
  }
  k.box(0, 1.282, 0, 9.581, 0.203, 4.006, dark);
  k.box(0, 1.393, -0.01, 9.524, 0.059, 3.924, iron);
  k.box(0, 1.931, -1.863, 9.494, 1.106, 0.183, cap);
  for (let j = -4; j <= 4; j++)
    k.box(j * 1.022, 1.946, -1.751, 0.013, 1.039, 0.014, zinc);
  k.box(0, 2.477, -1.845, 9.517, 0.093, 0.242, navy);
  for (const x of [-1.748, 1.69, 3.287]) {
    k.box(x, 1.95, -1.74, 0.444, 0.479, 0.052, white);
    k.box(x, 1.95, -1.687, 0.362, 0.286, 0.074, iron);
    k.pipe(
      [
        [x, 1.952, -1.652],
        [x, 1.757, -1.371],
        [x - 0.156, 1.512, -1.19],
        [x - 0.246, 1.464, -0.624],
      ],
      0.031,
      navy
    );
  }

  function jar(
    x: number,
    z: number,
    r: number,
    h: number,
    base: number,
    lid: number
  ) {
    k.cyl(x, base + h * 0.476, z, r, h * 0.952, 0xc9e1e4, 36);
    k.cyl(x, base + h, z, r * 0.952, h * 0.115, lid, 32);
    for (let n = 0; n < 21; n++) {
      const a = (n * 2 * PI) / 21;
      k.cyl(
        x + 0.942 * r * sin(a),
        base + h,
        z + 0.942 * r * cos(a),
        0.019,
        h * 0.082,
        lid,
        6
      );
    }
    k.box(x, base + h * 0.49, z + r * 0.984, 1.258 * r, h * 0.51, 0.027, white);
    k.box(x, base + h * 0.672, z + r * 1.037, 1.168 * r, h * 0.092, 0.023, lid);
    for (let n = 0; n < 3; n++) {
      k.box(
        x,
        base + h * (0.516 - 0.094 * n),
        z + r * 1.018 + 0.02,
        r * (0.93 - 0.114 * n),
        0.023,
        0.017,
        iron
      );
    }
  }
  k.box(-3.647, 1.493, 0.12, 1.94, 0.127, 2.819, pale);
  jar(-3.981, -0.665, 0.446, 1.614, 1.557, blue);
  jar(-3.139, -0.548, 0.278, 1.031, 1.557, yellow);
  // Rack of subsamples. The front rim is removed to reveal the sample vials.
  for (const x of [-4.273, -3.619, -2.965]) {
    k.cyl(x, 1.914, 0.852, 0.198, 0.691, 0x91d4ea, 28);
    k.cyl(x, 2.286, 0.852, 0.157, 0.159, 0xcce2eb, 28);
    k.cyl(x, 2.403, 0.852, 0.206, 0.151, blue, 28);
    k.box(x, 1.997, 1.039, 0.251, 0.263, 0.018, white);
  }
  k.box(-3.619, 1.621, 0.853, 1.953, 0.092, 0.819, navy);
  k.box(-3.619, 1.937, 0.599, 1.953, 0.097, 0.118, blue);
  for (let i = 0; i < 4; i++)
    k.box(-4.598 + i * 0.653, 1.837, 0.852, 0.029, 0.456, 0.746, blue);
  f.box(-3.619, 1.872, 1.196, 1.953, 0.398, 0.085, blue);

  // One beam crosses the pink DPD sample. The separate turbidity detector
  // instead looks down the Z axis at 90 degrees to its source on the X axis.
  function optical(x: number, scatter: boolean) {
    const z = 0.227,
      top = 2.723;
    const accent = scatter ? blue : 0x0b9186;
    k.box(x, 1.53, z, 2.091, 0.213, 2.415, navy);
    k.box(x, 1.786, z, 2.06, 0.312, 2.368, white);
    plate(k, x - 0.272, 1.795, 1.419, 0.986, 0.229);
    for (let i = 0; i < 3; i++)
      k.cyl(
        x + 0.376 + i * 0.181,
        1.792,
        1.434,
        0.061,
        0.05,
        [aqua, zinc, blue][i],
        16,
        Q
      );
    k.box(x, 2.222, -0.869, 2.036, 0.972, 0.161, pale);
    f.box(x, 2.362, z, 2.037, 0.862, 2.309, white);
    f.cyl(x, 2.918, z, 0.637, 0.378, accent, 48);
    f.cyl(x, 3.103, z, 0.656, 0.069, navy, 48);
    f.cyl(x, 3.167, z, 0.523, 0.059, accent, 48);
    f.box(x, 2.319, 1.399, 1.71, 0.074, 0.04, accent);
    for (const s of [-1, 1]) {
      k.box(x + 0.996 * s, 2.325, -0.338, 0.064, 0.823, 1.044, pale);
      for (let i = 0; i < 5; i++)
        k.box(
          x + 1.032 * s,
          2.223 + i * 0.073,
          -0.363,
          0.014,
          0.024,
          0.557,
          iron
        );
    }
    c.cyl(x, 1.963, z, 0.386, 0.083, navy, 32);
    glass.cyl(x, 2.519, z, 0.289, 1.076, 0xb8eafa, 36);
    fluid.cyl(x, 2.409, z, 0.261, 0.841, scatter ? 0x4ebde4 : 0xe02f80, 32);
    c.cyl(x, 3.073, z, 0.291, 0.091, navy, 32);
    c.cyl(x, 3.123, z, 0.258, 0.041, accent, 32);
    for (let i = 0; i < 5; i++)
      c.box(
        x - 0.101,
        2.326 + i * 0.108,
        z + 0.273,
        0.071,
        0.012,
        0.021,
        white
      );
    const h = top - 0.313;
    c.box(x - 0.789, h, z, 0.345, 0.464, 0.51, navy);
    c.cyl(x - 0.566, h, z, 0.167, 0.124, zinc, 24, 0, 0, Q);
    c.cyl(x - 0.49, h, z, 0.132, 0.047, 0xffec7c, 24, 0, 0, Q);
    const ex = scatter ? 0 : 0.772,
      ez = scatter ? 0.817 : 0;
    c.box(
      x + ex,
      h,
      z + ez,
      scatter ? 0.514 : 0.364,
      0.454,
      scatter ? 0.234 : 0.519,
      navy
    );
    if (scatter) {
      c.cyl(x, h, z + 0.618, 0.136, 0.198, zinc, 24, Q);
      c.cyl(x, h, z + 0.506, 0.097, 0.028, aqua, 24, Q);
      c.rod([x, h, z], [x, h, z + 0.5], 0.026, aqua);
      for (let i = 0; i < 14; i++) {
        const a = 2.41 * i;
        c.ball(
          x + 0.171 * sin(a),
          2.081 + i * 0.054,
          z + 0.172 * cos(a),
          0.031,
          0.031,
          0.031,
          pale
        );
      }
    } else {
      c.cyl(x + 0.528, h, z, 0.132, 0.129, zinc, 24, 0, 0, Q);
      c.cyl(x + 0.463, h, z, 0.109, 0.026, aqua, 24, 0, 0, Q);
    }
    const ray = new T.Mesh(
      new T.CylinderGeometry(0.029, 0.029, 0.949, 12),
      new T.MeshBasicMaterial({ color: 0xffdd4d })
    );
    ray.rotation.z = Q;
    ray.position.set(x, h, z);
    m.section.add(ray);
    m.animations.push(t => {
      ray.scale.x = ray.scale.z = 1 + 0.204 * sin(3.7 * t);
    });
  }
  optical(-1.332, true);
  optical(3.441, false);
  // Bench pH meter with probe held clear of the magnetic stirring bar.
  const x = 1.052,
    z = 0.626;
  k.box(x, 1.658, z, 1.847, 0.456, 1.608, pale);
  k.box(x, 1.649, z + 0.799, 1.833, 0.319, 0.066, navy);
  k.cyl(x + 0.59, 1.656, z + 0.856, 0.107, 0.122, zinc, 24, Q);
  k.box(x - 0.269, 1.658, z + 0.856, 0.767, 0.065, 0.031, aqua);
  k.cyl(x, 1.93, z, 0.754, 0.119, white, 40);
  k.box(x, 1.64, -0.717, 1.573, 0.414, 0.593, ocean);
  k.cyl(x - 0.623, 2.965, -0.663, 0.051, 2.846, zinc);
  k.box(x - 0.623, 3.927, -0.664, 0.224, 0.289, 0.233, navy);
  k.rod([x - 0.626, 3.913, -0.665], [x, 3.913, z], 0.075, iron);
  k.cyl(x, 3.919, z, 0.174, 0.192, blue);
  k.cyl(x, 3.547, z, 0.099, 0.696, zinc);
  k.cyl(x, 2.822, z, 0.088, 0.797, white);
  k.ball(x, 2.425, z, 0.098, 0.122, 0.098, 0xb9db44);
  k.pipe(
    [
      [x, 3.94, z],
      [x - 0.171, 4.181, z],
      [x - 0.709, 4.134, -0.291],
      [x - 0.789, 3.449, -0.64],
      [x - 0.676, 2.48, -0.638],
    ],
    0.023,
    navy
  );
  k.box(x, 2.543, -0.74, 1.309, 0.959, 0.228, white);
  plate(k, x, 2.63, -0.604, 1.112, 0.443);
  for (let i = 0; i < 4; i++)
    k.cyl(x - 0.392 + i * 0.249, 2.288, -0.591, 0.061, 0.044, blue, 12, Q);
  f.cyl(x, 2.547, z, 0.541, 1.113, 0xb1deed, 40);
  glass.cyl(x, 2.547, z, 0.54, 1.113, 0xbfecff, 40);
  fluid.cyl(x, 2.4, z, 0.517, 0.794, 0x209cc1, 40);
  k.ring(x, 3.105, z, 0.536, 0.035, white, Q);
  for (let i = 0; i < 6; i++)
    k.box(x - 0.163, 2.261 + i * 0.128, z + 0.517, 0.105, 0.018, 0.017, white);
  const magnet = new Kit();
  magnet.box(0, 0, 0, 0.584, 0.092, 0.105, white);
  magnet.ball(-0.278, 0, 0, 0.069, 0.052, 0.055, white);
  magnet.ball(0.278, 0, 0, 0.069, 0.052, 0.055, white);
  const rotor = magnet.build(m.section, true);
  rotor.position.set(x, 2.087, z);
  m.animations.push(t => {
    rotor.rotation.y = 3 * t;
  });
  m.glass(glass, 0.18);
  m.glass(fluid, 0.38);
  return m.finish([
    [-3.997, 3.347, -0.507],
    [-1.335, 3.431, 0.352],
    [1.107, 3.827, 0.774],
    [3.432, 3.431, 0.228],
  ]);
}

export function field(id: string): Section | undefined {
  switch (id) {
    case "pump":
      return pumpStation();
    case "collection":
      return collection();
    case "distribution":
      return distribution();
    case "laboratory":
      return laboratory();
    default:
      return undefined;
  }
}
