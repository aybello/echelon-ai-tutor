import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  SupplyModel,
  q,
  tau,
  ink,
  iron,
  gravel,
  zinc,
  frost,
  blue,
  ocean,
  cyan,
  yellow,
  rapid,
  cabinet,
} from "./supplyTools";

export function reservoir() {
  const m = new SupplyModel(),
    k = m.fixed,
    c = m.inside,
    e = m.outside;
  k.box(0, 0.072, 0, 9.57, 0.144, 4.82, iron);
  k.box(0, 0.18, 0, 9.45, 0.074, 4.715, 0x99bd7d);
  k.box(-0.482, 0.243, 0, 5.52, 0.076, 4.26, gravel);
  const x = -0.742;
  // Steel trestle and radial catwalk. The front guardrail lifts off in section.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * tau) / 6,
      b = a + tau / 6;
    const X = x + 1.749 * Math.sin(a),
      Z = 1.749 * Math.cos(a);
    const topX = x + 1.608 * Math.sin(a),
      topZ = 1.608 * Math.cos(a);
    k.cyl(X, 0.382, Z, 0.279, 0.203, zinc, 8);
    k.cyl(X, 0.54, Z, 0.201, 0.121, iron);
    k.rod([X, 0.566, Z], [topX, 2.652, topZ], 0.106, ink, 14);
    if (Math.cos((a + b) / 2) < 0.9) {
      k.rod(
        [X, 0.665, Z],
        [x + 1.608 * Math.sin(b), 2.493, 1.608 * Math.cos(b)],
        0.026,
        iron
      );
      k.rod(
        [x + 1.749 * Math.sin(b), 0.665, 1.749 * Math.cos(b)],
        [topX, 2.493, topZ],
        0.026,
        iron
      );
    }
  }
  k.cyl(x, 2.574, 0, 1.866, 0.123, ink, 64);
  k.cyl(x, 2.697, 0, 2.002, 0.114, blue, 64);
  k.cyl(x, 2.791, 0, 2.197, 0.104, zinc, 64);
  for (let i = 0; i < 40; i++) {
    const a = (i * tau) / 40,
      b = a + tau / 40;
    const kit = Math.cos((a + b) * 0.5) > 0.18 ? e : k;
    const sx = x + 2.131 * Math.sin(a),
      sz = 2.131 * Math.cos(a);
    kit.cyl(sx, 3.065, sz, 0.022, 0.473, yellow, 8);
    for (const h of [3.058, 3.278]) {
      kit.rod(
        [sx, h, sz],
        [x + 2.131 * Math.sin(b), h, 2.131 * Math.cos(b)],
        0.02,
        yellow,
        8
      );
    }
  }
  m.shell(x, 3.831, 0, 1.893, 2.018, frost, 0, 0.099);
  // The painted bands continue around the rear half of the cut tank.
  for (const [h, d, colour] of [
    [3.186, 0.142, ocean],
    [3.293, 0.062, cyan],
    [4.645, 0.069, blue],
  ]) {
    e.cyl(x, h, 0, 1.903, d, colour, 64);
    c.add(
      new T.CylinderGeometry(
        1.905,
        1.905,
        d,
        64,
        1,
        true,
        q,
        Math.PI
      ).translate(x, h, 0),
      colour
    );
  }
  // Cut roof and soffit on the same plane as the tank to show the free surface.
  c.add(
    new T.CylinderGeometry(
      1.986,
      1.986,
      0.079,
      64,
      1,
      false,
      q,
      Math.PI
    ).translate(x, 4.859, 0),
    ink
  );
  c.add(
    new T.CylinderGeometry(
      0.432,
      1.986,
      0.291,
      64,
      1,
      false,
      q,
      Math.PI
    ).translate(x, 5.026, 0),
    blue
  );
  for (const side of [-1, 1]) {
    c.box(
      x + side * 1.206,
      5.037,
      0,
      1.602,
      0.073,
      0.084,
      blue,
      0,
      0,
      -side * 0.185
    );
    c.box(x + side * 0.993, 4.862, 0, 1.986, 0.036, 0.084, ink);
  }
  e.cyl(x, 4.859, 0, 1.986, 0.079, ink, 64);
  e.cyl(x, 5.026, 0, 1.986, 0.291, blue, 64, 0, 0, 0, 0.432);
  for (let j = 0; j < 24; j++) {
    const a = (j * tau) / 24;
    (Math.cos(a) > 0 ? e : k).rod(
      [x + 0.433 * Math.sin(a), 5.171, 0.433 * Math.cos(a)],
      [x + 1.962 * Math.sin(a), 4.912, 1.962 * Math.cos(a)],
      0.019,
      ocean,
      8
    );
  }
  // Screened vent on the ridge, visually distinct from the overflow pipe.
  k.cyl(x, 5.203, 0, 0.433, 0.096, zinc, 32);
  k.cyl(x, 5.364, 0, 0.271, 0.286, ink, 32);
  for (let i = 0; i < 12; i++)
    k.cyl(
      x + 0.272 * Math.cos((i * tau) / 12),
      5.364,
      0.272 * Math.sin((i * tau) / 12),
      0.014,
      0.286,
      zinc,
      8
    );
  k.cyl(x, 5.525, 0, 0.403, 0.116, frost, 32, 0, 0, 0, 0.336);
  k.cyl(x, 5.602, 0, 0.207, 0.062, zinc, 24);
  k.cyl(x, 2.526, 0, 0.318, 0.141, iron, 24);
  const grade = new Kit();
  for (let j = 0; j < 9; j++)
    grade.box(
      x - 1.569,
      2.949 + 0.187 * j,
      0.044,
      j % 2 ? 0.103 : 0.18,
      0.033,
      0.029,
      zinc
    );
  grade.build(m.cut);
  // Common inlet/outlet riser and direction tracers. Riser level and roof clearance are independent.
  m.shell(x, 1.749, 0, 0.264, 2.142, blue);
  c.box(x, 1.749, 0, 0.441, 2.141, 0.02, cyan);
  m.bore(-4.664, x - 0.259, 0.566, 0, 0.19);
  k.pipe(
    [
      [x - 0.295, 0.566, 0],
      [x - 0.119, 0.589, 0],
      [x, 0.721, 0],
      [x, 0.902, 0],
    ],
    0.197,
    blue
  );
  for (const X of [-4.412, -3.638, -1.895, -1.278]) m.flange(X, 0.566, 0, 0.19);
  m.trace(
    [
      [-4.626, 0.566, 0.055],
      [-1.165, 0.566, 0.055],
      [x, 0.72, 0.231],
      [x, 1.033, 0.046],
      [x, 2.385, 0.046],
      [x, 2.617, 0.255],
      [x, 2.989, 0.186],
    ],
    10,
    0.053,
    f => (rapid(f) || f === "low" ? -1.438 : 0.941)
  ).name = "Riser flow";
  // An open top on the sectioned water lets the free surface and rings read clearly.
  const waterPin: [number, number, number] = [x - 1.264, 3.023, 0.049];
  const liquid = new Kit();
  liquid.add(
    new T.CylinderGeometry(1.763, 1.763, 1, 56, 1, false, q, Math.PI).translate(
      0,
      0.5,
      0
    ),
    cyan
  );
  liquid.box(0, 0.499, 0, 3.524, 0.998, 0.013, 0x27b6de);
  const fill = liquid.build(m.cut, true);
  fill.name = "Stored water";
  fill.position.set(x, 2.855, 0);
  fill.material.transparent = true;
  fill.material.opacity = 0.85;
  fill.material.side = T.DoubleSide;
  fill.material.depthWrite = false;
  fill.material.forceSinglePass = true;
  const ripples = new Kit();
  for (let i = 0; i < 4; i++)
    ripples.ring(0, 0.017, 0, 0.135 + i * 0.132, 0.012, 0x94edff, q);
  const wake = ripples.build(m.cut, true);
  m.motion.push((s, l) => {
    const depth = Math.max(0.001, Math.min(1, l) * 1.617);
    fill.scale.y = depth;
    waterPin[1] = 2.855 + 0.659 * depth;
    wake.position.set(x, 2.855 + depth, -0.773);
    wake.scale.setScalar(0.916 + 0.124 * Math.sin(s * 2.344));
    wake.visible = l > 0.01;
  });
  // Exterior ladder with rear braces. A free discharge above the splash pad leaves a visible gap.
  for (const dx of [-0.167, 0.167]) {
    k.cyl(x - 2.216 + dx, 2.643, -0.454, 0.03, 4.742, iron, 10);
    for (let j = 0; j < 4; j++)
      k.rod(
        [x - 2.216 + dx, 2.896 + j * 0.57, -0.454],
        [x - 1.65, 2.896 + j * 0.57, -0.454],
        0.023,
        zinc,
        8
      );
  }
  for (let i = 0; i < 23; i++)
    k.rod(
      [x - 2.383, 0.514 + i * 0.194, -0.454],
      [x - 2.049, 0.514 + i * 0.194, -0.454],
      0.022,
      yellow,
      8
    );
  c.cyl(x + 1.374, 4.461, -0.25, 0.079, 0.273, iron);
  c.cyl(x + 1.374, 4.578, -0.25, 0.079, 0.132, zinc, 24, 0, 0, 0, 0.208);
  c.cyl(x + 1.374, 4.647, -0.25, 0.174, 0.022, ink);
  k.pipe(
    [
      [x + 1.369, 4.392, -0.25],
      [x + 1.395, 4.275, -0.25],
      [x + 1.571, 4.202, -0.25],
      [x + 2.273, 4.202, -0.25],
      [x + 2.466, 4.112, -0.25],
      [x + 2.544, 3.876, -0.25],
    ],
    0.114,
    ocean
  );
  k.cyl(x + 2.544, 2.283, -0.25, 0.114, 3.238, ocean);
  for (let j = 0; j < 5; j++)
    k.cyl(x + 2.544, 1.089 + j * 0.656, -0.25, 0.145, 0.069, zinc, 18);
  k.cyl(x + 2.544, 0.705, -0.25, 0.151, 0.074, iron);
  for (let j = 0; j < 4; j++) {
    k.rod(
      [x + 1.606, 2.554 + j * 0.462, -0.25],
      [x + 2.544, 2.554 + j * 0.462, -0.25],
      0.023,
      iron
    );
  }
  k.box(x + 2.544, 0.317, -0.25, 0.793, 0.064, 1.034, iron);
  for (let i = 0; i < 9; i++)
    k.box(x + 2.544, 0.365, -0.682 + 0.107 * i, 0.656, 0.042, 0.062, zinc);
  k.box(3.313, 0.257, -0.697, 2.342, 0.126, 2.301, gravel);
  cabinet(k, 3.375, -0.933, 0.322);
  k.pipe(
    [
      [2.961, 0.429, -1.141],
      [2.869, 0.479, -1.141],
      [2.774, 0.403, -1.142],
      [2.764, 0.259, -1.14],
    ],
    0.073,
    ink
  );
  for (const i of [2.472, 4.133]) {
    k.cyl(i, 0.665, 0.239, 0.061, 0.725, yellow);
    k.cyl(i, 0.889, 0.239, 0.063, 0.068, ink);
  }
  return m.finish([
    [x, 1.437, 0.133],
    waterPin,
    [x + 2.533, 4.031, -0.192],
    [x, 5.404, 0.238],
  ]);
}
