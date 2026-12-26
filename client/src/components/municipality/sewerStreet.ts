import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  SewerModel,
  cover,
  half,
  pine,
  panel,
  wet,
  Q,
  navy,
  steel,
  zinc,
  silver,
  concrete,
  cap,
  yellow,
  clay,
  water,
  bright,
  joint,
  red,
  blue,
  type P,
} from "./sewerKit";

// A road block, split at the trench face. The street stays aligned with the
// hidden pipes when switching from the section to the finished surface.
function trench(m: SewerModel, height: number, sidewalk = false) {
  const k = m.base,
    c = m.detail,
    e = m.shell;
  m.slab();
  const g = height;
  for (const [y, h, colour] of [
    [0.2, 0.21, 0xb79978],
    [0.41, 0.6, 0xd0b085],
    [1.01, 0.14, 0xc29369],
    [1.15, g - 1.44, 0xac805a],
    [g - 0.29, 0.16, 0xb4afa2],
    [g - 0.13, 0.13, steel],
  ]) {
    k.box(0, y + h / 2, -1.55, 10.24, h, 1.79, colour);
    e.box(0, y + h / 2, 0.89, 10.24, h, 3.1, colour);
    for (const s of [-1, 1])
      c.box(s * 4.938, y + h / 2, 0.89, 0.36, h, 3.1, colour);
  }
  c.box(0, 0.31, 0.89, 9.54, 0.21, 3.1, 0xdcc399);
  for (let j = 0; j < 62; j++) {
    const x = (((j * 0.38197) % 1) - 0.5) * 9.49,
      z = ((j * 0.178) % 1) * 2.95 - 0.57;
    c.ball(
      x,
      0.416,
      z,
      0.046 + (j % 5) * 0.015,
      0.021 + 0.006 * (j % 3),
      0.063,
      j % 2 ? 0x9d7d63 : 0xbb9569
    );
  }
  k.box(0, g + 0.04, -1.817, 10.24, 0.08, 1.26, 0x85b67b);
  k.box(0, g + 0.06, -1.199, 10.24, 0.151, 0.09, concrete);
  for (let i = -5; i <= 5; i++) {
    k.box(i * 0.928, g + 0.072, -1.417, 0.91, 0.127, 0.395, cap);
    if (!sidewalk || i >= 1)
      e.box(i * 0.927, g + 0.014, 0.69, 0.509, 0.02, 0.05, 0xffdf88);
  }
  e.box(0, g + 0.06, 2.22, 10.24, 0.131, 0.418, concrete);
  for (const s of [-1, 1])
    c.box(4.938 * s, g + 0.06, 2.22, 0.36, 0.131, 0.418, concrete);
}

function house(k: Kit, x: number, y: number) {
  const z = -1.79;
  k.box(x, y + 0.126, z, 2.39, 0.157, 1.17, zinc);
  k.box(x, y + 0.813, z, 2.265, 1.24, 1.093, 0xf2e6d3);
  for (const s of [-1, 1]) {
    k.box(x, y + 1.619, z + s * 0.338, 2.56, 0.117, 0.816, navy, s * 0.5);
    for (let j = -4; j <= 4; j++)
      k.box(
        x + j * 0.274,
        y + 1.68,
        z + s * 0.338,
        0.018,
        0.023,
        0.799,
        steel,
        s * 0.5
      );
    panel(k, x + s * 0.721, y + 0.933, z + 0.559, 0.48, 0.523);
  }
  k.box(x, y + 1.459, z, 2.24, 0.273, 0.666, cap);
  k.box(x, y + 0.668, z + 0.552, 0.452, 0.964, 0.076, blue);
  k.box(x, y + 0.904, z + 0.592, 0.279, 0.293, 0.034, 0x78c5e3);
  k.ball(x + 0.148, y + 0.651, z + 0.612, 0.034, 0.034, 0.034, yellow);
  k.box(x, y + 0.147, z + 0.657, 0.626, 0.127, 0.27, silver);
  k.box(x - 0.753, y + 1.707, z - 0.149, 0.235, 0.588, 0.231, clay);
  k.box(x - 0.753, y + 2.021, z - 0.149, 0.288, 0.052, 0.295, joint);
}

