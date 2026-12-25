import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  brass,
  blue,
  cabinet,
  frost,
  gravel,
  ink,
  iron,
  ocean,
  q,
  tau,
  yellow,
  zinc,
  type Point,
} from "../municipality/supplyTools";

export const bright = 0x1473d4;
const teal = 0x059fbd;
const white = 0xfaffff;
const water = 0x14b7c4;

// Bolt circles are aligned with the matching pipe axis (x, y, or z).
export function flange(k: Kit, p: Point, axis: 0 | 1 | 2, r = 0.15) {
  const [x, y, z] = p;
  const rx = axis === 2 ? q : 0,
    rz = axis === 0 ? q : 0;
  k.cyl(x, y, z, r * 1.43, 0.13, ocean, 24, rx, 0, rz);
  k.cyl(x, y, z, r * 1.45, 0.024, zinc, 24, rx, 0, rz);
  for (let i = 0; i < 8; i++) {
    const at: Point = [...p];
    at[(axis + 1) % 3] += Math.cos((i * tau) / 8) * r * 1.19;
    at[(axis + 2) % 3] += Math.sin((i * tau) / 8) * r * 1.19;
    k.cyl(...at, 0.023, 0.188, frost, 6, rx, 0, rz);
  }
}

export function support(k: Kit, x: number, y: number, z: number) {
  k.box(x, 0.32, z, 0.48, 0.12, 0.54, iron);
  k.box(x, (y + 0.21) / 2, z, 0.15, y - 0.51, 0.21, iron);
  k.box(x, y - 0.17, z, 0.22, 0.08, 0.48, ocean);
  k.ring(x, y, z, 0.18, 0.019, zinc, 0, q, 0, 22);
  for (const side of [-1, 1])
    k.cyl(x, 0.4, z + 0.18 * side, 0.042, 0.05, zinc, 6);
}

function rail(k: Kit, a: Point, b: Point, n: number) {
  for (const rise of [0.31, 0.61])
    k.rod([a[0], a[1] + rise, a[2]], [b[0], b[1] + rise, b[2]], 0.024, yellow);
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      z = a[2] + ((b[2] - a[2]) * i) / n;
    k.cyl(x, a[1] + 0.31, z, 0.027, 0.65, yellow, 10);
    k.cyl(x, a[1] + 0.041, z, 0.047, 0.086, iron, 10);
  }
}

export function foundation(k: Kit) {
  k.box(0, 0.095, 0, 10.48, 0.19, 5.76, ink);
  k.box(0, 0.23, 0, 10.42, 0.12, 5.7, gravel);
  for (let i = -3; i <= 3; i++)
    k.box(i * 1.38, 0.291, 0, 0.016, 0.003, 5.65, zinc);
  for (const z of [-1.335, 1.335])
    k.box(0, 0.291, z, 10.38, 0.003, 0.015, zinc);
  // Two inset floor drains and hazard markings on the front edge.
  for (const x of [-1.36, 1.12]) {
    k.box(x, 0.296, 2.53, 2.09, 0.018, 0.19, iron);
    for (let i = -13; i <= 13; i++)
      k.box(x + i * 0.076, 0.313, 2.53, 0.031, 0.02, 0.18, zinc);
  }
  for (const side of [-1, 1]) {
    const x = side * 3.58;
    k.box(x, 0.102, 2.877, 1.69, 0.126, 0.016, yellow);
    for (let i = -4; i <= 4; i++)
      k.box(x + i * 0.183, 0.102, 2.891, 0.085, 0.143, 0.015, ink, 0, 0, -0.48);
  }
  // The two drives share the cabinet. Surface conduits turn at the wall.
  cabinet(k, -3.59, -2.16, 0.29);
  k.box(-4.594, 1.441, -2.166, 0.57, 2.32, 0.55, zinc);
  k.box(-4.594, 1.43, -1.875, 0.49, 2.19, 0.046, frost);
  for (let i = 0; i < 8; i++)
    k.box(-4.594, 2.431 - i * 0.066, -1.843, 0.34, 0.023, 0.022, iron);
  k.cyl(-4.595, 1.394, -1.82, 0.163, 0.091, yellow, 24, q);
  k.cyl(-4.595, 1.394, -1.743, 0.106, 0.089, 0xd94332, 24, q);
  for (const x of [-1.36, 1.12]) {
    k.pipe(
      [
        [-3.36, 0.486, -2.35],
        [-3.06, 0.435, -2.427],
        [-2.75, 0.381, -2.457],
        [x + 0.2, 0.39, -2.457],
        [x + 0.5, 0.416, -2.35],
        [x + 0.61, 0.689, -2.03],
        [x + 0.61, 1.17, -1.62],
      ],
      0.045,
      ink
    );
  }
  // Removable trench cover beside the delivery riser.
  k.box(3.82, 0.301, 1.549, 1.544, 0.031, 0.906, iron);
  k.box(3.82, 0.32, 1.549, 1.486, 0.028, 0.84, zinc);
  for (let i = -6; i <= 6; i++) {
    k.box(3.82 + i * 0.103, 0.341, 1.549, 0.049, 0.017, 0.695, ink);
  }
  for (const edge of [-1, 1])
    k.box(3.82, 0.353, 1.549 + edge * 0.177, 1.423, 0.015, 0.039, iron);
  rail(k, [-2.72, 0.29, -2.704], [2.57, 0.29, -2.704], 5);
  rail(k, [5.041, 0.29, 0.55], [5.041, 0.29, 2.645], 2);
  rail(k, [3.055, 0.29, 2.645], [5.041, 0.29, 2.645], 2);
}

