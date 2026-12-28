import * as T from "three";
import { Kit } from "./kit";
import {
  Vessel,
  feed,
  meter,
  port,
  half,
  navy,
  sky,
  silver,
  white,
  iron,
  yellow,
  slab,
} from "./drinkingParts";
import type { Point } from "./drinkingParts";

export function filter() {
  const v = new Vessel(),
    k = v.fixed;
  v.basin(0x049dbf, 1.719);
  port(k, -1, 2.036, -0.13);
  port(k, 1, 0.525, 0.729);

  // A section through a dual-media bed. The collection space below the
  // perforated deck remains visible, including its outlet to the clearwell.
  k.box(0, 0.784, 0, 7.8, 0.149, 3.795, iron);
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.815;
    k.cyl(x, 0.723, 0, 0.13, 3.704, sky, 16, half);
    k.cyl(x, 0.723, 1.858, 0.103, 0.071, navy, 16, half);
    for (let n = -3; n <= 3; n++) {
      k.cyl(x, 0.823, n * 0.472, 0.061, 0.166, silver, 10);
      k.cyl(x, 0.907, n * 0.472, 0.112, 0.078, white, 14);
    }
  }
  // Scaled-up grains are restricted to the front plane of the cutaway.
  // The inspection strip is a teaching aid, not a transparent tank wall.
  const layers = [
    [0.858, 1.074, 0x9da99d, 0x75878b, 3],
    [1.074, 1.389, 0xd3ad69, 0xe4c689, 8],
    [1.389, 1.722, 0x2b4056, 0x4f6170, 5],
  ];
  for (const [lo, hi, base, accent, rows] of layers) {
    k.box(0, (lo + hi) / 2, -0.017, 7.8, hi - lo, 3.761, base);
    const radius = ((hi - lo) / rows) * 0.5;
    const n = Math.floor(7.72 / (2.45 * radius));
    for (let row = 0; row < rows; row++)
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5 + Math.sin(row * 7 + j) * 0.16) * 7.72) / n - 3.86,
          y = lo + radius * (2 * row + 1 + 0.21 * Math.sin(j * 11 + row));
        const grain = new T.IcosahedronGeometry(radius, 0)
          .rotateY(7 * j)
          .scale(1.71, 1.26, 1.17)
          .translate(x, y, 1.877);
        k.add(grain, Math.sin(j * 5 + row * 9) > 0.25 ? accent : base);
      }
  }
  // Open wash troughs sit ABOVE the normal operating water level.
  for (const x of [-1.94, 1.94]) {
    for (const dx of [-0.247, 0.247])
      k.box(x + dx, 2.522, 0, 0.056, 0.279, 3.841, white);
    k.box(x, 2.386, 0, 0.534, 0.069, 3.841, iron);
    k.box(x, 2.531, 1.905, 0.54, 0.31, 0.061, silver);
    for (let j = 0; j < 4; j++)
      k.cyl(x - 0.16 + 0.107 * j, 2.533, 1.942, 0.017, 0.036, navy, 6, half);
  }
  // Readout supplied by taps above and below the bed.
  meter(k, 3.927, -1.355);
  for (const [y, z] of [
    [2.055, -1.323],
    [0.482, -1.651],
  ]) {
    k.pipe(
      [
        [4.004, y, z],
        [4.34, y, z],
        [4.438, y + 0.131, z],
        [4.438, 2.822, z],
        [4.325, 2.94, z],
        [4.103, 2.94, -1.36],
      ],
      0.038,
      sky
    );
    k.cyl(4.246, y, z, 0.081, 0.127, yellow, 12, 0, 0, half);
  }

  // Water moves through the bed even as solids are retained. The white
  // tracer is drawn on the exposed plane so it stays visible through sand.
  for (const x of [-2.45, 0, 2.45]) {
    v.path(
      [
        [x, 2.3, 1.96],
        [x, 0.544, 1.96],
        [x, 0.451, 1.774],
        [x + 0.21, 0.446, 0.823],
      ],
      6,
      0.229,
      0.044,
      0xe2faff,
      v.inner
    );
  }
  v.path(
    [
      [-3.405, 0.471, 0.725],
      [3.81, 0.471, 0.725],
    ],
    13,
    0.189,
    0.055
  );
  v.particles(79, 0xffc55d, (p, i, t) => {
    const progress = (i * 0.619 + 0.178 * t) % 1;
    p.set(
      3.607 * Math.sin(i * 5.3) + 0.08 * Math.sin(14 * progress),
      2.29 - 0.54 * Math.min(1, progress * 1.4),
      1.681 * Math.cos(i * 2.04)
    );
    return 0.044 + 0.016 * Math.sin(i);
  });
  // The Command cutaway shows the outlet shut when the filter is offline.
  const outlet = new Kit();
  outlet.cyl(4.86, 0.525, 0.729, 0.24, 0.32, navy, 24, 0, 0, half);
  outlet.cyl(4.9, 0.89, 0.729, 0.065, 0.34, iron);
  outlet.ring(4.9, 1.08, 0.729, 0.26, 0.042, yellow, half);
  for (let j = 0; j < 3; j++) {
    const a = (j * Math.PI) / 3;
    outlet.box(4.9, 1.08, 0.729, 0.5, 0.045, 0.042, yellow, 0, a);
  }
  const valve = outlet.build(v.root);
  valve.name = "Closed filter outlet";
  let breakthrough = false;
  v.moving.push((_t, _q, _cut, fault) => {
    valve.visible = fault === "filter-offline";
    breakthrough = fault === "breakthrough";
  });
  v.particles(
    34,
    0xeb7712,
    (p, i, t) => {
      if (!breakthrough) return 0;
      const f = (i * 0.619 + 0.157 * t) % 1;
      const x = Math.sin(i * 7.79) * 3.228;
      if (f < 0.43) p.set(x, 1.78 - f * 3.04, 1.976);
      else
        p.set(
          x + ((3.814 - x) * (f - 0.43)) / 0.57,
          0.499 + 0.077 * Math.sin(i * 4),
          0.72 + (1.171 * (1 - f)) / 0.57
        );
      return 0.056;
    },
    v.inner
  );

  v.pin([-2.728, 2.019, 1.172]);
  v.pin([-0.943, 1.509, 1.892]);
  v.pin([1.665, 0.575, 1.679]);
  v.pin([3.921, 3.035, -1.36]);
  return v.finish();
}

