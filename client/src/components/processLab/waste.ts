import * as T from "three";
import type { Section } from "./section";
import { Kit } from "./kit";
import { clarifierSection } from "./wasteClarifier";
import {
  Vessel,
  boxPanel,
  channel,
  blue,
  cap,
  concrete,
  half,
  navy,
  steel,
  tau,
  teal,
  yellow,
  zinc,
} from "./wasteTools";

export function waste(id: string): Section | undefined {
  switch (id) {
    case "screens":
      return headworks();
    case "primary":
    case "secondary":
      return clarifierSection(id);
    case "aeration":
      return aeration();
    case "uv":
      return ultraviolet();
    case "digester":
      return digestion();
    case "outfall":
      return outfall();
  }
}

function headworks(): Section {
  const v = new Vessel(),
    k = v.frame;
  channel(v, 0x42948b, 0.7);
  // Inclined bar screen with a motor-driven comb on the upstream face.
  const slope = 0.678,
    co = Math.cos(slope),
    si = Math.sin(slope);
  function rack(
    d: number,
    a: number,
    z: number,
    w: number,
    h: number,
    b: number,
    color: number
  ) {
    k.box(
      -3.84 + d * si + a * co,
      0.23 + d * co - a * si,
      z,
      w,
      h,
      b,
      color,
      0,
      0,
      -slope
    );
  }
  for (let j = -15; j <= 15; j++) rack(2, 0, j * 0.123, 0.092, 4, 0.061, zinc);
  for (const sign of [-1, 1]) {
    const z = sign * 1.938;
    rack(2, 0, z, 0.224, 4, 0.154, navy);
    rack(2, -0.13, z, 0.034, 4, 0.161, blue);
    k.rod([-1.334, 3.356, z], [-0.69, 2.37, z], 0.068, steel);
    k.rod([-0.69, 2.37, z], [-0.69, 0.27, z], 0.07, steel);
    k.cyl(-1.334, 3.356, z, 0.17, 0.29, blue, 24, half);
    k.cyl(-1.334, 3.356, z * 1.075, 0.123, 0.05, yellow, 20, half);
  }
  rack(3.98, 0.04, 0, 0.38, 0.217, 4.08, blue);
  rack(4.108, 0.04, 0, 0.388, 0.077, 4.12, zinc);
  const comb = new Kit();
  comb.box(0, 0, 0, 0.135, 0.145, 3.79, yellow);
  for (let i = -15; i < 15; i++)
    comb.box(-0.098, 0.025, (i + 0.5) * 0.123, 0.27, 0.089, 0.046, steel);
  const solids = new Kit();
  for (let j = 0; j < 10; j++)
    solids.ball(
      -0.11,
      0.128,
      -1.66 + j * 0.347,
      0.09,
      0.053,
      0.106,
      [0x913e2b, 0x76764b, 0xa37833][j % 3]
    );
  const trash = solids.build(v.root, true);
  const rake = comb.build(v.root, true);
  rake.rotation.z = trash.rotation.z = -slope;
  v.motions.push(t => {
    const ride = t * 0.97,
      d = 1.91 - 1.8 * Math.cos(ride),
      offset = 0.13 + 0.22 * Math.max(0, -Math.sin(ride));
    rake.position.set(
      -3.84 + d * si - offset * co,
      0.23 + d * co + offset * si,
      0
    );
    trash.position.copy(rake.position);
    trash.visible = Math.sin(ride) > 0;
  });
  // A cross conveyor carries removed screenings away from the water line.
  for (const z of [-1.98, 1.98])
    k.box(-0.865, 1.67, z, 0.157, 2.91, 0.104, steel);
  k.box(-0.865, 3.106, 0, 0.733, 0.19, 4.96, blue);
  k.box(-0.865, 3.22, 0, 0.623, 0.05, 4.96, navy);
  for (const dx of [-0.357, 0.357])
    k.box(-0.865 + dx, 3.205, 0, 0.056, 0.24, 4.99, zinc);
  const belt = new Kit();
  for (let i = 0; i < 23; i++)
    belt.box(0, 0, -2.425 + i * 0.209, 0.6, 0.028, 0.032, zinc);
  const flight = belt.build(v.root, true);
  v.motions.push(t => flight.position.set(-0.865, 3.254, (t * 0.35) % 0.209));
  v.flecks(18, 0x926843, 0.082, (p, i, t) => {
    p.position.set(
      -0.865 + Math.sin(i * 9.27) * 0.18,
      3.326,
      -2.445 + ((i * 0.7541 + t * 0.07) % 1) * 4.85
    );
    p.scale.set(0.5 + (i % 4) * 0.226, 0.7, 0.75);
  });
  // Vortex chamber shown in section. The lower hopper collects mineral grit.
  const x = 1.94;
  k.cyl(x, 0.425, 0, 0.47, 0.35, steel, 64, 0, 0, 0, 0.82);
  k.cyl(x, 0.625, 0, 0.84, 0.067, navy, 64);
  k.cyl(x, 0.666, 0, 0.712, 0.034, 0x956437, 64);
  const hopper = new T.CylinderGeometry(
    1.625,
    0.82,
    0.65,
    64,
    1,
    true,
    Math.PI / 2,
    Math.PI
  );
  const inside = new Kit();
  inside.add(hopper.translate(x, 0.937, 0), zinc);
  inside.build(v.root, true).material.side = T.DoubleSide;
  const hidden = new T.CylinderGeometry(
    1.625,
    0.82,
    0.65,
    64,
    1,
    true,
    -Math.PI / 2,
    Math.PI
  );
  v.cover.add(hidden.translate(x, 0.937, 0), zinc);
  k.rod([x, 0.41, 0], [4.32, 0.41, 0], 0.117, 0x81503a);
  k.box(x, 2.43, 0, 0.51, 0.14, 4.49, navy);
  k.box(x, 2.51, 0, 0.46, 0.04, 4.51, zinc);
  for (const a of [0.26, Math.PI + 0.26]) {
    const arc = new T.TorusGeometry(1.637, 0.061, 8, 54, Math.PI - 0.52);
    k.add(arc.rotateZ(a).rotateX(half).translate(x, 2.107, 0), cap);
  }
  k.cyl(x, 2.62, 0, 0.29, 0.18, steel);
  k.cyl(x, 2.94, 0, 0.193, 0.46, blue);
  for (let i = 0; i < 7; i++) k.cyl(x, 2.74 + i * 0.055, 0, 0.221, 0.029, navy);
  k.cyl(x, 3.206, 0, 0.209, 0.079, zinc);
  const blades = new Kit();
  blades.cyl(0, 1.929, 0, 0.078, 1.26, steel);
  for (let i = 0; i < 4; i++) {
    const a = half * i;
    blades.box(
      0.724 * Math.cos(a),
      1.369,
      -0.724 * Math.sin(a),
      1.445,
      0.115,
      0.068,
      zinc,
      0,
      a
    );
    blades.box(
      1.18 * Math.cos(a),
      1.356,
      -1.18 * Math.sin(a),
      0.53,
      0.286,
      0.099,
      blue,
      0,
      a
    );
  }
  const wheel = blades.build(v.root, true);
  wheel.position.x = x;
  v.motions.push(t => (wheel.rotation.y = -0.91 * t));
  v.flecks(246, 0xd5a45d, 0.036, (p, i, t) => {
    const phase = (i * 0.661 + t * 0.176) % 1,
      a = i * 2.39 - 0.91 * t,
      r = 1.556 - 1.02 * phase;
    p.position.set(x + Math.sin(a) * r, 1.972 - 1.26 * phase, Math.cos(a) * r);
    p.scale.setScalar(0.72 + 0.28 * Math.cos(i));
  });
  boxPanel(k, 3.94, 2.41, -2.2);
  return v.section([
    [-2.752, 1.563, 0.658],
    [-0.865, 3.31, 1.36],
    [x - 0.46, 1.863, 0.41],
    [x + 0.382, 0.56, 0.565],
  ]);
}

