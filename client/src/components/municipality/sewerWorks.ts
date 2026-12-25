import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  SewerModel,
  cover,
  half,
  rail,
  wet,
  Q,
  navy,
  steel,
  zinc,
  silver,
  concrete,
  cap,
  yellow,
  brass,
  blue,
  water,
  bright,
  clay,
  red,
  type P,
} from "./sewerKit";

const live = (f?: string) => f !== "trip";
function gauge(m: SewerModel, x: number, y: number, z: number) {
  const k = m.base;
  k.cyl(x, y - 0.261, z, 0.039, 0.259, brass);
  k.cyl(x, y, z, 0.216, 0.128, navy, 24, Q);
  k.cyl(x, y, z + 0.068, 0.188, 0.022, cap, 24, Q);
  for (let i = -5; i < 6; i++) {
    const a = i * 0.452;
    k.box(
      x + 0.147 * Math.sin(a),
      y + 0.147 * Math.cos(a),
      z + 0.09,
      0.018,
      0.048,
      0.01,
      steel,
      0,
      0,
      -a
    );
  }
  // The trip vignette depicts a drop in pressure. Retained pressure remains
  // possible in the main, even when neither pump is turning.
  const needle = new Kit();
  needle.rod([0, 0, 0], [0, 0.147, 0], 0.013, red);
  const pointer = needle.build(m.root, true);
  pointer.position.set(x, y, z + 0.097);
  m.animations.push(
    (_t, _l, _c, f) =>
      (pointer.rotation.z =
        f === "trip" ? 1.428 : f === "assist" ? -0.34 : 0.374)
  );
  k.cyl(x, y, z + 0.104, 0.026, 0.013, navy, 8, Q);
}
function pump(
  m: SewerModel,
  x: number,
  z: number,
  active: (f?: string) => boolean
) {
  const k = m.base,
    c = m.detail,
    e = m.shell;
  // Motor housing, cooling ribs and retrieval eye.
  k.cyl(x, 1.473, z, 0.388, 0.791, blue, 32);
  k.cyl(x, 1.856, z, 0.416, 0.099, navy, 32);
  k.cyl(x, 1.977, z, 0.381, 0.148, steel, 32, 0, 0, 0, 0.264);
  k.ring(x, 2.067, z, 0.126, 0.026, brass);
  k.cyl(x, 1.155, z, 0.427, 0.089, navy, 32);
  for (let i = 0; i < 19; i++) {
    const a = (2 * Math.PI * i) / 19;
    k.cyl(
      x + 0.386 * Math.cos(a),
      1.513,
      z + 0.386 * Math.sin(a),
      0.03,
      0.57,
      0x2f8bba,
      7
    );
  }
  for (const s of [-1, 1]) {
    k.box(x + s * 0.338, 0.459, z, 0.184, 0.129, 0.69, steel);
    k.cyl(x + s * 0.338, 0.61, z, 0.073, 0.228, navy);
    k.cyl(x + s * 0.328, 1.945, z - 0.564, 0.032, 3.018, zinc, 12);
  }
  // Volute cut longitudinally to expose impeller and guide the eye to the riser.
  k.cyl(x, 0.601, z, 0.288, 0.156, steel, 28);
  k.cyl(x, 0.705, z, 0.493, 0.094, navy, 32);
  k.cyl(x, 1.102, z, 0.494, 0.104, navy, 32);
  half(c, [x, 0.905, z], 0.482, 0.339, 0.077, blue);
  e.cyl(x, 0.905, z, 0.482, 0.339, blue, 32);
  const rotor = new Kit();
  rotor.cyl(0, 0, 0, 0.106, 0.275, brass, 16);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    for (let h = 0; h < 5; h++) {
      const angle = a + h * 0.109,
        r = 0.118 + h * 0.058;
      rotor.box(
        r * Math.cos(angle),
        0,
        r * Math.sin(angle),
        0.104,
        0.208,
        0.04,
        yellow,
        0,
        -angle - 0.377
      );
    }
  }
  const spindle = rotor.build(m.cut, true);
  spindle.position.set(x, 0.904, z);
  const lamp = new Kit();
  lamp.cyl(0, 0, 0, 0.052, 0.091, 0xffffff, 14, Q);
  const led = lamp.build(m.root, true);
  led.position.set(x, 1.716, z + 0.412);
  m.animations.push((t, _l, _c, f) => {
    const on = active(f);
    spindle.rotation.y = on ? -t * 4.344 : 0;
    led.material.color.setHex(on ? 0x63fc9a : f === "trip" ? red : yellow);
  });
}

