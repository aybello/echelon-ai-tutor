import {
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Vector2,
} from "three";
import type { Kit } from "./kit";

const walkway = "#596467";
const bracing = "#929e9e";
const mixedLiquor = "#826c4a";
const tau = Math.PI * 2;

// Fabricated steel treads with a perforated span between supporting stringers.
function grating(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number
) {
  const { box } = k;
  const count = Math.ceil(w / 0.044);
  for (let i = 0; i < count; i++)
    box(x - w / 2 + ((i + 0.5) * w) / count, y, z, 0.019, 0.012, d, bracing);
  for (const side of [-1, 1])
    box(x, y, z + (side * d) / 2, w, 0.034, 0.022, "steel");
}

// The folded flights form one continuous helix around the classifier shaft.
// A solid ribbon keeps the upper and lower faces visible as the screw rotates.
function classifierFlight() {
  const vertices: number[] = [],
    indices: number[] = [];
  const sections = 180;
  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    const angle = t * tau * 9;
    for (const [r, offset] of [
      [0.05, -0.009],
      [0.192, -0.009],
      [0.192, 0.009],
      [0.05, 0.009],
    ]) {
      vertices.push(
        1.715 * (t - 0.5) + offset,
        r * Math.cos(angle),
        r * Math.sin(angle)
      );
    }
    if (i === 0) continue;
    for (let j = 0; j < 4; j++) {
      const a = 4 * (i - 1) + j,
        b = 4 * (i - 1) + ((j + 1) % 4);
      indices.push(a, b, a + 4, b, b + 4, a + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A cut through the nearest side exposes the floor equipment. The rear
// portion retains the original liquid level, including any surface motion.
function section(
  k: Kit,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  liquid: string
) {
  const { box } = k;
  const front = z + d / 2;
  const surface = h - 0.1;
  box(x, 0.07, z, w, 0.14, d, "concrete");
  box(x, 0.153, z, w - 0.12, 0.026, d - 0.12, "#637f87");
  box(x, h / 2, z - d / 2 + 0.05, w, h, 0.1, "concrete");
  box(x, h / 2, front - 0.03, w - 0.16, h - 0.1, 0.03, "glass");
  box(x, h - 0.04, front - 0.03, w, 0.08, 0.06, "concrete");
  for (const side of [-1, 1]) {
    box(x + side * (w / 2 - 0.05), h / 2, z, 0.1, h, d, "concrete");
    box(x + (side * w) / 3, h / 2, front - 0.02, 0.04, h, 0.036, bracing);
  }
  // Cast-in-place formwork, wall coping and damp perimeter at the footing.
  for (const side of [-1, 1]) {
    const edge = x + side * w * 0.5;
    box(edge - side * 0.047, h + 0.012, z, 0.14, 0.024, d, "light");
    box(edge - side * 0.032, 0.071, z, 0.125, 0.138, d, "#77898b");
    for (let i = 1; i <= 3; i++) {
      const offset = z + d * (i / 4 - 0.5);
      box(edge, h * 0.5, offset, 0.005, h, 0.011, "#859497");
      for (const fraction of [0.33, 0.79])
        k.cyl(
          edge,
          h * fraction,
          offset + 0.19,
          0.014,
          0.01,
          "#70888c",
          "x",
          6
        );
    }
  }
  const waterDepth = d * 0.52;
  box(
    x,
    (surface + 0.16) / 2,
    z - d / 2 + 0.09 + waterDepth / 2,
    w - 0.19,
    surface - 0.16,
    waterDepth,
    liquid
  );
  box(x, surface, z + d * 0.28, w - 0.2, 0.015, d * 0.42, "glass");
  box(x, surface, front - 0.05, w - 0.2, 0.02, 0.02, liquid);
}

// Each curtain repeats two offset columns of rising bubbles. Reuse one
// low-poly sphere within the curtain so a row of diffusers stays inexpensive.
function curtain(
  k: Kit,
  x: number,
  base: number,
  z: number,
  w: number,
  h: number
) {
  const sphere = new IcosahedronGeometry(1, 0);
  for (let i = 0; i < 4; i++) {
    const plume = k.group(x, base, z, () => {
      for (let j = 0; j < 10; j++) {
        const offset = Math.sin(j * 1.907 + i * 5.431);
        const bubble = k.ball(
          w * (0.48 * Math.cos(j * 2.96) + offset * 0.086),
          h * 0.096 * offset,
          (j % 4) * 0.016,
          0.005 + 0.011 * Math.cos(j / 3 + i * 2.76) ** 2,
          "#daffff"
        );
        bubble.geometry = sphere;
      }
    });
    k.ticks.push(time => {
      const phase = (time * (0.47 + i * 0.029) + i * 0.25 + x * 0.19 + 1) % 1;
      plume.position.y = base + h * phase;
      plume.position.x = x + 0.026 * phase * Math.sin(i * 4.72 + time * 3.83);
      plume.position.z = z + 0.021 * phase * Math.cos(i * 2.42 + time * 3.25);
      plume.scale.setScalar(Math.min(1, phase * 11, (1 - phase) * 9));
    });
  }
}

function bin(k: Kit, x: number, z: number, size: number, color: string) {
  const { box } = k;
  box(x, 0.32, z, size, 0.52, size, "#466665");
  for (const sign of [-1, 1]) {
    for (const y of [0.137, 0.48]) {
      box(x, y, z + (sign * size) / 2, size, 0.031, 0.04, "#354f50");
      box(x + (sign * size) / 2, y, z, 0.04, 0.031, size, "#354f50");
    }
    for (let j = 0; j < 4; j++) {
      box(
        x + (sign * size) / 2,
        0.31,
        z + ((j - 1.5) * size) / 4,
        0.029,
        0.308,
        0.033,
        "#354f50"
      );
    }
  }
  box(x, 0.58, z, size + 0.05, 0.055, size + 0.05, "dark");
  box(x, 0.61, z, size - 0.05, 0.035, size - 0.05, color);
  for (const side of [-1, 1]) {
    box(x + side * size * 0.36, 0.042, z, 0.08, 0.084, size, "dark");
    box(
      x + side * size * 0.36,
      0.325,
      z + size * 0.5,
      0.045,
      0.45,
      0.035,
      bracing
    );
  }
}

function screening(k: Kit) {
  const { box, cyl, rotor, rail, pipe } = k;
  k.tank(-0.11, 0, -0.29, 3.56, 0.82, 1.62, "raw");
  pipe(
    [
      [-2.08, 0.48, -0.29],
      [-1.8, 0.48, -0.29],
    ],
    0.22,
    "dark"
  );
  pipe(
    [
      [1.62, 0.45, -0.29],
      [2.08, 0.45, -0.29],
    ],
    0.16,
    "teal"
  );
  cyl(1.831, 0.45, -0.29, 0.206, 0.041, "steel", "x");
  cyl(2.068, 0.45, -0.29, 0.154, 0.028, "dark", "x");
  // Inclined bar rack. The head sprocket lifts screenings over a cross conveyor.
  const tilt = -0.39;
  const dx = 0.91 * -Math.sin(tilt);
  for (let j = -9; j <= 9; j++) {
    const edge = Math.abs(j) === 9;
    box(
      -0.31,
      1.02,
      -0.29 + j * 0.077,
      edge ? 0.16 : 0.044,
      1.82,
      edge ? 0.07 : 0.035,
      edge ? "teal" : "steel"
    ).rotation.z = tilt;
  }
  for (let j = 0; j < 4; j++) {
    const rake = k.group(0, 0, -0.29, () => {
      box(0, 0, 0, 0.091, 0.026, 1.29, walkway);
      for (let n = -8; n <= 8; n++)
        box(0.053, 0.009, n * 0.077 + 0.038, 0.097, 0.023, 0.024, "steel");
    });
    rake.rotation.z = tilt;
    k.ticks.push(seconds => {
      const u = (j * 0.25 + seconds * 0.085) % 1;
      rake.position.x = -0.68 - 1.66 * Math.sin(tilt) * u;
      rake.position.y = 0.239 + 1.66 * Math.cos(tilt) * u;
      rake.scale.y = Math.min(1, (1 - u) * 14);
    });
  }
  for (let j = 0; j < 12; j++) {
    box(
      -0.64 - 0.072 * (j % 3),
      0.721 + 0.008 * (j % 2),
      -0.83 + j * 0.1,
      0.075,
      0.027,
      0.12,
      ["sludge", "#ba9155", "#d3cac2"][j % 3]
    ).rotation.y = j * 0.9;
  }
  const hub = -0.31 + dx;
  cyl(hub, 1.865, -0.29, 0.094, 1.56, "dark", "z");
  rotor(hub, 1.865, -0.29, "z", -0.85, () => {
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6;
      box(
        0.125 * Math.cos(a),
        0.125 * Math.sin(a),
        0,
        0.077,
        0.024,
        1.31,
        "steel"
      ).rotation.z = a;
    }
  });
  cyl(hub, 1.865, 0.56, 0.167, 0.19, "teal", "z");
  cyl(hub, 1.865, 0.669, 0.093, 0.034, "amber", "z");
  box(0.42, 1.656, 0.058, 0.46, 0.12, 2.25, walkway);
  box(0.42, 1.723, 0.058, 0.4, 0.025, 2.23, "dark");
  for (const x of [0.19, 0.65]) {
    box(x, 1.75, 0.05, 0.04, 0.2, 2.26, "steel");
    for (const z of [-1.05, 0.48]) box(x, 1.225, z, 0.072, 0.81, 0.072, "teal");
  }
  // Irregular bundles advance along the cross conveyor into the drop chute.
  const refuse = new IcosahedronGeometry(1, 0);
  for (let i = 0; i < 6; i++) {
    const load = k.group(0.42, 1.762, 0, () => {
      for (let j = 0; j < 8; j++) {
        const debris = k.ball(
          0.113 * Math.sin(i + 5.12 * j),
          Math.cos(j) * 0.012,
          Math.cos(j * 2.73) * 0.082,
          1,
          ["sludge", "#887453", "#655b48", "#b1a283"][(i + j) % 4]
        );
        debris.geometry = refuse;
        debris.scale.set(0.037 + 0.019 * Math.sin(j), 0.022, 0.05);
        debris.rotation.y = i * j;
      }
    });
    k.ticks.push(seconds => {
      const u = (seconds * 0.18 + i / 6) % 1;
      load.position.z = -0.94 + 2.025 * u;
      load.scale.setScalar(Math.min(1, u * 22, (1 - u) * 14));
    });
  }
  for (let i = 0; i < 7; i++) {
    box(0.681, 1.738, i * 0.353 - 1.012, 0.023, 0.192, 0.044, walkway);
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * tau;
    cyl(
      hub + 0.13 * Math.sin(angle),
      1.865 + 0.13 * Math.cos(angle),
      0.661,
      0.012,
      0.024,
      "steel",
      "z",
      6
    );
  }
  bin(k, 0.42, 1.11, 0.76, "sludge");
  box(0.42, 1.133, 1.13, 0.36, 0.927, 0.31, "steel");
  box(0.42, 1.546, 1.13, 0.45, 0.08, 0.38, "dark");
  box(-0.11, 0.859, -1.22, 3.56, 0.08, 0.37, walkway);
  rail(-1.87, -1.37, 1.65, -1.37, 0.9);
  grating(k, -0.11, 0.9, -1.22, 3.53, 0.336);
  // Covered exhaust hood and lateral ventilation header.
  box(-1.34, 0.87, -0.29, 0.85, 0.1, 1.52, "steel");
  cyl(-1.34, 1.11, -0.28, 0.26, 0.39, "teal");
  cyl(-1.34, 1.31, -0.28, 0.29, 0.04, "dark");
  pipe(
    [
      [-1.34, 1.31, -0.28],
      [-1.34, 1.98, -0.28],
      [-1.34, 1.98, -1.36],
    ],
    0.11,
    "steel"
  );
  for (const z of [-0.579, -1.327])
    cyl(-1.34, 1.98, z, 0.136, 0.04, walkway, "z");
  box(-1.452, 0.543, 0.553, 0.469, 0.424, 0.074, "light");
  box(-1.452, 0.618, 0.596, 0.343, 0.131, 0.038, "dark");
  for (const dx of [-1, 0, 1])
    cyl(
      -1.452 + dx * 0.109,
      0.455,
      0.603,
      0.031,
      0.023,
      ["green", "amber", "red"][dx + 1],
      "z",
      10
    );
  k.ladder(1.3, 0, 0.57, 0.92);
}

function gritRemoval(k: Kit) {
  const { box, cyl, rail, pipe } = k;
  section(k, -1, -0.07, 1.96, 1.11, 2.52, "#918360");
  // Mineral particles settle into the trough beneath the moving surface.
  const grit = new IcosahedronGeometry(1, 1);
  for (let i = 0; i < 33; i++) {
    const x = -1.81 + (i % 11) * 0.155;
    const y =
      0.202 + (1 - Math.abs(5 - (i % 11)) / 5) * 0.085 + Math.cos(i) * 0.02;
    const bank = k.ball(
      x,
      y,
      0.384 + Math.floor(i / 11) * 0.258,
      1,
      ["#978369", "#a88f6e", "#9e8561"][i % 3]
    );
    bank.geometry = grit;
    bank.scale.set(0.123, 0.083, 0.206);
    bank.rotation.y = 0.17 * Math.sin(i);
  }
  pipe(
    [
      [-1.7, 0.92, -0.76],
      [-1.7, 0.34, -0.76],
      [-1.7, 0.34, 1.05],
    ],
    0.045,
    "blue"
  );
  k.bubbles(-1.68, 1.012, -0.56, 0.28, 1.1, 16);
  box(-1, 1.145, -1.22, 2, 0.07, 0.32, walkway);
  grating(k, -1, 1.184, -1.22, 1.98, 0.306);
  rail(-1.97, -1.34, -0.04, -1.34, 1.18);
  // Slurry lift and inclined screw classifier with a dry discharge.
  pipe(
    [
      [-0.72, 0.223, 0.54],
      [-0.72, 1.72, 0.54],
      [0.49, 1.72, 0.54],
      [0.49, 0.883, 0.54],
    ],
    0.075,
    "teal",
    true
  );
  cyl(-0.72, 1.36, 0.54, 0.151, 0.264, "dark");
  cyl(-0.72, 1.52, 0.54, 0.178, 0.055, "steel");
  k.tank(0.55, 0, 0.22, 0.92, 0.79, 1.54, "raw", "steel");
  const angle = 0.745;
  const x = 1.146;
  const y = 1.18;
  const z = 0.22;
  box(x + 0.1, y - 0.118, z, 1.817, 0.115, 0.57, "steel").rotation.z = angle;
  for (const sign of [-1, 1]) {
    box(x, y, z + sign * 0.27, 1.817, 0.274, 0.046, "teal").rotation.z = angle;
    box(1.44, 0.647, z + sign * 0.25, 0.076, 1.294, 0.076, walkway);
  }
  cyl(x, y + 0.072, z, 0.052, 1.85, "dark", "x", 16).rotation.z += angle;
  const classifier = k.group(x, y + 0.072, z, () => {
    k.rotor(0, 0, 0, "x", -1.72, () => {
      box(0, 0, 0, 1, 1, 1, "steel").geometry = classifierFlight();
    });
    for (const sign of [-1, 1]) {
      box(0, 0.078, sign * 0.273, 1.821, 0.022, 0.074, "steel");
      for (let i = 0; i < 10; i++)
        cyl(
          -0.813 + i * 0.18,
          0.098,
          sign * 0.271,
          0.014,
          0.019,
          "dark",
          "y",
          6
        );
    }
  });
  classifier.rotation.z = angle;
  cyl(1.865, 1.943, 0.22, 0.151, 0.31, "teal", "x").rotation.z += angle;
  box(1.79, 1.176, 0.22, 0.31, 0.903, 0.36, "steel");
  bin(k, 1.714, 0.22, 0.699, "#bd9765");
  pipe(
    [
      [0.48, 0.597, -0.42],
      [0.48, 0.597, -1.03],
      [-0.09, 0.597, -1.03],
    ],
    0.05,
    "blue"
  );
}

function settling(k: Kit, primary: boolean) {
  const { box, cyl, pipe, rail, rotor } = k;
  const cx = -0.388;
  const cut = primary ? 1.58 : 0;
  // Radial profiles keep the race, overflow weir and liquid concentric.
  // Remove a sector from the primary unit to expose the collector blades.
  function ring(
    inner: number,
    outer: number,
    base: number,
    top: number,
    color: string
  ) {
    const shape = [
      [inner, base],
      [outer, base],
      [outer, top - 0.003],
      [outer - 0.003, top],
      [inner + 0.003, top],
      [inner, top - 0.003],
      [inner, base],
    ];
    const mesh = box(cx, 0, 0, 1, 1, 1, color);
    mesh.geometry = new LatheGeometry(
      shape.map(([r, h]) => new Vector2(r, h)),
      76,
      1.23,
      tau - cut
    );
    if (cut)
      for (const angle of [1.23, 1.23 - cut]) {
        const radius = (outer + inner) / 2;
        box(
          cx + Math.sin(angle) * radius,
          (top + base) / 2,
          Math.cos(angle) * radius,
          0.012,
          top - base,
          outer - inner,
          color
        ).rotation.y = angle;
      }
  }
  cyl(cx, 0.075, 0, 1.518, 0.15, "dark", "y", 76);
  cyl(cx, 0.176, 0, 1.47, 0.093, "concrete", "y", 76);
  ring(1.374, 1.47, 0.22, 1.088, "concrete");
  ring(1.36, 1.49, 1.088, 1.139, "light");
  ring(1.403, 1.45, 1.138, 1.152, "dark");
  ring(1.214, 1.374, 0.23, 0.972, "#508e92");
  ring(1.179, 1.218, 0.23, 1.034, "steel");
  ring(0.22, 1.178, 0.23, 1.019, primary ? "#9f956a" : "water");
  // Short falls over the weir maintain a nearly continuous wet edge.
  const falls = primary ? 80 : 112;
  for (let i = 0; i < falls; i++) {
    const a = 1.23 + ((i + 0.5) * (tau - cut)) / falls;
    box(
      cx + 1.207 * Math.sin(a),
      1.012,
      1.207 * Math.cos(a),
      0.026 + 0.009 * Math.cos(i * 8.61),
      0.055 + 0.007 * Math.cos(i * 2.88),
      0.067,
      primary ? "#bcb59f" : "#92c5c3"
    ).rotation.y = a;
  }
  for (let i = 0; i < 18; i++) {
    const a = 1.23 + ((i + 0.5) * (tau - cut)) / 18;
    box(
      cx + 1.468 * Math.sin(a),
      0.642,
      1.468 * Math.cos(a),
      0.011,
      0.876,
      0.012,
      "#818c8c"
    ).rotation.y = a;
    for (const h of [0.42, 0.88]) {
      const plug = cyl(
        cx + 1.47 * Math.sin(a + 0.05),
        h,
        1.47 * Math.cos(a + 0.05),
        0.015,
        0.008,
        "#788789",
        "z",
        6
      );
      plug.rotation.order = "YXZ";
      plug.rotation.y = a + 0.05;
    }
  }
  if (primary) {
    cyl(cx, 0.244, 0, 1.382, 0.044, "sludge", "y", 64);
    // The section shows a slow, diffuse curtain of settleable particles.
    const floc = new IcosahedronGeometry(1, 0);
    for (let i = 0; i < 6; i++) {
      const plume = k.group(cx, 0, 0, () => {
        for (let j = 0; j < 14; j++) {
          const angle = 0.415 + 0.65 * Math.sin(j * 4.1 + i * 2.75);
          const radius = 0.677 + 0.36 * Math.sin(i * 0.9 + j * 2.9);
          const particle = k.ball(
            radius * Math.sin(angle),
            0.076 * Math.cos(i + j * 1.73),
            radius * Math.cos(angle),
            0.01 + 0.006 * Math.cos(i + j),
            j % 3 ? "#8f7548" : "#644e32"
          );
          particle.geometry = floc;
        }
      });
      k.ticks.push(t => {
        const phase = (t * 0.14 + i / 6) % 1;
        plume.position.y = 0.947 - phase * 0.609;
        plume.rotation.y = 0.033 * Math.sin(i + t * 0.67);
        plume.scale.y = Math.min(1, 12 * phase, 9 * (1 - phase));
      });
    }
  }
  cyl(cx, 0.856, 0, 0.135, 1.255, "steel");
  cyl(cx, 1.053, 0, 0.34, 0.082, "teal");
  cyl(cx, 1.098, 0, 0.293, 0.019, primary ? "raw" : "#558781");
  rotor(cx, 0, 0, "y", primary ? 0.11 : -0.09, () => {
    if (primary) {
      for (const sign of [-1, 1]) {
        box(0, 0.424, sign * 0.66, 0.048, 0.075, 1.262, "steel");
        box(0, 0.683, sign * 0.65, 0.024, 0.024, 1.181, walkway).rotation.x =
          sign * 0.407;
        for (let j = 0; j < 4; j++) {
          const height = 0.378 - j * 0.104;
          box(
            0,
            0.445 + height / 2,
            sign * (0.302 + j * 0.244),
            0.024,
            height,
            0.023,
            bracing
          );
        }
        for (let i = 1; i <= 4; i++) {
          box(
            0,
            0.34,
            sign * (0.15 + 0.255 * i),
            0.039,
            0.13,
            0.284,
            "teal"
          ).rotation.y = -0.38;
        }
      }
    }
    for (const sign of [-1, 1]) {
      box(sign * 1.405, 1.227, 0, 0.155, 0.151, 0.279, "dark");
      box(sign * 1.405, 1.306, 0, 0.171, 0.073, 0.306, "teal");
      box(sign * 0.76, 1.179, 0.095, 1.087, 0.045, 0.04, "steel");
      box(sign * 1.116, 1.109, 0.095, 0.027, 0.145, 0.027, "steel");
    }
    box(0, 1.36, 0, 2.969, 0.044, 0.283, walkway);
    grating(k, 0, 1.383, 0, 2.937, 0.26);
    for (const side of [-1, 1]) {
      box(0, 1.201, side * 0.128, 2.78, 0.022, 0.031, walkway);
      for (let i = 0; i < 18; i++) {
        box(
          (i - 8.5) * 0.153,
          1.275,
          side * 0.128,
          0.205,
          0.017,
          0.016,
          "steel"
        ).rotation.z = i % 2 ? 0.747 : -0.747;
      }
      rail(-1.441, side * 0.129, 1.441, side * 0.129, 1.394, 0.192);
      cyl(side * 1.41, 1.201, 0, 0.069, 0.224, "dark", "z", 16);
      cyl(side * 1.41, 1.201, 0, 0.044, 0.29, "steel", "z", 12);
    }
  });
  cyl(cx, 1.475, 0, 0.176, 0.153, "dark");
  cyl(cx, 1.658, 0, 0.137, 0.233, "teal");
  cyl(cx, 1.789, 0, 0.143, 0.036, "steel");
  for (let i = 0; i < 14; i++) {
    const angle = (i * tau) / 14;
    box(
      cx + Math.sin(angle) * 0.136,
      1.66,
      Math.cos(angle) * 0.136,
      0.013,
      0.174,
      0.022,
      "#215e5d"
    ).rotation.y = angle;
    cyl(
      cx + Math.sin(angle) * 0.157,
      1.556,
      Math.cos(angle) * 0.157,
      0.011,
      0.016,
      "steel",
      "y",
      6
    );
  }
  box(cx, 1.692, -0.149, 0.127, 0.078, 0.085, walkway);
  const run = primary ? "sludge" : "teal";
  box(1.621, 0.07, 0.138, 0.865, 0.14, 2.134, "concrete");
  k.pump(1.623, 0.14, 0.192, 0.721);
  pipe(
    [
      [cx, 0.142, 0.192],
      [1.155, 0.142, 0.192],
      [1.155, 0.38, 0.192],
      [1.209, 0.38, 0.192],
    ],
    0.062,
    run,
    true
  );
  pipe(
    [
      [1.371, 0.609, 0.228],
      [1.371, 1.169, 0.228],
      [1.371, 1.169, -0.84],
      [1.371, 0.14, -0.84],
    ],
    0.065,
    run,
    true
  );
  for (const z of [-0.695, 0.052])
    cyl(1.371, 1.169, z, 0.099, 0.037, "steel", "z");
  box(1.595, 0.435, 1.006, 0.515, 0.576, 0.26, "light");
  box(1.588, 0.516, 1.141, 0.362, 0.182, 0.023, "dark");
  box(1.589, 0.524, 1.16, 0.267, 0.096, 0.017, "#427374");
  for (let i = 0; i < 4; i++) {
    box(1.51, 0.314 + i * 0.021, 1.141, 0.221, 0.009, 0.022, bracing);
    cyl(
      1.496 + i * 0.062,
      0.393,
      1.142,
      0.014,
      0.018,
      i === 2 ? "green" : walkway,
      "z",
      8
    );
  }
  if (!primary) {
    // A fixed effluent box connects to the peripheral channel below the bridge.
    box(-1.284, 0.73, 0.983, 0.503, 0.571, 0.57, "concrete");
    box(-1.284, 1.024, 0.983, 0.388, 0.027, 0.432, "clear");
    pipe(
      [
        [-1.4, 0.703, 0.987],
        [-1.873, 0.703, 0.987],
        [-1.873, 0.025, 0.987],
      ],
      0.107,
      "blue",
      true
    );
    cyl(-1.681, 0.703, 0.987, 0.139, 0.056, "dark", "x", 24);
    for (let i = 0; i < 8; i++) {
      const a = -0.27 + 0.167 * i;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      box(
        cx + 1.468 * dx,
        0.246,
        1.468 * dz,
        0.109,
        0.488,
        0.153,
        bracing
      ).rotation.y = a;
      box(
        cx + 1.468 * dx,
        0.756,
        1.468 * dz,
        0.078,
        0.553,
        0.088,
        "concrete"
      ).rotation.y = a;
    }
  }
}

/** Blower house and a rack of downcomers feeding fine-bubble diffusers. */
function aeration(k: Kit) {
  const { box, pipe, cyl, rail } = k;
  section(k, 0.46, 0.04, 3.018, 1.238, 2.59, mixedLiquor);
  box(0.46, 1.274, -1.15, 3.04, 0.08, 0.37, walkway);
  rail(-1.015, -1.297, 1.946, -1.297, 1.31);
  k.ladder(1.61, 0, 1.373, 1.32);
  grating(k, 0.46, 1.316, -1.15, 2.951, 0.342);
  box(-1.56, 0.063, 0, 0.922, 0.126, 2.41, "concrete");
  for (const z of [-0.552, 0.552]) {
    box(-1.552, 0.278, z, 0.732, 0.244, 0.876, "dark");
    box(-1.552, 0.576, z, 0.743, 0.594, 0.826, "teal");
    box(-1.555, 0.554, z + 0.417, 0.582, 0.358, 0.018, "dark");
    for (let i = 0; i < 12; i++)
      box(
        -1.555,
        0.391 + i * 0.03,
        z + 0.432,
        0.56,
        0.009,
        0.037,
        bracing
      ).rotation.x = 0.353;
    box(-1.552, 0.877, z, 0.758, 0.021, 0.861, "steel");
    box(-1.55, 0.228, z + 0.441, 0.695, 0.074, 0.039, walkway);
    for (const side of [-1, 1])
      box(-1.538 + side * 0.31, 0.567, z + 0.423, 0.023, 0.525, 0.025, walkway);
    cyl(-1.691, 1.042, z, 0.117, 0.36, "steel");
    cyl(-1.691, 1.212, z, 0.153, 0.059, "dark");
    cyl(-1.691, 1.274, z, 0.158, 0.044, "steel");
    pipe(
      [
        [-1.374, 0.853, z],
        [-1.374, 1.63, z],
        [-1.374, 1.63, -0.613],
      ],
      0.066,
      "steel"
    );
  }
  pipe(
    [
      [-1.374, 1.63, -0.613],
      [1.611, 1.63, -0.613],
    ],
    0.077,
    "blue",
    true
  );
  k.valve(-0.868, 1.63, -0.613, 0.855);
  for (let i = 0; i < 4; i++) {
    const x = -0.618 + i * 0.69;
    pipe(
      [
        [x, 1.63, -0.613],
        [x, 0.268, -0.613],
        [x, 0.268, 1.123],
      ],
      0.039,
      "steel"
    );
    cyl(x, 1.437, -0.613, 0.071, 0.06, "teal", "y", 12);
    for (const z of [0.511, 0.979]) {
      cyl(x, 0.274, z, 0.041, 0.498, "blue", "x", 10);
      for (const sign of [-1, 1]) {
        cyl(x + sign * 0.199, 0.326, z, 0.094, 0.054, "dark", "y", 12);
        cyl(x + sign * 0.199, 0.366, z, 0.092, 0.027, "light", "y", 12);
      }
    }
    k.bubbles(
      x,
      1.138,
      -0.242 + Math.sin(i) * 0.066,
      0.677,
      1.284,
      8,
      "#cabfa5"
    );
    curtain(k, x, 0.377, 0.931, 0.403, 0.757);
  }
}

/** Separate mixing and aeration zones, with a visible mixed-liquor recycle. */
function nutrientRemoval(k: Kit) {
  const { box, cyl, pipe, rail } = k;
  const colors = ["#a8845b", "#906b4d", "#956545", "#a57e54"];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.967;
    section(k, x, 0.028, 0.966, 1.178, 2.331, colors[i]);
    if (i === 2) {
      pipe(
        [
          [x, 0.264, 0.923],
          [x, 0.264, -0.872],
          [x, 1.69, -0.872],
          [2.016, 1.69, -0.872],
          [2.016, 0.27, -0.872],
        ],
        0.046,
        "blue"
      );
      for (const side of [-1, 1]) {
        cyl(x + side * 0.181, 0.293, 0.728, 0.032, 0.614, "steel", "z", 12);
        cyl(x + side * 0.181, 0.293, 0.432, 0.028, 0.38, "steel", "x", 10);
        for (let j = 0; j < 3; j++)
          cyl(
            x + side * 0.181,
            0.343,
            0.442 + j * 0.224,
            0.094,
            0.05,
            "light",
            "y",
            12
          );
        k.bubbles(x + side * 0.154, 1.078, 0.128, 0.277, 1.733, 11, "#c1b8a6");
        curtain(k, x + side * 0.181, 0.371, 0.819, 0.084, 0.697);
      }
    } else {
      box(x, 1.209, 0.506, 0.969, 0.067, 0.349, walkway);
      cyl(x, 1.298, 0.506, 0.166, 0.128, "steel");
      cyl(x, 1.509, 0.506, 0.131, 0.315, "teal");
      cyl(x, 1.679, 0.506, 0.14, 0.036, "dark");
      for (let j = 0; j < 7; j++) {
        const angle = (j * tau) / 7;
        cyl(
          x + Math.cos(angle) * 0.129,
          1.496,
          0.506 + Math.sin(angle) * 0.129,
          0.015,
          0.218,
          "#135b64",
          "y",
          6
        );
      }
      cyl(x, 0.863, 0.506, 0.03, 0.813, "steel", "y", 10);
      k.rotor(x, 0.459, 0.506, "y", 1.523, () => {
        cyl(0, 0, 0, 0.061, 0.168, "dark", "y", 10);
        for (let blade = 0; blade < 3; blade++) {
          const paddle = k.group(0, 0, 0, () => {
            box(0.173, 0, 0, 0.297, 0.018, 0.115, "steel").rotation.x = 0.54;
            box(0.294, 0.018, -0.042, 0.051, 0.018, 0.082, bracing).rotation.x =
              0.32;
          });
          paddle.rotation.y = (blade * tau) / 3;
        }
      });
    }
  }
  box(0, 1.221, -1.17, 3.896, 0.093, 0.317, walkway);
  rail(-1.917, -1.293, 1.917, -1.293, 1.27);
  grating(k, 0, 1.269, -1.17, 3.863, 0.296);
  pipe(
    [
      [0.718, 0.695, -0.362],
      [0.718, 1.477, -0.362],
      [-0.672, 1.477, -0.362],
      [-0.672, 0.695, -0.362],
    ],
    0.066,
    "teal",
    true
  );
  k.valve(-0.186, 1.477, -0.362, 0.717);
  // Sampling bridge linking the individual cells.
  box(0.484, 1.211, 0.524, 0.968, 0.059, 0.332, walkway);
  rail(-1.892, 0.348, 1.892, 0.348, 1.244, 0.232);
  k.ladder(1.76, 0, 1.247, 1.228, 0.246);
}

function membraneBioreactor(k: Kit) {
  const { box, cyl, pipe, rail } = k;
  section(k, -0.423, 0.161, 2.982, 1.532, 2.26, mixedLiquor);
  // Filaments are grouped into submerged cassettes under the permeate header.
  for (let i = 0; i < 3; i++) {
    const x = -1.327 + 0.903 * i;
    for (const y of [0.337, 1.327]) {
      box(x, y, 0.755, 0.735, 0.098, 0.547, "teal");
      for (const sign of [-1, 1])
        box(x, y, 0.756 + sign * 0.244, 0.75, 0.052, 0.056, "dark");
    }
    for (const sign of [-1, 1]) {
      box(x + sign * 0.351, 0.833, 0.755, 0.037, 0.973, 0.561, bracing);
    }
    box(x, 0.832, 0.55, 0.656, 0.926, 0.125, "#91babf");
    for (let j = 0; j < 37; j++) {
      const shade = j % 3 === 1 ? "#cedad8" : "light";
      cyl(
        x - 0.306 + j * 0.017,
        0.825,
        0.969 + 0.011 * Math.cos(j * 1.88),
        0.007,
        0.896,
        shade,
        "y",
        6
      );
    }
    for (const sign of [-1, 1]) {
      box(x + sign * 0.323, 0.831, 1.026, 0.021, 0.927, 0.04, "steel");
      for (const h of [0.339, 1.327])
        cyl(x + sign * 0.323, h, 1.049, 0.016, 0.019, "steel", "z", 6);
    }
    pipe(
      [
        [x, 1.339, 0.755],
        [x, 1.843, 0.755],
        [x, 1.843, -0.31],
      ],
      0.056,
      "blue",
      true
    );
    cyl(x, 1.566, 0.755, 0.093, 0.052, "steel", "y", 14);
    pipe(
      [
        [x, 0.236, 1.065],
        [x, 0.236, -0.764],
        [x, 1.673, -0.764],
      ],
      0.041,
      "steel"
    );
    k.bubbles(x, 1.432, 0.035, 0.816, 0.862, 5, "#d8ccb2");
    curtain(k, x, 0.294, 1.101, 0.464, 1.139);
  }
  pipe(
    [
      [-1.397, 1.843, -0.31],
      [1.121, 1.843, -0.31],
      [1.121, 0.432, -0.31],
      [1.22, 0.432, -0.31],
    ],
    0.078,
    "teal",
    true
  );
  pipe(
    [
      [-1.92, 0.47, -0.805],
      [-1.92, 1.673, -0.764],
      [0.514, 1.673, -0.764],
    ],
    0.055,
    "steel"
  );
  box(-0.423, 1.563, -1.013, 3.001, 0.084, 0.321, walkway);
  rail(-1.88, -1.144, 1.011, -1.144, 1.606);
  grating(k, -0.423, 1.611, -1.013, 2.952, 0.312);
  box(1.589, 0.097, 0.039, 0.956, 0.194, 1.843, "concrete");
  k.pump(1.59, 0.194, -0.31, 0.712);
  pipe(
    [
      [1.341, 0.654, -0.274],
      [1.341, 1.002, -0.274],
      [1.341, 1.002, 0.648],
      [2.034, 1.002, 0.648],
    ],
    0.063,
    "blue",
    true
  );
  k.valve(1.7, 1.002, 0.648, 0.708);
  box(1.65, 0.552, 0.649, 0.107, 0.723, 0.083, "dark");
  k.ladder(-1.59, 0, 1.34, 1.622, 0.266);
}

function discharge(k: Kit) {
  const { box, cyl, pipe } = k;
  // Section of the receiving water with a perforated outfall manifold.
  box(0.583, 0.045, 0.015, 2.95, 0.09, 2.917, "#bca57e");
  box(0.583, 0.484, 0.016, 2.945, 0.79, 2.909, "glass");
  box(0.583, 0.876, 0.016, 2.942, 0.034, 2.911, "glass");
  box(0.583, 0.477, -1.354, 2.929, 0.759, 0.221, "water");
  box(-1.469, 0.609, -0.066, 1.16, 1.217, 2.701, "#c9b89b");
  box(-1.469, 1.234, -0.066, 1.166, 0.082, 2.707, "#728160");
  // Riprap covers a sloping embankment rather than hanging at the waterline.
  box(-0.795, 0.602, -0.064, 0.418, 1.172, 2.7, "#827866").rotation.z = 0.359;
  const rock = new IcosahedronGeometry(1, 0);
  for (let i = 0; i < 32; i++) {
    const stone = k.ball(
      0.405 + 1.135 * Math.sin(i * 7.04),
      0.102,
      Math.cos(i * 4.387) * 1.313,
      1,
      ["#8e8879", "#a99777", "#807461"][i % 3]
    );
    stone.geometry = rock;
    stone.scale.set(0.024 + 0.033 * Math.cos(i) ** 2, 0.021, 0.043);
    stone.rotation.y = i * 3.22;
  }
  for (let i = 0; i < 16; i++) {
    const z = -1.304 + i * 0.171;
    for (let layer = 0; layer < 6; layer++) {
      const phase = i * 4.653 + layer * 7.882;
      const radius = 0.082 + 0.047 * Math.cos(phase) ** 2;
      const stone = k.ball(
        -0.919 + layer * 0.082,
        1.146 - layer * 0.157,
        z + Math.cos(phase) * 0.028,
        1,
        ["#686a64", "#8e8273", "#8d9190", "#746f62"][(i + layer) % 4]
      );
      stone.geometry = rock;
      stone.scale.set(radius * 1.37, radius, radius * 1.121);
      stone.rotation.set(phase, i, phase * 0.34);
    }
  }
  box(-1.472, 1.276, -0.154, 1.12, 0.041, 1.678, "concrete");
  for (const x of [-1.827, -1.559, -1.291, -1.023]) {
    box(x, 1.281, 1.026, 0.217, 0.02, 0.594, "concrete");
  }
  k.tank(-1.432, 1.265, -0.039, 1, 0.382, 1.276, "clear");
  k.rail(-1.942, -0.673, -1.942, 0.615, 1.651);
  box(-1.428, 1.679, -0.675, 1.086, 0.081, 0.246, walkway);
  k.rail(-1.907, -0.758, -0.932, -0.758, 1.72);
  grating(k, -1.428, 1.722, -0.675, 1.052, 0.225);
  k.ladder(-1.473, 1.276, 0.689, 0.43);
  // Outlet penstock with stainless spindle, bearings and stem guide.
  for (const z of [-0.357, 0.262])
    box(-1.28, 1.687, z, 0.039, 0.632, 0.037, "galvanized");
  box(-1.28, 1.99, -0.047, 0.084, 0.056, 0.722, "galvanized");
  box(-1.28, 1.552, -0.047, 0.034, 0.284, 0.603, "stainless");
  cyl(-1.28, 1.902, -0.047, 0.018, 0.463, "galvanized", "y", 12);
  cyl(-1.28, 2.056, -0.047, 0.058, 0.083, "cast", "y", 16);
  box(-1.174, 2.066, -0.047, 0.158, 0.061, 0.069, "green");
  for (let j = 0; j < 6; j++) {
    box(-1.104 - j * 0.02, 2.102, -0.047, 0.007, 0.023, 0.069, "cast");
  }
  pipe(
    [
      [-1.467, 1.412, -0.045],
      [-1.467, 0.32, -0.045],
      [1.293, 0.32, -0.045],
    ],
    0.142,
    "blue",
    true
  );
  cyl(1.293, 0.32, -0.045, 0.121, 2.275, "teal", "z");
  for (let j = 0; j < 5; j++) {
    const z = -0.992 + j * 0.471;
    cyl(1.293, 0.467, z, 0.066, 0.199, "blue", "y", 12);
    cyl(1.293, 0.568, z, 0.081, 0.042, "dark", "y", 12);
    cyl(1.293, 0.597, z, 0.061, 0.025, "clear", "y", 12);
    const jet = k.group(1.293, 0.609, z, () => {
      k.cone(0, 0.123, 0, 0.092, 0.058, 0.246, "glass", 16);
    });
    k.ticks.push(time => {
      jet.rotation.z = -0.24 + Math.sin(time * 1.321 + j * 0.52) * 0.107;
      jet.scale.x = 0.84 + 0.161 * Math.cos(time * 3.423 + j);
    });
    if (j % 2 === 0) {
      box(1.293, 0.145, z, 0.367, 0.119, 0.127, "concrete");
      cyl(1.293, 0.32, z + 0.118, 0.154, 0.05, "galvanized", "z", 16);
    }
  }
  for (const x of [-0.4, 0.665]) {
    box(x, 0.148, -0.048, 0.176, 0.117, 0.606, "concrete");
    if (x < 1) cyl(x, 0.32, -0.045, 0.176, 0.082, "dark", "x", 24);
  }
  // Broken wavelets drift across the receiving surface.
  for (let j = 0; j < 4; j++) {
    const wavelets = k.group(0.489, 0.894, 0, () => {
      for (let n = 0; n < 11; n++) {
        const phase = n * 4.278 + j * 8.821;
        const glint = k.ball(
          Math.sin(phase) * 0.868,
          0,
          Math.cos(phase * 3.31) * 1.24,
          1,
          "#9ebdc2"
        );
        glint.geometry = rock;
        glint.scale.set(0.083 + 0.055 * Math.cos(phase * 2.67), 0.003, 0.009);
        glint.rotation.y = 0.071 * Math.cos(n * 4.35);
      }
    });
    k.ticks.push(time => {
      wavelets.position.z = 0.073 * Math.sin(time * 0.697 + j * 0.77);
      wavelets.position.y = 0.893 + 0.005 * Math.cos(time * 1.157 + j);
    });
  }
}

export function buildWastewater(key: string, k: Kit) {
  switch (key) {
    case "screen":
      return screening(k);
    case "grit":
      return gritRemoval(k);
    case "primary":
      return settling(k, true);
    case "clarifier":
      return settling(k, false);
    case "aeration":
      return aeration(k);
    case "nutrient":
      return nutrientRemoval(k);
    case "mbr":
      return membraneBioreactor(k);
    case "effluent":
      return discharge(k);
  }
}