function drain(
  m: SewerModel,
  points: P[],
  r: number,
  show: (f?: string) => boolean = () => true,
  colour = clay
) {
  const wall = new Kit();
  wall.pipe(points, r, colour);
  const pipe = wall.build(m.cut, true);
  Object.assign(pipe.material, {
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: T.DoubleSide,
  });
  pipe.material.forceSinglePass = true;
  const inside = new Kit();
  inside.pipe(points, r * 0.598, water);
  const stream = inside.build(m.cut, true);
  m.animations.push((_t, _l, _c, f) => (stream.visible = show(f)));
  m.tracers(
    points.map(([x, y, z]) => [x, y, z + r * 0.605] as P),
    Math.ceil(points.length * 1.1),
    show,
    1,
    r * 0.247
  );
}

export function sources() {
  const m = new SewerModel(),
    k = m.base,
    c = m.detail;
  const g = 2.43,
    z = 1.11;
  trench(m, g);
  house(k, -3.62, g);
  // A small industrial building. Shared sanitary trunk runs from left to right.
  k.box(-0.844, g + 0.709, -1.804, 2.354, 1.39, 1.174, 0xd8d7c9);
  k.box(-0.844, g + 1.403, -1.804, 2.428, 0.135, 1.237, navy);
  for (let i = 0; i < 3; i++)
    panel(k, -1.597 + i * 0.753, g + 0.897, -1.199, 0.55, 0.596);
  for (const x of [-1.755, -1.337]) {
    k.cyl(x, g + 1.783, -1.811, 0.125, 0.74, clay, 18);
    k.cyl(x, g + 2.058, -1.811, 0.128, 0.122, cap);
    k.cyl(x, g + 2.153, -1.811, 0.141, 0.045, steel);
  }
  k.box(-0.4, g + 1.584, -1.79, 0.856, 0.321, 0.496, zinc);
  for (let i = 0; i < 7; i++)
    k.box(-0.704 + 0.101 * i, g + 1.584, -1.529, 0.039, 0.216, 0.016, steel);
  pine(k, 3.26, g + 0.08, -1.893, 1.73);
  pine(k, 4.361, g + 0.08, -1.996, 1.211);
  // Road drain deliberately connected to illustrate direct inflow.
  k.box(1.441, g + 0.014, -0.899, 0.908, 0.068, 0.414, navy);
  for (let i = -4; i <= 4; i++)
    k.box(1.441 + i * 0.092, g + 0.052, -0.899, 0.031, 0.04, 0.393, zinc);
  for (const s of [-1, 1])
    c.box(1.441 + 0.379 * s, g - 0.298, -0.49, 0.097, 0.589, 0.89, silver);
  c.box(1.441, g - 0.288, -0.631, 0.687, 0.51, 0.066, steel);
  c.box(1.441, g - 0.618, -0.49, 0.861, 0.096, 0.889, concrete);
  const trunk = (x: number) => 1.139 - 0.035 * x;
  m.barrel(-5.13, 5.13, trunk(-5.13), trunk(5.13), z, 0.443);
  m.flow(
    -4.74,
    4.74,
    trunk(-4.74),
    trunk(4.74),
    z,
    0.383,
    0.36,
    f => !wet(f),
    17
  );
  m.flow(-4.74, 4.74, trunk(-4.74), trunk(4.74), z, 0.383, 0.66, wet, 23, 1.54);
  for (const [x, r] of [
    [-3.979, 0.133],
    [-1.379, 0.168],
    [1.445, 0.16],
  ]) {
    const y = x > 0 ? g - 0.63 : g - 0.272;
    const line: P[] = [
      [x, y, -0.67],
      [x, y - 0.034, -0.241],
      [x + 0.087, y - 0.088, 0.066],
      [x + 0.207, trunk(x) + 0.53, 0.597],
      [x + 0.564, trunk(x) + 0.16, z],
    ];
    drain(m, line, r, x > 0 ? wet : () => true, x > 0 ? zinc : clay);
    c.rod([x, y, -0.653], [x, y - 0.02, -0.548], r * 1.24, steel);
  }
  // Distinct saturated soil lens and a leaky joint. Groundwater can seep
  // even in dry weather. Rain adds direct, much faster catch basin inflow.
  const lens = new Kit();
  lens.box(3.81, 1.015, 0.226, 1.85, 1.185, 1.68, 0x55a7c1);
  const waterTable = lens.build(m.cut, true);
  Object.assign(waterTable.material, {
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  });
  for (let i = 0; i < 15; i++) {
    const u = 3.066 + ((i * 0.385) % 1) * 1.553;
    c.ball(
      u,
      1.611,
      ((i * 0.429) % 1) * 1.413 - 0.469,
      0.15,
      0.024,
      0.062,
      0x5daeb9
    );
  }
  c.rod([3.24, 1.368, z + 0.023], [3.446, 1.413, z + 0.023], 0.046, navy);
  m.tracers(
    [
      [3.232, 1.629, -0.121],
      [3.457, 1.61, 0.58],
      [3.369, 1.451, 1.17],
      [3.397, 0.965, 1.16],
    ],
    6,
    () => true,
    0.426,
    0.047,
    0x91f4ff
  );
  m.tracers(
    [
      [1.523, 2.411, -0.602],
      [1.485, 2.155, -0.363],
      [1.467, 1.895, -0.251],
    ],
    4,
    wet,
    1.67,
    0.05,
    bright
  );
  const rain = new T.InstancedMesh(
    new T.CylinderGeometry(0.013, 0.013, 0.152, 5),
    new T.MeshBasicMaterial({ color: 0x218fc7 }),
    69
  );
  m.root.add(rain);
  rain.frustumCulled = false;
  const matrix = new T.Matrix4();
  m.animations.push((t, _l, _c, f) => {
    rain.visible = wet(f);
    if (!rain.visible) return;
    for (let i = 0; i < rain.count; i++)
      rain.setMatrixAt(
        i,
        matrix.makeTranslation(
          -4.95 + ((i * 0.383) % 1) * 9.805,
          g + 0.044 + ((((i * 0.781 - t * 1.45) % 1) + 1) % 1) * 2.05,
          -1.14 + ((i * 0.085) % 1) * 0.71
        )
      );
    rain.instanceMatrix.needsUpdate = true;
  });
  return m.finish([
    [-3.813, 1.862, 0.318],
    [-1.246, 1.695, 0.4],
    [1.441, 2.246, -0.164],
    [3.503, 1.329, 1.19],
  ]);
}

