import type { Kit } from "./kit";

/** Cutaways use the same scale within a stage. Walls facing the learner are opened for visibility. */
export function buildDrinking(key: string, k: Kit) {
  const { box, cyl, cone, pipe, pump, tank, ladder, rotor, valve, rail, bubbles } = k;
  const slab = (x: number, z: number, w: number, d: number) => box(x, 0.075, z, w, 0.15, d, "concrete");
  function cabinet(x: number, z: number) {
    box(x, 0.495, z, 0.57, 0.99, 0.37, "light");
    box(x, 0.064, z, 0.59, 0.128, 0.39, "dark");
    box(x, 0.69, z + 0.19, 0.42, 0.24, 0.04, "dark");
    box(x, 0.69, z + 0.213, 0.37, 0.18, 0.01, "#4fa4a7");
    for (const [i, color] of ["green", "red", "amber"].entries())
      cyl(x + i * 0.123 - 0.123, 0.43, z + 0.2, 0.035, 0.04, color, "z", 12);
    for (let i = 0; i < 4; i++) box(x, 0.2 + 0.035 * i, z + 0.19, 0.28, 0.012, 0.01, "steel");
  }
  function vessel(x: number, z: number, r: number, h: number, color: string) {
    cyl(x, h * 0.5, z, r, h, color);
    for (const scale of [0.07, 0.92]) cyl(x, h * scale, z, r + 0.022, 0.05, "steel");
    cone(x, h + 0.06, z, 0.115, r, 0.135, color);
    cyl(x, h + 0.148, z, 0.12, 0.064, "dark");
  }
  function rack(x: number, z: number, w: number, h: number, d: number) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) box(x + (a * w) / 2, h / 2, z + (b * d) / 2, 0.062, h, 0.062, "dark");
      for (const y of [0.105, h]) {
        box(x, y, z + (a * d) / 2, w, 0.079, 0.068, "dark");
        box(x + (a * w) / 2, y, z, 0.068, 0.079, d, "dark");
      }
    }
  }
  switch (key) {
    case "intake": {
      box(-1.05, 0.395, 0, 2.04, 0.79, 2.96, "water");
      for (let i = 0; i < 27; i++) {
        const px = -1.112 + 0.9 * Math.cos(i * 2.535);
        box(
          px,
          0.797,
          1.37 * Math.sin(i * 8.443),
          0.1 + 0.125 * (1 + Math.cos(i * 48)),
          0.009,
          0.019,
          "clear"
        );
      }
      box(0.28, 0.53, 0, 0.66, 1.06, 2.96, "concrete");
      for (let i = 0; i < 23; i++)
        box(-0.075, 0.913, (i - 11) * 0.11, 0.096, 0.56, 0.023, "dark").rotation.z = -0.24;
      rail(0.32, -1.42, 0.32, 1.42, 1.06);
      for (const z of [-0.71, 0.71]) {
        cyl(-1.27, 0.874, z, 0.29, 0.26, "dark");
        for (let j = 0; j < 11; j++) {
          const a = (j * 2 * Math.PI) / 11;
          cyl(-1.27 + 0.275 * Math.sin(a), 0.956, z + 0.275 * Math.cos(a), 0.028, 0.24, "steel", "y", 8);
        }
        cyl(-1.27, 1.069, z, 0.31, 0.045, "teal");
        pipe(
          [
            [-1.25, 0.934, z],
            [-0.69, 0.934, z],
            [-0.69, 1.34, z],
            [0.79, 1.34, z],
            [0.79, 0.483, z],
            [1.067, 0.483, z],
          ],
          0.086,
          "blue",
          true
        );
        slab(1.34, z, 1.38, 0.85);
        pump(1.52, 0.15, z, 0.95);
        pipe(
          [
            [1.19, 0.78, z + 0.047],
            [1.19, 1.012, z + 0.047],
            [2.075, 1.012, z + 0.047],
          ],
          0.075,
          "teal",
          true
        );
      }
      break;
    }
    case "well": {
      for (const [h, y, c] of [
        [0.47, 0.235, "#917662"],
        [0.39, 0.665, "#83c9d0"],
        [0.33, 1.025, "#d1b48e"],
        [0.13, 1.255, "#729069"],
      ] as const)
        box(-0.927, y, 0, 2.24, h, 2.56, c);
      for (const z of [-0.91, 0.91]) {
        pipe(
          [
            [0.035, 0.629, z],
            [0.227, 0.629, z],
            [0.227, 1.86, z],
            [1.274, 1.86, z],
            [1.274, 1.49, z],
          ],
          0.073,
          "blue",
          true
        );
        cyl(0.153, 1.36, z, 0.191, 0.145, "dark");
        cyl(0.153, 1.55, z, 0.153, 0.27, "steel");
        cyl(0.153, 1.744, z, 0.186, 0.158, "teal");
        valve(0.722, 1.86, z, 0.83);
        vessel(1.274, z, 0.368, 1.38, "light");
        pipe(
          [
            [1.274, 0.21, z],
            [1.274, 0.21, z * 0.38],
            [2.07, 0.21, z * 0.38],
          ],
          0.067,
          "teal",
          true
        );
        for (let i = 0; i < 8; i++) cyl(0.227, 0.464 + i * 0.055, z, 0.085, 0.02, "steel");
      }
      cabinet(1.87, 0);
      break;
    }
    case "pump": {
      for (const z of [-1.025, 0, 1.025]) {
        slab(0, z, 2.11, 0.94);
        pump(0.035, 0.15, z, 1.53);
        pipe(
          [
            [-1.832, 0.662, z],
            [-0.798, 0.662, z],
          ],
          0.128,
          "blue",
          true
        );
        for (const x of [-1.01, -1.48]) cyl(x, 0.662, z, 0.169, 0.069, "steel", "x");
        valve(-1.254, 0.662, z, 1.13);
        pipe(
          [
            [-0.5, 1.14, z + 0.078],
            [-0.5, 1.53, z + 0.078],
            [1.826, 1.53, z + 0.078],
          ],
          0.114,
          "teal",
          true
        );
        valve(0.426, 1.53, z + 0.078, 1.28);
        for (const x of [0.068, 0.802]) cyl(x, 1.53, z + 0.078, 0.16, 0.078, "steel", "x");
        for (const x of [-1.835, 1.83])
          box(x, x < 0 ? 0.29 : 0.707, z, 0.127, x < 0 ? 0.58 : 1.414, 0.154, "dark");
      }
      for (const [x, h, c] of [
        [-1.83, 0.662, "blue"],
        [1.83, 1.53, "teal"],
      ] as const)
        cyl(x, h, 0, 0.194, 2.84, c, "z");
      break;
    }
    case "mix": {
      tank(-0.015, 0, 0, 3.98, 1.15, 2.56, "#8bb6aa");
      for (const x of [-0.81, 0.55]) box(x, 0.637, 0, 0.072, 1.15, 2.412, "concrete");
      for (const [i, x] of [-1.38, -0.135, 1.224].entries()) {
        box(x, 1.248, 0, 0.325, 0.125, 2.62, "steel");
        cyl(x, 1.5, 0, 0.16, 0.426, "teal");
        cyl(x, 1.709, 0, 0.178, 0.062, "dark");
        for (let j = 0; j < 6; j++) cyl(x, 1.353 + j * 0.047, 0, 0.175, 0.018, "#175961");
        for (const z of [-0.723, 0.728]) {
          box(x, 1.33, z, 0.253, 0.112, 0.19, "dark");
          rotor(x, 0.65, z, "y", 1.75 / (i + 1), () => {
            cyl(0, 0.083, 0, 0.033, 1.183, "steel");
            for (const y of [-0.29, 0.05]) box(0, y, 0, 0.787, 0.133, 0.043, "teal");
            for (const dx of [-0.322, 0.322]) box(dx, -0.127, 0, 0.114, 0.474, 0.038, "teal");
          });
          bubbles(x, 1.046, z, 0.82, 0.885, 14, "foam");
        }
      }
      rail(-1.95, -1.24, 1.95, -1.24, 1.15);
      pipe(
        [
          [-2.07, 0.45, 1.362],
          [-1.78, 0.45, 1.362],
          [-1.78, 1.687, 1.362],
          [-1.78, 1.687, 0.18],
          [-1.78, 1.06, 0.18],
        ],
        0.044,
        "amber",
        true
      );
      break;
    }
    case "settle":
    case "filter":
    case "carbon": {
      const settling = key === "settle",
        carbon = key === "carbon";
      const h = settling ? 1.2 : 1.535;
      tank(-0.285, 0, -0.03, 3.366, h, 2.619, settling ? "#76b5ba" : "water");
      if (settling) {
        for (let i = 0; i < 12; i++)
          box(-1.46 + i * 0.2, 0.624, 0, 0.033, 0.765, 2.21, "steel").rotation.z = 0.34;
        box(-0.285, 0.148, 0, 3.174, 0.115, 2.31, "sludge");
      } else {
        const layers = carbon
          ? ["#616b65", "#372f2a", "#24383c", "#22343c"]
          : ["#756a5d", "#ddbf8b", "#ccc4a9", "#3d4748"];
        layers.forEach((c, i) => box(-0.282, 0.207 + i * 0.203, -0.037, 3.157, 0.201, 2.375, c));
        for (let i = 0; i < 16; i++) cyl(-1.747 + i * 0.194, 0.127, 1.161, 0.061, 0.09, "dark", "z", 12);
      }
      for (let i = 0; i < 3; i++) {
        const x = -1.329 + 1.054 * i;
        box(x, h - 0.037, 0, 0.159, 0.174, 2.48, "steel");
        box(x, h + 0.052, 0, 0.109, 0.012, 2.428, "dark");
        bubbles(x - 0.224, h - 0.104, -0.15, 0.31, 1.975, 16);
      }
      box(-0.285, h + 0.04, -1.201, 3.44, 0.105, 0.412, "steel");
      rail(-1.951, -1.352, 1.383, -1.352, h + 0.092);
      for (const z of [-0.798, 0.798]) {
        pipe(
          [
            [1.21, 0.301, z],
            [1.712, 0.301, z],
            [1.712, 1.255, z],
            [2.081, 1.255, z],
          ],
          0.089,
          "blue",
          true
        );
        cyl(1.712, 0.681, z, 0.149, 0.1, "teal");
        cyl(1.712, 0.941, z, 0.132, 0.068, "steel");
      }
      ladder(1.314, 0.03, 1.375, h + 0.084);
      break;
    }
    case "uv": {
      rack(0.12, -0.024, 2.385, 1.48, 1.865);
      for (const z of [-0.886, 0, 0.886]) {
        cyl(0.133, 1.13, z, 0.355, 2.192, "glass", "x");
        for (const x of [-0.988, 1.232]) {
          cyl(x, 1.13, z, 0.385, 0.116, "steel", "x");
          cyl(x, 1.13, z, 0.276, 0.166, "teal", "x");
          for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4;
            cyl(x, 1.13 + 0.32 * Math.sin(a), z + 0.32 * Math.cos(a), 0.028, 0.156, "dark", "x", 6);
          }
        }
        for (let j = 0; j < 7; j++) {
          const a = (j * Math.PI * 2) / 7,
            y = 1.13 + 0.217 * Math.sin(a),
            zz = z + 0.217 * Math.cos(a);
          cyl(0.106, y, zz, 0.055, 2.118, "#9a92ff", "x", 12);
          cyl(0.106, y + 0.024, zz + 0.029, 0.026, 2.118, "#eee2ff", "x", 10);
        }
        pipe(
          [
            [-1.82, 0.327, z],
            [-1.577, 0.327, z],
            [-1.577, 1.13, z],
            [-1.012, 1.13, z],
          ],
          0.119,
          "blue",
          true
        );
        pipe(
          [
            [1.232, 1.13, z],
            [1.823, 1.13, z],
            [1.823, 0.32, z],
          ],
          0.111,
          "teal",
          true
        );
      }
      for (const x of [-1.793, 1.823]) cyl(x, 0.32, 0, 0.166, 2.634, "blue", "z");
      break;
    }
    case "ozone": {
      vessel(-1.51, -0.65, 0.462, 2.024, "light");
      vessel(-1.37, 0.68, 0.364, 1.474, "steel");
      cabinet(-0.624, 1.057);
      rack(-0.544, -0.547, 0.582, 1.127, 1.153);
      for (let i = 0; i < 5; i++) cyl(-0.544, 0.23 + i * 0.18, -0.547, 0.079, 1.037, "teal", "z", 16);
      tank(0.974, 0, 0, 2.057, 1.558, 2.65);
      for (const z of [-0.779, 0, 0.779]) {
        pipe(
          [
            [-0.57, 1.15, -0.568],
            [-0.57, 1.971, -0.568],
            [0.558, 1.971, -0.568],
            [0.558, 1.971, z],
            [0.558, 0.33, z],
            [1.72, 0.33, z],
          ],
          0.047,
          "blue",
          true
        );
        bubbles(1.16, 1.46, z, 1.426, 0.576, 31);
      }
      for (const z of [-0.422, 0.422]) box(0.98, 0.84, z, 1.85, 1.479, 0.066, "concrete");
      pipe(
        [
          [-1.498, 2.145, -0.65],
          [-1.498, 2.406, -0.65],
          [-0.637, 2.406, -0.65],
          [-0.637, 1.111, -0.65],
        ],
        0.058,
        "teal",
        true
      );
      rail(0.037, -1.31, 1.983, -1.31, 1.56);
      break;
    }
    case "membrane": {
      for (const z of [-0.742, 0.642]) {
        rack(0, z, 3.136, 2.069, 0.76);
        for (let i = 0; i < 9; i++) {
          const x = -1.344 + i * 0.336;
          cyl(x, 1.139, z, 0.128, 1.481, "light");
          for (const y of [0.432, 1.844]) {
            cyl(x, y, z, 0.142, 0.135, "teal");
            pipe(
              [
                [x, y, z],
                [x, y, z + 0.366],
              ],
              0.052,
              "steel"
            );
          }
          cyl(x, 1.33, z, 0.129, 0.122, "#2a7aab");
        }
        for (const y of [0.432, 1.844])
          pipe(
            [
              [-1.753, y, z + 0.363],
              [1.776, y, z + 0.363],
            ],
            0.077,
            "blue",
            true
          );
      }
      for (const x of [-1.778, 1.778]) {
        for (const y of [0.432, 1.844]) cyl(x, y, 0.254, 0.139, 1.692, "teal", "z");
        for (const z of [-0.391, 0.999]) cyl(x, 1.137, z, 0.086, 1.465, "blue");
      }
      break;
    }
    case "chlorine": {
      tank(0.612, 0, -0.028, 2.78, 1.2, 2.594, "clear");
      for (let i = 0; i < 6; i++)
        box(-0.368 + 0.393 * i, 0.669, i % 2 ? 0.161 : -0.221, 0.078, 1.158, 2.148, "light");
      rail(-0.731, -1.305, 1.969, -1.305, 1.2);
      for (const z of [-0.79, 0.2]) {
        vessel(-1.487, z, 0.413, 1.51, "light");
        cyl(-1.487, 1.088, z, 0.415, 0.229, "amber");
        pipe(
          [
            [-1.487, 1.665, z],
            [-1.487, 1.886, z],
            [-0.535, 1.886, z],
            [-0.535, 1.089, z],
          ],
          0.036,
          "teal",
          true
        );
      }
      cabinet(-1.495, 1.085);
      for (let i = 0; i < 6; i++) bubbles(-0.57 + i * 0.4, 1.09, 0, 0.197, 1.96, 11);
      break;
    }
    case "reservoir": {
      tank(-0.708, 0, 0, 2.507, 1.674, 2.757, "clear");
      box(-0.704, 1.703, 0, 2.666, 0.163, 2.873, "light");
      for (const z of [-0.707, 0.707]) {
        cyl(-1.416, 1.82, z, 0.249, 0.097, "steel");
        pipe(
          [
            [-0.594, 1.689, z],
            [-0.594, 2.126, z],
            [-0.225, 2.126, z],
            [-0.225, 1.989, z],
          ],
          0.073,
          "dark"
        );
        slab(1.381, z, 1.333, 0.768);
        pump(1.37, 0.15, z, 1.075);
        pipe(
          [
            [0.448, 0.508, z],
            [0.84, 0.508, z],
          ],
          0.088,
          "blue",
          true
        );
        pipe(
          [
            [0.993, 0.854, z + 0.053],
            [0.993, 1.206, z + 0.053],
            [2.04, 1.206, z + 0.053],
          ],
          0.085,
          "teal",
          true
        );
        valve(1.534, 1.206, z + 0.053);
      }
      ladder(0.178, 0, 1.469, 1.857);
      rail(-1.93, -1.328, 0.504, -1.328, 1.79);
      rail(-1.93, 1.349, -1.93, -1.328, 1.79);
      break;
    }
    default:
      throw new Error("Unknown treatment model " + key);
  }
}