export function forebay(k: Kit, shell: Kit, inside: Kit, root: T.Group) {
  const x = -4.048,
    z = 0.98;
  k.box(x, 0.433, z, 2.044, 0.284, 3.438, zinc);
  k.box(x, 1.278, -0.636, 2.05, 1.83, 0.235, gravel);
  for (const s of [-1, 1]) {
    k.box(x + s * 0.921, 1.289, z, 0.205, 1.838, 3.476, gravel);
    k.box(x + s * 0.919, 2.184, z, 0.242, 0.092, 3.515, frost);
  }
  k.box(x, 2.184, -0.639, 2.083, 0.09, 0.239, frost);
  rail(k, [-4.982, 2.224, -0.6], [-4.982, 2.224, 2.624], 3);
  rail(k, [-4.982, 2.224, -0.639], [-3.12, 2.224, -0.639], 2);
  shell.box(x, 1.355, 2.601, 1.657, 1.706, 0.214, gravel);
  shell.box(x, 2.187, 2.607, 2.086, 0.092, 0.228, frost);
  shell.box(x, 1.146, z, 1.666, 1.23, 3.11, water);
  inside.box(x, 1.146, z, 1.658, 1.23, 3.337, 0x55d7e3);
  inside.box(x, 1.584, 2.662, 1.632, 0.377, 0.012, 0x2fc2d4);
  inside.box(x, 1.056, 2.662, 1.632, 0.688, 0.012, teal);
  inside.box(x, 0.654, 2.662, 1.632, 0.148, 0.012, 0x0982a3);
  // The front wall is sectioned to show the submerged bellmouth and screen.
  inside.cyl(-3.72, 0.927, 2.565, 0.165, 1.144, ocean, 20, 0, 0, q);
  inside.cyl(-4.21, 0.927, 2.565, 0.332, 0.343, ink, 28, 0, 0, -q, 0.16);
  for (let i = 0; i < 6; i++)
    inside.cyl(
      -4.386 - i * 0.064,
      0.927,
      2.565,
      0.309,
      0.027,
      zinc,
      20,
      0,
      0,
      q
    );
  inside.cyl(-4.526, 0.927, 2.565, 0.27, 0.363, ink, 28, 0, 0, q);
  for (const dy of [-0.19, 0, 0.19])
    inside.box(-4.543, 0.927 + dy, 2.85, 0.368, 0.033, 0.039, iron);
  // Reflecting ripples stay contained within the channel.
  const highlights = new Kit();
  for (let i = 0; i < 21; i++) {
    const a = x + 0.432 * Math.sin(i * 2.1);
    highlights.box(
      a,
      0,
      1.024 + (i - 10) * 0.124,
      0.13 + (i % 3) * 0.103,
      0.007,
      0.026,
      i % 3 ? 0x78e5ea : white
    );
  }
  const glints = highlights.build(root, true);
  glints.position.y = 1.78;
  return glints;
}