function aeration(): Section {
  const v = new Vessel(),
    k = v.frame;
  channel(v, 0x429b9c, 0.46);
  boxPanel(k, 3.82, 2.42, -2.13);
  k.box(0, 2.378, 0, 0.77, 0.087, 4.59, navy);
  for (let i = -17; i <= 17; i++)
    k.box(0, 2.434, i * 0.126, 0.747, 0.035, 0.067, zinc);
  for (const s of [-1, 1]) {
    for (const y of [2.742, 3.028])
      k.rod([s * 0.36, y, -2.174], [s * 0.36, y, 2.17], 0.025, yellow);
    for (let i = -3; i <= 3; i++)
      k.cyl(s * 0.36, 2.741, 0.704 * i, 0.022, 0.588, yellow);
  }
  // Two independent air headers. A failed blower removes its air plume
  // without making an unsupported prediction about basin oxygen levels.
  for (const s of [-1, 1]) {
    const x = s * 2.13;
    k.box(x, 2.418, -2.17, 1.53, 0.144, 1.18, steel);
    k.box(x, 2.532, -2.14, 1.345, 0.173, 0.846, navy);
    k.cyl(x - 0.19, 2.874, -2.17, 0.278, 0.815, blue, 32, 0, 0, half);
    for (let i = 0; i < 10; i++)
      k.cyl(
        x - 0.544 + i * 0.079,
        2.874,
        -2.17,
        0.301,
        0.035,
        zinc,
        30,
        0,
        0,
        half
      );
    k.cyl(x + 0.34, 2.852, -2.18, 0.401, 0.356, blue, 40, half);
    for (const r of [0.397, 0.34, 0.26])
      k.ring(x + 0.34, 2.852, -1.982, r, 0.022, zinc);
    k.cyl(x + 0.34, 2.852, -1.99, 0.317, 0.062, navy, 36, half);
    const blade = new Kit();
    blade.cyl(0, 0, 0, 0.102, 0.062, yellow, 16, half);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      blade.box(
        0.165 * Math.cos(a),
        0.165 * Math.sin(a),
        0,
        0.241,
        0.073,
        0.04,
        zinc,
        0,
        0,
        a + 0.32
      );
    }
    const fan = blade.build(v.root, true);
    fan.position.set(x + 0.34, 2.852, -1.934);
    const lamp = new Kit();
    lamp.ball(x - 0.58, 3.256, -2.12, 0.079, 0.105, 0.079, 0xd93f17);
    const stop = lamp.build(v.root, true);
    k.pipe(
      [
        [x + 0.56, 2.958, -2.172],
        [x + 0.71, 2.958, -2.02],
        [x + 0.71, 2.897, -1.42],
        [x + 0.69, 2.72, -1.25],
        [x + 0.69, 1.46, -1.25],
        [x + 0.69, 0.602, -1.24],
        [x + 0.62, 0.508, -1.18],
        [x + 0.49, 0.493, -1],
      ],
      0.098,
      blue,
      44
    );
    for (const y of [0.871, 1.91, 2.63])
      k.cyl(x + 0.69, y, -1.25, 0.149, 0.079, navy);
    k.rod([x + 1.44, 0.49, -1], [x - 1.44, 0.49, -1], 0.091, steel);
    const plume = new T.Group();
    v.root.add(plume);
    v.motions.push((t, _flow, _cut, fault) => {
      const failed = fault === "blower" && s === -1;
      fan.rotation.z = failed ? 0 : -5.8 * t;
      plume.visible = !failed;
      stop.visible = failed;
    });
    for (let lane = -2; lane <= 2; lane++) {
      const px = x + lane * 0.71;
      k.rod([px, 0.49, -1.18], [px, 0.49, 1.846], 0.053, zinc);
      for (let j = 0; j < 5; j++) {
        const z = -0.968 + j * 0.632;
        k.cyl(px, 0.348, z, 0.05, 0.192, steel);
        k.cyl(px, 0.574, z, 0.246, 0.115, navy, 20);
        k.cyl(px, 0.645, z, 0.231, 0.036, cap, 20);
        k.ring(px, 0.668, z, 0.217, 0.013, zinc, half);
      }
    }
    v.flecks(
      680,
      0xd1f7ff,
      0.029,
      (p, i, t) => {
        const col = i % 5,
          row = Math.floor(i / 5) % 5,
          phase = (i * 0.6185 + t * (0.46 + 0.074 * Math.sin(i))) % 1;
        const r = 0.063 + 0.18 * phase;
        p.position.set(
          x + (col - 2) * 0.71 + r * Math.sin(i * 3.4 + t * 1.55),
          0.646 + 1.462 * phase,
          -0.968 + row * 0.632 + r * Math.cos(i * 5.11 + t * 2)
        );
        p.scale.setScalar(0.572 + phase * (0.67 + 0.23 * Math.sin(i)));
      },
      plume
    );
    v.flecks(
      121,
      0xf2ffff,
      0.045,
      (p, i, t) => {
        const u = (0.433 * i + t * 0.52) % 1;
        p.position.set(
          x + 1.47 * Math.cos(i * 4.23) + 0.18 * u,
          2.065 + Math.sin(u * Math.PI) * 0.12,
          -1.74 + ((i * 0.6121) % 1) * 2.7
        );
        p.scale.set(1.9 - u, 0.55, 1.12 - u);
      },
      plume
    );
  }
  k.rod([3.86, 2.68, -2.008], [3.86, 2.68, 0.705], 0.039, steel);
  k.cyl(3.86, 2.04, 0.705, 0.04, 1.33, navy);
  k.cyl(3.86, 1.344, 0.705, 0.082, 0.44, blue);
  k.cyl(3.86, 1.117, 0.705, 0.086, 0.085, zinc);
  v.flecks(204, 0x9f7944, 0.027, (p, i, t) => {
    p.position.set(
      -4.21 + 8.42 * ((i * 0.717 + v.throughput * 0.063) % 1),
      1.31 + 0.586 * Math.sin(t * 0.9 + i * 0.46),
      -0.63 + 2.556 * ((i * 0.747) % 1)
    );
    p.scale.set(1.66, 0.79, 1.15);
  });
  return v.section([
    [-1.87, 2.86, -1.85],
    [-2.25, 0.6, 1.606],
    [1.65, 1.512, 0.624],
    [3.86, 1.39, 0.705],
  ]);
}