export function lateral() {
  const m = new SewerModel(),
    k = m.base,
    c = m.detail,
    f = m.shell,
    g = 2.205;
  trench(m, g, true);
  f.box(-2.94, g + 0.042, 0.698, 4.356, 0.084, 2.514, 0x86b679);
  for (let j = 0; j < 5; j++)
    f.box(-2.592, g + 0.108, 0.781 + 0.239 * j, 0.69, 0.068, 0.227, cap);
  f.box(-2.932, g + 0.067, 1.964, 4.387, 0.115, 0.136, zinc);
  // Open corner of a home. Matching door and window skins close it in exterior view.
  k.box(-3.5, g + 0.184, -0.665, 2.97, 0.16, 2.607, concrete);
  k.box(-3.5, g + 0.073, -0.87, 2.97, 0.143, 2.11, concrete);
  k.box(-3.5, g + 1.121, -1.96, 2.957, 1.821, 0.195, 0xe8e6d6);
  k.box(-4.939, g + 1.121, -0.612, 0.119, 1.821, 2.633, 0xe8e6d6);
  k.box(-3.45, g + 2.054, -1.52, 3.183, 0.142, 1.354, navy);
  f.box(-3.45, g + 2.054, -0.031, 3.183, 0.142, 1.68, navy);
  f.box(-3.5, g + 1.124, 0.622, 2.98, 1.843, 0.113, 0xf2e4d3);
  f.box(-2.035, g + 1.124, -0.701, 0.133, 1.843, 2.607, 0xf2e4d3);
  panel(f, -3.938, g + 1.154, 0.68, 1.582, 0.87);
  f.box(-2.592, g + 0.85, 0.692, 0.628, 1.428, 0.096, blue);
  f.box(-2.592, g + 1.07, 0.75, 0.414, 0.464, 0.027, 0x83c2d6);
  f.ball(-2.396, g + 0.741, 0.756, 0.052, 0.052, 0.052, yellow);
  panel(k, -3.725, g + 1.289, -1.811, 1.36, 0.83);
  pine(k, -1.4, g + 0.08, -1.8, 1.53);
  pine(k, 1.181, g + 0.08, -1.87, 1.26);
  pine(k, 1.88, g + 0.08, -1.998, 1.547);
  // Sink, trap seal and vent stack.
  c.box(-3.768, g + 1.314, -0.515, 1.606, 0.098, 1.03, cap);
  for (const s of [-1, 1]) {
    c.box(-3.768 + s * 0.71, g + 1.282, -1.406, 0.105, 0.117, 0.952, steel);
    c.box(-3.768 + s * 0.71, g + 1.495, -1.838, 0.172, 0.53, 0.088, zinc);
  }
  c.box(-3.764, g + 1.367, -0.39, 1.003, 0.028, 0.503, zinc);
  c.cyl(-3.753, g + 1.392, -0.377, 0.054, 0.012, steel, 12);
  c.box(-3.768, g + 1.195, -0.482, 1.034, 0.156, 0.612, silver);
  c.pipe(
    [
      [-3.759, g + 1.34, -0.88],
      [-3.759, g + 1.748, -0.88],
      [-3.759, g + 1.758, -0.568],
      [-3.759, g + 1.632, -0.469],
    ],
    0.034,
    steel
  );
  for (const s of [-1, 1])
    c.cyl(
      -3.759 + 0.227 * s,
      g + 1.4,
      -0.878,
      0.07,
      0.091,
      s === 1 ? blue : red,
      12
    );
  const path: P[] = [
    [-3.765, 3.353, -0.386],
    [-3.765, 2.998, -0.386],
    [-3.627, 2.8, -0.386],
    [-3.365, 2.802, -0.386],
    [-3.154, 3.037, -0.386],
    [-2.787, 3.02, -0.386],
    [-2.68, 2.897, -0.386],
    [-2.68, 1.906, -0.386],
    [-2.51, 1.63, -0.386],
    [-2.177, 1.582, -0.302],
  ];
  drain(m, path, 0.096, () => true, silver);
  c.cyl(-2.68, 3.52, -0.386, 0.079, 1.173, zinc, 16);
  k.cyl(-2.68, 4.244, -0.386, 0.087, 0.432, zinc);
  k.cyl(-2.68, 4.465, -0.386, 0.109, 0.042, steel);
  k.cyl(-2.68, 4.49, -0.386, 0.074, 0.019, navy);
  // Cleanout riser is capped at grade. Its bend sweeps downstream.
  const lateral: P[] = [
    [-2.182, 1.582, -0.302],
    [-1.512, 1.512, -0.188],
    [0.171, 1.315, 0.064],
    [1.897, 1.089, 0.279],
    [2.395, 1.035, 0.36],
    [2.807, 0.984, 0.552],
    [3.672, 0.89, 1.471],
  ];
  drain(m, lateral, 0.17);
  c.pipe(
    [
      [-0.863, 2.199, -0.094],
      [-0.863, 1.69, -0.094],
      [-0.76, 1.52, -0.077],
      [-0.559, 1.407, -0.05],
    ],
    0.129,
    silver
  );
  k.cyl(-0.863, g + 0.021, -0.094, 0.187, 0.069, joint);
  k.cyl(-0.863, g + 0.076, -0.094, 0.106, 0.047, clay, 6);
  for (const x of [-1.498, -0.181, 1.26, 2.297])
    c.rod(
      [x, 1.348 - 0.119 * x, 0.04 + 0.147 * x],
      [x + 0.08, 1.338 - 0.119 * x, 0.049 + 0.147 * x],
      0.198,
      joint,
      24
    );
  // Wye slopes and sweeps into the trunk with the direction of flow.
  const h = (x: number) => 0.859 - 0.033 * x;
  m.barrel(-5.13, 5.13, h(-5.13), h(5.13), 1.586, 0.371);
  m.flow(
    -4.738,
    4.738,
    h(-4.738),
    h(4.738),
    1.586,
    0.32,
    0.322,
    () => true,
    16
  );
  c.rod([3.13, 0.909, 0.963], [3.263, 0.922, 1.078], 0.226, joint, 24);
  c.rod([3.575, 0.927, 1.395], [3.699, 0.885, 1.481], 0.207, clay, 24);
  m.tracers(
    [
      [3.205, 0.972, 1.159],
      [3.645, 0.883, 1.523],
      [3.828, 0.66, 1.594],
      [4.423, 0.605, 1.602],
    ],
    4
  );
  return m.finish([
    [-3.46, 2.88, -0.218],
    [-0.863, 2.255, -0.012],
    [1.319, 1.173, 0.234],
    [3.507, 0.805, 1.416],
  ]);
}