// Vertical header segment with shaft-mounted valve door showing check position.
function check(
  m: SewerModel,
  x: number,
  z: number,
  active: (f?: string) => boolean
) {
  const k = m.base,
    c = m.detail;
  for (const y of [2.512, 3.147]) {
    k.cyl(x, y, z, 0.267, 0.109, navy);
    k.cyl(x, y, z, 0.274, 0.034, silver);
    for (let i = 0; i < 6; i++)
      k.cyl(
        x + 0.22 * Math.cos((i * Math.PI) / 3),
        y + 0.059,
        z + 0.22 * Math.sin((i * Math.PI) / 3),
        0.027,
        0.072,
        brass,
        6
      );
  }
  half(c, [x, 2.83, z], 0.242, 0.548, 0.045, steel);
  m.shell.cyl(x, 2.83, z, 0.242, 0.548, blue, 28);
  const door = new Kit();
  door.box(-0.176, 0, 0, 0.356, 0.061, 0.21, yellow);
  door.cyl(0, 0, 0, 0.061, 0.266, brass, 14, Q);
  const swing = door.build(m.cut, true);
  swing.position.set(x + 0.175, 2.694, z + 0.074);
  m.animations.push(
    (_t, _l, _c, f) => (swing.rotation.z = active(f) ? -1.139 : 0)
  );
}