function ultraviolet(): Section {
  const v = new Vessel(),
    k = v.frame;
  channel(v, 0x168bc5, 0.47);
  // Removable banks of horizontal lamps. The violet material is an
  // illustration of lamp positions. Germicidal ultraviolet is invisible.
  const wipers = new Kit();
  for (const x of [-1.928, 1.928]) {
    for (const end of [-1, 1]) {
      const px = x + 1.332 * end;
      k.box(px, 2.462, 0, 0.194, 0.169, 4.37, navy);
      k.box(px, 2.567, 0, 0.211, 0.043, 4.44, cap);
      for (let j = -2; j <= 2; j++) {
        const z = j * 0.802;
        k.box(px, 1.459, z, 0.166, 1.962, 0.123, steel);
        k.box(px, 2.61, z, 0.131, 0.067, 0.14, zinc);
        k.cyl(px, 2.709, z, 0.058, 0.126, navy);
      }
      for (const h of [0.518, 1.937])
        k.box(px, h, 0, 0.148, 0.089, 3.504, zinc);
    }
    k.box(x, 2.429, 0, 0.289, 0.167, 4.33, blue);
    k.box(x, 2.532, 0, 0.27, 0.044, 4.33, zinc);
    for (let j = -2; j <= 2; j++) {
      const z = j * 0.802;
      k.rod([x - 1.37, 2.211, z], [x + 1.37, 2.211, z], 0.035, steel);
      wipers.box(x, 1.331, z, 0.046, 1.884, 0.113, zinc);
      wipers.box(x, 2.204, z, 0.131, 0.136, 0.125, navy);
      for (let row = 0; row < 4; row++) {
        const y = 0.66 + row * 0.369;
        k.cyl(x, y, z, 0.086, 2.638, 0x7360ef, 20, 0, 0, half);
        k.cyl(x, y + 0.033, z + 0.042, 0.053, 2.62, 0xc6ecff, 16, 0, 0, half);
        wipers.cyl(x, y, z, 0.129, 0.108, navy, 16, 0, 0, half);
        wipers.cyl(x, y, z, 0.131, 0.034, yellow, 16, 0, 0, half);
        for (const end of [-1, 1])
          k.cyl(x + 1.233 * end, y, z, 0.119, 0.145, steel, 16, 0, 0, half);
      }
    }
    k.box(x, 2.697, -1.487, 0.686, 0.284, 0.751, navy);
    for (let j = -2; j <= 2; j++)
      k.box(x + 0.104 * j, 2.846, -1.49, 0.036, 0.031, 0.477, steel);
    for (const end of [-1, 1]) {
      for (let j = -2; j <= 2; j++) {
        const z = j * 0.802;
        k.pipe(
          [
            [x, z < 0 ? 2.71 : 2.488, z],
            [x + end * 0.641, 2.782, z],
            [x + end * 1.18, 2.848, z],
            [x + end * 1.33, 2.692, z],
          ],
          0.028,
          navy,
          17
        );
      }
    }
  }
  const shuttle = wipers.build(v.root, true);
  v.motions.push(t => (shuttle.position.x = 1.039 * Math.sin(t * 0.894)));
  // Bank hoist, trolley, hook and lifting beam.
  for (const sign of [-1, 1]) {
    const z = sign * 2.158;
    const plate = sign === 1 ? v.cover : k;
    plate.box(0, 3.187, z, 0.18, 1.534, 0.201, navy);
    plate.box(0, 2.493, z, 0.372, 0.113, 0.31, steel);
    plate.rod([0, 3.326, z], [0, 3.943, z - sign * 0.666], 0.053, steel);
  }
  k.box(0, 3.986, 0, 0.11, 0.204, 4.874, blue);
  for (const y of [3.876, 4.095]) k.box(0, y, 0, 0.264, 0.043, 4.91, navy);
  k.box(0, 3.753, -1.326, 0.366, 0.255, 0.451, yellow);
  k.cyl(0, 3.565, -1.326, 0.115, 0.512, steel, 24, 0, 0, half);
  for (const z of [-1.248, -1.414]) k.cyl(0, 3.274, z, 0.019, 0.564, navy, 10);
  k.box(0, 2.993, -1.33, 0.169, 0.134, 0.25, yellow);
  k.ring(0, 2.842, -1.33, 0.098, 0.033, steel);
  boxPanel(k, -3.83, 2.414, -2.179);
  boxPanel(k, 3.83, 2.414, -2.179);
  // A monitoring probe faces the end of the second bank.
  k.rod([3.884, 2.807, -2.021], [3.884, 2.807, 1.508], 0.044, steel);
  k.cyl(3.884, 2.088, 1.51, 0.063, 1.512, navy);
  k.cyl(3.799, 1.372, 1.51, 0.162, 0.416, blue, 28, 0, 0, half);
  k.cyl(3.583, 1.372, 1.51, 0.129, 0.079, zinc, 22, 0, 0, half);
  k.cyl(3.531, 1.372, 1.51, 0.098, 0.026, 0x8a85ee, 22, 0, 0, half);
  v.flecks(143, 0xaeefff, 0.028, (p, i) => {
    p.position.set(
      -4.212 + 8.426 * ((0.457 * i + v.throughput * 0.087) % 1),
      0.461 + 1.48 * ((0.685 * i) % 1),
      -1.78 + 3.661 * ((0.859 * i) % 1)
    );
    p.scale.set(2.34, 0.663, 0.663);
  });
  const pins: Section["pins"] = [
    [-2.16, 1.441, 1.6],
    [1.93, 0.978, 1.6],
    [3.882, 1.65, 1.51],
    [0, 3.806, -1.49],
  ];
  v.motions.push(() => (pins[1][0] = 1.928 + shuttle.position.x));
  return v.section(pins);
}

