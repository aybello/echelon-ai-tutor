import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  SupplyModel,
  q,
  tau,
  ink,
  iron,
  ocean,
  gravel,
  frost,
  zinc,
  cyan,
  blue,
  brass,
  red,
  yellow,
  gate,
  leak,
  type Point,
  type State,
} from "./supplyTools";

const grass = 0x92be74,
  sand = 0xe3c69a,
  road = 0x637589;
function tree(k: Kit, x: number, y: number, z: number, s: number) {
  k.cyl(x, y + s * 0.47, z, 0.052 * s, 0.93 * s, 0x794b2c, 9);
  for (const a of [-1, 1])
    k.rod(
      [x, y + s * 0.356, z],
      [x + s * 0.146 * a, y + s * 0.738, z],
      0.026 * s,
      0x794b2c,
      7
    );
  k.ball(x, y + 1.13 * s, z, 0.382 * s, 0.551 * s, 0.376 * s, 0x287960);
  k.ball(
    x + s * 0.172,
    y + 0.872 * s,
    z + 0.028 * s,
    0.365 * s,
    0.388 * s,
    0.32 * s,
    0x50a568
  );
  k.ball(
    x - s * 0.21,
    y + 0.98 * s,
    z - 0.053 * s,
    0.328 * s,
    0.424 * s,
    0.335 * s,
    0x6db45e
  );
}
function berm(k: Kit, x: number, z: number, h: number, w: number, d: number) {
  let y = 0.178;
  for (const [f, colour] of [
    [0.42, 0xb88c65],
    [0.201, 0xdaba89],
    [0.275, 0xc69c70],
    [0.104, 0x815e4b],
  ]) {
    const dy = f * (h - 0.178);
    k.box(x, y + dy / 2, z, w, dy, d, colour);
    y += dy;
  }
}
function base(m: SupplyModel, d: number) {
  m.fixed.box(0, 0.087, 0, 10.085, 0.174, d + 0.085, iron);
  m.fixed.box(0, 0.209, 0, 10, 0.081, d, sand);
  for (let i = 0; i < 135; i++) {
    const x = 4.857 * Math.cos(i * 1.75),
      z = (d - 0.25) * (((i * 0.77777) % 1) - 0.5);
    m.inside.ball(
      x,
      0.251,
      z,
      0.059,
      0.027,
      0.049,
      i % 3 ? 0xc49d75 : 0x987552
    );
  }
}

