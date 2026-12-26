import { distribution, waterModes } from "@shared/municipality";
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
  yellow,
  sea,
  plinth,
  cabinet,
  stand,
  rapid,
  leak,
  type Point,
} from "./supplyTools";

function bracket(k: Kit, x: number, y: number, z: number) {
  for (const sign of [-1, 1]) {
    const X = x + sign * 0.44;
    k.box(X, y, z, 0.15, 0.36, 0.92, iron);
    k.box(X, y - 0.15, z, 0.34, 0.09, 1.14, ink);
    for (const dz of [-0.49, 0.49])
      k.cyl(X, y - 0.069, z + dz, 0.055, 0.098, zinc, 6);
  }
}
export function highLift() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside,
    e = m.outside;
  plinth(k, 5.27);
  cabinet(k, 3.74, -1.75);
  // Dry-mounted end-suction pump. The shaft runs from the rear motor to the eye.
  const x = -1.25,
    y = 1.483;
  k.box(x, 0.448, -0.54, 2.68, 0.41, 3.52, gravel);
  k.box(x, 0.692, -0.54, 2.57, 0.105, 3.48, ink);
  bracket(k, x, 0.887, -1.26);
  k.cyl(x, y, -1.356, 0.668, 1.54, blue, 40, q);
  for (let j = 0; j < 22; j++) {
    const a = (j * tau) / 22;
    k.box(
      x + 0.673 * Math.sin(a),
      y + 0.673 * Math.cos(a),
      -1.356,
      0.045,
      0.117,
      1.37,
      ocean,
      0,
      0,
      -a
    );
  }
  for (const z of [-2.116, -0.66]) k.cyl(x, y, z, 0.723, 0.12, ink, 36, q);
  k.cyl(x, y, -2.252, 0.54, 0.16, zinc, 32, q);
  k.cyl(x, y, -0.364, 0.148, 0.55, iron, 24, q);
  k.cyl(x, y, -0.36, 0.224, 0.42, yellow, 24, q);
  k.box(x - 0.819, y, -1.375, 0.39, 0.6, 0.54, iron);
  k.box(x - 0.894, y, -1.375, 0.29, 0.524, 0.421, zinc);
  k.cyl(x, y, 0.282, 1.022, 0.706, blue, 52, q);
  k.cyl(x, y, 0.65, 1.026, 0.06, ink, 52, q);
  k.ring(x, y, 0.872, 0.967, 0.14, ocean);
  k.ring(x, y, 0.969, 0.866, 0.046, zinc);
  for (let j = 0; j < 18; j++) {
    const a = (j * tau) / 18;
    k.cyl(
      x + 0.984 * Math.sin(a),
      y + 0.984 * Math.cos(a),
      1.014,
      0.049,
      0.075,
      frost,
      6,
      q
    );
  }
  e.cyl(x, y, 0.932, 0.919, 0.214, blue, 52, q);
  e.cyl(x, y, 1.099, 0.708, 0.209, ocean, 40, q, 0, 0, 0.508);
  // Curved vanes, with an open central inlet and tangent discharge passage.
  const rotor = new Kit();
  rotor.cyl(0, 0, 0, 0.779, 0.068, brass, 52, q);
  for (let j = 0; j < 7; j++) {
    const points: Point[] = [];
    for (let i = 0; i <= 11; i++) {
      const t = (j * tau) / 7 + (0.599 * i) / 11,
        r = 0.186 + (0.563 * i) / 11;
      points.push([Math.cos(t) * r, Math.sin(t) * r, 0.097]);
    }
    rotor.pipe(points, 0.056, yellow, 14);
  }
  rotor.cyl(0, 0, 0.082, 0.195, 0.145, ink, 32, q);
  rotor.cyl(0, 0, 0.159, 0.116, 0.08, zinc, 6, q);
  const imp = rotor.build(m.cut, true);
  imp.position.set(x, y, 0.771);
  m.motion.push(s => (imp.rotation.z = -s * 3.3));
  k.box(x, 0.689, 0.331, 1.961, 0.454, 0.977, iron);
  // Remove the suction elbow in section view so the impeller stays readable.
  m.bore(-4.88, x - 0.848, y, 1.886, 0.323);
  for (const X of [-4.714, -3.157]) m.flange(X, y, 1.886, 0.323);
  stand(k, -4.054, y, 1.886, 0.323);
  k.cyl(-3.713, y + 0.53, 1.886, 0.054, 0.57, iron, 12);
  m.dial(
    -3.713,
    y + 1.02,
    1.886,
    0.321,
    (f, l) => -0.59 + l * 0.107 - (rapid(f) ? 0.12 : 0)
  );
  e.pipe(
    [
      [x - 0.89, y, 1.886],
      [x - 0.32, y, 1.865],
      [x - 0.087, y, 1.707],
      [x, y, 1.468],
      [x, y, 1.064],
    ],
    0.324,
    blue
  );
  e.cyl(x, y, 1.254, 0.426, 0.112, ink, 32, q);
  c.cyl(x - 0.84, y, 1.886, 0.3, 0.025, cyan, 30, 0, 0, q);
  m.trace(
    [
      [-4.832, y, 1.923],
      [x - 0.86, y, 1.923],
      [x - 0.338, y, 1.756],
      [x, y, 1.52],
      [x, y, 1.041],
    ],
    7,
    0.058
  );
  // Pressure side with swing check, magnetic meter and gauge.
  const dy = 2.97,
    z = 0.322;
  k.pipe(
    [
      [x + 0.815, y + 0.345, z],
      [x + 0.815, dy - 0.307, z],
      [x + 0.902, dy - 0.103, z],
      [x + 1.13, dy, z],
      [0.374, dy, z],
    ],
    0.259,
    blue
  );
  k.cyl(x + 0.815, 2.307, z, 0.368, 0.124, ocean);
  m.bore(0.26, 4.842, dy, z, 0.26);
  for (const X of [0.378, 1.889, 2.322, 3.433, 4.67]) m.flange(X, dy, z, 0.26);
  stand(k, 2.104, dy, z, 0.26);
  stand(k, 4.394, dy, z, 0.26);
  m.shell(1.135, dy + 0.069, z, 0.537, 1.061, blue);
  c.box(1.135, dy - 0.178, z - 0.11, 1.064, 0.41, 0.112, cyan);
  k.cyl(1.135, dy + 0.655, z, 0.635, 0.122, ink);
  k.cyl(1.135, dy + 0.745, z, 0.491, 0.065, zinc);
  for (let j = 0; j < 8; j++)
    k.cyl(
      1.135 + 0.521 * Math.cos((j * tau) / 8),
      dy + 0.745,
      z + 0.521 * Math.sin((j * tau) / 8),
      0.052,
      0.11,
      frost,
      6
    );
  c.cyl(0.915, dy + 0.251, z + 0.13, 0.096, 0.22, iron, 16, q);
  const arm = new Kit();
  arm.box(0, -0.301, 0, 0.107, 0.618, 0.377, brass);
  arm.cyl(0, 0, 0, 0.058, 0.631, ink, 12, q);
  const flap = arm.build(m.cut, true);
  flap.position.set(0.915, dy + 0.251, z + 0.171);
  m.motion.push(
    (s, l, _, f) =>
      (flap.rotation.z = (rapid(f) ? 1.24 : 0.87) + 0.032 * Math.sin(s * 4))
  );
  k.cyl(2.897, dy, z, 0.356, 0.751, sea, 30, 0, 0, q);
  k.cyl(2.897, dy + 0.479, z, 0.087, 0.35, iron, 16);
  k.box(2.897, dy + 0.78, z, 0.623, 0.434, 0.388, sea);
  k.box(2.897, dy + 0.78, z + 0.214, 0.522, 0.34, 0.057, ink);
  k.box(2.897, dy + 0.815, z + 0.247, 0.428, 0.166, 0.02, 0x4de8cf);
  for (let i = 0; i < 3; i++)
    k.cyl(2.77 + 0.125 * i, dy + 0.679, z + 0.249, 0.034, 0.018, frost, 10, q);
  k.cyl(4.014, dy + 0.52, z, 0.053, 0.569, iron, 12);
  m.dial(
    4.014,
    dy + 1.068,
    z,
    0.412,
    (f, l) => 1.12 + l * 0.22 - (leak(f) ? 0.96 : rapid(f) ? 0.52 : 0)
  );
  m.trace(
    [
      [x + 0.81, y + 0.449, 0.666],
      [x + 0.81, dy - 0.218, 0.61],
      [x + 1.105, dy, 0.59],
      [0.13, dy, 0.611],
      [0.85, dy - 0.078, 0.429],
      [1.86, dy, 0.403],
      [2.389, dy, 0.75],
      [3.362, dy, 0.75],
      [3.66, dy, 0.415],
      [4.813, dy, 0.412],
    ],
    11,
    0.058
  );
  return m.finish([
    [-4.002, y, 1.986],
    [x - 0.401, y - 0.522, 1.028],
    [0.986, dy + 0.597, 0.515],
    [4.014, dy + 0.525, 0.5],
  ]);
}