// A second, elevated water surface makes the difference in static head visible.
// Elevations are schematic. The hydraulic calculations use the selected head.
export function deliveryTank(k: Kit, shell: Kit, inside: Kit, root: T.Group) {
  const x = 4.036,
    z = -0.898;
  k.cyl(x, 0.399, z, 1.112, 0.212, gravel, 40);
  k.cyl(x, 0.527, z, 1.062, 0.069, iron, 40);
  for (let i = 0; i < 4; i++) {
    const a = (tau * (i + 0.5)) / 4;
    const dx = 0.758 * Math.sin(a),
      dz = 0.758 * Math.cos(a);
    k.cyl(x + dx, 1.31, z + dz, 0.093, 1.514, iron, 16);
    k.cyl(x + dx, 0.618, z + dz, 0.131, 0.134, ocean, 14);
    k.rod([x + dx, 0.714, z + dz], [x + dz, 1.871, z - dx], 0.054, zinc);
    k.rod([x + dx, 1.871, z + dz], [x + dz, 0.714, z - dx], 0.054, zinc);
  }
  k.cyl(x, 1.957, z, 1.075, 0.192, ink, 48);
  k.cyl(x, 2.142, z, 0.827, 0.245, zinc, 48, 0, 0, 0, 1.017);
  k.cyl(x, 3.61, z, 1.073, 0.162, bright, 48);
  k.cyl(x, 3.816, z, 1.066, 0.274, frost, 48, 0, 0, 0, 0.293);
  k.cyl(x, 4.026, z, 0.194, 0.173, iron, 24);
  k.cyl(x, 4.137, z, 0.276, 0.074, blue, 24);
  for (const h of [2.328, 3.524]) k.ring(x, h, z, 1.027, 0.05, ocean, q);
  // Keep the rear of the drum and a water-filled half-section visible.
  const back = new T.CylinderGeometry(
    1.023,
    1.023,
    1.245,
    40,
    1,
    true,
    q,
    Math.PI
  );
  // Turn the near face inward so the hollow upper part stays visible.
  inside.add(back.clone().translate(x, 2.932, z), gravel);
  back.scale(-1, 1, 1);
  const normals = back.attributes.normal;
  for (let i = 0; i < normals.count; i++)
    normals.setXYZ(i, -normals.getX(i), 0, -normals.getZ(i));
  inside.add(back.translate(x, 2.932, z), gravel);
  inside.add(
    new T.CylinderGeometry(
      0.991,
      0.991,
      0.808,
      28,
      1,
      false,
      q,
      Math.PI
    ).translate(x, 2.726, z),
    water
  );
  inside.box(x, 2.726, z, 1.984, 0.808, 0.018, teal);
  inside.box(x, 3.079, z, 1.984, 0.093, 0.022, 0x46d6e5);
  inside.box(x, 2.481, z, 1.984, 0.285, 0.021, 0x047da8);
  inside.cyl(x, 2.502, z, 0.147, 0.48, blue, 20);
  inside.cyl(x, 2.721, z, 0.183, 0.069, ocean, 20);
  k.box(x - 0.986, 2.911, z, 0.069, 1.214, 0.09, zinc);
  k.box(x + 0.986, 2.911, z, 0.069, 1.214, 0.09, zinc);
  shell.cyl(x, 2.932, z, 1.028, 1.242, gravel, 52);
  shell.cyl(x, 2.868, z, 1.033, 0.308, blue, 52);
  shell.ring(x, 2.565, z, 1.032, 0.028, zinc, q);
  const waves = new Kit();
  for (const r of [0.29, 0.46, 0.716])
    waves.add(
      new T.TorusGeometry(r, 0.011, 6, 20, Math.PI).rotateX(-q),
      0xa1faff
    );
  const motion = waves.build(root, true);
  motion.position.set(x, 3.14, z);
  // Ladder and fall-arrest rail.
  for (const s of [-1, 1]) {
    k.cyl(x + 0.435 + s * 0.181, 2.024, z + 1.089, 0.026, 3.156, yellow, 10);
    for (const h of [1.964, 3.554])
      k.rod(
        [x + 0.435 + s * 0.181, h, z + 0.731],
        [x + 0.435 + s * 0.181, h, z + 1.089],
        0.022,
        zinc
      );
  }
  for (let i = 0; i < 14; i++)
    k.box(x + 0.435, 0.538 + i * 0.224, z + 1.089, 0.394, 0.05, 0.043, iron);
  return motion;
}