export function transmission() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside,
    e = m.outside;
  base(m, 5.34);
  berm(k, 0, -2.025, 1.951, 10, 1.29);
  k.box(0, 1.977, -2.025, 10, 0.084, 1.29, grass);
  berm(e, 0, 0.645, 1.951, 10, 4.05);
  e.box(0, 1.984, 0.645, 10, 0.068, 4.05, grass);
  for (const x of [-4.255, -3.252, 2.183, 4.389])
    tree(k, x, 2, -2.012, 1.032 + 0.169 * Math.sin(x * 3));
  for (const x of [-2.583, 0.415, 3.402]) {
    k.box(x, 2.284, -1.683, 0.091, 0.669, 0.091, iron);
    k.box(x, 2.513, -1.683, 0.353, 0.211, 0.078, yellow);
    k.box(x, 2.513, -1.634, 0.217, 0.043, 0.011, ink);
  }
  // A local crest collects air. The descending reach runs to a restrained elbow.
  const z = 0.067,
    r = 0.42;
  const route: Point[] = [
    [-4.971, 0.788, z],
    [-4.183, 0.788, z],
    [-3.746, 0.854, z],
    [-2.265, 1.307, z],
    [-1.877, 1.363, z],
    [-0.93, 1.363, z],
    [-0.454, 1.243, z],
    [0.224, 0.865, z],
    [0.507, 0.808, z],
  ];
  k.pipe(route, r, blue, 64);
  m.bore(0.436, 3.275, 0.808, z, r);
  const turn: Point[] = [
    [3.217, 0.808, z],
    [3.633, 0.808, z + 0.092],
    [3.875, 0.808, z + 0.347],
    [3.977, 0.808, z + 0.81],
    [3.977, 0.808, 2.628],
  ];
  k.pipe(turn, r, blue, 32);
  k.cyl(3.977, 0.808, 2.635, r * 0.822, 0.032, cyan, 32, q);
  for (const x of [-4.583, -1.057, 0.665, 2.853])
    m.flange(x, x < -3 ? 0.788 : x < 0 ? 1.363 : 0.808, z, r);
  for (const Z of [1.385, 2.426]) {
    k.cyl(3.977, 0.808, Z, 0.514, 0.185, ocean, 32, q);
    k.cyl(3.977, 0.808, Z, 0.527, 0.048, zinc, 32, q);
  }
  // The bedding follows the high point of the pipeline.
  for (let i = 0; i < 58; i++) {
    const x = -4.911 + i * 0.132;
    const h =
      x < -4.2
        ? 0.788
        : x < -1.946
          ? 0.788 + (0.575 * (x + 4.2)) / 2.254
          : x < -0.93
            ? 1.363
            : x < 0.38
              ? 1.363 - (0.555 * (x + 0.93)) / 1.31
              : 0.808;
    c.box(x, 0.25 + (h - 0.625) * 0.5, z, 0.135, h - 0.625, 1.071, sand);
  }
  // Formed thrust block bears against soil behind the change in direction.
  c.box(4.146, 0.808, -0.735, 1.675, 1.116, 1.284, gravel);
  c.box(4.624, 0.808, 0.278, 0.727, 1.116, 1.229, gravel);
  c.box(4.34, 0.806, -0.17, 0.785, 1.152, 0.79, gravel, 0, 0.792);
  for (let i = 0; i < 4; i++)
    c.box(4.721, 0.351 + i * 0.294, 0.897, 0.479, 0.014, 0.014, zinc);
  // Above-grade riser and protected hood at air release valve.
  const air = -1.671;
  k.cyl(air, 1.968, z, 0.154, 0.698, ocean);
  k.cyl(air, 2.053, z, 0.276, 0.111, iron);
  k.cyl(air, 2.218, z, 0.288, 0.103, iron);
  m.shell(air, 2.637, z, 0.343, 0.786, blue);
  k.cyl(air, 3.066, z, 0.395, 0.118, ink);
  k.cyl(air, 3.174, z, 0.134, 0.161, zinc);
  k.pipe(
    [
      [air, 3.212, z],
      [air, 3.362, z],
      [air + 0.134, 3.477, z],
      [air + 0.404, 3.475, z],
      [air + 0.526, 3.373, z],
      [air + 0.526, 3.222, z],
    ],
    0.105,
    ocean
  );
  k.cyl(air + 0.526, 3.21, z, 0.142, 0.073, zinc);
  c.cyl(air, 2.389, z, 0.284, 0.247, cyan);
  const float = new Kit();
  float.ball(0, 0, 0, 0.208, 0.203, 0.208, brass);
  float.cyl(0, 0.214, 0, 0.043, 0.166, ink);
  const ball = float.build(m.cut, true);
  m.motion.push(s =>
    ball.position.set(air, 2.727 + 0.051 * Math.cos(2 * s), z + 0.087)
  );
  m.trace(
    [
      [air, 1.464, z + 0.246],
      [air, 1.894, z + 0.247],
      [air, 2.417, z + 0.19],
    ],
    3,
    0.033,
    () => 0.364
  );
  gate(m, 1.774, 0.808, z, r, 2.677);
  // Markers track the outer contour until they enter the sectioned valve.
  m.trace(
    [
      ...route.slice(0, -2).map(([x, y]) => [x, y + 0.156, z + 0.407] as Point),
      [0.361, 0.907, 0.532],
      [0.756, 0.794, z + 0.082],
      [2.961, 0.808, z + 0.062],
      [3.156, 0.921, z + 0.532],
      [3.564, 1.193, z + 0.419],
      [3.903, 1.289, 0.91],
      [3.979, 1.298, 2.563],
    ],
    19,
    0.071
  );
  return m.finish([
    [-3.645, 0.939, 0.559],
    [air, 2.774, 0.27],
    [1.774, 1.187, 0.36],
    [4.449, 1.237, 0.583],
  ]);
}