export function contact() {
  const v = new Vessel(),
    k = v.fixed;
  v.basin(0x0ab5d3);
  port(k, -1, 1.46, -1.111);
  port(k, 1, 1.57, -1.116);
  feed(k, [-3.302, 2.173, -0.211]);
  meter(k, 3.956, -1.189);
  // Water enters the first lane at the back left. Five baffles with
  // alternating open ends lead it to the last lane at the back right.
  const route: Point[] = [
    [-3.758, 1.46, -1.111],
    [-3.314, 1.961, -0.941],
  ];
  const guide: Point[] = [[-3.273, 2.368, -0.971]];
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 1.3;
    const dir = j % 2 === 0 ? 1 : -1;
    k.box(x, 1.415, -0.453 * dir, 0.138, 2.287, 2.903, slab);
    k.box(x, 2.585, -0.453 * dir, 0.181, 0.083, 2.923, white);
    k.box(x, 1.538, dir, 0.101, 2.155, 0.02, silver);
    for (const [dx, z] of [
      [-0.595, 0.862],
      [-0.427, 1.367],
      [0, 1.496],
      [0.427, 1.367],
      [0.595, 0.862],
    ]) {
      route.push([x + dx, 1.646 + 0.353 * Math.cos(j), dir * z]);
      guide.push([x + dx, 2.368, dir * z]);
    }
    const y = 2.376,
      sign = dir;
    // Surface arrows give direction even when animation is paused.
    for (const s of [-1, 1])
      k.rod(
        [x - 0.65, y, -sign * 0.135],
        [x - 0.65 + s * 0.111, y, -sign * 0.383],
        0.024,
        white
      );
  }
  route.push([3.264, 1.581, -0.979], [3.757, 1.572, -1.116]);
  guide.push([3.262, 2.368, -0.973]);
  for (const s of [-1, 1])
    k.rod([3.25, 2.376, 0.045], [3.25 + s * 0.111, 2.376, 0.294], 0.024, white);
  v.path(route, 40, 0.042, 0.073, 0xdbfaff);
  v.path(guide, 36, 0.042, 0.039, 0xfaffff);
  // Dosage is not color-coded. A residual cannot be judged by appearance.
  k.pipe(
    [
      [3.397, 1.408, -1.151],
      [3.397, 2.854, -1.151],
      [3.483, 2.945, -1.151],
      [3.723, 2.945, -1.151],
    ],
    0.042,
    iron
  );
  k.cyl(3.397, 1.543, -1.151, 0.099, 0.316, navy);
  k.cyl(3.397, 1.631, -1.151, 0.106, 0.053, yellow);
  for (let j = 0; j < 7; j++)
    k.cyl(3.397, 1.297 + j * 0.04, -1.151, 0.1, 0.015, silver);
  for (const [x, z] of [
    [-3.29, -0.203],
    [3.397, -1.151],
  ]) {
    for (let j = 0; j < 3; j++)
      k.ring(x, 2.35, z, 0.086 + j * 0.09, 0.009, 0x93e8ef, half);
  }
  v.pin([-2.909, 3.269, -1.184]);
  v.pin([-1.29, 2.31, -1.441]);
  v.pin([0.678, 1.953, 1.419]);
  v.pin([3.523, 2.882, -1.191]);
  return v.finish();
}
