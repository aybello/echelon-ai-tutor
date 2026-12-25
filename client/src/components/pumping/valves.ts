import { Kit } from "../processLab/kit";
import {
  blue,
  brass,
  cyan,
  frost,
  gate,
  ink,
  iron,
  ocean,
  plinth,
  q,
  red,
  sea,
  stand,
  tau,
  yellow,
  zinc,
  type Point,
} from "../municipality/supplyTools";
import { Machine } from "./machineKit";

// Direction of discharge is left to right. A remote indicator measures
// pump differential head. A single tap downstream of the nonreturn valve
// could still be pressurised on a trip.
export function valves() {
  const m = new Machine(),
    k = m.fixed,
    i = m.inside,
    e = m.outside;
  const y = 1.622,
    r = 0.477;
  plinth(k, 4.025);
  for (const [a, b] of [
    [-5.03, -4.222],
    [-2.71, 1.074],
    [2.659, 5.03],
  ])
    m.bore(a, b, y, 0, r);
  for (const X of [-4.719, -4.275, -2.677, -1.106, 0.444, 1.055, 2.683, 4.845])
    m.flange(X, y, 0, r);
  for (const X of [-4.515, -1.783, 0.721, 3.051, 4.612]) stand(k, X, y, 0, r);
  for (const X of [-5.021, 5.021]) {
    e.cyl(X, y, 0, r * 0.858, 0.032, ink, 48, 0, 0, q);
    e.cyl(X * 1.001, y, 0, r * 0.805, 0.037, 0x067f9c, 48, 0, 0, q);
  }
  // Swing check. The disc pivots with the arm and seats when flow stops.
  const xc = -3.472;
  m.shell(xc, y + 0.057, 0, 0.761, 1.411, blue);
  i.box(xc, y, 0, 1.538, 0.812, 0.034, cyan);
  i.box(xc, y + 0.477, 0, 1.291, 0.42, 0.027, 0x1288ac);
  k.cyl(xc, y + 0.807, 0, 0.827, 0.157, ocean, 36);
  k.cyl(xc, y + 0.944, 0, 0.757, 0.131, blue, 36);
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12;
    k.cyl(
      xc + 0.657 * Math.cos(a),
      y + 1.028,
      0.657 * Math.sin(a),
      0.061,
      0.101,
      zinc,
      6
    );
  }
  k.ring(xc, y + 1.122, 0, 0.107, 0.038, iron);
  // Annular seat leaves the main bore unobstructed.
  for (const sign of [-1, 1])
    i.box(xc - 0.386, y + sign * 0.441, 0.046, 0.087, 0.109, 0.208, brass);

  const discKit = new Kit();
  discKit.cyl(0, -0.566, 0, 0.44, 0.105, brass, 48, 0, 0, q);
  discKit.cyl(0.065, -0.566, 0, 0.382, 0.068, iron, 48, 0, 0, q);
  discKit.box(0.089, -0.284, 0, 0.096, 0.611, 0.156, yellow);
  discKit.cyl(0.089, 0, 0, 0.086, 0.65, ink, 24, q);
  discKit.cyl(0.089, 0, 0.335, 0.066, 0.05, zinc, 6, q);
  const disc = discKit.build(m.cut, true);
  disc.position.set(xc - 0.292, y + 0.566, 0.071);
  m.movements.push(
    s =>
      (disc.rotation.z = s.flow > 0 ? 0.726 + Math.min(0.4, s.flow / 176) : 0)
  );
  // Indicator post and two impulse lines from the pump.
  const gx = -1.904;
  k.box(gx, 0.339, -0.943, 0.497, 0.18, 0.582, iron);
  k.cyl(gx, 1.828, -0.943, 0.087, 2.871, zinc);
  k.box(gx, 2.747, -0.581, 0.132, 0.148, 0.932, ink);
  k.cyl(gx, 2.857, -0.163, 0.126, 0.314, brass, 6);
  k.cyl(gx, 2.966, -0.163, 0.131, 0.14, iron, 6);
  for (const d of [-1, 1]) {
    const a = gx + d * 0.137;
    k.pipe(
      [
        [a, 2.802, -0.165],
        [a, 2.64, -0.281],
        [a, 2.555, -0.73],
        [a, 2.253, -0.928],
        [a, 0.662, -0.954],
        [a - 0.195, 0.445, -1.08],
        [a - 0.59, 0.381, -1.14 + d * 0.077],
        [-4.996, 0.381, -1.14 + d * 0.077],
      ],
      0.031,
      d < 0 ? brass : zinc,
      58
    );
  }
  m.dial(
    gx,
    3.493,
    -0.122,
    0.625,
    (_, head) => -2.168 + 4.336 * Math.min(head / 110, 1)
  );
  for (let j = -2; j <= 2; j++) {
    const a = j * 1.045;
    k.cyl(
      gx + Math.sin(a) * 0.306,
      3.493 + Math.cos(a) * 0.306,
      -0.008,
      0.023,
      0.012,
      ink,
      8,
      q
    );
  }
  // Lined meter body with opposing electrodes and excitation coils.
  const meter = -0.332;
  m.shell(meter, y, 0, 0.643, 1.248, sea, q, 0.153);
  for (const d of [-1, 1]) {
    for (let j = 0; j < 14; j++)
      i.box(
        meter + (j - 6.5) * 0.062,
        y + d * 0.572,
        0,
        0.047,
        0.163,
        0.134,
        j % 3 === 0 ? brass : 0xd77628
      );
    // The two electrodes lie on the same cross-section, perpendicular to
    // flow and to the magnetic field. The front pickup stays in section.
    i.cyl(meter, y, d * 0.46, 0.086, 0.156, iron, 24, q);
    i.cyl(meter, y, d * 0.56, 0.056, 0.048, zinc, 24, q);
  }
  k.cyl(meter, y + 0.847, 0, 0.182, 0.531, ink);
  k.cyl(meter, y + 0.916, 0, 0.213, 0.087, zinc);
  k.box(meter, y + 1.41, 0, 1.138, 0.825, 0.597, sea);
  k.box(meter, y + 1.41, 0.338, 1.032, 0.716, 0.139, ink);
  k.box(meter, y + 1.521, 0.418, 0.849, 0.354, 0.033, 0x05475b);
  m.digits(meter - 0.075, y + 1.523, 0.445, 0.249, s => s.flow);
  // Permanent L/s marking (instrument uses SI regardless of the lesson units).
  k.box(meter + 0.257, y + 1.537, 0.455, 0.012, 0.084, 0.014, frost);
  k.box(meter + 0.277, y + 1.502, 0.455, 0.046, 0.014, 0.014, frost);
  k.box(
    meter + 0.313,
    y + 1.538,
    0.455,
    0.009,
    0.108,
    0.014,
    frost,
    0,
    0,
    -0.331
  );
  for (const a of [-1, 0, 1])
    k.box(
      meter + 0.364,
      y + 1.539 + a * 0.036,
      0.455,
      0.048,
      0.012,
      0.014,
      frost
    );
  for (const a of [-1, 1])
    k.box(
      meter + 0.364 - a * 0.018,
      y + 1.539 + a * 0.018,
      0.455,
      0.011,
      0.042,
      0.014,
      frost
    );
  for (let j = -1; j <= 1; j++)
    k.cyl(
      meter + 0.221 * j,
      y + 1.232,
      0.44,
      0.071,
      0.046,
      j === 0 ? yellow : zinc,
      10,
      q
    );
  k.pipe(
    [
      [meter, 2.951, -0.24],
      [meter, 2.789, -0.85],
      [meter, 0.792, -1.054],
      [meter + 0.163, 0.453, -1.092],
      [1.797, 0.453, -1.092],
      [1.934, 0.638, -1.092],
      [1.934, 3.041, -1.073],
      [1.934, 3.43, -0.419],
    ],
    0.035,
    ink,
    52
  );
  // Globe control valve. The upstream passage rises beneath the movable plug.
  const v = 1.871;
  m.shell(v, y + 0.077, 0, 0.823, 1.526, ocean);
  const conduit: Point[] = [
    [v - 0.809, y, 0],
    [v - 0.531, y - 0.225, 0],
    [v - 0.146, y - 0.211, 0],
    [v, y - 0.149, 0],
    [v, y + 0.159, 0],
    [v + 0.151, y + 0.249, 0],
    [v + 0.539, y + 0.225, 0],
    [v + 0.811, y, 0],
  ];
  i.pipe(conduit, 0.269, cyan, 50);
  for (const d of [-1, 1]) {
    i.box(v + d * 0.436, y, 0, 0.529, 0.077, 0.604, zinc);
    i.box(v + d * 0.671, y - d * 0.216, 0.043, 0.066, 0.42, 0.462, iron);
    i.box(v + d * 0.198, y, 0.098, 0.113, 0.124, 0.572, brass);
    k.cyl(v + d * 0.438, 2.97, 0, 0.068, 0.882, zinc, 20);
    k.cyl(v + d * 0.438, 2.626, 0, 0.105, 0.124, iron, 6);
  }
  k.cyl(v, 2.543, 0, 0.794, 0.126, blue, 48);
  k.cyl(v, 2.604, 0, 0.323, 0.231, iron, 32);
  k.cyl(v, 2.766, 0, 0.181, 0.125, brass, 24);
  k.cyl(v, 3.406, 0, 0.214, 0.181, ink);
  k.cyl(v, 3.616, 0, 0.742, 0.337, sea, 40, 0, 0, 0, 0.827);
  k.cyl(v, 3.761, 0, 0.868, 0.098, ink, 40);
  k.cyl(v, 3.833, 0, 0.853, 0.098, sea, 40);
  k.cyl(v, 3.985, 0, 0.821, 0.219, sea, 40, 0, 0, 0, 0.532);
  k.cyl(v, 4.154, 0, 0.119, 0.141, zinc, 6);
  for (let n = 0; n < 12; n++) {
    const a = (tau * n) / 12;
    k.cyl(
      v + 0.786 * Math.cos(a),
      3.869,
      0.786 * Math.sin(a),
      0.044,
      0.126,
      zinc,
      6
    );
  }
  const plugKit = new Kit();
  plugKit.cyl(0, 0.738, 0, 0.076, 1.577, zinc);
  plugKit.cyl(0, 0, 0, 0.153, 0.192, brass, 32, 0, 0, 0, 0.285);
  plugKit.cyl(0, 0.098, 0, 0.288, 0.076, yellow);
  plugKit.box(0, 1.145, 0, 0.774, 0.066, 0.169, red);
  const plug = plugKit.build(m.root, true);
  m.movements.push(s =>
    plug.position.set(v, y + (s.fault === "throttle" ? 0.163 : 0.362), 0.124)
  );
  // Downstream isolation gate remains fully withdrawn throughout all trials.
  gate(m, 3.91, y, 0, r, 3.49);
  // Dashes follow the centreline of the moving stream and disappear at zero flow.
  m.current(
    [
      [-4.953, y, 0.07],
      [-4.215, y, 0.076],
      [-3.891, y - 0.143, 0.117],
      [-3.421, y - 0.237, 0.116],
      [-2.9, y - 0.087, 0.116],
      [-2.483, y, 0.08],
      [0.822, y, 0.08],
      ...conduit.map(([x, b]): Point => [x, b, 0.298]),
      [3.061, y, 0.078],
      [4.893, y, 0.083],
    ],
    20,
    0.052
  );
  return m.assemble([
    [xc - 0.069, y + 0.317, 0.462],
    [gx - 0.213, 3.812, -0.056],
    [meter, y - 0.426, 0.42],
    [v + 0.097, 2.816, 0.435],
    [3.914, 3.493, 0.063],
  ]);
}