function hydrant(k: Kit, x: number, y: number, z: number) {
  k.cyl(x, y + 0.532, z, 0.232, 1.135, red, 28);
  k.cyl(x, y + 0.093, z, 0.344, 0.122, ink);
  k.cyl(x, y + 0.226, z, 0.301, 0.11, red);
  k.cyl(x, y + 0.981, z, 0.288, 0.434, red, 32);
  for (const sign of [-1, 1]) {
    k.cyl(x + sign * 0.293, y + 0.952, z, 0.184, 0.301, red, 24, 0, 0, q);
    k.cyl(x + sign * 0.441, y + 0.952, z, 0.203, 0.091, ink, 24, 0, 0, q);
    k.cyl(x + sign * 0.529, y + 0.952, z, 0.091, 0.093, yellow, 6, 0, 0, q);
  }
  k.cyl(x, y + 0.913, z + 0.27, 0.199, 0.258, ink, 24, q);
  k.cyl(x, y + 0.913, z + 0.429, 0.104, 0.071, yellow, 6, q);
  k.cyl(x, y + 1.169, z, 0.361, 0.13, yellow, 32);
  k.cyl(x, y + 1.343, z, 0.322, 0.221, red, 32, 0, 0, 0, 0.158);
  k.cyl(x, y + 1.507, z, 0.086, 0.123, ink, 6);
  for (let i = 0; i < 8; i++)
    k.cyl(
      x + 0.293 * Math.sin((i * tau) / 8),
      y + 1.238,
      z + 0.293 * Math.cos((i * tau) / 8),
      0.026,
      0.053,
      iron,
      6
    );
}
function jet(m: SupplyModel) {
  const droplet = new T.InstancedMesh(
    new T.SphereGeometry(0.059, 8, 6),
    new T.MeshPhongMaterial({ color: 0x7ce5ff, emissive: 0x197990 }),
    74
  );
  droplet.name = "Leak";
  droplet.frustumCulled = false;
  m.root.add(droplet);
  const obj = new T.Object3D();
  m.motion.push((t, _, cut, f) => {
    droplet.visible = leak(f);
    if (!droplet.visible) return;
    for (let i = 0; i < droplet.count; i++) {
      const u = (t * 1.065 + i * 0.4947) % 1,
        a = 2.406 * i;
      const height = (i % 4 === 0 ? 2.12 : 2.719) * (f === "break" ? 1 : 0.837);
      obj.position.set(
        1.043 * u * Math.cos(a),
        1.113 + 4 * height * u * (1 - u) - u * 0.694,
        1.248 + 0.904 * u * Math.sin(a)
      );
      obj.scale.set(0.837, 1.879 * Math.abs(2 * u - 1) + 0.6, 0.82);
      obj.updateMatrix();
      droplet.setMatrixAt(i, obj.matrix);
    }
    droplet.instanceMatrix.needsUpdate = true;
  });
}

