import * as THREE from "three";
import { Kit } from "./kit";

type Unit = "screens" | "intake" | "uv" | "digester" | "filters" | "contact";
type Water = (
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  hex: number
) => void;
type Motion = (seconds: number) => void;
const concrete = 0xd1d6d4,
  cap = 0xf3f2eb,
  joint = 0x889da3,
  navy = 0x203f58,
  steel = 0x587889,
  zinc = 0xaac2ca,
  blue = 0x1e79a9,
  bright = 0x55b7da,
  yellow = 0xffbc13,
  foam = 0xbefff8;
const half = Math.PI / 2;

export function buildUnit(
  parent: THREE.Group,
  type: Unit,
  water: Water
): Motion {
  const k = new Kit();
  const motions: Motion[] = [];
  function guard(x: number, z: number, X: number, Z: number, h = 1.29) {
    const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.58);
    for (let i = 0; i <= n; i++) {
      const a = x + ((X - x) * i) / n,
        b = z + ((Z - z) * i) / n;
      k.box(a, h + 0.012, b, 0.065, 0.035, 0.065, steel);
      k.cyl(a, h + 0.174, b, 0.016, 0.35, yellow, 8);
    }
    for (const y of [h + 0.17, h + 0.34])
      k.rod([x, y, z], [X, y, Z], 0.016, yellow, 8);
  }
  function ladder(x: number, z: number, h: number) {
    for (const side of [-0.14, 0.14]) {
      k.cyl(x + side, h / 2 + 0.21, z, 0.022, h + 0.26, yellow, 10);
      for (const y of [0.23, h - 0.1])
        k.rod([x + side, y, z], [x + side, y, z - 0.18], 0.018, steel);
    }
    for (let y = 0.16; y <= h + 0.03; y += 0.14)
      k.rod([x - 0.14, y, z], [x + 0.14, y, z], 0.017, zinc);
  }
  function cabinet(x: number, y: number, z: number) {
    k.box(x, y + 0.07, z, 0.37, 0.14, 0.2, navy);
    k.box(x, y + 0.36, z, 0.43, 0.52, 0.235, zinc);
    k.box(x, y + 0.36, z + 0.121, 0.396, 0.47, 0.024, cap);
    k.box(x, y + 0.43, z + 0.136, 0.26, 0.15, 0.015, navy);
    k.box(x, y + 0.43, z + 0.146, 0.208, 0.097, 0.015, 0x52c3ca);
    for (let i = 0; i < 3; i++)
      k.cyl(
        x - 0.09 + 0.09 * i,
        y + 0.245,
        z + 0.15,
        0.026,
        0.043,
        [0x17b88c, yellow, 0xe05026][i],
        10,
        half
      );
    k.box(x, y + 0.634, z, 0.48, 0.04, 0.29, steel);
  }
  function wall(x: number, z: number, w: number, d: number) {
    k.box(x, 1.12, z, w, 0.22, d, concrete);
    k.box(x, 1.23, z, w, 0.021, d, joint);
    k.box(x, 1.265, z, w + 0.014, 0.05, d + 0.014, cap);
  }
  function basin() {
    k.box(0, 0.067, 0, 4.46, 0.134, 3.04, joint);
    k.box(0, 0.57, 0, 4.38, 0.89, 2.96, concrete);
    for (const s of [-1, 1]) {
      wall(0, s * 1.42, 4.38, 0.12);
      wall(2.13 * s, 0, 0.12, 2.72);
      k.cyl(2.198 * s, 0.68, 0, 0.225, 0.11, steel, 24, 0, 0, half);
      for (let i = -2; i <= 2; i++)
        k.box(i * 0.73, 0.68, 1.482 * s, 0.011, 1.09, 0.006, 0xb5c1c1);
      for (let i = -1; i <= 1; i++)
        k.box(2.192 * s, 0.68, 0.74 * i, 0.006, 1.09, 0.011, 0xb5c1c1);
    }
    guard(-2.12, -1.42, 2.12, -1.42);
    if (type !== "filters") ladder(1.84, 1.59, 1.29);
  }
  if (type !== "digester") basin();

  if (type === "screens" || type === "intake") {
    water(0, 1.12, 0, 4.16, 2.74, type === "intake" ? 0x359ec2 : 0x469d9a);
    wall(-0.88, 0, 2.38, 0.12);
    // The cleaning combs climb the upstream faces of the inclined bar racks.
    const angle = 0.48,
      s = Math.sin(angle),
      c = Math.cos(angle);
    for (const z of [-0.71, 0.71]) {
      function bar(
        t: number,
        a: number,
        b: number,
        w: number,
        h: number,
        d: number,
        color: number
      ) {
        k.box(
          -1.17 + t * s + a * c,
          1.09 + t * c - a * s,
          z + b,
          w,
          h,
          d,
          color,
          0,
          0,
          -angle
        );
      }
      for (let j = -8; j <= 8; j++)
        bar(0.6, 0, j * 0.064, 0.07, 1.43, 0.032, zinc);
      for (const edge of [-0.59, 0.59]) {
        bar(0.58, 0, edge, 0.18, 1.56, 0.092, navy);
        bar(0.58, -0.093, edge, 0.025, 1.56, 0.096, blue);
        k.rod([-0.55, 2.29, z + edge], [-0.11, 1.28, z + edge], 0.04, steel);
        k.box(-0.11, 1.31, z + edge, 0.2, 0.066, 0.13, navy);
      }
      bar(1.26, 0, 0, 0.25, 0.22, 1.32, blue);
      bar(1.387, 0, 0, 0.27, 0.038, 1.36, zinc);
      k.cyl(-0.568, 2.2, z + 0.67, 0.106, 0.16, navy, 20, half);
      k.cyl(-0.568, 2.2, z + 0.76, 0.064, 0.04, yellow, 12, half);
      const comb = new Kit();
      comb.box(0, 0, 0, 0.095, 0.078, 1.13, yellow);
      for (let j = -8; j < 8; j++)
        comb.box(0.065, 0, (j + 0.5) * 0.064, 0.097, 0.041, 0.02, steel);
      const part = comb.build(parent, true);
      part.rotation.z = -angle;
      motions.push(time => {
        const phase = time * 1.3 + z,
          t = 0.6 - 0.53 * Math.cos(phase),
          offset = 0.08 + 0.11 * Math.max(0, -Math.sin(phase));
        part.position.set(
          -1.17 + t * s - offset * c,
          1.09 + t * c + offset * s,
          z
        );
      });
    }
    // Cross conveyor, running over the split between the inlet lanes and grit chamber.
    for (const z of [-1.41, 0, 1.41])
      k.box(-0.23, 1.61, z, 0.19, 0.7, 0.125, steel);
    k.box(-0.23, 1.96, 0, 0.43, 0.2, 3.12, blue);
    k.box(-0.23, 2.067, 0, 0.33, 0.028, 3.08, navy);
    for (let i = -10; i <= 10; i++)
      k.box(-0.23, 2.09, i * 0.148, 0.315, 0.021, 0.02, zinc);
    for (const x of [-0.43, -0.03])
      k.box(x, 2.09, 0, 0.043, 0.127, 3.11, steel);
    k.cyl(-0.23, 1.97, 1.56, 0.094, 0.48, navy, 16, 0, 0, half);
    if (type === "intake") {
      // Screened raw water enters a wet well with two vertical low-lift pumps.
      k.box(1.1, 1.32, 0, 1.08, 0.12, 2.86, steel);
      k.box(1.1, 1.4, 0, 1.04, 0.05, 2.84, zinc);
      for (const z of [-0.61, 0.61]) {
        k.cyl(1.1, 1.32, z, 0.125, 0.94, navy);
        k.cyl(1.1, 1.47, z, 0.31, 0.09, blue);
        k.cyl(1.1, 1.65, z, 0.185, 0.39, navy);
        k.cyl(1.1, 1.86, z, 0.287, 0.068, zinc);
        k.cyl(1.1, 2.12, z, 0.229, 0.48, blue);
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          k.box(
            1.1 + 0.23 * Math.cos(a),
            2.12,
            z + 0.23 * Math.sin(a),
            0.044,
            0.36,
            0.03,
            bright,
            0,
            -a
          );
        }
        k.cyl(1.1, 2.38, z, 0.258, 0.076, navy);
        k.rod([1.1, 1.64, z], [1.91, 1.64, z], 0.105, blue);
        for (const x of [1.46, 1.54])
          k.cyl(x, 1.64, z, 0.155, 0.052, zinc, 16, 0, 0, half);
        k.cyl(1.91, 1.64, z, 0.12, 0.23, blue);
      }
      k.rod([1.91, 1.64, -0.66], [1.91, 1.64, 0.66], 0.11, blue);
      k.rod([1.91, 1.64, 0], [1.91, 0.73, 0], 0.11, blue);
    } else {
      // Slow paddle wheel in the vortex basin. Leave the inlet and outlet slots open.
      for (const a of [0.27, Math.PI + 0.27]) {
        const arc = new THREE.TorusGeometry(
          0.843,
          0.054,
          8,
          40,
          Math.PI - 0.54
        );
        k.add(arc.rotateZ(a).rotateX(-half).translate(1.08, 1.145, 0), cap);
      }
      k.box(1.08, 1.334, 0, 0.25, 0.092, 2.94, navy);
      k.box(1.08, 1.39, 0, 0.224, 0.027, 2.94, zinc);
      k.cyl(1.08, 1.466, 0, 0.19, 0.14, steel);
      k.cyl(1.08, 1.63, 0, 0.116, 0.25, blue);
      k.cyl(1.08, 1.767, 0, 0.128, 0.05, navy);
      const blades = new Kit();
      blades.cyl(0, 0, 0, 0.082, 0.25, steel);
      for (let i = 0; i < 4; i++) {
        const a = i * half;
        blades.box(
          0.4 * Math.cos(a),
          0,
          -0.4 * Math.sin(a),
          0.7,
          0.095,
          0.04,
          zinc,
          0,
          a
        );
        blades.box(
          0.63 * Math.cos(a),
          -0.036,
          -0.63 * Math.sin(a),
          0.21,
          0.144,
          0.064,
          blue,
          0,
          a
        );
      }
      const impeller = blades.build(parent, true);
      impeller.position.set(1.08, 1.169, 0);
      motions.push(t => {
        impeller.rotation.y = -t * 0.65;
      });
    }
    guard(-2.12, 1.42, -1.22, 1.42);
    guard(0.03, 1.42, 0.91, 1.42);
  }

  if (type === "uv") {
    water(0, 1.12, 0, 4.16, 2.74, 0x419ec6);
    wall(0, 0, 3.62, 0.14);
    const wipers = new Kit();
    // Paired banks of horizontal quartz sleeves. The visible colour is a schematic
    // highlight at the water line, with stainless carriage bars above it.
    for (const z of [-0.71, 0.71])
      for (const x of [-0.88, 0.88]) {
        for (const dx of [-0.652, 0.652]) {
          k.box(x + dx, 1.243, z, 0.109, 0.255, 1.18, navy);
          k.box(x + dx, 1.38, z, 0.127, 0.032, 1.2, zinc);
          for (const edge of [-0.51, 0.51])
            k.box(x + dx, 1.407, z + edge, 0.096, 0.043, 0.117, steel);
        }
        for (let i = -3; i <= 3; i++) {
          const a = z + 0.144 * i;
          k.cyl(x, 1.125, a, 0.052, 1.27, 0x8177ff, 12, 0, 0, half);
          k.cyl(x, 1.16, a, 0.027, 1.26, 0xccefff, 10, 0, 0, half);
          for (const dx of [-0.547, 0.547])
            k.cyl(x + dx, 1.13, a, 0.062, 0.107, steel, 12, 0, 0, half);
          wipers.cyl(x, 1.13, a, 0.064, 0.046, navy, 12, 0, 0, half);
        }
        wipers.box(x, 1.195, z, 0.056, 0.045, 1.015, zinc);
        for (const edge of [-0.55, 0.55]) {
          k.rod(
            [x - 0.63, 1.24, z + edge],
            [x + 0.63, 1.24, z + edge],
            0.022,
            zinc
          );
          wipers.box(x, 1.205, z + edge, 0.084, 0.125, 0.085, blue);
        }
      }
    const wiper = wipers.build(parent, true);
    motions.push(t => {
      wiper.position.x = 0.454 * Math.sin(t * 0.69);
    });
    // Travelling hoist over the two removable lamp banks.
    for (const z of [-1.42, 1.42]) {
      k.box(0, 1.92, z, 0.104, 1.27, 0.115, navy);
      k.box(0, 1.334, z, 0.243, 0.1, 0.178, steel);
      const sign = Math.sign(z);
      k.rod([0, 2.085, z], [0, 2.517, z - 0.423 * sign], 0.039, steel);
    }
    k.box(0, 2.56, 0, 0.064, 0.148, 3.22, blue);
    for (const y of [2.484, 2.636]) k.box(0, y, 0, 0.167, 0.033, 3.248, navy);
    k.box(0, 2.44, -0.74, 0.25, 0.154, 0.31, yellow);
    k.cyl(0, 2.32, -0.74, 0.087, 0.34, steel, 16, 0, 0, half);
    for (const z of [-0.79, -0.69]) k.cyl(0, 2.133, z, 0.011, 0.365, navy, 6);
    k.box(0, 1.922, -0.74, 0.091, 0.102, 0.168, yellow);
    k.ring(0, 1.832, -0.74, 0.053, 0.017, steel, 0, half, 0, 16);
    guard(-2.12, 1.42, -0.12, 1.42);
    guard(0.12, 1.42, 1.56, 1.42);
    cabinet(-1.94, 1.29, -1.42);
    cabinet(1.94, 1.29, -1.42);
    for (const x of [-0.85, 0.85]) {
      k.box(x, 0.74, 1.525, 0.74, 0.61, 0.123, steel);
      k.box(x, 0.74, 1.59, 0.711, 0.564, 0.04, cap);
      for (let j = 0; j < 5; j++)
        k.box(x, 0.6 + 0.044 * j, 1.615, 0.38, 0.018, 0.019, joint);
      for (let j = 0; j < 3; j++)
        k.box(
          x - 0.19 + 0.082 * j,
          0.933,
          1.619,
          0.052,
          0.045,
          0.021,
          j === 0 ? 0x1bc8a8 : blue
        );
      for (const a of [-0.13, 0.13])
        k.cyl(x + a, 0.288, 1.542, 0.033, 0.366, zinc, 10);
    }
  }

  if (type === "filters") {
    const centers = [-1.36, 0, 1.36];
    for (const x of [-0.68, 0.68]) {
      wall(x, 0, 0.12, 2.72);
      guard(x, -1.019, x, 1.421);
    }
    k.box(0, 1.32, -1.229, 4.385, 0.074, 0.48, navy);
    for (let i = -31; i <= 31; i++)
      k.box(0.069 * i, 1.37, -1.229, 0.049, 0.03, 0.464, zinc);
    for (const x of [-2.12, 2.12]) guard(x, -1.02, x, 1.42);
    guard(-2.12, 1.42, 1.56, 1.42);
    ladder(1.87, 1.59, 1.29);
    for (const [index, x] of centers.entries()) {
      water(
        Math.sign(x) * 1.405,
        1.12,
        0,
        x === 0 ? 1.25 : 1.34,
        2.734,
        [0x239dba, 0x3aafba, 0x2b9fbc][index]
      );
      // Inlet sills break the sheet of water into thin streams at the teeth.
      k.box(x, 1.21, -0.97, 1.22, 0.145, 0.106, steel);
      k.box(x, 1.247, -0.909, 1.14, 0.038, 0.118, zinc);
      k.box(x, 1.187, -0.77, 1.079, 0.022, 0.256, 0x6ed2de, 0.65);
      for (let j = -8; j <= 8; j++) {
        const a = x + 0.064 * j;
        k.rod([a, 1.272, -0.887], [a, 1.114, -0.663], 0.009, foam, 5);
        k.ball(
          a,
          1.123,
          -0.65,
          0.038,
          0.014,
          0.048 + 0.015 * Math.sin(j),
          foam
        );
      }
      for (const dx of [-0.31, 0.31]) {
        k.box(x + dx, 1.139, 0.434, 0.171, 0.071, 1.92, steel);
        k.box(x + dx, 1.179, 0.434, 0.134, 0.011, 1.9, 0x75c8dd);
        for (const lip of [-0.079, 0.079])
          k.box(x + dx + lip, 1.191, 0.434, 0.026, 0.05, 1.92, cap);
        k.box(x + dx, 1.196, -0.522, 0.181, 0.053, 0.047, zinc);
      }
      // Backwash collector, branch isolation valves and flanged joints.
      k.cyl(x, 0.772, 1.586, 0.084, 0.218, bright, 18, half);
      k.cyl(x, 0.772, 1.505, 0.143, 0.058, navy, 18, half);
      k.cyl(x, 0.772, 1.695, 0.132, 0.198, blue, 16, 0, 0, half);
      k.cyl(x, 0.928, 1.695, 0.038, 0.225, steel, 12);
      k.ring(x, 1.057, 1.695, 0.127, 0.019, yellow, half, 0, 0, 20);
      for (let j = 0; j < 3; j++) {
        const a = (j * 2 * Math.PI) / 3;
        k.rod(
          [x, 1.057, 1.695],
          [x + 0.119 * Math.sin(a), 1.057, 1.695 + 0.119 * Math.cos(a)],
          0.012,
          yellow,
          6
        );
      }
      for (const a of [x - 0.235, x + 0.235]) {
        k.cyl(a, 0.772, 1.695, 0.118, 0.09, blue, 16, 0, 0, half);
        k.cyl(a, 0.772, 1.695, 0.121, 0.017, navy, 16, 0, 0, half);
        for (let j = 0; j < 8; j++)
          k.cyl(
            a,
            0.772 + 0.102 * Math.cos((j * half) / 2),
            1.695 + 0.102 * Math.sin((j * half) / 2),
            0.011,
            0.112,
            zinc,
            6,
            0,
            0,
            half
          );
      }
    }
    k.cyl(0, 0.772, 1.695, 0.085, 3.32, bright, 20, 0, 0, half);
    k.cyl(1.661, 0.772, 1.695, 0.111, 0.055, navy, 20, 0, 0, half);
    k.add(
      new THREE.TorusGeometry(0.192, 0.085, 10, 12, half)
        .rotateZ(half)
        .translate(-1.66, 0.58, 1.695),
      bright
    );
    k.cyl(-1.852, 0.306, 1.695, 0.085, 0.565, bright, 16);
    k.cyl(-1.852, 0.059, 1.695, 0.14, 0.118, navy, 16);
  }

  if (type === "contact") {
    water(0, 1.12, 0, 4.16, 2.74, 0x23b8c5);
    // The baffles stop short at alternating ends, maintaining one serpentine path.
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 0.59,
        sign = j % 2 === 0 ? 1 : -1;
      k.box(x, 1.105, 0.266 * sign, 0.098, 0.19, 2.2, concrete);
      k.box(x, 1.21, 0.266 * sign, 0.111, 0.028, 2.2, cap);
      k.cyl(x, 1.117, -0.834 * sign, 0.049, 0.168, concrete, 12);
      k.cyl(x, 1.21, -0.834 * sign, 0.055, 0.028, cap, 12);
    }
    // Metered chemical injection and downstream residual monitor.
    k.box(-1.797, 1.335, 0, 0.584, 0.094, 2.932, navy);
    for (let i = -19; i <= 19; i++)
      k.box(-1.797, 1.39, i * 0.074, 0.566, 0.03, 0.05, zinc);
    guard(-2.06, -1.32, -2.06, 1.36, 1.408);
    for (const z of [-0.76, -0.106]) {
      k.cyl(-1.76, 1.471, z, 0.249, 0.143, steel);
      k.cyl(-1.76, 1.837, z, 0.22, 0.634, cap, 32);
      for (const y of [1.582, 2.082]) k.cyl(-1.76, y, z, 0.228, 0.056, blue);
      k.cyl(-1.76, 2.189, z, 0.22, 0.069, cap, 24, 0, 0, 0, 0.119);
      k.cyl(-1.76, 2.238, z, 0.122, 0.051, navy);
      k.box(-1.537, 1.853, z, 0.026, 0.349, 0.058, bright);
      k.pipe(
        [
          [-1.76, 2.24, z],
          [-1.76, 2.36, z],
          [-1.54, 2.361, z],
          [-1.399, 2.287, z],
          [-1.396, 1.89, z],
          [-1.396, 1.324, z],
        ],
        0.023,
        yellow
      );
    }
    cabinet(-1.773, 1.406, 0.86);
    for (const z of [-0.76, -0.106])
      k.rod([-1.398, 1.334, z], [-1.529, 1.334, z], 0.027, steel);
    guard(-1.43, 1.42, 1.52, 1.42);
    guard(2.124, -1.42, 2.124, 1.42);
    k.box(1.808, 1.318, -1.235, 0.59, 0.067, 0.489, steel);
    cabinet(1.808, 1.352, -1.244);
    k.pipe(
      [
        [1.803, 1.53, -1.15],
        [1.803, 1.49, -0.824],
        [1.803, 1.363, -0.717],
        [1.803, 1.067, -0.717],
      ],
      0.037,
      steel
    );
    k.cyl(1.803, 1.185, -0.717, 0.071, 0.133, blue);
  }

  if (type === "digester") {
    const cx = -0.755;
    k.box(0, 0.057, 0, 4.54, 0.114, 3.41, joint);
    k.box(0, 0.131, 0, 4.48, 0.044, 3.35, concrete);
    k.cyl(cx, 0.235, 0, 1.413, 0.177, steel, 64);
    k.cyl(cx, 1.228, 0, 1.32, 1.886, cap, 64);
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      k.box(
        cx + 1.315 * Math.sin(a),
        1.191,
        1.315 * Math.cos(a),
        0.026,
        1.755,
        0.021,
        concrete,
        0,
        a
      );
    }
    for (const y of [0.351, 1.202, 2.062])
      k.ring(cx, y, 0, 1.322, 0.021, joint, half, 0, 0, 64);
    k.cyl(cx, 2.17, 0, 1.45, 0.105, navy, 64);
    k.cyl(cx, 2.236, 0, 1.45, 0.036, zinc, 64);
    // A ribbed gas cover and the collector terminating at the crown.
    const dome = new THREE.SphereGeometry(1, 64, 18, 0, Math.PI * 2, 0, half);
    k.add(dome.scale(1.179, 0.86, 1.179).translate(cx, 2.247, 0), 0x207da7);
    for (let j = 0; j < 16; j++) {
      const rib = new THREE.TorusGeometry(1.18, 0.012, 5, 18, half);
      k.add(
        rib
          .scale(1, 0.73, 1)
          .rotateY((j * Math.PI) / 8)
          .translate(cx, 2.25, 0),
        0x60abc4
      );
    }
    k.cyl(cx, 3.102, 0, 0.27, 0.106, navy, 32);
    k.cyl(cx, 3.196, 0, 0.158, 0.134, zinc);
    k.cyl(cx, 3.277, 0, 0.19, 0.033, navy);
    k.cyl(cx, 3.343, 0, 0.083, 0.117, steel);
    k.cyl(cx, 3.426, 0, 0.132, 0.056, yellow, 20, 0, 0, 0, 0.078);
    for (const y of [2.428, 2.605]) {
      const rail = new THREE.TorusGeometry(
        1.405,
        0.016,
        7,
        88,
        Math.PI * 2 - 0.275
      );
      k.add(
        rail
          .rotateZ(half + 0.1375)
          .rotateX(half)
          .translate(cx, y, 0),
        yellow
      );
    }
    for (let j = 0; j <= 16; j++) {
      const a = 0.1375 + (j * (2 * Math.PI - 0.275)) / 16;
      k.cyl(
        cx + 1.405 * Math.sin(a),
        2.431,
        1.405 * Math.cos(a),
        0.016,
        0.362,
        yellow,
        8
      );
    }
    ladder(cx, 1.494, 2.254);
    for (const y of [0.963, 1.362, 1.76, 2.064]) {
      k.add(
        new THREE.TorusGeometry(0.21, 0.013, 6, 16, Math.PI)
          .rotateX(half)
          .translate(cx, y, 1.468),
        steel
      );
    }
    for (const dx of [-0.178, 0, 0.178])
      k.cyl(
        cx + dx,
        1.51,
        1.468 + Math.sqrt(0.21 ** 2 - dx ** 2),
        0.013,
        1.103,
        steel,
        6
      );
    // Flanged sludge recirculation line, gas header and pressure gauge.
    for (const s of [-1, 1]) {
      const x = s < 0 ? -2.25 : 0.65;
      k.cyl(x + 0.055, 0.68, 0, 0.151, 0.242, blue, 20, 0, 0, half);
      k.cyl(x + 0.028, 0.68, 0, 0.204, 0.057, navy, 20, 0, 0, half);
    }
    k.pipe(
      [
        [cx, 3.21, 0],
        [cx + 0.29, 3.21, 0],
        [cx + 0.62, 3.14, 0],
        [0.44, 2.91, 0],
        [0.792, 2.902, 0],
        [1.123, 2.78, 0],
        [1.14, 2.047, 0],
      ],
      0.049,
      zinc,
      32
    );
    k.pipe(
      [
        [-0.148, 1.895, 1.017],
        [-0.148, 1.895, 1.384],
        [-0.148, 1.808, 1.514],
        [-0.148, 0.694, 1.514],
        [-0.024, 0.51, 1.514],
        [0.94, 0.51, 1.514],
        [1.078, 0.513, 1.388],
        [1.078, 0.513, 1.035],
      ],
      0.078,
      blue,
      40
    );
    for (const y of [0.878, 1.605]) {
      k.cyl(-0.148, y, 1.514, 0.113, 0.091, navy, 20);
      k.cyl(-0.148, y, 1.514, 0.114, 0.021, zinc, 20);
    }
    k.cyl(-0.148, 1.31, 1.626, 0.108, 0.11, steel, 24, half);
    k.cyl(-0.148, 1.31, 1.684, 0.085, 0.012, cap, 24, half);
    k.rod([-0.148, 1.31, 1.696], [-0.108, 1.356, 1.696], 0.009, navy, 6);
    // Dewatering building with a roller shutter, roof vent, and an axial extractor.
    k.box(1.497, 1.067, 0, 1.388, 1.836, 2.356, concrete);
    k.box(1.497, 0.238, 0, 1.408, 0.17, 2.386, steel);
    for (let j = -10; j <= 10; j++) {
      k.box(2.196, 1.137, j * 0.107, 0.03, 1.626, 0.02, cap);
    }
    for (const x of [0.834, 2.155])
      k.box(x, 1.054, 1.184, 0.083, 1.79, 0.08, steel);
    k.box(1.499, 0.982, 1.196, 0.992, 1.676, 0.082, navy);
    k.box(1.499, 0.911, 1.241, 0.863, 1.51, 0.053, zinc);
    for (let i = 1; i < 15; i++)
      k.box(1.499, 0.161 + 0.1 * i, 1.272, 0.863, 0.017, 0.024, steel);
    for (let i = 0; i < 3; i++)
      k.box(1.215 + i * 0.284, 1.319, 1.286, 0.217, 0.137, 0.036, navy);
    k.box(1.497, 1.995, 0, 1.62, 0.151, 2.6, navy);
    k.box(1.497, 2.084, 0, 1.64, 0.044, 2.616, blue);
    for (let j = -5; j <= 5; j++)
      k.box(1.497 + 0.145 * j, 2.116, 0, 0.023, 0.043, 2.559, 0x4195b8);
    k.cyl(1.645, 2.173, 0.561, 0.333, 0.146, steel, 32);
    k.cyl(1.645, 2.246, 0.561, 0.305, 0.017, navy, 32);
    k.ring(1.645, 2.273, 0.561, 0.31, 0.023, zinc, half);
    const fan = new Kit();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      fan.box(
        0.162 * Math.cos(a),
        0,
        -0.162 * Math.sin(a),
        0.244,
        0.019,
        0.08,
        zinc,
        0,
        a
      );
    }
    fan.cyl(0, 0.017, 0, 0.072, 0.047, blue, 16);
    const rotor = fan.build(parent, true);
    rotor.position.set(1.645, 2.273, 0.561);
    motions.push(t => {
      rotor.rotation.y = -t * 3.6;
    });
    k.cyl(2.217, 0.68, 0, 0.209, 0.081, navy, 24, 0, 0, half);
  }
  k.build(parent);
  const update = (seconds: number) => {
    for (const motion of motions) motion(seconds);
  };
  update(0);
  return update;
}