export function lift() {
  const m = new SewerModel(),
    k = m.base,
    c = m.detail,
    e = m.shell;
  m.slab(10.29, 5.19);
  // A submerged pump pair shares a discharge header. The near wall comes
  // away with the front half of the deck in section view.
  k.box(-0.431, 0.301, 0, 7.725, 0.205, 4.329, concrete);
  k.box(-0.431, 1.844, -2.019, 7.725, 2.913, 0.24, concrete);
  for (const x of [-4.182, 3.32]) {
    k.box(x, 1.844, -0.871, 0.233, 2.916, 2.08, concrete);
    e.box(x, 1.844, 1.12, 0.233, 2.919, 1.974, concrete);
    for (let i = 0; i < 4; i++)
      k.box(x, 0.98 + i * 0.595, -0.871, 0.238, 0.014, 2.102, zinc);
  }
  e.box(-0.43, 1.844, 2.041, 7.717, 2.917, 0.202, concrete);
  e.box(-0.43, 3.316, 0.756, 7.791, 0.151, 2.857, cap);
  for (let i = -3; i <= 3; i++)
    e.box(-0.43 + i, 1.844, 2.147, 0.015, 2.915, 0.009, zinc);
  k.box(-0.43, 3.316, -1.447, 7.798, 0.151, 1.585, cap);
  rail(k, -4.217, 3.315, 3.392, -2.052);
  for (const x of [-1.41, 0.99]) {
    e.box(x, 3.419, 0.426, 1.554, 0.074, 1.621, steel);
    e.box(x, 3.481, 0.426, 1.462, 0.063, 1.498, zinc);
    for (let i = -4; i <= 4; i++)
      e.box(x + 0.149 * i, 3.531, 0.426, 0.054, 0.032, 1.393, steel);
  }
  // Inlet and falling stream meet the changing wet well surface.
  k.rod([-5.05, 2.552, -0.481], [-3.969, 2.552, -0.481], 0.364, steel, 32);
  k.cyl(-3.935, 2.552, -0.481, 0.4, 0.123, navy, 32, 0, 0, Q);
  k.cyl(-4.831, 2.552, -0.481, 0.399, 0.109, navy, 32, 0, 0, Q);
  c.cyl(-3.865, 2.552, -0.481, 0.307, 0.027, water, 32, 0, 0, Q);
  // Match normalized storage exactly, measured from the well floor.
  const surface = (l: number) => 0.409 + 2.83 * l;
  m.pool(-0.427, 0.409, -0.324, 7.235, 3.082, l => surface(l) - 0.409);
  const cascade = new Kit();
  cascade.pipe(
    [
      [-3.844, 0, -0.481],
      [-3.643, -0.017, -0.481],
      [-3.444, -0.169, -0.481],
      [-3.278, -0.492, -0.481],
      [-3.212, -1, -0.481],
    ],
    0.164,
    water
  );
  const ribbon = cascade.build(m.cut, true);
  ribbon.position.y = 2.551;
  const foam = new Kit();
  for (let j = 0; j < 29; j++) {
    const angle = j * 2.397;
    foam.ball(
      Math.cos(angle) * 0.347,
      0,
      Math.sin(angle) * 0.32,
      0.081,
      0.042,
      0.067,
      0xc2ffff
    );
  }
  const froth = foam.build(m.cut, true);
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(0.038, 7, 5),
    new T.MeshBasicMaterial({ color: 0xe7ffff }),
    8
  );
  drops.frustumCulled = false;
  const mat = new T.Matrix4();
  m.cut.add(drops);
  m.animations.push((t, l, _c, f) => {
    const dh = 2.545 - surface(l);
    froth.visible = ribbon.visible = drops.visible = dh > 0.095;
    froth.position.set(-3.202, surface(l) + 0.018, -0.48);
    froth.rotation.y = t * 0.541;
    ribbon.scale.set(1, Math.max(0.001, dh), wet(f) ? 1.25 : 1);
    for (let j = 0; j < 8; j++) {
      const u = (t * (wet(f) ? 1.28 : 0.818) + j / 8) % 1;
      drops.setMatrixAt(
        j,
        mat.makeTranslation(
          -3.841 + 0.631 * (1 - Math.pow(1 - u, 2)),
          2.562 - dh * u * u,
          -0.327
        )
      );
    }
    drops.instanceMatrix.needsUpdate = true;
  });
  // Non-contact level transducer and staff gauge.
  k.box(-2.402, 3.386, -0.612, 0.4, 0.115, 1.531, steel);
  k.cyl(-2.402, 3.245, 0.019, 0.113, 0.329, blue);
  k.cyl(-2.402, 3.056, 0.019, 0.172, 0.148, yellow);
  k.cyl(-2.402, 2.965, 0.019, 0.152, 0.048, navy);
  c.box(-2.497, 1.818, -1.872, 0.233, 2.707, 0.043, cap);
  for (let j = 0; j < 20; j++)
    c.box(
      -2.513,
      0.563 + j * 0.131,
      -1.841,
      j % 3 ? 0.081 : 0.183,
      0.043,
      0.03,
      j % 3 ? navy : red
    );
  const wave = new Kit();
  wave.ring(0, 0, 0, 0.14, 0.016, bright, Q);
  const echo = wave.build(m.cut, true);
  m.animations.push((t, l) => {
    const p = (t * 0.92) % 1;
    echo.visible = surface(l) < 2.874;
    echo.position.set(
      -2.402,
      2.911 - (2.886 - Math.min(2.886, surface(l))) * p,
      0.019
    );
    echo.scale.setScalar(0.821 + 1.174 * p);
  });
  for (const [i, x] of [-1.561, 0.949].entries()) {
    const active = (f?: string) => (i === 0 ? live(f) : f === "assist");
    const u = x + 0.788,
      z = 0.186;
    pump(m, x, z, active);
    check(m, u, z, active);
    k.pipe(
      [
        [x + 0.36, 0.907, z],
        [u - 0.144, 0.907, z],
        [u, 1.042, z],
        [u, 1.361, z],
      ],
      0.162,
      blue
    );
    k.cyl(u, 1.864, z, 0.156, 1.22, blue);
    k.cyl(u, 3.427, z, 0.156, 0.555, blue);
    m.tracers(
      [
        [x + 0.357, 0.923, z + 0.166],
        [u - 0.15, 0.923, z + 0.166],
        [u, 1.137, z + 0.166],
        [u, 2.648, z + 0.166],
        [u, 3.695, z + 0.166],
      ],
      9,
      active,
      1.32
    );
    k.box(x + 0.554, 3.472, -1.38, 0.33, 0.153, 0.314, steel);
    k.box(x + 0.554, 3.55, -1.38, 0.37, 0.037, 0.354, zinc);
    k.pipe(
      [
        [x - 0.125, 1.991, z - 0.219],
        [x - 0.246, 2.989, -0.16],
        [x - 0.256, 3.399, -0.771],
        [x + 0.554, 3.453, -1.38],
      ],
      0.048,
      navy
    );
  }
  k.rod([-0.795, 3.724, 0.186], [5.081, 3.724, 0.186], 0.178, blue, 28);
  for (const x of [-0.792, 0.216, 1.122, 2.807, 4.971]) {
    k.cyl(x, 3.724, 0.186, 0.228, 0.11, navy, 24, 0, 0, Q);
    k.cyl(x, 3.724, 0.186, 0.237, 0.026, zinc, 24, 0, 0, Q);
  }
  k.box(3.55, 1.793, 0.189, 0.124, 2.777, 0.184, steel);
  k.box(3.55, 0.319, 0.189, 0.59, 0.198, 0.594, concrete);
  k.box(3.55, 3.294, 0.189, 0.38, 0.472, 0.325, steel);
  k.ring(3.55, 3.724, 0.189, 0.206, 0.036, zinc, 0, Q);
  m.tracers(
    [
      [-0.772, 3.723, 0.371],
      [4.98, 3.723, 0.371],
    ],
    13,
    live,
    1.291,
    0.04,
    0xdafbf4,
    true
  );
  gauge(m, 3.345, 4.101, 0.189);
  // Local starter cabinet with visible run lamps.
  for (const x of [3.641, 4.719])
    k.box(x, 0.528, -0.936, 0.121, 0.703, 0.157, steel);
  k.box(4.172, 1.656, -0.936, 1.416, 1.726, 0.712, silver);
  k.box(4.172, 1.656, -0.562, 1.331, 1.616, 0.057, cap);
  k.box(4.172, 2.052, -0.502, 0.881, 0.493, 0.067, navy);
  k.box(4.172, 2.052, -0.461, 0.746, 0.362, 0.027, blue);
  for (let i = 0; i < 5; i++)
    k.box(
      3.937 + i * 0.115,
      2.035,
      -0.441,
      0.07,
      0.12 + 0.034 * i,
      0.024,
      bright
    );
  for (let i = 0; i < 3; i++)
    k.cyl(
      3.895 + 0.264 * i,
      1.574,
      -0.509,
      0.077,
      0.1,
      [0x179f59, yellow, red][i],
      16,
      Q
    );
  for (let i = 0; i < 3; i++)
    k.box(4.172, 1.164 + i * 0.062, -0.513, 0.604, 0.034, 0.026, steel);
  k.box(4.172, 2.582, -0.936, 1.521, 0.13, 0.796, steel);
  return m.finish([
    [-4.357, 2.499, -0.379],
    [-2.402, 3.21, 0.119],
    [-1.569, 0.955, 0.522],
    [1.752, 2.81, 0.373],
  ]);
}