export function zones() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside,
    e = m.outside;
  plinth(k, 4.65);
  const y = 1.486;
  const pressureAngle = (f: string | undefined, high: boolean) => {
    const mode = waterModes.find(v => v === f) ?? "normal";
    const { inlet, outlet } = distribution(mode);
    return ((high ? inlet : outlet) * 4.46) / 550 - 2.23;
  };
  // The globe inlet passes under a seat; a controlled opening feeds the outlet.
  m.bore(-4.867, -1.032, y, 0, 0.406, ocean);
  m.bore(1.032, 4.867, y, 0, 0.406, blue);
  for (const x of [-4.623, -2.574, -1.449, 1.449, 2.574, 4.623])
    m.flange(x, y, 0, 0.406);
  for (const sign of [-1, 1]) {
    stand(k, sign * 2.083, y, 0, 0.406);
    stand(k, sign * 4.138, y, 0, 0.406);
    k.cyl(sign * 3.353, 2.326, 0, 0.063, 0.985, iron);
    k.cyl(sign * 3.353, 2.354, 0, 0.11, 0.189, brass);
    m.dial(sign * 3.353, 3.096, 0, 0.541, f => pressureAngle(f, sign < 0));
  }
  m.shell(0, 1.582, 0, 1.16, 1.725, blue);
  m.shell(0, 2.465, 0, 1.38, 0.135, ocean, 0, 0.654);
  m.shell(0, 2.581, 0, 1.38, 0.078, iron, 0, 0.654);
  m.shell(0, 2.672, 0, 1.38, 0.096, blue, 0, 0.654);
  m.shell(0, 3.034, 0, 0.815, 0.646, ocean);
  k.cyl(0, 3.424, 0, 0.901, 0.129, ink, 36);
  k.cyl(0, 3.577, 0, 0.327, 0.177, blue, 24);
  k.cyl(0, 3.72, 0, 0.105, 0.136, brass, 6);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    (Math.cos(a) > 0.01 ? e : k).cyl(
      1.251 * Math.sin(a),
      2.575,
      1.251 * Math.cos(a),
      0.065,
      0.419,
      zinc,
      6
    );
    (Math.cos(a) > 0.01 ? e : k).cyl(
      1.251 * Math.sin(a),
      2.795,
      1.251 * Math.cos(a),
      0.089,
      0.097,
      iron,
      6
    );
  }
  e.cyl(0, 2.891, 0, 1.257, 0.36, blue, 44, 0, 0, 0, 0.818);
  c.box(-0.696, 1.349, 0, 0.876, 0.518, 0.091, 0x1293c6);
  c.box(0.746, 1.621, 0, 0.78, 0.538, 0.092, cyan);
  c.box(-0.497, 1.052, 0, 1.33, 0.264, 0.108, 0x1293c6);
  c.box(0, 1.297, 0, 0.605, 0.64, 0.106, cyan);
  c.box(-0.702, 1.692, 0, 0.698, 0.129, 0.23, zinc);
  c.box(0.704, 1.167, 0, 0.698, 0.129, 0.23, zinc);
  c.box(0.351, 1.412, 0, 0.121, 0.611, 0.23, zinc);
  c.box(0.693, 1.265, 0, 0.66, 0.073, 0.243, brass);
  c.box(-0.366, 1.711, 0, 0.133, 0.133, 0.247, brass);
  c.box(0.366, 1.711, 0, 0.133, 0.133, 0.247, brass);
  const stem = new Kit();
  stem.cyl(0, 0, 0.153, 0.497, 0.142, ink);
  stem.cyl(0, 0.114, 0.153, 0.359, 0.09, brass);
  stem.cyl(0, 0.342, 0.153, 0.093, 0.531, zinc);
  stem.cyl(0, 0.491, 0.153, 0.736, 0.076, yellow);
  const plug = stem.build(m.cut, true);
  const spring = new Kit(),
    points: Point[] = [];
  for (let i = 0; i <= 64; i++)
    points.push([
      0.352 * Math.cos(i * 0.445),
      (i / 64) * 0.577,
      0.358 * Math.sin(i * 0.445),
    ]);
  spring.pipe(points, 0.032, brass, 85);
  const coil = spring.build(m.cut, true);
  coil.position.set(0, 2.73, 0.142);
  m.motion.push((t, l, cut, f) => {
    plug.position.y = (rapid(f) ? 2.04 : 1.941) + Math.sin(t * 1.4) * 0.024;
    coil.scale.y = 1 - (plug.position.y - 1.941) * 0.73;
  });
  // The pilot senses downstream pressure via a small brass tube.
  k.pipe(
    [
      [1.746, y + 0.309, 0],
      [1.746, 2.077, 0.468],
      [1.746, 2.457, 0.655],
      [1.746, 3.175, 0.655],
    ],
    0.052,
    brass
  );
  k.pipe(
    [
      [0.416, 3.128, 0.565],
      [0.712, 3.06, 0.754],
      [1.055, 3.125, 0.79],
      [1.614, 3.125, 0.696],
    ],
    0.056,
    brass
  );
  k.pipe(
    [
      [-1.843, y + 0.36, 0],
      [-1.843, 2.936, 0],
      [-1.669, 3.151, 0],
      [-0.811, 3.151, 0],
    ],
    0.055,
    brass
  );
  k.cyl(1.746, 3.094, 0.655, 0.189, 0.363, brass);
  k.cyl(1.746, 3.341, 0.655, 0.289, 0.173, ink);
  k.cyl(1.746, 3.527, 0.655, 0.189, 0.234, brass);
  k.cyl(1.746, 3.701, 0.655, 0.071, 0.213, zinc, 6);
  m.trace(
    [
      [-4.835, y, 0.094],
      [-1.454, y, 0.094],
      [-0.644, 1.132, 0.109],
      [0, 1.24, 0.11],
      [0, 1.797, 0.183],
      [0.319, 1.841, 0.184],
      [0.887, 1.819, 0.166],
      [1.289, y, 0.102],
      [4.816, y, 0.09],
    ],
    16,
    0.057
  );
  return m.finish([
    [-3.353, 2.547, 0.17],
    [-0.478, 1.415, 0.227],
    [1.746, 3.28, 0.935],
    [3.353, 2.547, 0.17],
  ]);
}

