import { Kit } from "../processLab/kit";
import {
  blue,
  brass,
  frost,
  ink,
  iron,
  ocean,
  plinth,
  q,
  red,
  sea,
  tau,
  yellow,
  zinc,
  type Point,
} from "../municipality/supplyTools";
import { Machine, cradle } from "./machineKit";

const copper = 0xd86328;
export function drive() {
  const m = new Machine(),
    k = m.fixed,
    i = m.inside,
    e = m.outside;
  plinth(k, 4.64);
  // Floor-standing drive cabinet, heat sink, HMI and status lamps.
  const vx = -3.755;
  k.box(vx, 0.406, -0.35, 1.992, 0.313, 1.696, ink);
  k.box(vx, 2.218, -0.35, 1.862, 3.314, 1.551, zinc);
  k.box(vx, 2.206, 0.461, 1.811, 3.249, 0.115, ink);
  k.box(vx, 2.206, 0.538, 1.741, 3.181, 0.096, 0xdce7ec);
  k.box(vx, 2.941, 0.648, 1.143, 1.222, 0.184, ocean);
  k.box(vx, 3.108, 0.744, 0.946, 0.457, 0.024, ink);
  k.rod([vx + 0.25, 3.022, 0.766], [vx + 0.373, 3.184, 0.766], 0.012, frost);
  k.ring(vx + 0.264, 3.157, 0.766, 0.021, 0.009, frost);
  k.ring(vx + 0.364, 3.056, 0.766, 0.021, 0.009, frost);
  m.digits(vx - 0.063, 3.1, 0.765, 0.283, s =>
    s.fault === "trip" ? 0 : s.speed
  );
  for (let j = -1; j <= 1; j++) {
    k.box(
      vx + j * 0.32,
      2.69,
      0.745,
      0.244,
      0.167,
      0.063,
      j === 0 ? sea : frost
    );
    k.box(vx + j * 0.32, 2.492, 0.745, 0.244, 0.117, 0.063, iron);
    k.cyl(vx + j * 0.417, 2.046, 0.645, 0.135, 0.136, ink, 28, q);
    k.cyl(
      vx + j * 0.417,
      2.046,
      0.735,
      0.095,
      0.047,
      j < 0 ? sea : j > 0 ? red : iron,
      24,
      q
    );
  }
  m.status(vx - 0.416, 2.046, 0.764);
  k.box(vx + 0.735, 1.626, 0.662, 0.09, 0.38, 0.146, iron);
  k.cyl(vx, 1.675, 0.622, 0.155, 0.099, yellow, 24, q);
  k.cyl(vx, 1.675, 0.725, 0.113, 0.118, red, 24, q);
  for (let a = 0; a < 8; a++) {
    k.box(vx, 0.84 + a * 0.071, 0.596, 1.178, 0.043, 0.031, iron);
    k.box(vx + 0.928, 2.79 + a * 0.101, -0.381, 0.058, 0.053, 1.153, ink);
  }
  for (let s = 0; s < 2; s++) {
    const z = -0.615 + s * 0.254;
    k.pipe(
      [
        [vx + 0.842, 1.096, z],
        [-2.274, 0.999, z],
        [-2.155, 0.591, z],
        [-1.883, 0.39, z],
        [-1.727, 0.417, -1.274 + s * 0.243],
        [-1.214, 0.41, -1.694 + s * 0.21],
        [0.333, 0.443, -1.694 + s * 0.21],
        [0.483, 0.918, -1.694 + s * 0.21],
        [0.483, 2.204, -1.694 + s * 0.21],
        [0.483, 2.452, -1.124 + s * 0.211],
      ],
      0.069,
      ink,
      64
    );
  }
  // IEC induction motor. End bell cut faces expose both ball races.
  const y = 2.042;
  k.box(0.7, 0.419, 0, 7.549, 0.329, 3.187, iron);
  k.box(0.7, 0.59, 0, 7.512, 0.032, 3.143, zinc);
  for (const X of [-0.725, 1.758]) {
    for (const side of [-1, 1]) {
      const Z = side * 0.858;
      k.box(X, 0.755, Z, 0.622, 0.313, 0.581, ocean);
      k.box(X, 0.977, Z * 0.793, 0.48, 0.583, 0.466, blue);
      for (const dx of [-0.184, 0.184])
        k.cyl(X + dx, 0.944, Z * 1.211, 0.075, 0.087, zinc, 6);
    }
  }
  const x = 0.484;
  m.shell(x, y, 0, 1.225, 3.768, blue, q, 0.177);
  m.shell(x, y, 0, 1.035, 2.697, iron, q, 0.178);
  for (const X of [-1.423, 2.392]) {
    m.shell(X, y, 0, 1.267, 0.177, ocean, q, 0.847);
    m.shell(X, y, 0, 0.546, 0.416, iron, q, 0.061);
    for (let n = 0; n < 10; n++) {
      const a = (n * tau) / 10,
        Y = y + Math.cos(a),
        z = Math.sin(a);
      const f = z > 0.01 ? e : k;
      f.cyl(X, Y, z, 0.068, 0.271, zinc, 6, 0, 0, q);
      i.ball(
        X,
        y + 0.325 * Math.cos(a),
        0.325 * Math.sin(a),
        0.087,
        0.087,
        0.087,
        zinc
      );
    }
    m.shell(X, y, 0, 0.486, 0.346, brass, q, 0.079);
    m.shell(X, y, 0, 0.243, 0.371, brass, q, 0.064);
  }
  // Cooling ribs extend only on the retained rear half in section.
  for (let n = 0; n < 42; n++) {
    const a = ((n + 0.5) * tau) / 42;
    const f = Math.sin(a) > 0 ? e : k;
    f.box(
      x,
      y + 1.275 * Math.cos(a),
      1.275 * Math.sin(a),
      3.396,
      0.172,
      0.046,
      blue,
      a
    );
  }
  for (const X of [-1.19, 2.16]) m.shell(X, y, 0, 1.321, 0.087, blue, q, 0.109);
  k.cyl(-1.936, y, 0, 1.132, 0.779, ocean, 48, 0, 0, q);
  for (let j = 0; j < 38; j++) {
    const a = (tau * j) / 38;
    k.box(
      -1.986,
      y + 1.139 * Math.cos(a),
      1.139 * Math.sin(a),
      0.456,
      0.023,
      0.088,
      ink,
      a
    );
  }
  k.cyl(-2.344, y, 0, 1.024, 0.081, blue, 48, 0, 0, q);
  for (let j = 0; j < 9; j++)
    k.ring(-2.393, y, 0, 0.15 + 0.097 * j, 0.026, ink, 0, q);
  k.box(0.528, 2.616, -1.154, 0.992, 0.767, 0.818, blue);
  k.box(0.528, 3.035, -1.154, 1.064, 0.086, 0.898, ocean);
  // Recessed laminated stator and copper end turns run parallel to the shaft.
  for (let n = 0; n < 15; n++) {
    const a = Math.PI + ((n + 0.5) * Math.PI) / 15;
    i.box(
      x,
      y + 0.86 * Math.cos(a),
      0.86 * Math.sin(a),
      2.763,
      0.213,
      0.139,
      ink,
      a
    );
    for (const d of [-1, 1]) {
      const coords: Point[] = [];
      for (let j = 0; j <= 12; j++) {
        const b = a + (j / 12) * 0.495;
        coords.push([
          x + d * (1.3 + 0.349 * Math.sin((j * Math.PI) / 12)),
          y + 0.907 * Math.cos(b),
          0.907 * Math.sin(b),
        ]);
      }
      i.pipe(coords, 0.081, n % 2 === 0 ? brass : copper, 16);
    }
  }
  for (const side of [-1, 1]) {
    for (let lane = 0; lane < 3; lane++) {
      const Y = y + side * (0.863 + lane * 0.075);
      i.pipe(
        [
          [-1.121, Y, -0.252],
          [-1.008, Y, 0.093],
          [-0.54, Y, 0.134],
          [1.527, Y, 0.134],
          [1.989, Y, 0.093],
          [2.06, Y, -0.258],
        ],
        0.038,
        lane === 0 ? brass : copper,
        26
      );
    }
    for (let j = 0; j < 5; j++)
      i.box(
        x + (j - 2) * 0.513,
        y + side * 0.945,
        0.145,
        0.051,
        0.237,
        0.081,
        0xffdfa3
      );
  }
  const rotor = new Kit();
  rotor.cyl(0.867, 0, 0, 0.179, 6.265, zinc, 40, 0, 0, q);
  rotor.cyl(x, 0, 0, 0.709, 2.48, iron, 48, 0, 0, q);
  for (let j = 0; j < 25; j++) {
    const a = (tau * j) / 25;
    rotor.rod(
      [x - 1.243, 0.709 * Math.cos(a), 0.709 * Math.sin(a)],
      [x + 1.243, 0.709 * Math.cos(a + 0.185), 0.709 * Math.sin(a + 0.185)],
      0.039,
      j % 5 === 0 ? brass : zinc,
      8
    );
  }
  for (const d of [-1, 1])
    rotor.cyl(x + d * 1.255, 0, 0, 0.759, 0.137, copper, 48, 0, 0, q);
  // Coupling halves, elastomer, and shaft under the removable guard.
  cradle(k, 3.715, 0.749, 0, 1.524, 1.51);
  k.box(3.715, 1.201, 0, 1.666, 0.43, 1.355, iron);
  e.cyl(3.669, y, 0, 0.794, 1.784, yellow, 48, 0, 0, q);
  for (let j = 0; j < 13; j++) {
    e.ring(2.982 + j * 0.113, y, 0, 0.789, 0.021, brass, 0, q);
  }
  e.box(3.669, y - 0.425, 0, 1.786, 0.842, 1.59, yellow);
  e.box(3.669, y - 0.827, 0, 1.879, 0.093, 1.679, brass);
  for (const x0 of [3.258, 4.078]) {
    rotor.cyl(x0, 0, 0, 0.333, 0.444, iron, 32, 0, 0, q);
    rotor.cyl(
      x0 < 3.65 ? 3.466 : 3.876,
      0,
      0,
      0.545,
      0.184,
      brass,
      48,
      0,
      0,
      q
    );
  }
  rotor.cyl(3.669, 0, 0, 0.482, 0.258, ink, 48, 0, 0, q);
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8;
    rotor.cyl(
      3.669,
      0.425 * Math.cos(a),
      0.425 * Math.sin(a),
      0.061,
      0.709,
      zinc,
      6,
      0,
      0,
      q
    );
    rotor.box(
      3.669,
      0.476 * Math.cos(a),
      0.476 * Math.sin(a),
      0.203,
      0.073,
      0.114,
      yellow,
      a
    );
  }
  rotor.cyl(4.411, 0, 0, 0.227, 0.784, zinc, 36, 0, 0, q);
  k.cyl(4.578, y, 0, 0.433, 0.212, ocean, 40, 0, 0, q);
  k.box(4.578, 1.38, 0, 0.212, 1.014, 0.567, ocean);
  const shaft = rotor.build(m.root, true);
  shaft.position.set(0, y, 0);
  m.movements.push(() => (shaft.rotation.x = 2.796 * m.rotorTime));
  return m.assemble([
    [vx, 2.454, 0.738],
    [-0.711, y + 1.01, 0.421],
    [0.612, y - 0.063, 0.642],
    [2.389, y - 0.25, 0.393],
    [3.815, y + 0.254, 0.397],
  ]);
}