export function mains() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside,
    e = m.outside;
  base(m, 5.75);
  const front = 1.248,
    back = -1.988,
    y = 0.811;
  // Road slab and service boxes lift off. Surface features retain their coordinates.
  berm(e, 0, 0.149, 1.824, 10, 5.452);
  e.box(0, 1.897, 0, 10, 0.157, 5.75, road);
  for (let i = 0; i < 9; i++)
    e.box(i * 1.12 - 4.48, 1.979, 0, 0.662, 0.018, 0.083, frost);
  for (const s of [-1, 1]) {
    e.box(0, 2.015, 2.426 * s, 10, 0.133, 0.891, grass);
    e.box(0, 2.031, 1.946 * s, 10, 0.137, 0.111, gravel);
    e.cyl(s * 1.868, 1.977, front, 0.32, 0.047, ink);
    e.cyl(s * 1.868, 2.015, front, 0.259, 0.041, zinc);
    for (let i = -2; i <= 2; i++)
      e.box(s * 1.868 + i * 0.067, 2.04, front, 0.025, 0.012, 0.311, iron);
    e.box(0, 1.973, s * 1.742, 10, 0.021, 0.04, frost);
  }
  berm(k, 0, -2.721, 2.023, 9.983, 0.3);
  for (let i = -2; i <= 2; i++) {
    k.box(i * 1.998, 2.07, -2.706, 1.967, 0.097, 0.316, gravel);
    k.cyl(i * 1.998, 2.302, -2.706, 0.05, 0.434, ink, 12);
    k.cyl(i * 1.998, 2.476, -2.706, 0.053, 0.064, yellow, 12);
  }
  // Foreground pier is sectioned to expose the short hydrant run.
  c.box(3.587, 1.073, 2.082, 0.93, 1.645, 0.17, gravel);
  c.box(3.587, 1.754, 2.389, 0.93, 0.334, 0.741, gravel);
  c.box(3.587, 1.957, 2.389, 0.984, 0.126, 0.825, grass);
  // Front and rear legs are linked on both sides, downstream hydrant is on an east tee.
  m.bore(-4.966, 4.966, y, front, 0.281);
  k.pipe(
    [
      [-3.651, y, front],
      [-3.651, y, back + 0.556],
      [-3.553, y, back + 0.143],
      [-3.246, y, back],
      [-2.658, y, back],
    ],
    0.228,
    ocean
  );
  k.pipe(
    [
      [3.651, y, front],
      [3.651, y, back + 0.556],
      [3.553, y, back + 0.143],
      [3.246, y, back],
      [2.658, y, back],
    ],
    0.228,
    ocean
  );
  m.bore(-2.682, 2.682, y, back, 0.228, ocean);
  for (const sign of [-1, 1]) {
    for (const x of [1.182, 2.637, 4.347]) m.flange(x * sign, y, front, 0.281);
    for (const x of [0.566, 2.246]) m.flange(x * sign, y, back, 0.228);
    for (const z of [-0.574, 0.671])
      k.cyl(3.651 * sign, y, z, 0.302, 0.132, ink, 22, q);
    c.box(sign * 3.651, 0.399, front, 0.779, 0.304, 0.757, gravel);
    c.box(sign * 2.241, 0.403, back, 0.635, 0.316, 0.635, gravel);
  }
  gate(
    m,
    -1.868,
    y,
    front,
    0.281,
    1.861,
    f => f === "west" || f === "isolated"
  );
  gate(m, 1.868, y, front, 0.281, 1.861, f => f === "east" || f === "isolated");
  k.pipe(
    [
      [3.651, y, front],
      [3.616, y, 1.943],
      [3.596, 0.851, 2.274],
      [3.585, 1.122, 2.389],
      [3.585, 2.136, 2.389],
    ],
    0.138,
    blue
  );
  hydrant(k, 3.587, 2.05, 2.389);
  m.trace(
    [
      [-4.94, y, front + 0.062],
      [-3.64, y, front + 0.062],
    ],
    3,
    0.046
  );
  m.trace(
    [
      [3.667, y, front + 0.062],
      [4.95, y, front + 0.062],
    ],
    3,
    0.046
  );
  // A single closed valve leaves a path to the break from the other side.
  const west = (f: State) =>
    f === "west" || f === "isolated" ? 0 : leak(f) ? 1.9 : 1;
  const east = (f: State) =>
    f === "east" || f === "isolated" ? 0 : leak(f) ? -1.45 : 1;
  m.trace(
    [
      [-3.65, y, front + 0.063],
      [0, y, front + 0.063],
    ],
    7,
    0.048,
    west
  ).name = "West reach";
  m.trace(
    [
      [0, y, front + 0.063],
      [3.65, y, front + 0.063],
    ],
    7,
    0.048,
    east
  ).name = "East reach";
  m.trace(
    [
      [-3.65, 1.043, front],
      [-3.65, 1.106, 0.33],
      [-3.65, 1.106, -1.572],
      [-3.43, 1.106, back],
      [-2.84, 1.105, back],
      [-2.39, y, back + 0.084],
      [2.39, y, back + 0.084],
      [2.84, 1.105, back],
      [3.43, 1.106, back],
      [3.65, 1.106, -1.572],
      [3.65, 1.106, 0.33],
      [3.65, 1.043, front],
    ],
    21,
    0.052,
    f => (f === "west" || f === "isolated" || f === "break" ? 1.45 : 0.789),
    0xbafff6
  ).name = "Alternate feed";
  const crack = new Kit();
  for (let i = 0; i < 5; i++)
    crack.box(
      0.045 * Math.cos(i * 3.1),
      y + 0.088 + i * 0.045,
      front + 0.067,
      0.24,
      0.054,
      0.15,
      red,
      0,
      0,
      i % 2 ? 0.53 : -0.53
    );
  const split = crack.build(m.cut, true);
  m.motion.push(
    (t, l, cut, f) => (split.visible = leak(f) || f === "isolated")
  );
  jet(m);
  return m.finish([
    [-1.868, 1.52, front],
    [1.868, 1.52, front],
    [3.611, 3.261, 2.482],
    [-0.061, y, back + 0.067],
  ]);
}

