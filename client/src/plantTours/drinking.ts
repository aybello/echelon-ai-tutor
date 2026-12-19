import type { Kit } from "./kit";

/** Cutaways use the same scale within a stage. Walls facing the learner are opened for visibility. */
export function buildDrinking(key: string, k: Kit) {
  const {
    box,
    cyl,
    cone,
    pipe,
    pump,
    tank,
    ladder,
    rotor,
    valve,
    rail,
    bubbles,
    group,
    ticks,
  } = k;
  const slab = (x: number, z: number, w: number, d: number) =>
    box(x, 0.075, z, w, 0.15, d, "concrete");
  // Keep the small service details to the same scale as the connections.
  function dial(x: number, y: number, z: number, reading = -0.55) {
    cyl(x, y + 0.066, z, 0.015, 0.14, "steel", "y", 8);
    cyl(x, y + 0.184, z, 0.086, 0.047, "dark", "z", 18);
    cyl(x, y + 0.184, z + 0.024, 0.074, 0.005, "light", "z", 18);
    box(
      x - Math.sin(reading) * 0.024,
      y + 0.184 + Math.cos(reading) * 0.024,
      z + 0.029,
      0.01,
      0.063,
      0.006,
      "dark"
    ).rotation.z = reading;
    cyl(x, y + 0.184, z + 0.033, 0.012, 0.008, "red", "z", 8);
  }
  // Seeded variation keeps the material in the cutaway identical in the poster and model.
  const fraction = (index: number) => {
    const n = Math.sin(index * 67.183 + 2.571) * 9235.1;
    return n - Math.floor(n);
  };
  function aggregate(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    count: number,
    shades: string[]
  ) {
    for (let i = 0; i < count; i++) {
      const grain = 0.009 + 0.015 * fraction(3 * i);
      const chip = box(
        x + width * (fraction(3 * i + 1) - 0.5),
        y + height * (fraction(3 * i + 2) - 0.5),
        z,
        grain * 1.5,
        grain,
        0.012,
        shades[i % shades.length]
      );
      chip.rotation.z = 2.65 * fraction(i + 73);
    }
  }
  function cabinet(x: number, z: number) {
    box(x, 0.495, z, 0.57, 0.99, 0.37, "light");
    box(x, 0.064, z, 0.59, 0.128, 0.39, "dark");
    for (const dx of [-0.244, 0.244])
      box(x + dx, 0.55, z + 0.19, 0.008, 0.81, 0.011, "#748994");
    box(x + 0.22, 0.46, z + 0.215, 0.021, 0.14, 0.042, "dark");
    box(x, 0.69, z + 0.19, 0.42, 0.24, 0.04, "dark");
    box(x, 0.69, z + 0.213, 0.37, 0.18, 0.01, "#4fa4a7");
    for (const [i, color] of ["green", "red", "amber"].entries())
      cyl(x + i * 0.123 - 0.123, 0.43, z + 0.2, 0.035, 0.04, color, "z", 12);
    for (let i = 0; i < 4; i++)
      box(x, 0.2 + 0.035 * i, z + 0.19, 0.28, 0.012, 0.01, "steel");
  }
  function vessel(x: number, z: number, r: number, h: number, color: string) {
    cyl(x, h * 0.5, z, r, h, color);
    for (const scale of [0.07, 0.92])
      cyl(x, h * scale, z, r + 0.022, 0.05, "steel");
    cone(x, h + 0.06, z, 0.115, r, 0.135, color);
    cyl(x, h + 0.148, z, 0.12, 0.064, "dark");
    const riser = x + 0.72 * r;
    for (const y of [h * 0.17, h * 0.84]) {
      cyl(riser, y, z + 0.8 * r, 0.027, 0.36 * r, "steel", "z", 10);
    }
    cyl(riser, h * 0.505, z + 0.935 * r, 0.017, 0.67 * h, "dark", "y", 8);
    for (let i = 0; i < 9; i++)
      box(
        riser,
        h * (0.19 + 0.078 * i),
        z + 0.955 * r,
        i % 4 ? 0.042 : 0.069,
        0.009,
        0.015,
        "steel"
      );
  }
  function rack(x: number, z: number, w: number, h: number, d: number) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const px = x + (a * w) / 2,
          pz = z + (b * d) / 2;
        box(px, h / 2, pz, 0.062, h, 0.062, "dark");
        box(px, 0.018, pz, 0.166, 0.036, 0.157, "steel");
        for (const dx of [-0.061, 0.061])
          cyl(px + dx, 0.044, pz, 0.016, 0.021, "dark", "y", 6);
      }
      box(
        x + a * (w / 2 - 0.045),
        h * 0.53,
        z,
        0.033,
        Math.hypot(h - 0.13, d),
        0.052,
        "steel"
      ).rotation.x = a * Math.atan2(d, h - 0.13);
      for (const y of [0.105, h]) {
        box(x, y, z + (a * d) / 2, w, 0.079, 0.068, "dark");
        box(x + (a * w) / 2, y, z, 0.068, 0.079, d, "dark");
      }
    }
  }
  switch (key) {
    case "intake": {
      // A longitudinal section exposes the submerged screens and their intake headers.
      box(-1.05, 0.055, 0, 2.04, 0.11, 2.96, "#747665");
      box(-1.05, 0.794, 0, 2.04, 0.011, 2.96, "glass");
      box(-1.05, 0.435, 1.476, 2.04, 0.72, 0.01, "glass");
      box(-1.05, 0.435, -1.476, 2.04, 0.72, 0.01, "water");
      for (let i = 0; i < 48; i++) {
        const stone = k.ball(
          -1.98 + fraction(3 * i) * 1.8,
          0.107,
          -1.355 + fraction(3 * i + 1) * 2.71,
          0.035 + fraction(3 * i + 2) * 0.05,
          ["#8a8473", "#686963", "#a29b85"][i % 3]
        );
        stone.scale.y *= 0.54;
      }
      box(0.28, 0.53, 0, 0.66, 1.06, 2.96, "concrete");
      for (let i = 0; i < 23; i++)
        box(
          -0.075,
          0.913,
          (i - 11) * 0.11,
          0.096,
          0.56,
          0.023,
          "dark"
        ).rotation.z = -0.24;
      for (const y of [0.737, 1.143])
        box((y - 0.913) * 0.24 - 0.125, y, 0, 0.046, 0.041, 2.64, "steel");
      rail(0.32, -1.42, 0.32, 1.42, 1.06);
      for (const z of [-0.71, 0.71]) {
        cyl(-1.27, 0.188, z, 0.324, 0.205, "concrete");
        cyl(-1.27, 0.431, z, 0.262, 0.34, "dark");
        for (let j = 0; j < 10; j++)
          cyl(-1.27, 0.282 + j * 0.033, z, 0.28, 0.013, "steel", "y", 24);
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4;
          cyl(
            -1.27 + 0.275 * Math.sin(a),
            0.429,
            z + 0.275 * Math.cos(a),
            0.014,
            0.36,
            "steel",
            "y",
            8
          );
        }
        cone(-1.27, 0.615, z, 0.19, 0.3, 0.055, "#4f646a");
        pipe(
          [
            [-1.25, 0.436, z],
            [-0.69, 0.436, z],
            [-0.69, 1.34, z],
            [0.79, 1.34, z],
            [0.79, 0.483, z],
            [1.067, 0.483, z],
          ],
          0.086,
          "blue",
          true
        );
        box(0.057, 1.163, z, 0.068, 0.235, 0.142, "dark");
        box(0.057, 1.256, z, 0.178, 0.04, 0.202, "steel");
        slab(1.34, z, 1.38, 0.85);
        pump(1.52, 0.15, z, 0.95);
        dial(1.549, 1.083, z + 0.047);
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
      aggregate(-0.927, 0.661, 1.281, 2.18, 0.34, 80, [
        "#437885",
        "#679f9a",
        "#d3decc",
      ]);
      for (let i = 0; i < 18; i++) {
        const z = -1.21 + (i % 6) * 0.481;
        box(
          -0.926,
          [0.3, 0.49, 1.057][Math.floor(i / 6)] + 0.057 * Math.sin(i),
          z,
          2.246,
          0.025,
          0.173,
          ["#806b5a", "#798e89", "#ad916e"][Math.floor(i / 6)]
        );
      }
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
        cyl(0.227, 1.07, z, 0.094, 0.49, "#798a8f");
        cyl(0.227, 0.456, z, 0.094, 0.053, "dark");
        dial(0.476, 1.921, z);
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
        for (let i = 0; i < 8; i++)
          cyl(0.227, 0.464 + i * 0.055, z, 0.085, 0.02, "steel");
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
        for (const x of [-1.01, -1.48])
          cyl(x, 0.662, z, 0.169, 0.069, "steel", "x");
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
        dial(1.044, 1.633, z + 0.078);
        dial(-0.845, 0.769, z, 0.57);
        for (const x of [-1.835, 1.83]) {
          const base = x < 0 ? 0.461 : 1.329;
          box(x, 0.029, z, 0.285, 0.058, 0.324, "steel");
          box(x, base, z, 0.325, 0.058, 0.252, "steel");
          for (const end of [-1, 1])
            box(
              x + end * 0.078,
              base - 0.082,
              z,
              0.034,
              0.197,
              0.097,
              "dark"
            ).rotation.z = -end * 0.64;
        }
        for (const x of [0.068, 0.802])
          cyl(x, 1.53, z + 0.078, 0.16, 0.078, "steel", "x");
        for (const x of [-1.835, 1.83])
          box(
            x,
            x < 0 ? 0.29 : 0.707,
            z,
            0.127,
            x < 0 ? 0.58 : 1.414,
            0.154,
            "dark"
          );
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
      for (const x of [-0.81, 0.55])
        box(x, 0.637, 0, 0.072, 1.15, 2.412, "concrete");
      for (const [i, x] of [-1.38, -0.135, 1.224].entries()) {
        box(x, 1.248, 0, 0.325, 0.125, 2.62, "steel");
        cyl(x, 1.5, 0, 0.16, 0.426, "teal");
        cyl(x, 1.709, 0, 0.178, 0.062, "dark");
        for (let j = 0; j < 6; j++)
          cyl(x, 1.353 + j * 0.047, 0, 0.175, 0.018, "#175961");
        for (const z of [-0.723, 0.728]) {
          box(x, 1.33, z, 0.253, 0.112, 0.19, "dark");
          cyl(x, 1.421, z, 0.096, 0.109, "teal", "y", 16);
          cyl(x, 1.168, z, 0.077, 0.051, "dark", "y", 16);
          rotor(x, 0.65, z, "y", ((z > 0 ? -1 : 1) * 0.93) / (i + 1), () => {
            cyl(0, 0.083, 0, 0.033, 1.183, "steel");
            // Two neighbouring paddles mesh out of phase and turn in opposite directions.
            group(0, 0, 0, () => {
              for (const y of [-0.29, 0.05]) {
                box(0, y, 0, 0.774, 0.035, 0.042, "dark");
                cyl(0, y, 0, 0.06, 0.071, "steel", "y", 12);
              }
              for (const dx of [-0.32, -0.177, 0.177, 0.32])
                box(dx, -0.127, 0.023, 0.101, 0.478, 0.018, "teal");
            }).rotation.y = z < 0 ? 0 : Math.PI / 2;
          });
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
          box(
            -1.46 + i * 0.2,
            0.624,
            0,
            0.033,
            0.765,
            2.21,
            "steel"
          ).rotation.z = 0.34;
        box(-0.285, 0.148, 0, 3.174, 0.115, 2.31, "sludge");
        aggregate(-0.285, 0.152, 1.156, 3.13, 0.08, 52, ["#887254", "#675543"]);
        // Floc drifts down in front of the inclined plates. Each cohort settles at a different rate.
        for (let i = 0; i < 5; i++) {
          const floc = group(0, 0, 1.146, () => {
            for (let j = 0; j < 13; j++) {
              const seed = i * 13 + j;
              const speck = k.ball(
                -1.74 + 2.8 * fraction(seed),
                0.19 * fraction(seed + 98),
                0.072 * fraction(seed + 36),
                0.008 + 0.009 * fraction(seed + 83),
                "#87785b"
              );
              speck.scale.y *= 0.71;
            }
          });
          ticks.push(t => {
            const phase = (i / 5 + t * (0.067 + 0.016 * fraction(i))) % 1;
            floc.position.y = 0.871 - phase * 0.74;
            floc.position.x = phase * 0.078;
            floc.scale.y = Math.min(1, phase * 25, (1 - phase) * 25);
          });
        }
      } else {
        // The cut face shows the support aggregate over a plenum with slotted laterals.
        box(-0.282, 0.238, -0.037, 3.157, 0.047, 2.375, "steel");
        for (let i = 0; i < 16; i++) {
          const x = -1.747 + i * 0.194;
          cyl(x, 0.161, -0.023, 0.056, 2.376, "steel", "z", 12);
          cyl(x, 0.161, 1.168, 0.039, 0.015, "dark", "z", 12);
        }
        const strata = carbon
          ? ["#aa9e89", "#475357", "#38484c", "#283238"]
          : ["#968d7d", "#c9b286", "#c9b286", "#475152"];
        strata.forEach((c, i) => {
          box(-0.282, 0.347 + i * 0.176, -0.037, 3.157, 0.176, 2.375, c);
          const grains =
            i === 0
              ? ["#736757", "#b0af9b"]
              : carbon || i === 3
                ? ["#222f32", "#526466"]
                : ["#a38d67", "#e1cba0"];
          aggregate(-0.282, 0.347 + i * 0.176, 1.152, 3.116, 0.15, 78, grains);
        });
      }
      for (let i = 0; i < 3; i++) {
        const x = -1.329 + 1.054 * i;
        box(x, h - 0.037, 0, 0.159, 0.174, 2.48, "steel");
        box(x, h + 0.052, 0, 0.109, 0.012, 2.428, "dark");
        for (const dx of [-0.074, 0.074])
          box(x + dx, h + 0.068, 0, 0.017, 0.052, 2.49, "steel");
        for (let j = 0; j < 6; j++)
          box(x, h + 0.099, -1.01 + j * 0.405, 0.185, 0.014, 0.024, "steel");
      }
      box(-0.285, h + 0.04, -1.201, 3.44, 0.105, 0.412, "steel");
      for (let j = 0; j < 42; j++)
        box(-1.931 + j * 0.08, h + 0.098, -1.201, 0.027, 0.012, 0.368, "dark");
      for (const z of [-0.798, 0.798]) dial(1.903, 1.337, z);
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
        // Closed vessels behind a cutaway of the first lamp bank.
        const cutaway = z > 0.8;
        cyl(0.133, 1.13, z, 0.355, 2.192, cutaway ? "glass" : "steel", "x");
        for (const x of [-0.663, 0.889]) {
          box(x, 0.438, z, 0.105, 0.752, 0.426, "steel");
          box(x, 0.083, z, 0.206, 0.071, 0.578, "dark");
          box(x, 0.731, z, 0.159, 0.129, 0.562, "dark");
          cyl(x, 1.13, z, 0.368, 0.075, "steel", "x");
        }
        for (const x of [-0.866, 1.098]) {
          cyl(x, 1.13, z, 0.36, 0.164, "steel", "x");
          cyl(x, 1.13, z, 0.369, 0.026, "dark", "x");
        }
        cyl(-0.285, 1.49, z, 0.047, 0.17, "dark", "y", 12);
        box(-0.285, 1.603, z, 0.165, 0.119, 0.132, "teal");
        pipe(
          [
            [-0.285, 1.62, z],
            [-0.635, 1.62, z],
            [-0.635, 1.539, z],
            [-1.075, 1.539, z],
          ],
          0.013,
          "dark"
        );
        if (!cutaway) dial(0.583, 1.469, z);
        else {
          // The stroke travels along the quartz sleeves of the exposed lamp bank.
          const carrier = group(0, 1.13, z, () => {
            for (let j = 0; j < 7; j++) {
              const a = (j * Math.PI * 2) / 7;
              cyl(
                0,
                0.217 * Math.sin(a),
                0.217 * Math.cos(a),
                0.058,
                0.034,
                "dark",
                "x",
                12
              );
              box(
                0,
                0.11 * Math.sin(a),
                0.11 * Math.cos(a),
                0.027,
                0.018,
                0.181,
                "steel"
              ).rotation.x = -a;
            }
            cyl(0, 0, 0, 0.054, 0.074, "teal", "x", 12);
          });
          cyl(0.107, 1.13, z, 0.024, 2.098, "steel", "x", 12);
          ticks.push(t => {
            const phase = Math.min(1, (t % 18) / 12);
            carrier.position.x = 0.079 + 0.712 * Math.cos(2 * Math.PI * phase);
          });
        }
        for (const x of [-0.988, 1.232]) {
          cyl(x, 1.13, z, 0.385, 0.116, "steel", "x");
          cyl(x, 1.13, z, 0.276, 0.166, "teal", "x");
          for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4;
            cyl(
              x,
              1.13 + 0.32 * Math.sin(a),
              z + 0.32 * Math.cos(a),
              0.028,
              0.156,
              "dark",
              "x",
              6
            );
          }
        }
        if (cutaway)
          for (let j = 0; j < 7; j++) {
            const a = (j * Math.PI * 2) / 7,
              y = 1.13 + 0.217 * Math.sin(a),
              zz = z + 0.217 * Math.cos(a);
            cyl(0.106, y, zz, 0.041, 2.118, "#8177bd", "x", 12);
            cyl(0.106, y + 0.024, zz + 0.029, 0.017, 2.118, "#e2e2fa", "x", 10);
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
      for (const x of [-1.793, 1.823]) {
        cyl(x, 0.32, 0, 0.166, 2.634, x < 0 ? "blue" : "teal", "z");
        for (const z of [-0.98, 0.98])
          box(x, 0.088, z, 0.267, 0.205, 0.26, "concrete");
      }
      box(-1.072, 1.54, 0, 0.091, 0.067, 2.068, "dark");
      break;
    }
    case "ozone": {
      vessel(-1.51, -0.65, 0.462, 2.024, "light");
      vessel(-1.37, 0.68, 0.364, 1.474, "steel");
      cabinet(-0.624, 1.057);
      rack(-0.544, -0.547, 0.582, 1.127, 1.153);
      for (let i = 0; i < 5; i++)
        cyl(-0.544, 0.23 + i * 0.18, -0.547, 0.079, 1.037, "teal", "z", 16);
      tank(0.974, 0, 0, 2.057, 1.558, 2.65);
      // Common gas manifold, separate drops and submerged diffuser laterals.
      pipe(
        [
          [-0.57, 1.15, -0.568],
          [-0.57, 1.971, -0.568],
          [0.558, 1.971, -0.568],
        ],
        0.047,
        "steel",
        true
      );
      cyl(0.558, 1.971, 0, 0.061, 1.716, "steel", "z", 16);
      for (const [index, z] of [-0.779, 0, 0.779].entries()) {
        pipe(
          [
            [0.558, 1.971, z],
            [0.558, 0.296, z],
            [1.73, 0.296, z],
          ],
          0.039,
          "steel"
        );
        cyl(0.558, 1.773, z, 0.072, 0.042, "teal", "y", 12);
        for (let j = 0; j < 5; j++) {
          const x = 0.721 + j * 0.218;
          cyl(x, 0.334, z, 0.072, 0.039, "dark", "y", 14);
          cyl(x, 0.363, z, 0.063, 0.024, "light", "y", 14);
        }
        // The front cutaway exposes fine gas bubbles between the diffusers and surface.
        if (index === 2)
          for (let band = 0; band < 6; band++) {
            const plume = group(0, 0, z, () => {
              for (let j = 0; j < 13; j++) {
                const seed = 13 * band + j;
                k.ball(
                  0.721 + (j % 5) * 0.218 + (fraction(seed) - 0.5) * 0.156,
                  0.145 * fraction(seed + 22),
                  0.202 * (fraction(seed + 69) - 0.5),
                  0.007 + fraction(seed + 28) * 0.009,
                  "#d9eded"
                );
              }
            });
            ticks.push(t => {
              const u = (band / 6 + t * 0.338) % 1;
              plume.position.set(
                Math.sin(5 * u + band) * 0.022,
                0.36 + 0.947 * u,
                z + 0.044 * Math.sin(7 * u + band * 1.27)
              );
            });
          }
        bubbles(1.16, 1.448, z, 1.154, 0.287, 17);
      }
      box(0.993, 1.617, -0.834, 2.075, 0.114, 0.92, "concrete");
      for (const x of [0.271, 1.633]) {
        box(x, 1.687, -0.876, 0.336, 0.044, 0.385, "dark");
        box(x, 1.722, -0.876, 0.302, 0.029, 0.341, "steel");
      }
      pipe(
        [
          [-1.37, 1.651, 0.68],
          [-1.37, 1.75, 0.68],
          [-0.853, 1.75, 0.68],
          [-0.853, 0.497, 0.68],
          [-0.853, 0.497, -0.412],
        ],
        0.029,
        "steel"
      );
      for (const z of [-0.422, 0.422])
        box(0.98, z < 0 ? 0.941 : 0.717, z, 1.85, 1.217, 0.066, "concrete");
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
      rail(0.037, -1.31, 1.983, -1.31, 1.676);
      break;
    }
    case "membrane": {
      for (const z of [-0.742, 0.642]) {
        rack(0, z, 3.136, 2.069, 0.76);
        for (let i = 0; i < 9; i++) {
          const x = -1.344 + i * 0.336;
          // A pair of sectioned modules reveal the hollow-fibre bundle and end potting.
          const cutaway = z > 0 && (i === 4 || i === 5);
          cyl(x, 1.139, z, 0.128, 1.481, cutaway ? "glass" : "light", "y", 24);
          if (cutaway) {
            for (let fibre = 0; fibre < 21; fibre++) {
              const a = fibre * 2.39996,
                r = 0.021 * Math.sqrt(fibre);
              cyl(
                x + r * Math.sin(a),
                1.139,
                z + r * Math.cos(a),
                0.01,
                1.279,
                fibre % 3 ? "#b9a88b" : "#f4f0d9",
                "y",
                6
              );
            }
            for (const y of [0.524, 1.751])
              cyl(x, y, z, 0.121, 0.063, "#c5c2ad", "y", 16);
          } else {
            box(x, 1.195, z + 0.128, 0.087, 0.15, 0.008, "#727f81");
            for (const y of [1.165, 1.196, 1.227])
              box(x, y, z + 0.134, 0.064, 0.009, 0.006, "light");
          }
          for (const y of [0.432, 1.844]) {
            cyl(x, y, z, 0.142, 0.135, "teal", "y", 18);
            cyl(
              x,
              y + (y > 1 ? -1 : 1) * 0.068,
              z,
              0.145,
              0.031,
              "steel",
              "y",
              18
            );
            pipe(
              [
                [x, y, z],
                [x, y, z + 0.366],
              ],
              0.052,
              "steel"
            );
          }
          if (!cutaway) cyl(x, 1.33, z, 0.129, 0.073, "#3e7587", "y", 24);
        }
        for (const y of [0.647, 1.587]) {
          box(0, y, z - 0.161, 3.106, 0.037, 0.057, "steel");
          for (const x of [-1.544, 1.544])
            box(x, y, z, 0.067, 0.049, 0.786, "steel");
        }
        for (const y of [0.432, 1.844])
          pipe(
            [
              [y < 1 ? -1.763 : -1.55, y, z + 0.363],
              [y < 1 ? 1.55 : 1.776, y, z + 0.363],
            ],
            0.077,
            y < 1 ? "blue" : "teal",
            true
          );
      }
      // Feed and filtrate headers are hydraulically separate.
      for (const x of [-1.778, 1.778]) {
        const y = x < 0 ? 0.432 : 1.844,
          c = x < 0 ? "blue" : "teal";
        cyl(x, y, 0.138, 0.127, 2.269, c, "z");
        for (const z of [-0.741, 0.639]) {
          cyl(x, y, z, 0.151, 0.06, "steel", "z", 18);
          box(x, (y - 0.14) * 0.5, z, 0.065, y - 0.14, 0.086, "dark");
          box(x, 0.021, z, 0.193, 0.042, 0.181, "steel");
          box(x, y - 0.14, z, 0.215, 0.049, 0.1, "steel");
        }
        dial(x, y + 0.115, 0.192);
        for (const z of [-0.994, 1.277])
          cyl(x, y, z, 0.151, 0.053, "dark", "z", 20);
        for (const z of [-0.379, 1.005])
          cyl(-Math.sign(x) * 1.546, y, z, 0.087, 0.035, "steel", "x", 16);
      }
      break;
    }
    case "chlorine": {
      tank(0.612, 0, -0.028, 2.78, 1.2, 2.594, "clear");
      for (let i = 0; i < 6; i++)
        box(
          -0.368 + 0.393 * i,
          0.669,
          i % 2 ? 0.161 : -0.221,
          0.078,
          1.158,
          2.148,
          "light"
        );
      rail(-0.731, -1.305, 1.969, -1.305, 1.282);
      for (const z of [-0.79, 0.2]) {
        vessel(-1.487, z, 0.413, 1.51, "light");
        cyl(-1.487, 1.088, z, 0.415, 0.052, "#ba964e");
        for (const y of [0.264, 0.941])
          cyl(-1.487, y, z, 0.427, 0.025, "steel");
        dial(-1.056, 1.913, z);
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
      // The baffles leave alternating end openings. The rear section of the roof stays in place.
      box(0.61, 1.239, -0.961, 2.789, 0.08, 0.718, "concrete");
      for (let i = 0; i < 7; i++) {
        const x = -0.565 + 0.393 * i;
        box(x, 1.285, -0.974, 0.351, 0.021, 0.489, "steel");
        for (let j = 0; j < 7; j++)
          box(x, 1.301, -1.168 + j * 0.062, 0.319, 0.012, 0.021, "dark");
      }
      pipe(
        [
          [1.802, 1.052, 0.946],
          [1.802, 1.367, 0.946],
          [1.802, 1.367, 1.487],
        ],
        0.067,
        "teal",
        true
      );
      ladder(1.135, 0, 1.326, 1.227);
      break;
    }
    case "reservoir": {
      tank(-0.708, 0, 0, 2.507, 1.674, 2.757, "clear");
      box(-0.704, 1.703, 0, 2.666, 0.163, 2.873, "light");
      for (const z of [-0.707, 0.707]) {
        cyl(-1.416, 1.82, z, 0.249, 0.097, "steel");
        cyl(-1.416, 1.866, z, 0.189, 0.017, "dark");
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          cyl(
            -1.416 + 0.217 * Math.cos(a),
            1.881,
            z + 0.217 * Math.sin(a),
            0.016,
            0.029,
            "dark",
            "y",
            6
          );
        }
        pipe(
          [
            [-1.502, 1.873, z],
            [-1.502, 1.938, z],
            [-1.33, 1.938, z],
            [-1.33, 1.873, z],
          ],
          0.014,
          "steel"
        );
        for (const x of [-1.169, -0.312])
          box(x, 0.857, z, 0.119, 1.591, 0.114, "concrete");
        dial(1.23, 1.283, z + 0.053);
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
      for (let i = 0; i < 4; i++)
        box(-1.697 + i * 0.62, 1.788, 0, 0.009, 0.01, 2.805, "#9dacab");
      ladder(0.178, 0, 1.469, 1.857);
      rail(-1.93, -1.328, 0.504, -1.328, 1.79);
      rail(-1.93, 1.349, -1.93, -1.328, 1.79);
      break;
    }
    default:
      throw new Error("Unknown treatment model " + key);
  }
}