function digestion(): Section {
  const v = new Vessel(),
    k = v.frame,
    c = v.cover,
    x = -1.39,
    r = 2.64;
  k.box(0, 0.087, 0, 9.47, 0.174, 5.81, steel);
  k.box(0, 0.19, 0, 9.387, 0.049, 5.733, concrete);
  k.cyl(x, 0.316, 0, r + 0.13, 0.21, steel, 72);
  k.cyl(x, 0.447, 0, r + 0.028, 0.106, zinc, 72);
  // Split a closed tank at its centre line, exposing the mixed volume,
  // solids inlet, gas space and recirculation jet in the cut view.
  for (const [kit, start] of [
    [k, half],
    [c, -half],
  ] as const) {
    const arc = (radius: number, y: number, h: number, color: number) => {
      const geom = new T.CylinderGeometry(
        radius,
        radius,
        h,
        72,
        1,
        true,
        start,
        Math.PI
      );
      kit.add(geom.translate(x, y, 0), color);
    };
    arc(r, 1.842, 2.733, cap);
    for (let i = 1; i <= 18; i++) {
      const a = start + (i * Math.PI) / 18;
      kit.box(
        x + r * Math.sin(a),
        1.83,
        r * Math.cos(a),
        0.048,
        2.65,
        0.035,
        concrete,
        0,
        a
      );
    }
    for (const h of [0.498, 1.42, 2.39, 3.166]) arc(r + 0.043, h, 0.074, steel);
    arc(r + 0.091, 3.203, 0.133, navy);
    const dome = new T.SphereGeometry(
      1,
      64,
      15,
      start + half,
      Math.PI,
      0,
      half
    );
    kit.add(
      dome.scale(r + 0.073, 0.937, r + 0.073).translate(x, 3.267, 0),
      0x127aab
    );
    for (let j = 0; j <= 12; j++) {
      const rib = new T.TorusGeometry(r + 0.082, 0.018, 6, 18, half);
      kit.add(
        rib
          .scale(1, 0.349, 1)
          .rotateY(start - half + (j * Math.PI) / 12)
          .translate(x, 3.27, 0),
        0x77b8cd
      );
    }
  }
  // Opaque half walls are single-sided. A sectioned top and liquid face
  // provide a view into the vessel without opening the model in full mode.
  const inner = new Kit();
  const lining = new T.CylinderGeometry(
    r - 0.034,
    r - 0.034,
    2.71,
    56,
    1,
    true,
    half,
    Math.PI
  );
  inner.add(lining.translate(x, 1.84, 0), 0x698594);
  const foam = new T.CircleGeometry(r - 0.038, 66, 0, Math.PI);
  inner.add(foam.rotateX(-half).translate(x, 2.702, 0), 0x98664a);
  const roof = new T.SphereGeometry(1, 64, 15, Math.PI, Math.PI, 0, half);
  inner.add(
    roof.scale(r + 0.05, 0.898, r + 0.05).translate(x, 3.268, 0),
    0x375c76
  );
  for (const sign of [-1, 1])
    inner.box(x + sign * r, 1.845, 0, 0.14, 2.78, 0.126, zinc);
  inner.rod([x - r, 2.719, 0], [x + r, 2.719, 0], 0.034, 0xe2b784);
  inner.build(v.cut, true).material.side = T.DoubleSide;
  v.pane(x, 1.589, 0.013, 2 * r - 0.12, 2.21, 0x8f573b, 0.56);
  k.cyl(x, 4.205, 0, 0.372, 0.132, navy);
  k.cyl(x, 4.337, 0, 0.221, 0.175, zinc);
  k.cyl(x, 4.461, 0, 0.26, 0.075, navy);
  k.cyl(x, 4.551, 0, 0.129, 0.112, yellow);
  for (let i = 0; i < 9; i++)
    k.cyl(
      x + 0.28 * Math.cos((i * tau) / 9),
      4.271,
      0.28 * Math.sin((i * tau) / 9),
      0.031,
      0.041,
      zinc,
      8
    );
  // Fixed gas line above the cover to a metering skid.
  k.pipe(
    [
      [x, 4.342, 0],
      [0.688, 4.342, 0],
      [1.556, 4.252, 0],
      [1.826, 3.963, 0],
      [1.83, 2.302, 0],
      [1.944, 2.08, 0],
      [3.969, 2.08, 0],
      [4.234, 2.223, 0],
      [4.277, 2.983, 0],
      [4.439, 3.143, 0],
      [4.922, 3.143, 0],
    ],
    0.112,
    yellow,
    96
  );
  for (const xx of [2.387, 3.541]) {
    k.cyl(xx, 2.08, 0, 0.216, 0.106, navy, 24, 0, 0, half);
    k.cyl(xx, 2.08, 0, 0.223, 0.036, zinc, 24, 0, 0, half);
    k.cyl(xx, 1.166, 0, 0.058, 1.779, steel);
    k.box(xx, 0.29, 0, 0.321, 0.141, 0.32, zinc);
  }
  k.cyl(2.948, 2.081, 0, 0.224, 0.781, blue, 24, 0, 0, half);
  k.cyl(2.949, 2.453, 0, 0.069, 0.43, steel);
  k.cyl(2.949, 2.747, 0, 0.248, 0.205, navy, 32, half);
  k.cyl(2.949, 2.747, 0.119, 0.209, 0.043, cap, 32, half);
  k.rod([2.949, 2.747, 0.161], [3.021, 2.887, 0.161], 0.016, navy);
  boxPanel(k, 3.712, 1.339, -1.69);
  k.box(3.719, 0.774, -1.69, 0.367, 1.16, 0.232, zinc);
  // Sludge feed and external mixing loop. Arrows represent pumped flow,
  // independent of daily flow through the liquid train.
  k.cyl(-4.12, 1.65, 0, 0.187, 1.7, 0x925331, 28, 0, 0, half);
  k.cyl(-4.724, 1.65, 0, 0.264, 0.113, navy, 24, 0, 0, half);
  k.cyl(-4.932, 1.65, 0, 0.148, 0.098, 0x55331f, 24, 0, 0, half);
  k.pipe(
    [
      [0.726, 0.654, 0],
      [1.74, 0.654, 0],
      [1.986, 0.654, 0.22],
      [2.032, 0.654, 1.432],
      [2.171, 0.654, 1.75],
      [2.87, 0.654, 1.75],
    ],
    0.137,
    blue,
    45
  );
  k.box(3.25, 0.323, 1.75, 2.325, 0.191, 1.112, steel);
  k.cyl(2.947, 0.865, 1.751, 0.443, 0.38, blue, 48, half);
  k.cyl(2.947, 0.865, 1.958, 0.329, 0.062, navy, 32, half);
  k.cyl(3.722, 0.833, 1.75, 0.341, 0.982, teal, 32, 0, 0, half);
  for (let j = 0; j < 10; j++)
    k.cyl(3.292 + j * 0.087, 0.833, 1.75, 0.374, 0.033, navy, 32, 0, 0, half);
  k.pipe(
    [
      [2.948, 1.202, 1.75],
      [2.948, 1.464, 1.74],
      [2.84, 1.558, 1.487],
      [1.75, 1.62, 0.868],
      [1.47, 1.85, 0.537],
      [1.41, 2.276, 0.378],
      [1.271, 2.346, 0.237],
      [0.711, 2.353, 0.214],
      [-0.38, 2.151, 0.141],
    ],
    0.128,
    teal,
    64
  );
  for (const h of [1.162, 1.409]) k.cyl(2.948, h, 1.75, 0.18, 0.049, navy);
  for (let j = 0; j < 11; j++)
    c.rod(
      [x - 0.33, 0.562 + j * 0.27, r + 0.092],
      [x + 0.33, 0.562 + j * 0.27, r + 0.092],
      0.029,
      steel
    );
  for (const sign of [-1, 1])
    c.cyl(x + sign * 0.321, 2.04, r + 0.092, 0.04, 3.588, yellow);
  v.flecks(
    267,
    0xedd1a4,
    0.036,
    (p, i, t) => {
      const a = (i * 0.672 + t * 0.14) % 1;
      p.position.set(
        x - 2.435 + 4.85 * ((i * 0.7719) % 1) + 0.07 * Math.sin(t * 0.81 + i),
        0.5 + a * 2.209,
        0.054
      );
      p.scale.setScalar(0.377 + a * 0.65);
    },
    v.cut
  );
  v.flecks(
    142,
    0xc38647,
    0.047,
    (p, i, t) => {
      const a = i * 1.863 + t * 0.63,
        r = 0.596 + 0.39 * ((i * 0.8311) % 1);
      p.position.set(
        x + 2.37 * Math.cos(a) * r,
        1.543 + 0.91 * Math.sin(a) * r,
        0.064
      );
      p.scale.set(1.47, 0.617, 0.643);
      p.rotation.z = a + Math.PI / 2;
    },
    v.cut
  );
  v.flecks(
    20,
    0xffebbf,
    0.057,
    (p, i, t) => {
      const a = (i * 0.153 + t * 0.272) % 1;
      p.position.set(
        x + 3.42 * Math.cos(i * 2.375) * (0.55 - 0.47 * a),
        2.75 + 1.379 * a,
        0.072
      );
      p.scale.setScalar(1.12 - 0.36 * a);
    },
    v.cut
  );
  return v.section([
    [-4.309, 1.659, 0.042],
    [x, 1.679, 0.03],
    [x, 4.29, 0],
    [2.96, 0.885, 1.993],
  ]);
}