export function motorPump(k: Kit, shell: Kit, rotors: T.Group, x: number) {
  const y = 1.251;
  k.box(x, 0.438, -0.689, 1.895, 0.297, 3.271, zinc);
  k.box(x, 0.606, -0.68, 1.786, 0.103, 3.129, ink);
  k.box(x, 0.775, 0.206, 1.193, 0.341, 0.726, iron);
  for (const s of [-1, 1]) {
    k.box(x + 0.392 * s, 0.726, -1.335, 0.248, 0.148, 1.204, iron);
    for (const f of [-0.936, -1.838, 0.71]) {
      k.cyl(x + 0.736 * s, 0.676, f, 0.064, 0.048, zinc, 6);
    }
  }
  // Ribbed industrial motor, fan cover, terminal enclosure and shaft coupling.
  k.cyl(x, y, -1.416, 0.517, 1.331, blue, 36, q);
  for (let j = 0; j < 20; j++) {
    const a = (tau * j) / 20;
    k.box(
      x + 0.533 * Math.cos(a),
      y + 0.533 * Math.sin(a),
      -1.384,
      0.091,
      0.052,
      1.154,
      bright,
      0,
      0,
      a
    );
  }
  for (const s of [-1, 1])
    k.cyl(x, y, -1.415 + s * 0.61, 0.579, 0.116, ocean, 36, q);
  k.cyl(x, y, -2.123, 0.457, 0.244, bright, 32, q);
  for (let j = -3; j <= 3; j++)
    k.box(x, y + j * 0.076, -2.257, 0.534, 0.035, 0.041, ink);
  k.box(x + 0.529, y, -1.446, 0.27, 0.418, 0.481, ocean);
  k.box(x + 0.673, y, -1.446, 0.04, 0.381, 0.441, zinc);
  k.box(x + 0.678, y, -1.447, 0.061, 0.15, 0.204, brass);
  k.cyl(x, y, -0.491, 0.11, 0.469, zinc, 20, q);
  k.cyl(x, y, -0.472, 0.183, 0.314, ink, 20, q);
  shell.cyl(x, y, -0.48, 0.292, 0.381, yellow, 20, q);
  const shaft = new Kit();
  for (let j = 0; j < 4; j++) {
    const a = (tau * j) / 4;
    shaft.box(
      0.186 * Math.cos(a),
      0.186 * Math.sin(a),
      -0.951,
      0.041,
      0.073,
      0.231,
      yellow,
      0,
      0,
      a
    );
  }
  k.cyl(x, y, 0.014, 0.65, 0.545, bright, 48, q);
  k.cyl(x, y, 0.278, 0.697, 0.209, blue, 48, q);
  k.cyl(x, y, 0.389, 0.639, 0.07, ink, 48, q);
  k.ring(x, y, 0.463, 0.653, 0.089, ocean);
  k.ring(x, y, 0.515, 0.578, 0.031, zinc);
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14;
    k.cyl(
      x + 0.66 * Math.cos(a),
      y + 0.66 * Math.sin(a),
      0.555,
      0.037,
      0.065,
      frost,
      6,
      q
    );
  }
  shell.cyl(x, y, 0.482, 0.562, 0.112, bright, 48, q);
  shell.cyl(x, y, 0.616, 0.407, 0.217, blue, 32, q, 0, 0, 0.258);
  shell.cyl(x, y, 0.745, 0.243, 0.061, ocean, 32, q);
  shaft.cyl(0, 0, 0, 0.507, 0.054, brass, 40, q);
  for (let j = 0; j < 7; j++) {
    const points: Point[] = [];
    for (let i = 0; i <= 9; i++) {
      const a = (tau * j) / 7 - (0.643 * i) / 9,
        r = 0.122 + (0.358 * i) / 9;
      points.push([Math.cos(a) * r, Math.sin(a) * r, 0.086]);
    }
    shaft.pipe(points, 0.033, yellow, 10);
  }
  shaft.cyl(0, 0, 0.061, 0.124, 0.095, ocean, 20, q);
  shaft.cyl(0, 0, 0.124, 0.066, 0.077, frost, 6, q);
  const rotor = shaft.build(rotors, true);
  rotor.position.set(x, y, 0.468);
  return rotor;
}