function roadwork(k: Kit, y: number) {
  for (const x of [-3.94, -2.927, 1.363, 3.414, 4.344]) {
    k.box(x, y + 0.049, -0.88, 0.339, 0.085, 0.326, navy);
    k.cyl(x, y + 0.315, -0.88, 0.159, 0.472, red, 10, 0, 0, 0, 0.037);
    k.cyl(x, y + 0.338, -0.88, 0.109, 0.09, cap, 10, 0, 0, 0, 0.083);
  }
  for (const x of [-2.39, 2.596]) pine(k, x, y + 0.08, -1.806, 1.584);
  for (const x of [-4.284, 4.499, -1.522]) pine(k, x, y + 0.08, -1.933, 1.22);
}

export function gravity() {
  const m = new SewerModel(),
    c = m.detail,
    k = m.base,
    g = 2.69,
    z = 0.904;
  trench(m, g);
  roadwork(k, g);
  // Painted temporary barrier above the access point.
  for (const s of [-1, 1]) {
    k.box(0.12 + 0.89 * s, g + 0.04, -1.582, 0.217, 0.095, 0.544, navy);
    k.box(0.12 + 0.89 * s, g + 0.501, -1.582, 0.086, 0.932, 0.086, steel);
  }
  k.box(0.12, g + 0.788, -1.55, 2.279, 0.369, 0.134, yellow);
  for (let i = -4; i <= 4; i++)
    k.box(
      0.12 + i * 0.234,
      g + 0.788,
      -1.471,
      0.109,
      0.383,
      0.037,
      navy,
      0,
      0,
      -0.398
    );
  const y = (x: number) => 1.421 - 0.078 * x;
  m.barrel(-5.13, 5.13, y(-5.13), y(5.13), z, 0.682, clay, 1.646);
  const blocked = (f?: string) => f === "blockage";
  const normal = (f?: string) => !wet(f) && !blocked(f);
  for (const [depth, show, speed] of [
    [0.32, normal, 0.938],
    [0.66, wet, 1.63],
  ] as const)
    m.flow(
      -4.762,
      4.762,
      y(-4.762),
      y(4.762),
      z,
      0.589,
      depth,
      show,
      17,
      speed
    );
  m.flow(
    -4.762,
    0.747,
    y(-4.762),
    y(0.747),
    z,
    0.589,
    0.814,
    blocked,
    17,
    0.297
  );
  m.flow(0.941, 4.762, y(0.941), y(4.762), z, 0.589, 0.147, blocked, 6, 0.53);
  const debris = new Kit();
  for (let j = 0; j < 33; j++) {
    const x = 0.775 + 0.341 * Math.cos(j * 2.43);
    debris.ball(
      x,
      y(x) - 0.351 + 0.66 * ((j * 0.169) % 1),
      z - 0.122 * (j % 2),
      0.156,
      0.165,
      0.154,
      [0x855a42, 0xbc944b, 0x694d46][j % 3]
    );
  }
  for (let n = 0; n < 5; n++)
    debris.pipe(
      [
        [0.191 + n * 0.098, 1.618, z + 0.119],
        [0.58 + n * 0.07, 1.452, z + 0.142],
        [0.59 + Math.sin(n) * 0.245, 1.227, z + 0.149],
        [1.391 - n * 0.096, 0.92, z + 0.131],
      ],
      0.025,
      0xc9ac7b,
      10
    );
  const obstruction = debris.build(m.cut, true);
  m.animations.push((_t, _l, _c, f) => (obstruction.visible = blocked(f)));
  // A yellow survey stake marks the vulnerable joint in all conditions.
  for (const x of [-3.942, 0.809, 3.872]) {
    c.cyl(x, 0.564, z + 0.389, 0.041, 0.301, steel);
    c.box(x, 0.724, z + 0.389, 0.318, 0.134, 0.063, yellow);
    for (let i = -1; i <= 1; i++)
      c.box(
        x + 0.082 * i,
        0.724,
        z + 0.424,
        0.033,
        0.125,
        0.018,
        navy,
        0,
        0,
        -0.4
      );
  }
  return m.finish([
    [-3.948, y(-3.948) - 0.557, z],
    [-1.688, y(-1.688) - 0.177, z],
    [0.806, 1.314, z],
    [3.769, 0.835, z],
  ]);
}