function outfall(): Section {
  const v = new Vessel(),
    k = v.frame,
    c = v.cover;
  // Section through a terminal flow meter, sampling vault and gravity outfall.
  // The meter is in a full upstream pipe. The downstream fall is open.
  k.box(0, 0.081, 0, 9.824, 0.162, 5.518, steel);
  k.box(0, 0.204, 0, 9.78, 0.096, 5.463, concrete);
  k.box(-2.566, 0.38, 0, 4.636, 0.25, 5.12, zinc);
  k.box(-2.566, 0.556, 0, 4.573, 0.11, 5.014, cap);
  for (const s of [-1, 1]) {
    const wall = s === 1 ? c : k;
    wall.box(-2.59, 1.502, s * 1.693, 4.471, 1.81, 0.254, concrete);
    wall.box(-2.59, 2.434, s * 1.693, 4.51, 0.137, 0.342, cap);
    wall.box(-2.587, 2.46, s * 0.833, 4.507, 0.131, 1.654, zinc);
    for (let i = 0; i < 17; i++) {
      wall.box(
        -4.689 + 0.263 * i,
        2.541,
        s * 0.827,
        0.207,
        0.037,
        1.532,
        steel
      );
      for (let j = 0; j < 3; j++)
        wall.box(
          -4.689 + 0.263 * i,
          2.568,
          s * (0.241 + 0.579 * j),
          0.2,
          0.022,
          0.088,
          zinc
        );
    }
  }
  for (const x of [-4.749, -0.484])
    k.box(x, 1.501, 0, 0.214, 1.817, 3.188, concrete);
  k.box(-0.389, 1.013, 0, 0.355, 1.54, 4.783, concrete);
  k.box(-0.393, 1.833, 0, 0.453, 0.109, 4.851, cap);
  for (let i = -2; i <= 2; i++)
    k.box(-0.207, 1.057, 0.786 * i, 0.027, 1.419, 0.022, zinc);
  // Pipe shells extend over the stream. The open side exposes a section
  // through the meter, downstream sampling port and outlet lip.
  for (const [part, a] of [
    [k, half],
    [c, -half],
  ] as const) {
    function shell(x: number, l: number, r: number, color: number) {
      const shape = new T.CylinderGeometry(r, r, l, 36, 1, true, a, Math.PI);
      part.add(shape.rotateZ(half).translate(x, 1.455, 0), color);
    }
    shell(-1.986, 6.019, 0.447, navy);
    shell(-3.259, 1.084, 0.59, blue);
    for (const x of [-3.867, -2.647, -1.35, 0.918])
      shell(x, 0.146, 0.578, zinc);
    shell(-1.972, 0.379, 0.512, teal);
  }
  const wet = new Kit();
  wet.box(-1.99, 1.455, 0, 5.981, 0.836, 0.029, 0x158abd);
  wet.cyl(1.026, 1.455, 0, 0.42, 0.04, 0x09658e, 48, 0, 0, half);
  wet.build(v.cut, true);
  k.cyl(1.022, 1.455, 0, 0.404, 0.012, 0x12567c, 44, 0, 0, half);
  k.cyl(-3.255, 2.482, 0, 0.137, 1.022, steel);
  k.box(-3.257, 3.271, 0, 0.778, 0.666, 0.51, blue);
  k.box(-3.257, 3.27, 0.267, 0.619, 0.496, 0.031, cap);
  k.box(-3.26, 3.317, 0.291, 0.484, 0.258, 0.032, navy);
  k.box(-3.3, 3.314, 0.312, 0.314, 0.131, 0.017, 0x6ad6ef);
  for (let i = -1; i <= 1; i++)
    k.cyl(-3.261 + 0.114 * i, 3.095, 0.327, 0.025, 0.034, steel, 16, half);
  // Fixed sample take-off, insulated sampler and collection bottles.
  k.pipe(
    [
      [-1.982, 1.528, 0],
      [-1.982, 2.087, 0],
      [-1.91, 2.121, -0.668],
      [-1.427, 2.199, -0.706],
      [-1.428, 2.778, -0.709],
    ],
    0.046,
    teal,
    36
  );
  k.cyl(-1.978, 2.03, 0, 0.104, 0.12, navy);
  k.box(-1.427, 3.125, -0.726, 1.361, 1.181, 1.185, cap);
  k.box(-1.427, 3.099, -0.119, 1.223, 0.937, 0.06, steel);
  k.box(-1.426, 3.285, -0.078, 1.095, 0.388, 0.042, navy);
  k.box(-1.572, 3.285, -0.048, 0.508, 0.225, 0.03, teal);
  k.box(-1.429, 3.759, -0.73, 1.405, 0.11, 1.223, steel);
  for (let i = -1; i <= 1; i++) {
    k.cyl(-1.433 + i * 0.33, 2.842, 0.083, 0.095, 0.31, cap, 20);
    k.cyl(-1.433 + i * 0.33, 3.016, 0.083, 0.078, 0.077, blue, 20);
  }
  // Rock apron and surface discharge. Faster flow widens the visible jet.
  k.box(2.381, 0.263, 0, 4.836, 0.019, 5.376, 0x597c7d);
  v.water(2.37, 0.432, 0, 4.915, 5.368, 0x21a4bc, 0.91);
  for (let i = 0; i < 89; i++) {
    const x = -0.024 + 2.936 * ((i * 0.6847) % 1),
      z = 2.378 * Math.sin(i * 3.845),
      r = 0.167 + 0.173 * ((i * 0.775) % 1);
    const top = 0.23 + 0.168 * Math.abs(z / 2.38);
    k.ball(
      x,
      top,
      z,
      r * 1.43,
      Math.min(top - 0.01, r * 0.873),
      r,
      [steel, zinc, 0x6c826e, 0x758994][i % 4]
    );
  }
  const jet = new Kit();
  jet.pipe(
    [
      [0, 0, 0],
      [0.262, -0.032, 0],
      [0.569, -0.149, 0],
      [0.896, -0.377, 0],
      [1.198, -0.69, 0],
      [1.398, -1.044, 0],
    ],
    0.317,
    0x41bfda,
    24
  );
  const plume = jet.build(v.root, true);
  plume.position.set(1.006, 1.43, 0);
  v.motions.push((_t, level) => {
    plume.scale.set(1 + 0.28 * level, 1, 1 + 0.18 * level);
  });
  v.flecks(
    100,
    0xc2f2fc,
    0.029,
    (p, i) => {
      const u = (i * 0.669 + v.throughput * 0.173) % 1;
      p.position.set(
        -4.92 + 5.974 * u,
        1.454 + 0.375 * Math.sin(i * 0.561),
        0.056
      );
      p.scale.set(1.98, 0.782, 0.71);
    },
    v.cut
  );
  v.flecks(269, 0xe3ffff, 0.048, (p, i, t, level) => {
    const a = (i * 0.814 + t * 1.37) % 1,
      z = Math.sin(i * 3.73);
    p.position.set(
      1.069 + (1 + 0.28 * level) * 1.416 * a,
      1.421 - a * a + 0.284 * Math.cos(i * 3.73),
      0.296 * z
    );
    p.scale.set(1.367, 0.66, 0.67);
    p.rotation.z = -Math.atan(a * 1.44);
  });
  v.flecks(226, 0xcefbff, 0.067, (p, i, t, level) => {
    const a = (i * 0.668 + t * 0.599) % 1,
      z = i * 2.231;
    p.position.set(
      2.361 + 0.381 * level + a * 0.639 + Math.cos(z) * (0.455 + a * 0.49),
      0.463 + 0.201 * Math.sin(a * Math.PI) * Math.sin(i * 0.375) ** 2,
      Math.sin(z) * (0.415 + 0.865 * a)
    );
    p.scale.setScalar(1.23 - a);
  });
  return v.section([
    [-3.22, 1.49, 0.408],
    [-1.47, 3.255, -0.031],
    [0.907, 1.483, 0.321],
    [3.39, 0.51, 0.811],
  ]);
}