// Reduced pressure principle assembly. During ordinary forward flow
// both checks are open. The differential relief outlet stays closed.
export function backflow() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside;
  plinth(k, 4.32);
  const y = 3.214;
  for (const [l, r] of [
    [-4.825, -2.529],
    [-1.113, 1.113],
    [2.529, 4.825],
  ])
    m.bore(l, r, y, 0, 0.314, sea);
  for (const x of [-4.637, -3.397, -2.624, -0.986, 0.986, 2.624, 3.397, 4.637])
    m.flange(x, y, 0, 0.314, iron);
  for (const sign of [-1, 1]) {
    const x = sign * 1.822;
    stand(k, sign * 3.061, y, 0, 0.314);
    stand(k, sign * 4.31, y, 0, 0.314);
    m.shell(x, y, 0, 0.799, 1.228, sea);
    m.shell(x, y + 0.695, 0, 0.879, 0.16, ink, 0, 0.77);
    k.cyl(x, y + 0.865, 0, 0.687, 0.195, sea, 36, 0, 0, 0, 0.518);
    c.cyl(x - 0.491, y + 0.676, 0.103, 0.077, 0.254, iron, 12);
    for (let i = 0; i < 10; i++)
      (Math.cos((i * tau) / 10) > 0.01 ? m.outside : k).cyl(
        x + 0.738 * Math.sin((i * tau) / 10),
        y + 0.83,
        0.738 * Math.cos((i * tau) / 10),
        0.064,
        0.108,
        zinc,
        6
      );
    k.cyl(x, y + 1.004, 0, 0.176, 0.099, brass, 6);
    c.box(x, y, 0, 1.565, 0.623, 0.126, cyan);
    c.box(x + 0.109, y - 0.429, 0, 1.187, 0.309, 0.131, cyan);
    c.box(x - 0.191, y - 0.623, 0, 1.183, 0.093, 0.188, sea);
    for (const s of [-1, 1])
      c.box(x - 0.482, y + s * 0.421, 0, 0.143, 0.449, 0.391, brass);
    const poppet = new Kit();
    poppet.cyl(0, 0, 0.149, 0.401, 0.117, ink, 24, 0, 0, q);
    poppet.cyl(0.09, 0, 0.149, 0.339, 0.078, brass, 24, 0, 0, q);
    poppet.cyl(0.421, 0, 0.149, 0.042, 0.753, zinc, 12, 0, 0, q);
    const stem = poppet.build(m.cut, true);
    const helical = new Kit(),
      coilPts: Point[] = [];
    for (let i = 0; i <= 93; i++)
      coilPts.push([
        i / 93,
        0.172 * Math.cos(i * 0.4),
        0.172 * Math.sin(i * 0.4),
      ]);
    helical.pipe(coilPts, 0.032, brass, 106);
    const spring = helical.build(m.cut, true);
    c.box(x + 0.575, y, 0.15, 0.113, 0.451, 0.423, zinc);
    m.motion.push((s, l, b, f) => {
      const d = (f === "demand" ? 0.181 : 0.021) + Math.sin(s * 3.1) * 0.018;
      stem.position.set(x - 0.224 + d, y, 0);
      spring.position.set(x - 0.082 + d, y, 0.163);
      spring.scale.x = 0.621 - d;
    });
    k.cyl(sign * 3.824, y + 0.438, 0, 0.101, 0.492, brass);
    k.box(sign * 3.824, y + 0.701, 0, 0.773, 0.08, 0.157, blue);
    k.cyl(sign * 3.824, y + 0.779, 0, 0.082, 0.096, iron, 6);
  }
  for (const x of [-4.291, -2.982, 0.562, 2.921]) {
    k.cyl(x, y + 0.445, 0, 0.078, 0.411, brass, 12);
    k.cyl(x, y + 0.605, 0, 0.102, 0.295, brass, 12, q);
    k.box(x, y + 0.62, 0.159, 0.109, 0.045, 0.088, iron);
  }
  for (const sign of [-1, 1]) {
    k.rod(
      [sign * 3.074, 0.512, 0.076],
      [sign * 4.317, 1.737, 0.076],
      0.047,
      iron
    );
    k.rod(
      [sign * 4.317, 0.512, 0.076],
      [sign * 3.074, 1.737, 0.076],
      0.047,
      iron
    );
  }
  // Sensing tube connects upstream of the first check to the relief diaphragm.
  k.pipe(
    [
      [-2.87, 2.975, 0.134],
      [-2.817, 2.263, 0.389],
      [-2.63, 2.171, 0.393],
      [-0.699, 2.171, 0.393],
      [-0.351, 2.215, 0.3],
    ],
    0.042,
    brass
  );
  m.shell(0, 2.421, 0, 0.476, 1.096, sea);
  k.cyl(0, 1.841, 0, 0.496, 0.102, ink, 36);
  k.cyl(0, 1.745, 0, 0.231, 0.131, brass);
  c.cyl(0, 2.621, 0, 0.309, 0.092, brass);
  c.cyl(0, 2.267, 0, 0.064, 0.649, zinc);
  c.cyl(0, 1.957, 0, 0.289, 0.099, ink);
  k.cyl(0, 0.352, 0, 0.189, 0.22, iron);
  k.cyl(0, 0.532, 0, 0.188, 0.204, zinc, 32, 0, 0, 0, 0.442);
  k.cyl(0, 0.645, 0, 0.414, 0.024, ink);
  k.ring(0, 0.645, 0, 0.424, 0.038, zinc, q);
  m.trace(
    [
      [-4.764, y, 0.091],
      [-2.775, y, 0.091],
      [-2.207, y - 0.034, 0.119],
      [-2.099, y - 0.424, 0.12],
      [-1.82, y - 0.452, 0.12],
      [-1.21, y - 0.188, 0.12],
      [-0.958, y, 0.094],
      [0.957, y, 0.094],
      [1.463, y - 0.034, 0.119],
      [1.571, y - 0.424, 0.12],
      [1.864, y - 0.452, 0.12],
      [2.422, y - 0.192, 0.12],
      [2.744, y, 0.094],
      [4.764, y, 0.091],
    ],
    16,
    0.055,
    f => (f === "demand" ? 1.7 : 1)
  );
  return m.finish([
    [-1.912, y + 0.501, 0.173],
    [0, 2.811, 0.092],
    [1.843, y + 0.488, 0.173],
    [0, 0.817, 0.109],
  ]);
}
