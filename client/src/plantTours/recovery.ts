import {
  BufferGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import type { Kit } from "./kit";

const turn = Math.PI * 2;
const mineral = "#e8d6a0";
const orange = "#d96a26";
const bronze = "#8f5835";
const belt = "#33494b";

/** The cutaways
 * expose the process inside equipment that would be enclosed in service. */
export function buildRecovery(key: string, k: Kit) {
  const {
    box,
    cyl,
    ball,
    pipe,
    cone,
    rail,
    ladder,
    rotor,
    pump,
    valve,
    bubbles,
  } = k;

  const inox = "#aab5ba";
  const galvanized = "#778489";
  const gasket = "#384548";

  // A turned profile keeps the equipment hollow when viewed through a section.
  function profile(
    x: number,
    y: number,
    z: number,
    section: Array<[number, number]>,
    colour: string,
    from = 0,
    span = turn
  ) {
    const part = box(x, y, z, 1, 1, 1, colour);
    part.geometry = new LatheGeometry(
      section.map(([r, h]) => new Vector2(r, h)),
      Math.max(4, Math.ceil((64 * span) / turn)),
      from,
      span
    );
    return part;
  }

  function ring(
    x: number,
    y: number,
    z: number,
    r: number,
    thickness: number,
    colour: string
  ) {
    const part = box(x, y, z, 1, 1, 1, colour);
    part.geometry = new TorusGeometry(r, thickness, 6, 48);
    part.rotation.x = Math.PI / 2;
    return part;
  }

  function studs(
    x: number,
    y: number,
    z: number,
    r: number,
    n: number,
    size = 0.011
  ) {
    for (let i = 0; i < n; i++) {
      const a = (turn * i) / n;
      cyl(
        x + r * Math.sin(a),
        y,
        z + r * Math.cos(a),
        size,
        size * 1.25,
        gasket,
        "y",
        6
      );
    }
  }

  function braces(x: number, z: number, w: number, h: number) {
    for (const side of [-1, 1]) {
      const brace = box(
        x + side * w * 0.13,
        h * 0.53,
        z,
        0.032,
        Math.hypot(w * 0.74, h * 0.85),
        0.044,
        galvanized
      );
      brace.rotation.z = side * Math.atan2(w * 0.74, h * 0.85);
    }
  }

  function frame(x: number, z: number, w: number, h: number, d: number) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const px = x + a * w * 0.5,
          pz = z + b * d * 0.5;
        box(px, 0.035, pz, 0.18, 0.07, 0.18, "steel");
        box(px, h / 2, pz, 0.063, h, 0.066, galvanized);
        for (const d of [-1, 1]) {
          box(px, h / 2, pz + d * 0.037, 0.091, h, 0.011, "steel");
          cyl(
            px + 0.062 * d,
            0.078,
            pz + 0.062 * d,
            0.013,
            0.02,
            gasket,
            "y",
            6
          );
        }
      }
      for (const off of [-0.049, 0.049])
        box(x, h + off, z + a * d * 0.5, w + 0.11, 0.016, 0.096, galvanized);
      box(x, h, z + a * d * 0.5, w + 0.11, 0.095, 0.026, "dark");
      box(x + (a * w) / 2, h, z, 0.095, 0.11, d, "dark");
    }
  }

  function panel(x: number, z: number) {
    box(x, 0.376, z, 0.422, 0.65, 0.274, galvanized);
    box(x, 0.043, z, 0.435, 0.086, 0.289, gasket);
    box(x, 0.382, z + 0.143, 0.409, 0.602, 0.017, "light");
    box(x, 0.547, z + 0.162, 0.22, 0.134, 0.028, gasket);
    box(x, 0.548, z + 0.179, 0.173, 0.091, 0.01, "#344f55");
    for (let i = 0; i < 3; i++) {
      box(
        x - 0.02,
        0.57 - i * 0.023,
        z + 0.185,
        0.103 - i * 0.021,
        0.006,
        0.002,
        "#84beb2"
      );
      cyl(
        x + 0.069 * i - 0.076,
        0.401,
        z + 0.161,
        0.019,
        0.022,
        gasket,
        "z",
        12
      );
      cyl(
        x + 0.069 * i - 0.076,
        0.401,
        z + 0.174,
        0.013,
        0.008,
        ["green", "dark", "red"][i],
        "z",
        12
      );
    }
    for (let i = 0; i < 6; i++)
      box(x, 0.158 + i * 0.018, z + 0.155, 0.171, 0.007, 0.007, galvanized);
    box(x + 0.161, 0.34, z + 0.166, 0.016, 0.093, 0.024, gasket);
    for (const y of [0.22, 0.58])
      cyl(x - 0.206, y, z + 0.148, 0.011, 0.083, galvanized, "y", 8);
    for (const dx of [-0.066, 0.013])
      pipe(
        [
          [x + dx, 0.236, z - 0.116],
          [x + dx, 0.236, z - 0.191],
          [x + dx, 0, z - 0.191],
        ],
        0.018,
        gasket
      );
  }

  function gauge(x: number, y: number, z: number) {
    cyl(x, y - 0.11, z, 0.018, 0.21, "steel", "y", 8);
    cyl(x, y, z, 0.105, 0.071, "dark", "z", 20);
    cyl(x, y, z + 0.037, 0.09, 0.01, "light", "z", 20);
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.366;
      box(
        x + 0.074 * Math.sin(a),
        y + 0.074 * Math.cos(a),
        z + 0.046,
        0.004,
        i % 3 === 0 ? 0.022 : 0.011,
        0.003,
        gasket
      ).rotation.z = -a;
    }
    box(
      x + 0.012,
      y + 0.015,
      z + 0.047,
      0.013,
      0.095,
      0.012,
      "red"
    ).rotation.z = -0.7;
  }

  function drum(x: number, z: number, r: number, h: number, shade: string) {
    cyl(x, h / 2, z, r, h, shade);
    for (const y of [0.065, h - 0.06]) cyl(x, y, z, r + 0.023, 0.09, "dark");
    cone(x, h + 0.045, z, r * 0.78, r, 0.09, shade);
    cyl(x, h + 0.119, z, r * 0.42, 0.07, "steel");
  }

  // Continuous helical flights track the taper of the beach. The bowl and
  // scroll turn in the same direction with a small differential, slowed for study.
  function scroll() {
    rotor(-0.11, 1.19, 0.02, "x", -1.22, () => {
      cyl(0, 0, 0, 0.123, 2.55, inox, "x", 48);
      const points: number[] = [],
        triangles: number[] = [];
      const count = 256;
      for (let i = 0; i <= count; i++) {
        const x = -1.15 + (2.36 * i) / count;
        const radius = 0.395 - Math.max(0, -0.44 - x) * 0.241;
        const a = (i * turn * 5.75) / count;
        for (const [offset, r] of [
          [-0.014, 0.121],
          [-0.009, radius],
          [0.009, radius],
          [0.014, 0.121],
        ]) {
          points.push(x + offset, Math.cos(a) * r, Math.sin(a) * r);
        }
        if (i === count) continue;
        for (let j = 0; j < 3; j++) {
          const v = i * 4 + j;
          triangles.push(v, v + 4, v + 1, v + 1, v + 4, v + 5);
        }
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
      geometry.setIndex(triangles);
      geometry.computeVertexNormals();
      box(0, 0, 0, 1, 1, 1, "steel").geometry = geometry;
      for (const x of [-1.04, 0.05, 1.06])
        cyl(x, 0, 0, 0.134, 0.056, gasket, "x");
    });
    // The external guard and rear shell are sectioned to expose the flights.
    profile(
      -0.95,
      1.19,
      0.02,
      [
        [0.219, -0.396],
        [0.42, 0.4],
        [0.427, 2.08],
        [0.443, 2.08],
        [0.44, 0.4],
        [0.235, -0.4],
        [0.219, -0.4],
      ],
      "steel",
      2.15,
      3.4
    ).rotation.z = -Math.PI / 2;
    rotor(0.988, 1.19, 0.02, "x", -1.14, () => {
      cyl(0, 0, 0, 0.411, 0.11, galvanized, "x", 48);
      for (let i = 0; i < 12; i++) {
        const a = (turn * i) / 12;
        cyl(
          -0.06,
          0.337 * Math.cos(a),
          0.337 * Math.sin(a),
          0.035,
          0.023,
          gasket,
          "x",
          12
        );
      }
    });
  }

  switch (key) {
    case "centrifuge": {
      frame(-0.08, 0.02, 3.28, 0.68, 0.94);
      scroll();
      for (const x of [-1.483, 1.284]) {
        box(x, 0.746, 0.02, 0.34, 0.047, 0.786, galvanized);
        box(x, 0.873, 0.022, 0.22, 0.203, 0.286, galvanized);
        for (const s of [-1, 1])
          cyl(x, 0.785, 0.02 + s * 0.311, 0.028, 0.051, gasket, "y", 6);
      }
      rail(-1.67, -0.78, 1.57, -0.78, 0.67, 0.219, galvanized);
      box(-0.05, 0.644, -0.65, 3.31, 0.039, 0.324, "steel");
      for (let i = 0; i < 15; i++) {
        const a = (i * turn) / 15;
        box(
          1.673,
          1.19 + 0.253 * Math.cos(a),
          0.02 + 0.253 * Math.sin(a),
          0.432,
          0.021,
          0.024,
          "teal"
        ).rotation.x = a;
      }
      box(1.667, 1.459, 0.04, 0.17, 0.082, 0.213, gasket);
      pipe(
        [
          [1.65, 1.46, 0.01],
          [1.65, 1.46, -0.362],
          [1.65, 0.05, -0.362],
        ],
        0.024,
        gasket
      );
      cyl(1.911, 1.19, 0.02, 0.233, 0.087, galvanized, "x");
      for (let i = -4; i <= 4; i++)
        box(
          1.959,
          1.19 + i * 0.041,
          0.02,
          0.01,
          0.014,
          0.381 - Math.abs(i) * 0.027,
          gasket
        );
      const shell = cone(-0.95, 1.19, 0.02, 0.419, 0.225, 0.8, "glass");
      shell.rotation.z = -Math.PI / 2;
      cyl(0.295, 1.19, 0.02, 0.419, 1.69, "glass", "x");
      for (const x of [-1.35, -0.55, 0.97, 1.14]) {
        const r = x < -1 ? 0.246 : 0.44;
        cyl(x, 1.19, 0.02, r, 0.049, "steel", "x");
        for (let i = 0; i < 8; i++) {
          const a = (turn * i) / 8;
          cyl(
            x,
            1.19 + Math.cos(a) * r * 0.88,
            0.02 + Math.sin(a) * r * 0.88,
            0.022,
            0.078,
            "dark",
            "x",
            6
          );
        }
      }
      for (const x of [-1.48, 1.29]) {
        box(x, 0.94, 0.02, 0.23, 0.45, 0.48, "teal");
        cyl(x, 1.19, 0.02, 0.24, 0.23, "teal", "x");
      }
      cyl(1.66, 1.19, 0.02, 0.255, 0.55, "green", "x");
      for (let i = 0; i < 6; i++)
        cyl(1.46 + 0.071 * i, 1.19, 0.02, 0.28, 0.026, "teal", "x");
      box(1.69, 0.837, 0.02, 0.37, 0.28, 0.31, "dark");
      pipe(
        [
          [-1.94, 0.03, -0.78],
          [-1.94, 1.19, -0.78],
          [-1.94, 1.19, 0.02],
          [-1.52, 1.19, 0.02],
        ],
        0.077,
        "sludge",
        true
      );
      cone(-1.16, 0.515, 0.04, 0.255, 0.122, 0.55, "steel");
      box(-1.16, 0.12, 0.04, 0.58, 0.24, 0.64, "dark");
      pipe(
        [
          [0.96, 0.8, 0.02],
          [0.96, 0.32, 0.02],
          [0.96, 0.32, 1.02],
          [1.936, 0.32, 1.02],
          [1.936, 0.016, 1.02],
        ],
        0.078,
        "blue",
        true
      );
      valve(1.62, 0.32, 1.02, 0.92);
      panel(-0.32, 1);
      break;
    }

    case "digester": {
      const x = -0.69,
        z = -0.18;
      cyl(x, 0.86, z, 1.096, 1.72, "concrete", "y", 80);
      cyl(x, 0.064, z, 1.155, 0.128, galvanized, "y", 80);
      studs(x, 1.725, z, 1.088, 48, 0.014);
      for (const h of [1.837, 1.966]) ring(x, h, z, 1.099, 0.011, "steel");
      for (let j = 0; j < 22; j++) {
        const a = (j * turn) / 22;
        cyl(
          x + 1.099 * Math.cos(a),
          1.833,
          z + 1.099 * Math.sin(a),
          0.012,
          0.286,
          galvanized,
          "y",
          8
        );
      }
      // Flanged side access hatch and hinged inspection port.
      for (const [r, d, shade] of [
        [0.201, 0.157, "steel"],
        [0.231, 0.037, gasket],
        [0.214, 0.039, inox],
      ] as const) {
        cyl(
          x - 0.462,
          0.468,
          z + 0.975 + (r === 0.231 ? 0.084 : r === 0.214 ? 0.112 : 0),
          r,
          d,
          shade,
          "z"
        );
      }
      for (let j = 0; j < 16; j++) {
        const a = (j * turn) / 16;
        cyl(
          x - 0.462 + 0.191 * Math.sin(a),
          0.468 + 0.191 * Math.cos(a),
          z + 1.118,
          0.012,
          0.035,
          gasket,
          "z",
          6
        );
      }
      box(x - 0.673, 0.468, z + 1.094, 0.045, 0.174, 0.074, "dark");
      for (const dx of [-0.821, 0.725]) {
        cyl(x + dx, 1.915, z, 0.096, 0.202, inox);
        cyl(x + dx, 2.026, z, 0.127, 0.035, galvanized);
        studs(x + dx, 2.05, z, 0.094, 8);
      }
      for (const side of [-1, 1]) {
        const cx = x + 0.287 + side * 0.131;
        for (let y = 0.246; y < 1.72; y += 0.421)
          box(cx, y, 1.016, 0.033, 0.033, 0.264, galvanized);
      }
      for (const y of [0.1, 0.51, 0.91, 1.31, 1.7])
        cyl(x, y, z, 1.115, 0.036, "steel", "y", 48);
      for (let i = 0; i < 24; i++) {
        const a = (i * turn) / 24;
        box(
          x + 1.09 * Math.cos(a),
          0.91,
          z + 1.09 * Math.sin(a),
          0.035,
          1.58,
          0.035,
          "steel"
        );
      }
      // Sloped cover and central gas hood.
      cone(x, 1.89, z, 0.29, 1.125, 0.38, "#566963", 80);
      cyl(x, 2.11, z, 0.35, 0.13, "steel");
      cyl(x, 2.225, z, 0.2, 0.16, "dark");
      for (let i = 0; i < 12; i++) {
        const a = (turn * i) / 12;
        const rib = box(
          x + 0.7 * Math.cos(a),
          1.901,
          z + 0.7 * Math.sin(a),
          0.923,
          0.025,
          0.035,
          "green"
        );
        rib.rotation.set(0, -a, -0.427, "YXZ");
      }
      box(x, 1.7, 0.958, 1.08, 0.08, 0.376, "dark");
      rail(x - 0.53, 1.13, x, 1.13, 1.74);
      ladder(x + 0.29, 0, 1.13, 1.96);
      // Flexible gas holder beside the sealed digester.
      drum(1.159, -0.456, 0.636, 0.977, "light");
      for (const y of [0.178, 0.831])
        cyl(1.159, y, -0.456, 0.652, 0.061, "teal");
      const cover = k.group(1.159, 0.976, -0.456, () => {
        const section = Array.from({ length: 21 }, (_, j): [number, number] => [
          0.644 * Math.cos((j * Math.PI) / 40),
          0.644 * Math.sin((j * Math.PI) / 40),
        ]);
        profile(0, 0, 0, section, "#47625e");
        for (let j = 0; j < 16; j++) {
          const a = (turn * j) / 16;
          pipe(
            section
              .filter((_, i) => i % 4 === 0)
              .map(([r, h]): [number, number, number] => [
                r * Math.cos(a),
                h,
                r * Math.sin(a),
              ]),
            0.006,
            "#344a46"
          );
        }
      });
      k.ticks.push(t => {
        cover.scale.y = 0.972 + 0.018 * Math.sin(t * 0.537);
      });
      studs(1.159, 1.014, -0.456, 0.644, 28, 0.008);
      cyl(1.159, 0.979, -0.456, 0.658, 0.053, "dark");
      pipe(
        [
          [x, 2.25, z],
          [x, 2.605, z],
          [0.739, 2.605, z],
          [0.739, 1.216, z],
        ],
        0.078,
        "amber",
        true
      );
      gauge(0.457, 2.833, z);
      pipe(
        [
          [1.531, 0.696, -0.452],
          [1.938, 0.696, -0.452],
          [1.938, 0.696, -1.298],
          [1.938, 0.011, -1.298],
        ],
        0.065,
        "amber",
        true
      );
      pump(1.16, 0, 0.931, 0.92);
      pipe(
        [
          [0.156, 0.414, 0.431],
          [0.434, 0.414, 0.431],
          [0.434, 0.308, 0.431],
          [0.434, 0.308, 0.931],
          [0.66, 0.308, 0.931],
        ],
        0.075,
        "sludge",
        true
      );
      pipe(
        [
          [0.838, 0.596, 0.977],
          [0.838, 0.821, 0.977],
          [1.915, 0.821, 0.977],
          [1.915, 0.012, 0.977],
        ],
        0.065,
        "sludge",
        true
      );
      valve(1.423, 0.821, 0.977, 0.81);
      break;
    }

    case "dryer": {
      frame(-0.32, 0.26, 2.44, 0.52, 1.03);
      rotor(-0.32, 1.126, 0.26, "x", 0.52, () => {
        cyl(0, 0, 0, 0.544, 2.47, "light", "x");
        for (const x of [-1.19, -0.85, 0.34, 0.85, 1.19])
          cyl(x, 0, 0, 0.572, 0.095, "steel", "x");
        for (let i = 0; i < 8; i++) {
          const a = (turn * i) / 8;
          box(
            0,
            Math.sin(a) * 0.54,
            Math.cos(a) * 0.54,
            2.39,
            0.045,
            0.045,
            "concrete"
          );
        }
      });
      for (const x of [-1.175, 0.525]) {
        for (const z of [-0.131, 0.651])
          cyl(x, 0.59, z, 0.11, 0.148, "dark", "x");
      }
      box(-1.73, 0.89, 0.26, 0.342, 1.78, 1.12, "teal");
      cone(-1.73, 1.974, 0.26, 0.319, 0.144, 0.427, "dark");
      cyl(-1.73, 2.194, 0.26, 0.32, 0.041, "sludge");
      box(1.093, 1.04, 0.26, 0.35, 1.24, 1.02, "teal");
      cone(1.11, 0.36, 0.26, 0.31, 0.11, 0.452, "steel");
      cyl(1.11, 0.086, 0.26, 0.322, 0.167, "sludge");
      drum(1.555, -0.952, 0.423, 2.044, "steel");
      for (let i = 0; i < 3; i++)
        cyl(1.555, 0.69 + 0.348 * i, -0.952, 0.442, 0.042, "dark");
      pipe(
        [
          [1.07, 1.44, 0.263],
          [1.07, 1.944, 0.263],
          [1.07, 1.944, -0.92],
          [1.32, 1.944, -0.92],
        ],
        0.109,
        "steel",
        true
      );
      pipe(
        [
          [-1.99, 0.462, -1.34],
          [-1.987, 0.462, -0.21],
          [-1.758, 0.462, -0.21],
        ],
        0.053,
        "amber",
        true
      );
      rail(-1.339, 0.995, 0.889, 0.995, 0.57);
      box(-0.226, 0.539, 0.91, 2.342, 0.069, 0.269, "steel");
      panel(1.702, 0.966);
      break;
    }

    case "incinerator": {
      frame(-0.68, -0.17, 1.08, 0.55, 0.93);
      // Exposed bed, refractory and outer steel jacket in section.
      for (let i = 0; i < 18; i++) {
        const angle = (turn * (i - 8.5)) / 25;
        box(
          -0.68 + Math.sin(angle) * 0.665,
          1.42,
          -0.17 - Math.cos(angle) * 0.665,
          0.177,
          1.66,
          0.11,
          "steel"
        ).rotation.y = -angle;
        box(
          -0.68 + Math.sin(angle) * 0.59,
          1.42,
          -0.17 - Math.cos(angle) * 0.59,
          0.158,
          1.66,
          0.067,
          bronze
        ).rotation.y = -angle;
      }
      for (const y of [0.56, 0.754, 2.214])
        cyl(-0.68, y, -0.17, 0.743, 0.115, "dark");
      cyl(-0.68, 0.832, -0.17, 0.575, 0.09, orange);
      bubbles(-0.68, 0.93, -0.17, 0.848, 0.815, 25, "#ffba32");
      cone(-0.68, 2.391, -0.17, 0.26, 0.726, 0.27, "steel");
      pipe(
        [
          [-0.68, 2.39, -0.17],
          [-0.68, 2.79, -0.17],
          [0.68, 2.79, -0.17],
          [0.68, 2.09, -0.17],
        ],
        0.155,
        "dark",
        true
      );
      frame(0.7, -0.17, 0.7, 1.42, 0.58);
      cyl(0.68, 1.854, -0.17, 0.36, 0.691, "light");
      cone(0.68, 1.035, -0.17, 0.356, 0.105, 0.96, "steel");
      for (const y of [1.512, 2.172]) cyl(0.68, y, -0.17, 0.379, 0.059, "teal");
      box(0.68, 0.22, -0.17, 0.55, 0.44, 0.55, "dark");
      pipe(
        [
          [0.85, 1.927, -0.17],
          [1.627, 1.927, -0.17],
          [1.627, 1.927, -0.853],
        ],
        0.109,
        "steel"
      );
      cyl(1.627, 1.383, -0.853, 0.175, 2.766, "concrete");
      cyl(1.627, 0.14, -0.853, 0.3, 0.28, "dark");
      for (const y of [2.54, 2.731]) cyl(1.627, y, -0.853, 0.186, 0.067, "red");
      pump(-1.188, 0, 0.999, 0.72);
      pipe(
        [
          [-1.441, 0.468, 1.035],
          [-1.441, 0.674, 1.035],
          [-0.69, 0.674, 1.035],
          [-0.69, 0.674, 0.317],
        ],
        0.064,
        "blue",
        true
      );
      panel(1.54, 0.918);
      break;
    }

    case "compost": {
      // Aeration laterals enter the windrows from underneath the raised pad.
      box(-0.478, 0.23, 0, 2.931, 0.46, 2.741, "concrete");
      for (const z of [-0.865, 0, 0.865]) {
        const mound = cyl(-0.478, 0.661, z, 0.4, 2.736, "sludge", "x", 3);
        mound.rotation.set(0, -Math.PI / 2, -Math.PI / 2, "ZXY");
        mound.scale.set(0.448, 2.736, 0.407);
        for (let j = 0; j < 50; j++) {
          const dz = Math.sin(j * 3.746 + z * 10) * 0.293;
          const chip = box(
            -1.799 + j * 0.054,
            1.066 - Math.abs(dz) * 1.708,
            z + dz,
            0.133,
            0.083,
            0.12,
            [bronze, "#764930", "#604132", "#966442"][j % 4]
          );
          chip.rotation.set(
            0.57 * Math.sign(dz),
            Math.sin(j * 2.61),
            0.16 * Math.cos(j)
          );
        }
        pipe(
          [
            [1.355, 0.287, z],
            [0.618, 0.287, z],
            [0.618, 0.494, z],
          ],
          0.06,
          "blue",
          true
        );
      }
      // A cutaway along the front reveals heat collection piping.
      for (let i = 0; i < 4; i++) {
        const y = 0.12 + i * 0.074;
        pipe(
          [
            [-1.703, y, 1.375],
            [0.78, y, 1.375],
          ],
          0.029,
          i < 2 ? "amber" : orange
        );
      }
      for (const s of [-1, 1])
        box(-0.461 + s * 1.241, 0.24, 1.377, 0.077, 0.359, 0.067, "steel");
      pipe(
        [
          [1.355, 0.287, -0.917],
          [1.355, 0.287, 0.967],
        ],
        0.082,
        "blue",
        true
      );
      box(1.585, 0.112, -0.501, 0.805, 0.224, 1.076, "dark");
      cyl(1.579, 0.645, -0.517, 0.412, 0.522, "teal", "z");
      cyl(1.579, 0.645, -0.247, 0.329, 0.034, "dark", "z");
      rotor(1.579, 0.645, -0.218, "z", 1.79, () => {
        for (let i = 0; i < 7; i++) {
          const a = (i * turn) / 7;
          box(
            0.165 * Math.cos(a),
            0.165 * Math.sin(a),
            0,
            0.281,
            0.064,
            0.027,
            "steel"
          ).rotation.z = a + 0.441;
        }
        cyl(0, 0, 0, 0.094, 0.076, "amber", "z", 10);
      });
      for (let j = -2; j <= 2; j++)
        cyl(1.579 + j * 0.117, 0.645, -0.173, 0.012, 0.705, "dark", "y", 6);
      pipe(
        [
          [1.307, 0.855, -0.514],
          [1.144, 0.855, -0.514],
          [1.144, 0.287, -0.514],
          [1.355, 0.287, -0.514],
        ],
        0.074,
        "blue"
      );
      panel(1.744, 0.859);
      break;
    }

    case "struvite": {
      // Successively wider sections in the upflow reactor, showing larger
      // crystals towards the harvest point and smaller seeds above.
      const x = -0.39,
        z = -0.223;
      frame(x, z, 1.195, 1.607, 1.163);
      braces(x, z - 0.579, 1.195, 1.607);
      for (const edge of [-0.589, 0.589]) {
        for (const side of [-1, 1])
          box(x + edge, 0.826, z, 0.027, 1.893, 0.026, galvanized).rotation.x =
            side * 0.64;
        box(x + edge, 1.595, z, 0.11, 0.092, 1.38, "dark");
      }
      // Recirculation riser brackets tie the vertical run into the skid.
      for (const h of [0.724, 2.182]) {
        box(1.611, h, z - 0.147, 0.28, 0.076, 0.117, galvanized);
        box(1.61, h, z - 0.383, 0.068, 0.085, 0.466, "steel");
      }
      box(1.61, 1.219, z - 0.608, 0.112, 2.434, 0.111, "dark");
      box(1.61, 0.036, z - 0.608, 0.293, 0.072, 0.286, "steel");
      for (const height of [0.23, 1.4])
        box(0.897, height, z - 0.605, 1.408, 0.063, 0.078, galvanized);
      // Instrumentation trunk and capped pressure taps.
      for (let j = 0; j < 3; j++) {
        const y = 0.901 + j * 0.632;
        const dx = 0.227 + 0.131 * j;
        pipe(
          [
            [x - dx + 0.024, y, z],
            [x - 0.649, y, z],
            [x - 0.649, y, z + 0.266],
          ],
          0.019,
          inox
        );
        cyl(x - 0.649, y, z + 0.261, 0.049, 0.102, gasket, "z", 16);
        cyl(x - 0.649, y, z + 0.312, 0.043, 0.015, galvanized, "z", 16);
      }
      cyl(x - 0.647, 1.265, z, 0.017, 2.376, inox, "y", 12);
      cone(x, 0.497, z, 0.239, 0.091, 0.381, "teal");
      const chambers = [
        [0.685, 1.199, 0.239],
        [1.334, 1.868, 0.376],
        [2.021, 2.606, 0.526],
      ];
      chambers.forEach(([bottom, top, radius], index) => {
        if (index) {
          const [, previousTop, previousRadius] = chambers[index - 1];
          cone(
            x,
            (previousTop + bottom) / 2,
            z,
            radius,
            previousRadius,
            bottom - previousTop,
            "steel"
          );
        }
        const height = top - bottom;
        // Steel shell revealed in section, thin retaining rings and tie bolts.
        profile(
          x,
          bottom,
          z,
          [
            [radius, 0],
            [radius + 0.025, 0],
            [radius + 0.025, height],
            [radius, height],
            [radius, 0],
          ],
          "steel",
          1.755,
          3.414
        );
        cyl(x, (top + bottom) / 2, z, radius, height, "glass");
        for (const h of [top, bottom]) {
          cyl(x, h, z, radius + 0.063, 0.039, inox);
          cyl(x, h, z, radius + 0.064, 0.008, gasket);
          studs(x, h + 0.024, z, radius + 0.044, 12 + 4 * index, 0.012);
        }
        for (const a of [1.755, 2.73, 4.033, 5.169]) {
          const dx = (radius + 0.027) * Math.sin(a),
            dz = (radius + 0.027) * Math.cos(a);
          cyl(
            x + dx,
            (top + bottom) * 0.5,
            z + dz,
            0.013,
            height,
            inox,
            "y",
            8
          );
        }
        // Separate clouds drift independently in the upflow, keeping the
        // coarsest fraction near the base instead of rotating the bed as a unit.
        for (let j = 0; j < 5; j++) {
          const bed = k.group(x, bottom, z, () => {
            for (let i = 0; i < 31; i++) {
              const seed = i * 5 + j;
              const a = seed * 2.39996,
                d = 0.828 * radius * Math.sqrt((seed + 1) / 155);
              const r =
                (0.025 - index * 0.0039) * (0.88 + 0.19 * Math.sin(i * 35.9));
              const u = 0.5 + 0.5 * Math.sin(seed * 37.11);
              const h = 0.069 + u * u * (height - 0.157);
              const grain = cone(
                Math.sin(a) * d,
                h,
                Math.cos(a) * d,
                r * 0.668,
                r,
                1.71 * r,
                [mineral, "#d1ba8e", "#efe6ce"][seed % 3],
                5
              );
              grain.rotation.set(a, h, a * 0.7);
            }
          });
          k.ticks.push(t => {
            const phase = t * (0.981 + 0.13 * j) + index * 2.371 + j * 1.487;
            bed.position.x = x + 0.009 * Math.cos(phase);
            bed.position.z = z + 0.006 * Math.sin(phase);
            bed.position.y =
              bottom + 0.039 * Math.sin(phase) + 0.008 * Math.cos(phase * 2.3);
            bed.rotation.y =
              0.16 * Math.sin(phase * 0.337) + t * (j % 2 ? 0.057 : -0.033);
          });
        }
      });
      cone(x, 2.693, z, 0.219, 0.55, 0.156, "steel");
      cyl(x, 2.796, z, 0.228, 0.076, "steel");
      studs(x, 2.844, z, 0.201, 12, 0.014);
      ring(x, 2.788, z, 0.226, 0.008, gasket);
      // Access deck skirts the reactor rather than passing through it.
      box(-0.391, 1.596, 0.542, 1.692, 0.045, 0.374, galvanized);
      for (let n = 0; n < 44; n++)
        box(-1.222 + n * 0.0384, 1.628, 0.542, 0.013, 0.027, 0.373, "steel");
      box(-0.391, 1.642, 0.724, 1.694, 0.085, 0.016, galvanized);
      rail(-1.207, 0.703, -0.103, 0.703, 1.648);
      rail(-1.207, 0.366, -1.207, 0.703, 1.648);
      ladder(0.231, 0, 0.733, 1.91);
      pump(1.327, 0, 0.874, 0.952);
      pipe(
        [
          [0.994, 0.62, 0.922],
          [0.994, 1.003, 0.922],
          [0.994, 1.003, z],
          [x + 0.229, 1.003, z],
        ],
        0.066,
        "blue",
        true
      );
      pipe(
        [
          [x, 2.805, z],
          [x, 2.986, z],
          [1.609, 2.986, z],
          [1.609, 0.318, z],
          [0.583, 0.318, z],
          [0.583, 0.318, 0.874],
          [0.778, 0.318, 0.874],
        ],
        0.072,
        "blue",
        true
      );
      for (const h of [0.674, 2.216])
        cyl(1.609, h, z, 0.102, 0.072, "dark", "y", 16);
      // Fresh feed joins the circulating liquid beside the pump.
      pipe(
        [
          [1.963, 0.012, z],
          [1.963, 0.318, z],
          [1.61, 0.318, z],
        ],
        0.066,
        "blue"
      );
      box(1.609, 0.134, z, 0.291, 0.266, 0.284, "concrete");
      drum(-1.646, -0.629, 0.347, 1.376, "light");
      for (const h of [0.45, 1.046])
        cyl(-1.646, h, -0.629, 0.36, 0.062, "teal");
      pipe(
        [
          [-1.644, 1.516, -0.629],
          [-1.644, 1.812, -0.629],
          [-1.644, 1.812, z],
          [x - 0.343, 1.812, z],
        ],
        0.042,
        "amber",
        true
      );
      gauge(-1.409, 2.025, z);
      pipe(
        [
          [x, 0.375, z],
          [x, 0.281, z],
          [x, 0.281, 0.92],
        ],
        0.089,
        "teal"
      );
      box(x, 0.098, 1.077, 0.627, 0.195, 0.54, "steel");
      cone(x, 0.219, 1.092, 0.109, 0.237, 0.091, mineral);
      panel(-1.46, 0.921);
      break;
    }

    case "fertilizer": {
      // Bulk storage, weigh hopper and a bag filling line.
      frame(-1.078, -0.291, 1.169, 1.781, 1.123);
      braces(-1.078, -0.864, 1.17, 1.781);
      studs(-1.078, 2.499, -0.291, 0.538, 24, 0.014);
      ring(-1.078, 1.669, -0.291, 0.452, 0.021, galvanized);
      box(-0.572, 1.034, -0.828, 0.072, 1.398, 0.081, "steel");
      box(-0.821, 1.17, -0.828, 0.502, 0.122, 0.14, gasket);
      pipe(
        [
          [-1.068, 1.087, -0.342],
          [-1.068, 1.087, -0.815],
          [-0.539, 1.087, -0.815],
        ],
        0.034,
        "steel"
      );
      cone(-1.078, 1.437, -0.291, 0.544, 0.109, 0.637, "steel");
      cyl(-1.078, 2.116, -0.291, 0.555, 0.74, "light");
      for (const y of [1.79, 2.345, 2.468])
        cyl(-1.078, y, -0.291, 0.569, 0.049, "green");
      cone(-1.078, 2.54, -0.291, 0.142, 0.562, 0.12, "teal");
      cyl(-1.078, 2.619, -0.291, 0.126, 0.101, "dark");
      ladder(-1.804, 0, -0.138, 2.389);
      for (const y of [0.58, 1.295, 2.264])
        box(-1.654, y, -0.171, 0.31, 0.045, 0.048, "steel");
      cyl(-1.078, 1.077, -0.291, 0.092, 0.176, "dark");
      frame(-0.25, -0.291, 2.953, 0.288, 0.623);
      box(-0.25, 0.314, -0.291, 3.215, 0.107, 0.581, belt);
      for (const z of [-0.623, 0.041]) {
        box(-0.25, 0.307, z, 3.26, 0.11, 0.061, "teal");
        for (let i = 0; i < 13; i++)
          cyl(-1.737 + i * 0.249, 0.321, z, 0.038, 0.087, "steel", "z", 10);
      }
      for (const x of [-1.078, -0.384, 0.31, 1.004]) {
        const bag = profile(
          x,
          0.365,
          -0.291,
          [
            [0, 0],
            [0.162, 0],
            [0.201, 0.034],
            [0.213, 0.145],
            [0.207, 0.373],
            [0.187, 0.469],
            [0.184, 0.484],
            [0, 0.484],
          ],
          "#e2dfcf"
        );
        bag.scale.z = 0.726;
        cyl(x, 0.579, -0.291, 0.214, 0.041, "green").scale.z = 0.158;
        for (let i = 0; i < 3; i++)
          box(
            x - 0.013,
            0.724 - i * 0.027,
            -0.141,
            0.168 - i * 0.024,
            0.013,
            0.012,
            "dark"
          );
        if (x > -1) {
          box(x, 0.847, -0.291, 0.394, 0.153, 0.171, "light");
          box(x, 0.939, -0.291, 0.415, 0.039, 0.067, "green");
        } else cyl(x, 0.852, -0.291, 0.164, 0.013, mineral).scale.z = 0.122;
      }
      for (let i = 0; i < 4; i++) {
        const grains = k.group(-1.078, 0, -0.291, () => {
          for (let j = 0; j < 3; j++) {
            const a = 2.37 * j + i;
            ball(
              Math.cos(a) * 0.041,
              0.009 * j,
              Math.sin(a) * 0.043,
              0.018,
              mineral
            );
          }
        });
        k.ticks.push(t => {
          grains.position.y = 0.985 - 0.171 * ((t * 3.2 + i / 4) % 1);
        });
      }
      for (const z of [0.484, 0.881, 1.278])
        box(1.072, 0.084, z, 1.411, 0.158, 0.151, bronze);
      box(1.072, 0.181, 0.881, 1.437, 0.053, 1.047, "#c99d67");
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 4; i++) {
          const x = 0.73 + (i % 2) * 0.68,
            z = 0.635 + Math.floor(i / 2) * 0.487;
          box(x, 0.309 + j * 0.209, z, 0.64, 0.198, 0.467, "light");
          box(x, 0.309 + j * 0.209, z, 0.165, 0.201, 0.47, "green");
        }
      }
      panel(-1.355, 0.947);
      break;
    }

    case "cooling": {
      // Induced-draught cells, open on one face to reveal the spray and basin.
      k.tank(-0.075, 0, -0.236, 3.704, 0.335, 1.945, "water");
      box(-0.075, 1.976, -0.236, 3.74, 0.123, 2.03, "steel");
      for (let j = 0; j < 44; j++)
        box(-1.888 + j * 0.084, 2.041, -0.236, 0.013, 0.018, 1.996, galvanized);
      for (let j = 0; j < 5; j++)
        box(-0.075, 2.044, -1.189 + j * 0.472, 3.684, 0.019, 0.018, galvanized);
      for (const x of [-1.871, -0.075, 1.721]) {
        for (const sign of [-1, 1])
          box(x, 1.172, -0.215, 0.024, 2.051, 0.032, galvanized).rotation.x =
            sign * 0.929;
      }
      for (const x of [-1.871, -0.075, 1.721]) {
        for (const z of [-1.122, 0.66]) {
          box(x, 1.136, z, 0.101, 1.681, 0.105, "dark");
        }
        for (let i = 0; i < 10; i++)
          box(
            x,
            0.68 + 0.127 * i,
            -0.236,
            0.084,
            0.095,
            1.738,
            "concrete"
          ).rotation.z = -0.29;
      }
      for (const x of [-0.973, 0.823]) {
        box(x, 1.132, -1.125, 1.77, 1.568, 0.072, "concrete");
        box(x, 1.847, 0.688, 1.76, 0.182, 0.128, "teal");
        box(x, 0.566, 0.688, 1.76, 0.075, 0.112, "dark");
        for (let i = 0; i < 20; i++)
          box(
            x - 0.81 + i * 0.085,
            1.09,
            -0.381,
            0.06,
            0.752,
            1.327,
            "#407a77"
          );
        if (x < 0) {
          for (let i = 0; i < 9; i++)
            box(
              x,
              0.674 + i * 0.127,
              0.683,
              1.711,
              0.096,
              0.11,
              "light"
            ).rotation.x = 0.39;
        } else {
          cyl(x, 1.652, 0.48, 0.056, 1.702, "blue", "x");
          for (let i = 0; i < 6; i++) {
            const px = x - 0.715 + i * 0.286;
            cone(px, 1.545, 0.48, 0.028, 0.075, 0.12, "steel", 12);
            for (let n = 0; n < 5; n++) {
              const angle = (n * turn) / 5;
              const water = cyl(
                px + 0.069 * Math.cos(angle),
                0.854,
                0.478 + 0.072 * Math.sin(angle),
                0.004,
                1.27,
                "clear",
                "y",
                5
              );
              water.rotation.z = 0.105 * Math.cos(angle);
              water.rotation.x = -0.105 * Math.sin(angle);
            }
          }
          // Droplets accelerate and spread as they fall into the collection basin.
          for (let j = 0; j < 9; j++) {
            const spray = k.group(x, 1.48, 0.48, () => {
              for (let i = 0; i < 6; i++) {
                for (let n = 0; n < 3; n++) {
                  const a = turn * (n / 3 + 0.091 * j + i * 0.173);
                  cone(
                    -0.715 + i * 0.286 + 0.116 * Math.cos(a),
                    0.041 * Math.sin(a * 2),
                    0.108 * Math.sin(a),
                    0.004,
                    0.008,
                    0.045,
                    "clear",
                    5
                  );
                }
              }
            });
            k.ticks.push(t => {
              const u = (t * 1.611 + j / 9) % 1;
              spray.position.y = 1.479 - 1.237 * (0.203 * u + 0.797 * u * u);
              spray.scale.z = 0.131 + 0.869 * u;
              spray.scale.y = 0.625 + 0.852 * u;
            });
          }
          bubbles(x, 0.245, 0.46, 1.42, 0.241, 16);
        }
        // Bell-mouth shrouds, retaining bolts, swept blades and concentric guard.
        profile(
          x,
          2.046,
          -0.236,
          [
            [0.736, 0],
            [0.702, 0.078],
            [0.67, 0.157],
            [0.657, 0.262],
            [0.663, 0.309],
            [0.692, 0.321],
            [0.692, 0.331],
            [0.648, 0.326],
            [0.633, 0.29],
            [0.636, 0.16],
            [0.666, 0.051],
            [0.697, 0],
          ],
          "steel"
        );
        cyl(x, 2.063, -0.236, 0.693, 0.023, gasket, "y", 64);
        studs(x, 2.072, -0.236, 0.745, 24, 0.012);
        ring(x, 2.076, -0.236, 0.739, 0.022, galvanized);
        rotor(x, 2.225, -0.236, "y", x > 0 ? -2.551 : -2.633, () => {
          cyl(0, 0, 0, 0.122, 0.133, inox);
          cyl(0, 0.074, 0, 0.106, 0.026, galvanized);
          studs(0, 0.097, 0, 0.081, 7, 0.012);
          for (let j = 0; j < 7; j++) {
            const a = (turn * j) / 7;
            const wing = profile(
              0,
              0,
              0,
              [
                [0.107, -0.021],
                [0.246, -0.019],
                [0.614, -0.01],
                [0.619, 0.006],
                [0.247, 0.018],
                [0.107, 0.021],
              ],
              "#dae2e1",
              a,
              0.248
            );
            wing.rotation.set(0.047 * Math.sin(a), 0, 0.051 * Math.cos(a));
          }
        });
        for (let i = 1; i < 7; i++)
          ring(x, 2.376, -0.236, i * 0.096, 0.005, gasket);
        for (let i = 0; i < 6; i++)
          box(x, 2.372, -0.236, 0.012, 0.012, 1.34, gasket).rotation.y =
            (turn * i) / 12;
      }
      rail(-1.886, -1.192, 1.72, -1.192, 2.031);
      rail(-1.886, 0.694, 1.244, 0.694, 2.031);
      ladder(1.489, 0, 0.783, 2.209);
      pipe(
        [
          [-1.89, 0.026, 1.148],
          [-1.89, 0.265, 1.148],
          [-0.201, 0.265, 1.148],
          [-0.201, 1.645, 1.148],
          [-0.201, 1.645, 0.461],
          [0.095, 1.645, 0.461],
        ],
        0.097,
        "blue",
        true
      );
      valve(-0.981, 0.265, 1.148);
      pipe(
        [
          [0.496, 0.197, 0.696],
          [0.496, 0.197, 1.204],
          [1.932, 0.197, 1.204],
          [1.932, 0.016, 1.204],
        ],
        0.081,
        "teal",
        true
      );
      for (const x of [-1.469, -0.51, 1.65])
        box(x, 0.098, 1.175, 0.148, 0.195, 0.229, "concrete");
      break;
    }

    case "gas": {
      // Polishing columns and a compact gas separation skid. Piping colours
      // distinguish the collected biogas from the purified product.
      for (const x of [-1.485, -0.515]) {
        const z = -0.648;
        cyl(x, 1.222, z, 0.398, 1.941, "steel");
        ball(x, 2.181, z, 0.397, "steel").scale.y = 0.23;
        cyl(x, 0.16, z, 0.433, 0.307, "dark");
        cyl(x, 2.407, z, 0.139, 0.087, "dark");
        for (const y of [0.41, 0.931, 1.643, 2.13])
          cyl(x, y, z, 0.418, 0.046, "teal");
        cyl(x, 1.184, -0.205, 0.145, 0.115, "dark", "z", 16);
        cyl(x, 1.184, -0.143, 0.119, 0.029, "amber", "z", 16);
        for (let j = 0; j < 8; j++)
          cyl(
            x + 0.102 * Math.cos((turn * j) / 8),
            1.184 + 0.102 * Math.sin((turn * j) / 8),
            -0.121,
            0.011,
            0.021,
            "dark",
            "z",
            6
          );
        pipe(
          [
            [x, 2.452, z],
            [x, 2.688, z],
            [x, 2.688, -0.932],
          ],
          0.054,
          "green"
        );
        pipe(
          [
            [x, 0.686, -0.42],
            [x, 0.686, 0.513],
          ],
          0.06,
          "amber"
        );
      }
      pipe(
        [
          [-1.931, 0.036, 0.513],
          [-1.931, 0.686, 0.513],
          [-0.513, 0.686, 0.513],
        ],
        0.061,
        "amber",
        true
      );
      valve(-1.068, 0.686, 0.513);
      for (const x of [-1.582, -0.533])
        box(x, 0.324, 0.514, 0.083, 0.648, 0.079, "dark");
      frame(0.919, -0.269, 1.31, 1.868, 1.11);
      braces(0.919, -0.824, 1.31, 1.868);
      for (const x of [-1.485, -0.515]) {
        for (const y of [0.41, 0.931, 1.643, 2.13])
          studs(x, y + 0.029, -0.648, 0.407, 18, 0.009);
        ring(x, 1.904, -0.648, 0.399, 0.012, galvanized);
      }
      for (let i = 0; i < 5; i++) {
        const y = 0.375 + i * 0.318;
        for (const z of [-0.537, 0.025]) {
          cyl(0.925, y, z, 0.133, 1.359, "light", "x", 16);
          for (const x of [0.26, 1.59])
            cyl(x, y, z, 0.14, 0.087, "green", "x", 14);
          cyl(0.92, y, z, 0.137, 0.039, "steel", "x", 12);
          cyl(0.933, y, z, 0.047, 1.753, "dark", "x", 10);
        }
      }
      for (const z of [-0.537, 0.025]) {
        cyl(0.059, 0.996, z, 0.057, 1.332, "steel", "y", 12);
        cyl(1.798, 0.996, z, 0.057, 1.329, "green", "y", 12);
      }
      pipe(
        [
          [-1.485, 2.683, -0.933],
          [0.059, 2.683, -0.933],
          [0.059, 2.683, 0.025],
          [0.059, 1.623, 0.025],
        ],
        0.064,
        "steel",
        true
      );
      cyl(0.059, 1.643, -0.256, 0.056, 0.574, "steel", "z", 12);
      pipe(
        [
          [1.798, 0.376, -0.537],
          [1.798, 0.376, 0.93],
          [0.236, 0.376, 0.93],
          [0.236, 0.027, 0.93],
        ],
        0.079,
        "green",
        true
      );
      gauge(1.398, 0.635, 0.93);
      valve(0.793, 0.376, 0.93);
      panel(-0.236, 1.163);
      break;
    }

    case "organics": {
      // Purple organics bags at receiving, then a cutaway pulper and transfer.
      frame(-1.187, -0.394, 1.093, 1.449, 1.007);
      braces(-1.187, -0.892, 1.093, 1.449);
      studs(0.812, 1.621, -0.394, 0.703, 24, 0.015);
      ring(0.812, 0.497, -0.394, 0.717, 0.018, galvanized);
      for (const side of [-1, 1])
        box(0.812 + 0.65 * side, 1.017, -0.12, 0.026, 1.067, 0.029, galvanized);
      cone(-1.187, 1.092, -0.394, 0.618, 0.183, 0.713, "steel", 8);
      cyl(-1.187, 1.613, -0.394, 0.619, 0.334, "teal", "y", 8);
      cyl(-1.187, 1.774, -0.394, 0.63, 0.052, "dark", "y", 8);
      cyl(-1.187, 1.795, -0.394, 0.58, 0.023, "sludge", "y", 8);
      for (let i = 0; i < 7; i++) {
        const x = -1.187 + Math.cos(2.4 * i) * 0.16 * Math.sqrt(i);
        const z = -0.394 + Math.sin(2.4 * i) * 0.16 * Math.sqrt(i);
        const y = 1.871 + Math.cos(i * 3) * 0.071;
        const hue = i % 2 ? "#8c62ab" : "#6e418d";
        ball(x, y, z, 0.154, hue).scale.y = 0.195;
        cone(x, y + 0.192, z, 0.073, 0.019, 0.082, hue, 7);
      }
      cyl(-0.53, 0.638, -0.394, 0.168, 1.611, "dark", "x");
      for (const x of [-1.263, -0.731, -0.207, 0.205])
        cyl(x, 0.638, -0.394, 0.183, 0.05, "steel", "x");
      frame(0.812, -0.394, 1.181, 0.338, 1.197);
      cyl(0.812, 0.399, -0.394, 0.735, 0.227, "teal");
      cyl(0.812, 1.021, -0.394, 0.706, 1.033, "glass");
      cyl(0.812, 0.757, -0.394, 0.694, 0.522, "sludge");
      cyl(0.812, 1.57, -0.394, 0.721, 0.079, "steel");
      cyl(0.812, 1.618, -0.394, 0.687, 0.022, "teal");
      cyl(0.812, 1.846, -0.394, 0.195, 0.439, "green");
      for (let i = 0; i < 6; i++)
        cyl(0.812, 1.667 + i * 0.064, -0.394, 0.22, 0.027, "teal");
      rotor(0.812, 1.084, -0.394, "y", 1.31, () => {
        cyl(0, 0.156, 0, 0.043, 0.785, "steel");
        for (const a of [0, Math.PI / 2])
          box(0, 0, 0, 0.953, 0.084, 0.046, "steel").rotation.y = a;
        for (let i = 0; i < 33; i++) {
          const a = 2.4 * i,
            r = 0.588 * Math.sqrt((i + 1) / 33);
          box(
            r * Math.sin(a),
            -0.055,
            r * Math.cos(a),
            0.063,
            0.042,
            0.104,
            ["green", bronze, "amber", orange][i % 4]
          ).rotation.y = a;
        }
      });
      pipe(
        [
          [1.351, 0.539, -0.394],
          [1.883, 0.539, -0.394],
          [1.883, 0.539, 0.915],
          [1.883, 0.268, 0.915],
          [0.683, 0.268, 0.915],
        ],
        0.082,
        "sludge",
        true
      );
      valve(1.369, 0.268, 0.915, 0.859);
      panel(-1.435, 0.772);
      // Rotate the pump so that the pulp enters at the suction flange.
      k.group(0.221, 0, 0.914, () => pump(0, 0, 0, 0.802)).rotation.y = Math.PI;
      pipe(
        [
          [0.502, 0.524, 0.874],
          [0.502, 0.767, 0.874],
          [-0.697, 0.767, 0.874],
          [-0.697, 0.032, 0.874],
        ],
        0.065,
        "sludge",
        true
      );
      break;
    }

    case "construction": {
      // A crane and unfinished basin keep an expansion visually distinct from
      // a process unit already in operation.
      box(0.37, 0.064, -0.11, 2.766, 0.128, 1.783, "concrete");
      for (const x of [-0.943, 1.688]) {
        box(x, 0.543, -0.11, 0.139, 0.988, 1.798, "concrete");
        for (let n = 0; n < 6; n++)
          cyl(x, 1.17, -0.881 + n * 0.308, 0.012, 0.34, "dark", "y", 6);
      }
      box(0.368, 0.542, -0.96, 2.655, 0.989, 0.138, "concrete");
      for (let i = 0; i < 14; i++)
        cyl(-0.782 + i * 0.18, 0.518, 0.72, 0.013, 1.018, "dark", "y", 6);
      for (let i = 0; i < 5; i++)
        cyl(0.37, 0.276 + i * 0.132, 0.711, 0.016, 2.473, bronze, "x", 6);
      for (let i = 0; i < 4; i++) {
        const x = 1.294 - i * 0.357;
        box(x, 0.466, 0.801, 0.353, 0.926, 0.063, "#d2a86e");
        box(x, 0.461, 0.851, 0.048, 0.92, 0.053, bronze);
      }
      for (const z of [-0.523, -0.141, 0.241]) {
        cyl(1.074, 0.314, z, 0.172, 0.828, "steel", "x", 20);
        cyl(1.495, 0.314, z, 0.131, 0.025, "dark", "x", 20);
      }
      box(-1.516, 0.121, -0.584, 0.702, 0.241, 0.703, "dark");
      const mast = k.group(-1.516, 0.22, -0.584, () => {
        for (const a of [-0.149, 0.149]) {
          for (const b of [-0.149, 0.149])
            box(a, 1.109, b, 0.049, 2.218, 0.049, "amber");
          for (let i = 0; i < 7; i++) {
            const angle = i % 2 ? -0.77 : 0.77;
            box(
              0,
              0.156 + i * 0.317,
              a,
              0.035,
              0.442,
              0.035,
              "amber"
            ).rotation.z = angle;
            box(
              a,
              0.156 + i * 0.317,
              0,
              0.035,
              0.442,
              0.035,
              "amber"
            ).rotation.x = angle;
          }
        }
      });
      cyl(mast.position.x, 2.469, mast.position.z, 0.268, 0.146, "dark");
      box(-1.224, 2.368, -0.491, 0.332, 0.363, 0.345, "amber");
      box(-1.225, 2.407, -0.481, 0.339, 0.219, 0.361, "#38657a");
      for (const z of [-0.724, -0.451]) {
        for (const y of [2.577, 2.83])
          box(-0.31, y, z, 3.457, 0.049, 0.045, "amber");
        for (let i = 0; i < 14; i++) {
          box(
            -1.915 + i * 0.247,
            2.703,
            z,
            0.034,
            0.354,
            0.032,
            "amber"
          ).rotation.z = i % 2 ? -0.766 : 0.766;
        }
      }
      box(-1.899, 2.383, -0.588, 0.252, 0.337, 0.412, "concrete");
      box(-1.899, 2.566, -0.588, 0.29, 0.095, 0.457, "amber");
      const trolley = k.group(0.179, 2.52, -0.583, () => {
        box(0, 0, 0, 0.28, 0.113, 0.379, "dark");
        for (const x of [-0.072, 0.072])
          cyl(x, -0.415, 0, 0.012, 0.83, "dark", "y", 6);
        box(0, -0.818, 0, 0.203, 0.135, 0.154, "amber");
        pipe(
          [
            [0, -0.85, 0],
            [0, -0.998, 0],
            [0.097, -0.998, 0],
            [0.097, -0.955, 0],
          ],
          0.019,
          "dark"
        );
      });
      k.ticks.push(t => {
        trolley.position.x = 0.312 + 0.611 * Math.sin(t * 0.486);
      });
      for (const x of [-1.523, -0.551, 0.421, 1.393]) {
        box(x, 0.086, 1.176, 0.253, 0.142, 0.341, "dark");
        box(x, 0.293, 1.176, 0.065, 0.473, 0.083, "steel");
        box(x, 0.471, 1.176, 0.948, 0.159, 0.103, "light");
        for (let i = 0; i < 4; i++)
          box(
            x - 0.35 + 0.229 * i,
            0.469,
            1.176,
            0.123,
            0.153,
            0.114,
            orange
          ).rotation.z = -0.41;
      }
      break;
    }
  }
}