export function force() {
  const m = new SewerModel(),
    k = m.base,
    c = m.detail,
    e = m.shell;
  m.slab();
  k.box(0, 0.277, 0, 10.288, 0.16, 4.867, concrete);
  // Pressure profile laid over supports. The high point is vented.
  const z = 0.329;
  const line: P[] = [
    [-4.928, 1.617, z],
    [-3.028, 1.617, z],
    [-2.721, 1.711, z],
    [-1.15, 2.923, z],
    [-0.848, 3.018, z],
    [0.207, 3.018, z],
    [0.54, 2.904, z],
    [1.81, 1.926, z],
    [2.082, 1.825, z],
    [3.455, 1.825, z],
  ];
  const jacket = new Kit();
  jacket.pipe(line, 0.254, blue, 110);
  const shell = jacket.build(m.cut, true);
  Object.assign(shell.material, {
    transparent: true,
    opacity: 0.43,
    depthWrite: false,
    side: T.DoubleSide,
  });
  shell.material.forceSinglePass = true;
  e.pipe(line, 0.253, blue, 110);
  c.pipe(line, 0.213, water, 110);
  m.tracers(
    line.map(([x, y, s]) => [x, y, s + 0.22] as P),
    19,
    live,
    1.664,
    0.047,
    0xdafbf4,
    true
  );
  for (const [x, h] of [
    [-4.469, 1.617],
    [-3.125, 1.617],
    [-0.681, 3.018],
    [0.111, 3.018],
    [2.25, 1.824],
  ]) {
    k.box(x, 0.436, z, 0.571, 0.166, 1.311, zinc);
    k.box(x, (h + 0.312) / 2, z, 0.274, h - 0.695, 0.374, steel);
    k.box(x, h - 0.348, z, 0.425, 0.143, 0.838, navy);
    k.ring(x, h, z, 0.271, 0.046, zinc, 0, Q);
    for (const side of [-1, 1])
      k.cyl(x, h - 0.412, z + side * 0.312, 0.04, 0.193, brass, 6);
  }
  // Flow meter spool and pressure indicator at the station end.
  k.cyl(-3.722, 1.616, z, 0.328, 0.685, steel, 28, 0, 0, Q);
  for (const x of [-4.086, -3.345]) {
    k.cyl(x, 1.616, z, 0.411, 0.095, navy, 32, 0, 0, Q);
    for (let j = 0; j < 10; j++)
      k.cyl(
        x,
        1.616 + 0.352 * Math.cos(j * 0.2 * Math.PI),
        z + 0.352 * Math.sin(j * 0.2 * Math.PI),
        0.043,
        0.159,
        zinc,
        6,
        0,
        0,
        Q
      );
  }
  k.cyl(-3.722, 2.034, z, 0.114, 0.329, zinc);
  k.box(-3.722, 2.335, z, 0.611, 0.36, 0.481, yellow);
  k.box(-3.722, 2.335, z + 0.251, 0.456, 0.204, 0.029, navy);
  k.box(-3.722, 2.335, z + 0.273, 0.336, 0.096, 0.021, bright);
  gauge(m, -4.742, 2.084, z);
  k.cyl(-0.361, 3.384, z, 0.13, 0.391, blue);
  k.cyl(-0.361, 3.528, z, 0.237, 0.085, navy);
  k.cyl(-0.361, 3.635, z, 0.202, 0.132, brass);
  k.cyl(-0.361, 3.924, z, 0.268, 0.522, blue);
  k.cyl(-0.361, 4.191, z, 0.305, 0.108, navy);
  k.pipe(
    [
      [-0.361, 4.211, z],
      [-0.361, 4.387, z],
      [-0.265, 4.45, z],
      [0.024, 4.45, z],
      [0.148, 4.361, z],
      [0.148, 4.237, z],
    ],
    0.069,
    steel
  );
  for (let i = 0; i < 6; i++)
    k.cyl(
      -0.361 + 0.252 * Math.sin((i * Math.PI) / 3),
      4.266,
      z + 0.252 * Math.cos((i * Math.PI) / 3),
      0.032,
      0.073,
      zinc,
      6
    );
  // Open receiving structure transitions to a partially full gravity outlet.
  const x = 3.747;
  k.cyl(x, 0.442, z, 1.118, 0.186, concrete, 44);
  for (const [y, r, h, tint] of [
    [1.362, 1.01, 1.713, silver],
    [2.277, 1.013, 0.123, steel],
    [2.556, 1.014, 0.452, concrete],
    [2.889, 0.807, 0.219, silver],
  ]) {
    half(c, [x, y, z], r, h, 0.146, tint);
    e.cyl(x, y, z, r, h, tint, 42);
  }
  cover(k, x, 3.048, z, 0.736);
  m.pool(x, 0.545, z - 0.273, 1.553, 0.912, () => 0.246);
  const fall = new Kit();
  fall.pipe(
    [
      [3.45, 1.825, z],
      [3.594, 1.777, z],
      [3.783, 1.529, z],
      [3.881, 0.785, z],
    ],
    0.169,
    water
  );
  const jet = fall.build(m.cut, true);
  m.animations.push((_t, _l, _c, f) => (jet.visible = live(f)));
  m.tracers(
    [
      [3.469, 1.836, z + 0.172],
      [3.658, 1.739, z + 0.172],
      [3.79, 1.459, z + 0.172],
      [3.884, 0.784, z + 0.172],
    ],
    5,
    live,
    1.614
  );
  m.barrel(4.43, 5.162, 0.924, 0.847, z, 0.364);
  m.flow(4.43, 5.162, 0.924, 0.847, z, 0.314, 0.343, live, 2);
  e.rod([4.43, 0.924, z], [5.162, 0.847, z], 0.364, clay, 24);
  return m.finish([
    [-3.731, 1.782, 0.657],
    [-0.361, 3.975, 0.473],
    [1.195, 2.409, 0.61],
    [3.924, 1.079, 0.402],
  ]);
}