export function manhole() {
  const m = new SewerModel(),
    k = m.base,
    c = m.detail,
    f = m.shell,
    z = 0.244;
  m.slab(9.85, 4.88);
  k.box(0, 0.323, 0, 9.731, 0.242, 4.739, 0xdec298);
  k.cyl(0, 0.516, z, 2.008, 0.225, silver, 48);
  // Cone and precast riser rings. Cut through to the open channel.
  for (const [y, r, h, t] of [
    [1.766, 1.821, 1.686, concrete],
    [2.657, 1.819, 0.089, steel],
    [2.982, 1.813, 0.578, silver],
    [3.304, 1.811, 0.066, zinc],
    [3.485, 1.37, 0.302, concrete],
    [3.819, 1.01, 0.388, cap],
  ]) {
    half(c, [0, y, z], r, h, 0.236, t);
    f.cyl(0, y, z, r, h, t, 48);
  }
  // Cut face of the reducing slab seats the neck on the riser.
  half(c, [0, 3.329, z], 1.81, 0.117, 0.896, concrete);
  half(c, [0, 3.633, z], 1.37, 0.08, 0.562, cap);
  // Cast bench rises away from the central stream.
  for (const s of [-1, 1]) {
    const dest = s === 1 ? f : k;
    dest.box(0, 0.822, z + s * 0.946, 2.88, 0.389, 0.974, concrete, s * -0.133);
    dest.box(0, 1.031, z + s * 0.946, 2.893, 0.049, 0.967, cap, s * -0.133);
  }
  f.cyl(0, 0.767, z, 1.838, 0.318, concrete, 48);
  half(c, [0, 0.778, z], 1.819, 0.327, 0.234, concrete);
  m.flow(-1.634, 1.634, 1.125, 1.125, z, 0.442, 0.409, f => !wet(f), 6);
  m.flow(-1.634, 1.634, 1.125, 1.125, z, 0.442, 0.655, wet, 8, 1.52);
  c.box(0, 0.651, z - 0.22, 3.354, 0.067, 0.459, concrete);
  // The exposed front edge shows the solid wall thickness of each riser.
  for (const y of [1.391, 1.793, 2.184]) {
    for (const s of [-1, 1])
      c.cyl(1.719 * s, y, z + 0.015, 0.025, 0.032, zinc, 10, Q);
  }
  for (const s of [-1, 1]) {
    const a = s === 1 ? 1.59 : -4.899,
      b = s === 1 ? 4.899 : -1.59;
    m.barrel(a, b, 1.125, 1.125, z, 0.507, clay, 1.292);
    m.flow(a, b, 1.125, 1.125, z, 0.441, 0.409, f => !wet(f));
    m.flow(a, b, 1.125, 1.125, z, 0.441, 0.655, wet, 8, 1.52);
    f.rod([a, 1.125, z], [b, 1.125, z], 0.507, clay, 32);
    for (const x of [a + 0.521, b - 0.535]) {
      f.rod([x, 1.125, z], [x + 0.15, 1.125, z], 0.567, joint, 32);
      k.box(x, 0.508, z, 0.282, 0.247, 0.822, steel);
    }
  }

  // Recessed access rungs on the back wall.
  for (let i = 0; i < 6; i++) {
    const y = 1.467 + i * 0.353;
    c.rod([-0.56, y, z - 1.199], [0.215, y, z - 1.199], 0.046, yellow);
    for (const x of [-0.56, 0.215])
      c.rod([x, y, z - 1.199], [x, y, z - 1.582], 0.039, yellow);
  }
  cover(k, 0, 4.086, z, 1.02);
  return m.finish([
    [0.171, 4.165, 0.179],
    [-1.698, 2.671, 0.224],
    [1.026, 1.114, -0.61],
    [-0.88, 1.048, 0.288],
  ]);
}