export function service() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside,
    e = m.outside;
  base(m, 4.39);
  const floor = 2.093,
    centre = 3.109;
  berm(k, -1.832, -1.127, floor, 6.334, 2.125);
  berm(e, -1.832, 1.069, floor, 6.334, 2.259);
  for (const [kit, z, d] of [
    [k, -1.127, 2.125],
    [e, 1.069, 2.259],
  ] as const) {
    kit.box(-3.418, 2.132, z, 3.164, 0.08, d, road);
    kit.box(-1.849, 2.187, z, 0.162, 0.191, d, gravel);
    kit.box(-1.056, 2.142, z, 1.451, 0.159, d, gravel);
    kit.box(0.502, 2.152, z, 1.675, 0.127, d, grass);
    kit.box(-4.412, 2.18, z, 0.061, 0.019, d * 0.56, frost);
  }
  tree(k, 0.49, 2.198, -1.161, 1.103);
  k.box(-1.051, 2.222, -0.517, 1.392, 0.016, 0.026, zinc);
  // Main in the street runs perpendicular to the copper service line.
  const z = 0.962,
    y = 0.815;
  k.cyl(-3.984, y, 1.068, 0.481, 2.26, blue, 36, q);
  k.cyl(-3.984, y, 2.206, 0.543, 0.115, ink, 36, q);
  k.cyl(-3.984, y, 2.276, 0.386, 0.034, cyan, 32, q);
  for (const dz of [-0.136, 0.136])
    k.ring(-3.984, y, z + dz, 0.49, 0.052, iron);
  k.box(-3.52, y, z, 0.131, 0.561, 0.482, iron);
  k.cyl(-3.299, y, z, 0.175, 0.468, brass, 12, 0, 0, q);
  k.cyl(-3.286, y + 0.142, z, 0.126, 0.287, brass);
  k.box(-3.286, y + 0.329, z, 0.219, 0.114, 0.122, iron);
  m.bore(-3.149, 1.809, y, z, 0.109, brass);
  for (const x of [-3.033, -1.854, -1.263, 1.113, 1.623])
    k.cyl(x, y, z, 0.144, 0.161, 0xb37733, 8, 0, 0, q);
  const curbx = -1.571;
  k.cyl(curbx, y, z, 0.181, 0.477, blue, 32, 0, 0, q);
  k.cyl(curbx, y + 0.16, z, 0.139, 0.235, brass);
  m.shell(curbx, 1.591, z, 0.171, 1.103, iron);
  c.cyl(curbx, 1.546, z, 0.045, 1.092, zinc);
  c.box(curbx, 1.183, z, 0.234, 0.12, 0.079, brass);
  k.cyl(curbx, 2.161, z, 0.196, 0.179, ink);
  k.cyl(curbx, 2.243, z, 0.214, 0.072, zinc);
  k.box(curbx, 2.283, z, 0.162, 0.018, 0.045, ink);
  for (const x of [-3.946, -2.2, -0.441, 0.884])
    c.box(x, 0.483, z, 0.68, 0.466, 0.587, sand);
  for (const a of [-1, 1])
    k.cyl(3.22 + a * 0.539, 0.867, z, 0.028, 0.992, zinc, 8);
  for (let i = 0; i < 3; i++)
    k.box(centre + (i - 1) * 1.113, 1.314, -1.784, 1.01, 1.676, 0.027, gravel);
  k.cyl(1.984, 1.02, z, 0.128, 0.075, zinc);
  k.box(4.275, 0.431, z, 0.549, 0.077, 0.702, zinc);
  // The basement is below grade. The removable front wall exposes the entry sleeve and meter.
  k.box(centre, 0.312, 0, 3.771, 0.148, 4.39, gravel);
  k.box(centre, 1.349, -1.996, 3.761, 2.059, 0.375, zinc);
  for (const x of [1.34, 4.864]) {
    k.box(x, 1.326, -0.908, 0.262, 2.009, 2.565, gravel);
    e.box(x, 1.326, 1.272, 0.262, 2.009, 1.842, gravel);
  }
  e.box(centre, 1.307, 2.074, 3.792, 2.025, 0.267, gravel);
  k.box(centre, 2.346, -0.33, 3.842, 0.144, 3.796, iron);
  e.box(centre, 2.346, 1.897, 3.842, 0.144, 0.658, iron);
  k.box(centre, 3.01, 0, 3.676, 1.247, 4.239, 0xf3ecda);
  for (const s of [-1, 1]) {
    k.box(
      centre + 0.974 * s,
      3.927,
      0,
      2.207,
      0.142,
      4.624,
      ink,
      0,
      0,
      -0.361 * s
    );
    for (let i = 0; i < 15; i++)
      k.box(
        centre + 0.974 * s,
        4.007,
        2.222 - 0.319 * i,
        2.206,
        0.022,
        0.036,
        iron,
        0,
        0,
        -0.361 * s
      );
    for (const face of [-1, 1]) {
      const X = centre + s * 0.895,
        Z = face * 2.14;
      k.box(X, 3.056, Z, 0.906, 0.969, 0.056, frost);
      k.box(X, 3.056, Z + 0.029 * face, 0.807, 0.834, 0.032, 0x216388);
      k.box(X, 3.056, Z + 0.058 * face, 0.048, 0.916, 0.028, frost);
      k.box(X, 3.026, Z + 0.058 * face, 0.881, 0.049, 0.028, frost);
    }
  }
  // Gable ends and chimney.
  k.box(4.193, 4.012, -1.267, 0.361, 0.846, 0.473, 0xb05e39);
  k.box(4.193, 4.423, -1.267, 0.422, 0.094, 0.521, iron);
  k.box(4.193, 4.475, -1.267, 0.253, 0.02, 0.353, ink);
  for (const sign of [-1, 1]) {
    k.box(centre + sign * 1.827, 3.028, 0, 0.148, 1.258, 4.272, frost);
    k.box(centre + sign * 1.93, 3.521, 0, 0.104, 0.109, 4.666, zinc);
  }
  const gable = new T.Shape();
  gable.moveTo(-1.847, 0);
  gable.lineTo(1.847, 0);
  gable.lineTo(0, 0.681);
  gable.closePath();
  k.add(
    new T.ExtrudeGeometry(gable, {
      depth: 4.228,
      bevelEnabled: false,
    }).translate(centre, 3.607, -2.114),
    0xe2d8ba
  );
  k.box(centre, 4.344, 0, 0.121, 0.084, 4.635, ink);
  k.cyl(1.344, y, z, 0.219, 0.243, iron, 26, 0, 0, q);
  k.pipe(
    [
      [1.748, y, z],
      [1.898, y, z],
      [1.979, 0.962, z],
      [1.985, 1.296, z],
      [2.093, 1.423, z],
      [2.501, 1.423, z],
    ],
    0.105,
    brass
  );
  k.cyl(2.201, 1.597, z, 0.052, 0.289, brass);
  k.box(2.217, 1.756, z, 0.366, 0.061, 0.072, red);
  m.bore(2.453, 4.179, 1.423, z, 0.127, brass);
  for (const x of [2.615, 3.806])
    k.cyl(x, 1.423, z, 0.181, 0.145, zinc, 6, 0, 0, q);
  k.ball(3.199, 1.433, z, 0.428, 0.303, 0.305, brass);
  k.cyl(3.199, 1.596, z + 0.286, 0.347, 0.423, blue, 32, q);
  // The register hand turns faster as simulated building demand increases.
  m.dial(
    3.199,
    1.616,
    z + 0.527,
    0.329,
    (f, level, s) => f === "service-offline" ? null : s * (f === "demand" ? 2.456 : 0.977)
  );
  k.pipe(
    [
      [4.057, 1.423, z],
      [4.292, 1.423, z],
      [4.4, 1.616, z],
      [4.401, 2.35, z],
    ],
    0.106,
    brass
  );
  m.trace(
    [
      [-3.47, y, z + 0.205],
      [-3.064, y, z + 0.134],
      [-2.744, y, z + 0.027],
      [-1.94, y, z + 0.039],
      [-1.586, y, z + 0.232],
      [-1.171, y, z + 0.025],
      [1.087, y, z + 0.036],
      [1.346, y, z + 0.257],
      [1.811, y, z + 0.133],
      [1.985, 1.128, z + 0.13],
      [2.135, 1.423, z + 0.132],
      [2.805, 1.423, z + 0.129],
      [3.34, 1.383, z + 0.136],
      [4.231, 1.423, z + 0.139],
      [4.394, 1.662, z + 0.134],
      [4.394, 2.188, z + 0.134],
    ],
    16,
    0.042,
    f => (f === "service-offline" ? 0 : f === "demand" ? 1.7 : 1)
  ).name = "Service flow";
  return m.finish([
    [-3.313, y + 0.136, z + 0.135],
    [curbx, 1.185, z + 0.194],
    [0.292, y, z + 0.028],
    [3.006, 1.362, z + 0.594],
  ]);
}