export function overflow() {
  const m = new SewerModel(),
    k = m.base,
    e = m.shell;
  m.slab();
  k.box(0.757, 0.342, 0, 8.473, 0.277, 4.577, concrete);
  k.box(0.757, 1.791, -2.123, 8.484, 2.629, 0.256, concrete);
  k.box(0.757, 3.132, -2.123, 8.523, 0.135, 0.358, cap);
  rail(k, -3.427, 4.946, 3.199, -2.149);
  rail(e, -3.427, 4.946, 3.199, 2.149);
  // The near wall is removed in section. Keep the same crest in both views.
  k.box(0.235, 1.28, 1.941, 0.309, 1.623, 0.538, concrete);
  k.box(0.235, 2.108, 1.941, 0.422, 0.107, 0.538, navy);
  k.box(0.235, 2.176, 1.941, 0.284, 0.04, 0.538, yellow);
  for (const x of [-3.347, 4.877]) {
    k.box(x, 1.791, -0.979, 0.243, 2.643, 2.105, concrete);
    k.box(x, 3.132, -0.979, 0.303, 0.135, 2.131, cap);
    e.box(x, 1.791, 1.114, 0.243, 2.643, 2.155, concrete);
    e.box(x, 3.132, 1.114, 0.303, 0.135, 2.155, cap);
  }
  e.box(0.757, 1.791, 2.147, 8.5, 2.644, 0.273, concrete);
  e.box(0.757, 3.132, 2.147, 8.562, 0.135, 0.358, cap);
  for (let j = -3; j <= 3; j++)
    e.box(0.757 + j, 1.791, 2.291, 0.014, 2.643, 0.019, zinc);
  // Incoming combined flow. Throttled outlet leaves the section towards the viewer.
  m.barrel(-5.161, -2.987, 2.254, 2.111, -0.564, 0.621);
  m.flow(-5.161, -2.987, 2.254, 2.111, -0.564, 0.535, 0.358, f => !wet(f), 5);
  m.flow(-5.161, -2.987, 2.254, 2.111, -0.564, 0.535, 0.826, wet, 8, 1.604);
  e.rod([-5.161, 2.254, -0.564], [-2.992, 2.111, -0.564], 0.621, clay, 36);
  const chute = new Kit();
  chute.pipe(
    [
      [-3.033, 1.851, -0.565],
      [-2.813, 1.793, -0.565],
      [-2.612, 1.432, -0.565],
      [-2.534, 0.998, -0.565],
    ],
    0.171,
    water
  );
  const stream = chute.build(m.cut, true);
  m.animations.push((_t, _l, _c, f) => (stream.visible = !wet(f)));
  m.tracers(
    [
      [-3.033, 1.851, -0.386],
      [-2.813, 1.793, -0.386],
      [-2.612, 1.432, -0.386],
      [-2.534, 0.998, -0.386],
    ],
    5,
    f => !wet(f),
    1.609
  );
  // Channel and explicit crest. Nothing routes to a receiving waterbody here.
  k.box(0.235, 1.28, -0.173, 0.309, 1.623, 3.734, concrete);
  k.box(0.235, 2.108, -0.173, 0.422, 0.107, 3.734, navy);
  k.box(0.235, 2.176, -0.173, 0.284, 0.04, 3.734, yellow);
  m.pool(-1.566, 0.481, -0.45, 3.299, 3.065, (_, f) =>
    wet(f) ? 1.943 : 0.893
  );
  m.pool(2.575, 0.481, -0.45, 4.34, 3.065, (_, f) => (wet(f) ? 0.996 : 0.147));
  const sheet = new Kit();
  const arc: P[] = [
    [-0.114, 2.308, 0],
    [0.33, 2.308, 0],
    [0.639, 2.245, 0],
    [0.866, 1.981, 0],
    [0.982, 1.421, 0],
  ];
  for (let i = 0; i < 29; i++) {
    const z = -1.767 + i * 0.095;
    sheet.pipe(
      arc.map(([x, y]) => [x, y, z]),
      0.116,
      water,
      18
    );
    sheet.ball(
      1.065,
      1.485,
      z,
      0.061 + (i % 4) * 0.032,
      0.058,
      0.085,
      0xb2f4f1
    );
    if (i % 5 === 0)
      m.tracers(
        arc.map(([x, y]) => [x + 0.084, y + 0.104, z]),
        4,
        wet,
        1.47,
        0.042
      );
  }
  const tumble = sheet.build(m.cut, true);
  m.animations.push((_t, _l, _c, f) => (tumble.visible = wet(f)));
  k.cyl(-1.498, 0.937, 1.353, 0.422, 2.391, steel, 28, Q);
  for (const z of [0.596, 1.93, 2.521])
    k.cyl(-1.498, 0.937, z, 0.461, 0.103, navy, 28, Q);
  k.cyl(-1.498, 0.937, 2.586, 0.36, 0.038, water, 28, Q);

  m.tracers(
    [
      [-1.498, 1.347, 0.141],
      [-1.498, 1.379, 2.477],
    ],
    6,
    () => true,
    0.984
  );
  // Access ladder and storage staff keep the change of level visible.
  for (const x of [2.624, 3.297]) k.cyl(x, 1.938, -1.711, 0.037, 2.91, steel);
  for (let i = 0; i < 11; i++)
    k.rod(
      [2.602, 0.665 + i * 0.256, -1.709],
      [3.319, 0.665 + i * 0.256, -1.709],
      0.029,
      yellow
    );
  k.box(4.152, 1.807, -1.951, 0.279, 2.603, 0.057, cap);
  for (let i = 0; i < 17; i++)
    k.box(
      4.128,
      0.632 + i * 0.147,
      -1.902,
      i % 3 ? 0.101 : 0.206,
      0.053,
      0.022,
      i % 3 ? navy : red
    );
  return m.finish([
    [-4.128, 2.201, -0.452],
    [-1.5, 1.196, 1.853],
    [0.255, 2.23, 0.08],
    [3.216, 1.122, -0.601],
  ]);
}
