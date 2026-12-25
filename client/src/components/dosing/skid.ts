import * as T from "three";
import { Kit } from "../processLab/kit";
import { bright, flange } from "../pumping/stationKit";
import {
  blue,
  brass,
  frost,
  ink,
  iron,
  ocean,
  q,
  red,
  tau,
  yellow,
  zinc,
  type Point,
} from "../municipality/supplyTools";

export type SkidState = {
  fill: number;
  speed: number;
  feed: number;
  flow: number;
  fault: string;
  testing: boolean;
  chemical: string;
  columnFill?: number;
  pressurePct?: number;
};

// The liquid path is identified with amber tracer, not a product colour.
// Stroke motion and the diameter of the feed line are enlarged for teaching.
const amber = 0xff9811,
  gold = 0xffce35,
  ice = 0xdefafb,
  cobalt = 0x144986,
  teal = 0x019cb8;
const Z = 0.8,
  drawX = -1.54,
  head = 0.62,
  header = 2.56;
const tankX = -3.43,
  tankZ = -0.31,
  bottom = 0.56,
  tankH = 2.99,
  r = 1.305;
const mainZ = 1.05,
  mainY = 1.06,
  nozzle = 2.93;
const ratio = (n: number) => T.MathUtils.clamp(n / 100, 0, 1);

function glass(
  parent: T.Group,
  geometry: T.BufferGeometry,
  at: Point,
  opacity = 0.22
) {
  const m = new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({
      color: 0x84d5ec,
      shininess: 68,
      specular: 0xe0ffff,
      transparent: true,
      opacity,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  m.position.set(...at);
  m.renderOrder = 2;
  parent.add(m);
}

// Bottom anchored liquid volume. A separate top surface preserves the
// meniscus at any level, even when paused at the end of a drawdown.
function vessel(
  root: T.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  span: number
) {
  const geo = new T.CylinderGeometry(radius, radius, 1, 52, 1, true).translate(
    0,
    0.5,
    0
  );
  const liquid = new T.Mesh(
    geo,
    new T.MeshPhongMaterial({ color: amber, shininess: 28, specular: 0xe5ad50 })
  );
  liquid.position.set(x, y, z);
  const cap = new Kit();
  cap.cyl(0, 0, 0, radius, 0.014, gold, 52);
  cap.ring(0, 0.004, 0, radius - 0.01, 0.011, 0xffed96, q);
  const surface = cap.build(root, true);
  surface.position.set(x, y, z);
  root.add(liquid);
  return (level: number) => {
    liquid.visible = surface.visible = level > 0;
    liquid.scale.y = Math.max(0.001, ratio(level) * span);
    surface.position.y = y + liquid.scale.y;
  };
}

function base(k: Kit) {
  // Modular plate and curb, grating, fork pockets, anchors and rear strut.
  k.box(0, 0.13, 0, 10.57, 0.26, 5.34, ink);
  k.box(0, 0.29, 0, 10.53, 0.075, 5.29, 0xb8cbd2);
  for (let i = -3; i <= 3; i++)
    k.box(i * 1.38, 0.329, 0, 0.015, 0.006, 5.2, zinc);
  for (const s of [-1, 1]) {
    k.box(0, 0.34, s * 2.61, 10.55, 0.095, 0.089, iron);
    k.box(s * 5.23, 0.34, 0, 0.088, 0.095, 5.26, iron);
    k.box(s * 2.18, 0.126, 2.683, 0.72, 0.195, 0.031, zinc);
    k.box(s * 2.18, 0.126, 2.71, 0.608, 0.124, 0.031, 0x07182b);
    const stripe = s * 4.04;
    k.box(stripe, 0.135, 2.684, 1.82, 0.15, 0.024, yellow);
    for (let i = -4; i <= 4; i++)
      k.box(
        stripe + i * 0.186,
        0.134,
        2.702,
        0.092,
        0.171,
        0.014,
        ink,
        0,
        0,
        -0.48
      );
    k.box(s * 2.41, 0.339, 2.23, 4.68, 0.027, 0.336, iron);
    for (let i = -24; i <= 24; i++)
      k.box(s * 2.41 + i * 0.094, 0.36, 2.23, 0.038, 0.026, 0.321, zinc);
  }
  for (const x of [-5.03, -2.12, -0.15, 1.39, 2.82, 5.01]) {
    k.box(x, 0.403, -2.42, 0.21, 0.152, 0.22, ocean);
    k.cyl(x, 0.885, -2.42, 0.036, 1.057, yellow, 10);
  }
  for (const y of [0.824, 1.385]) {
    k.rod([-5.04, y, -2.42], [1.39, y, -2.42], 0.035, yellow);
    k.rod([2.82, y, -2.42], [5.03, y, -2.42], 0.035, yellow);
  }
  for (const x of [1.11, 3.03]) {
    k.box(x, 0.368, 0.021, 0.49, 0.076, 0.45, iron);
    for (const side of [-1, 1])
      k.cyl(x + 0.166 * side, 0.433, 0.121, 0.041, 0.057, frost, 6);
    k.box(x, 1.469, 0.01, 0.115, 2.257, 0.164, iron);
    k.box(x, 1.46, 0.102, 0.155, 2.234, 0.03, zinc);
    for (let i = 0; i < 12; i++)
      k.box(x, 0.57 + i * 0.161, 0.12, 0.047, 0.089, 0.012, iron);
    k.rod([x, 0.414, -0.724], [x, 1.325, 0], 0.046, iron);
    k.box(x, 0.378, -0.712, 0.187, 0.093, 0.18, iron);
    k.box(x, header - 0.14, 0.417, 0.171, 0.13, 0.91, zinc);
  }
  k.box(2.04, header, 0.03, 2.28, 0.18, 0.18, iron);
}

// A segmented LED strip shows the drive command rather than delivery.
// A blocked pump can still be commanded to stroke.
function controller(root: T.Group, k: Kit) {
  const x = 4.006,
    z = -1.203;
  k.box(x, 0.435, z, 1.673, 0.214, 0.91, ink);
  k.box(x, 1.641, z, 1.574, 2.277, 0.734, zinc);
  k.box(x, 2.788, z, 1.658, 0.086, 0.837, iron);
  k.box(x, 1.676, z + 0.386, 1.475, 2.118, 0.067, frost);
  k.box(x, 2.227, z + 0.452, 1.164, 0.766, 0.102, ocean);
  k.box(x, 2.227, z + 0.509, 1.012, 0.647, 0.024, 0x0b2641);
  k.box(x - 0.403, 1.568, z + 0.465, 0.197, 0.15, 0.097, ink);
  k.box(x - 0.403, 1.568, z + 0.518, 0.095, 0.05, 0.033, frost);
  for (const dx of [-0.081, 0.231]) {
    k.cyl(x + dx, 1.568, z + 0.479, 0.111, 0.096, iron, 20, q);
    k.cyl(
      x + dx,
      1.568,
      z + 0.532,
      0.078,
      0.077,
      dx < 0 ? 0x0faa7f : red,
      20,
      q
    );
  }
  k.box(x + 0.553, 1.582, z + 0.458, 0.087, 0.466, 0.085, ink);
  for (let j = 0; j < 6; j++)
    k.box(x, 1.152 - 0.069 * j, z + 0.425, 0.947, 0.028, 0.036, iron);
  for (const dx of [-0.161, 0.161]) {
    k.pipe(
      [
        [x + dx, 0.92, z - 0.403],
        [x + dx, 0.441, z - 0.54],
        [x - 0.18, 0.382, z - 0.615 + dx],
        [0.154, 0.381, z - 0.615 + dx],
        [-0.421, 0.432, z - 0.621 + dx],
        [-0.42, 1.428, z - 0.319],
        [-0.42, 1.536, z],
      ],
      0.039,
      iron,
      36
    );
  }
  for (let i = 0; i < 10; i++)
    k.box(
      x - 0.396 + i * 0.088,
      2.207,
      z + 0.531,
      0.059,
      0.341,
      0.018,
      0x274b63
    );
  const leds = new T.InstancedMesh(
    new T.BoxGeometry(0.059, 0.341, 0.025),
    new T.MeshBasicMaterial({ color: 0x55e7cb }),
    10
  );
  for (let i = 0; i < 10; i++)
    leds.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(x - 0.396 + i * 0.088, 2.207, z + 0.55)
    );
  leds.frustumCulled = false;
  root.add(leds);
  k.cyl(x + 0.394, 2.895, z, 0.112, 0.16, ink, 18);
  k.cyl(x + 0.394, 3.174, z, 0.121, 0.043, iron, 18);
  const light = new T.Mesh(
    new T.CylinderGeometry(0.102, 0.102, 0.229, 24),
    new T.MeshBasicMaterial()
  );
  light.position.set(x + 0.394, 3.067, z);
  root.add(light);
  return (s: SkidState) => {
    leds.count = Math.round(ratio(s.speed) * 10);
    light.material.color.setHex(
      s.fault === "block" || s.fault === "empty"
        ? red
        : s.fault === "air" || s.testing
          ? yellow
          : s.speed > 0
            ? 0x00cb9a
            : iron
    );
  };
}

function storage(root: T.Group, k: Kit, cover: Kit) {
  // A sealed day tank sitting inside its own open containment tray.
  k.box(tankX, 0.371, tankZ, 3.15, 0.086, 3.28, ocean);
  for (const sign of [-1, 1]) {
    k.box(tankX, 0.524, tankZ + sign * 1.59, 3.146, 0.373, 0.109, blue);
    k.box(tankX, 0.709, tankZ + sign * 1.59, 3.162, 0.034, 0.129, bright);
    // The outlet clears the low wall on the pump side.
    k.box(tankX + sign * 1.521, 0.464, tankZ, 0.11, 0.252, 3.103, blue);
    k.box(tankX + sign * 1.521, 0.591, tankZ, 0.14, 0.028, 3.103, bright);
  }
  k.cyl(tankX, 0.477, tankZ, 1.382, 0.133, ink, 56);
  k.cyl(tankX, 0.551, tankZ, 1.362, 0.076, blue, 56);
  const top = bottom + tankH;
  const liquid = vessel(root, tankX, bottom, tankZ, r - 0.033, tankH);
  glass(
    root,
    new T.CylinderGeometry(r, r, tankH, 64, 1, true),
    [tankX, (top + bottom) / 2, tankZ],
    0.14
  );
  cover.cyl(tankX, (top + bottom) / 2, tankZ, r, tankH, frost, 64);
  // Narrow ribs and cap remain in the section to locate the inspection ports.
  for (const y of [0.642, 1.531, 2.661, 3.481])
    k.ring(
      tankX,
      y,
      tankZ,
      r,
      y === 1.531 || y === 2.661 ? 0.027 : 0.057,
      zinc,
      q,
      0,
      0,
      56
    );
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.53)) / 8;
    const x = tankX + Math.sin(a) * (r + 0.045),
      z = tankZ + Math.cos(a) * (r + 0.045);
    k.cyl(x, 2.06, z, 0.024, 3.008, iron, 8);
    for (const y of [0.668, 3.484]) k.cyl(x, y, z, 0.055, 0.132, zinc, 8);
  }
  k.cyl(tankX, top + 0.043, tankZ, r + 0.064, 0.109, cobalt, 64);
  k.cyl(tankX, top + 0.185, tankZ, r + 0.01, 0.193, ice, 64, 0, 0, 0, r - 0.46);
  k.cyl(tankX, top + 0.305, tankZ, r - 0.457, 0.066, frost, 48);
  // Cam-lock lid with hand grip, vent and capped fill neck.
  const mx = tankX + 0.32,
    mz = tankZ + 0.34;
  k.cyl(mx, 3.93, mz, 0.504, 0.174, ocean, 36);
  k.cyl(mx, 4.049, mz, 0.56, 0.104, bright, 40);
  k.cyl(mx, 4.104, mz, 0.428, 0.022, blue, 32);
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    k.box(
      mx + Math.sin(a) * 0.547,
      4.051,
      mz + Math.cos(a) * 0.547,
      0.071,
      0.11,
      0.083,
      ocean,
      0,
      a
    );
  }
  for (const dx of [-0.148, 0.148])
    k.box(mx + dx, 4.167, mz, 0.047, 0.119, 0.071, ink);
  k.box(mx, 4.226, mz, 0.34, 0.039, 0.071, ink);
  k.pipe(
    [
      [-4.3, 3.699, -0.69],
      [-4.3, 4.039, -0.69],
      [-4.3, 4.315, -0.681],
      [-4.43, 4.405, -0.649],
      [-4.627, 4.394, -0.599],
      [-4.71, 4.28, -0.556],
      [-4.71, 4.129, -0.556],
    ],
    0.078,
    iron
  );
  k.cyl(-4.71, 4.095, -0.556, 0.112, 0.1, ink);
  k.cyl(-3.421, 3.987, -1.131, 0.094, 0.496, zinc);
  k.cyl(-3.421, 4.171, -1.131, 0.163, 0.179, blue);
  k.cyl(-3.421, 4.292, -1.131, 0.147, 0.075, yellow);

  // Gauge tube on the front face remains visible with the shell closed.
  const sx = tankX + 0.582,
    sz = tankZ + 1.31;
  k.box(sx, 2.065, sz, 0.403, 2.907, 0.073, ink);
  k.box(sx + 0.095, 2.065, sz + 0.041, 0.197, 2.846, 0.03, frost);
  for (let i = 0; i <= 20; i++)
    k.box(
      sx + 0.055 + (i % 5 ? 0 : 0.036),
      0.707 + i * 0.134,
      sz + 0.068,
      i % 5 ? 0.092 : 0.164,
      0.026,
      0.011,
      ink
    );
  for (const y of [0.642, 3.474]) {
    k.cyl(sx - 0.091, y, sz + 0.092, 0.083, 0.119, zinc, 8);
    k.rod(
      [sx - 0.091, y, tankZ + 1.072],
      [sx - 0.091, y, sz + 0.092],
      0.052,
      zinc
    );
  }
  glass(root, new T.CylinderGeometry(0.062, 0.062, 2.704, 16, 1, true), [
    sx - 0.091,
    2.049,
    sz + 0.092,
  ]);
  const gauge = vessel(root, sx - 0.091, 0.707, sz + 0.092, 0.047, 2.68);
  // Dedicated slurry agitator on the lime preset.
  const mixer = new T.Group(),
    drive = new Kit(),
    impeller = new Kit();
  root.add(mixer);
  const ax = tankX - 0.41,
    az = tankZ - 0.03;
  drive.cyl(ax, 3.966, az, 0.223, 0.221, iron);
  drive.cyl(ax, 4.292, az, 0.203, 0.464, bright);
  drive.cyl(ax, 4.556, az, 0.221, 0.077, ocean);
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10;
    drive.box(
      ax + 0.218 * Math.sin(a),
      4.316,
      az + 0.218 * Math.cos(a),
      0.027,
      0.37,
      0.035,
      cobalt,
      0,
      a
    );
  }
  drive.build(mixer);
  impeller.cyl(0, 2.361, 0, 0.03, 2.953, iron);
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3;
    impeller.box(
      0.294 * Math.cos(a),
      0.968,
      -0.294 * Math.sin(a),
      0.525,
      0.125,
      0.045,
      zinc,
      0,
      a
    );
  }
  const blades = impeller.build(mixer, true);
  blades.position.set(ax, 0, az);
  return (s: SkidState, t: number) => {
    const n = s.fault === "empty" ? 0 : s.fill;
    liquid(n);
    gauge(n);
    mixer.visible = s.chemical === "lime";
    if (n > 0) blades.rotation.y = t * 1.5;
  };
}

// Dashes follow the selected flow path. Only clear water tracers move in
// the main when feed is lost. Suction dashes pulse with the diaphragm.
function line(
  parent: T.Group,
  k: Kit,
  points: Point[],
  radius = 0.085,
  colour = amber
) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const length = path.getLength();
  k.add(
    new T.TubeGeometry(path, Math.ceil(length * 14), radius, 14, false),
    colour
  );
  const n = Math.ceil(length / 0.44);
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xfffbd6 }),
    n
  );
  dots.frustumCulled = false;
  parent.add(dots);
  const point = new T.Object3D(),
    tangent = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  point.scale.set(0.036, 0.084, 0.036);
  let position = 0;
  return (dt: number, v: number) => {
    dots.visible = v > 0;
    if (!dots.visible) return;
    position = (position + (dt * v) / length) % 1;
    for (let i = 0; i < n; i++) {
      const u = (position + i / n) % 1;
      path.getPointAt(u, point.position);
      path.getTangentAt(u, tangent);
      point.position.z += radius * 0.915;
      point.quaternion.setFromUnitVectors(up, tangent);
      point.updateMatrix();
      dots.setMatrixAt(i, point.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
}

function feedSelector(root: T.Group, cut: T.Group, k: Kit) {
  const y = 0.72,
    x = drawX;
  const source = line(cut, k, [
    [-2.37, y, -0.3],
    [-2.075, y, -0.3],
    [-1.823, y, -0.236],
    [-1.722, y, 0.508],
    [-1.66, y, 0.77],
    [x, y, Z],
  ]);
  const suction = line(cut, k, [
    [x, y, Z],
    [-0.26, y, Z],
    [0.45, y, Z],
    [head, 0.764, Z],
    [head, 0.957, Z],
    [head, 1.236, Z],
  ]);
  const column = line(cut, k, [
    [x, 1.227, Z],
    [x, y, Z],
  ]);
  k.cyl(x, y, Z, 0.219, 0.292, ocean, 20, q);
  k.cyl(x, y, Z + 0.163, 0.16, 0.071, zinc, 20, q);
  const selector = new Kit();
  selector.box(-0.122, 0, 0, 0.365, 0.084, 0.069, red);
  selector.cyl(0, 0, 0.042, 0.065, 0.041, ink, 6, q);
  const arm = selector.build(root, true);
  arm.position.set(x, y, Z + 0.221);
  for (const axis of [-1.17, -0.978, 0.302]) flange(k, [axis, y, Z], 0, 0.091);
  // Graduated transparent tube on its own stand.
  k.box(x, 0.384, Z - 0.455, 0.574, 0.106, 0.452, iron);
  k.box(x, 1.92, Z - 0.455, 0.086, 3.09, 0.14, zinc);
  for (const h of [1.12, 3.469]) {
    k.box(x, h, Z - 0.306, 0.144, 0.071, 0.412, iron);
    k.cyl(x, h, Z, 0.313, 0.142, ocean, 36);
    k.cyl(x, h + 0.027, Z, 0.321, 0.033, zinc, 36);
  }
  k.cyl(x, 3.591, Z, 0.149, 0.22, zinc, 16);
  k.cyl(x, 3.71, Z, 0.18, 0.08, ink, 20);
  k.box(x, 2.287, Z - 0.262, 0.488, 2.265, 0.031, ice);
  glass(root, new T.CylinderGeometry(0.26, 0.26, 2.246, 36, 1, true), [
    x,
    2.29,
    Z,
  ]);
  const level = vessel(root, x, 1.19, Z, 0.22, 2.2);
  for (let i = 0; i <= 20; i++) {
    const width = i % 5 ? 0.092 : 0.223;
    k.box(
      x - 0.128 + width / 2,
      1.192 + i * 0.109,
      Z + 0.266,
      width,
      0.024,
      0.016,
      ink
    );
  }
  return (s: SkidState, dt: number, v: number) => {
    level(s.columnFill ?? 100);
    arm.rotation.z = s.testing ? -q : 0;
    source(dt, s.testing ? 0 : v);
    column(dt, s.testing ? v : 0);
    suction(dt, v);
  };
}

function diaphragmPump(root: T.Group, cut: T.Group, k: Kit, outer: Kit) {
  const x = -0.37,
    y = 1.59;
  // Plinth, motor, cooling fins and eccentric reduction gear.
  k.box(-0.162, 0.425, -0.229, 1.652, 0.179, 1.893, iron);
  for (const dx of [-0.86, 0.439]) {
    k.box(dx, 0.865, -0.172, 0.11, 0.819, 1.43, zinc);
    for (const z of [-0.98, 0.587]) k.cyl(dx, 0.544, z, 0.069, 0.078, ink, 6);
  }
  k.box(x, 1.11, 0.19, 1.237, 0.165, 2.78, ocean);
  k.cyl(x, y, -0.325, 0.443, 1.684, bright, 36, q);
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18;
    k.box(
      x + 0.462 * Math.sin(a),
      y + 0.462 * Math.cos(a),
      -0.368,
      0.041,
      0.089,
      1.136,
      cobalt,
      0,
      0,
      -a
    );
  }
  k.cyl(x, y, -1.116, 0.48, 0.345, ocean, 32, q);
  k.cyl(x, y, 0.36, 0.492, 0.138, iron, 32, q);
  k.box(x, 2.094, -0.382, 0.624, 0.247, 0.63, blue);
  k.box(x, 2.226, -0.382, 0.672, 0.055, 0.673, ocean);
  // Front cover opens to reveal an eccentric pin and slotted yoke.
  k.cyl(x, y, 0.58, 0.531, 0.296, blue, 36, q);
  k.ring(x, y, 0.79, 0.509, 0.061, cobalt);
  outer.cyl(x, y, 1.003, 0.51, 0.548, bright, 40, q);
  outer.cyl(x, y, 1.288, 0.402, 0.064, ocean, 32, q);
  outer.cyl(x, y, 1.338, 0.303, 0.059, zinc, 28, q);
  outer.cyl(x, y, 1.378, 0.215, 0.041, ink, 28, q);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    const dx = x + 0.462 * Math.cos(a),
      dy = y + 0.462 * Math.sin(a);
    outer.cyl(dx, dy, 1.31, 0.039, 0.072, zinc, 6, q);
  }
  const eccentric = new Kit(),
    piston = new Kit();
  eccentric.cyl(0, 0, 0, 0.401, 0.114, iron, 30, q);
  eccentric.cyl(0, 0, 0.063, 0.362, 0.032, ink, 30, q);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    eccentric.cyl(
      0.294 * Math.sin(a),
      0.294 * Math.cos(a),
      0.09,
      0.046,
      0.034,
      zinc,
      12,
      q
    );
  }
  eccentric.cyl(0.134, 0, 0.151, 0.067, 0.244, gold, 16, q);
  const cam = eccentric.build(cut, true);
  cam.position.set(x, y, Z);
  for (const side of [-1, 1]) {
    piston.box(0.101 * side, 0, 0, 0.071, 0.512, 0.082, brass);
    piston.box(0, 0.227 * side, 0, 0.19, 0.062, 0.082, brass);
  }
  piston.cyl(0.341, 0, 0, 0.063, 0.449, zinc, 16, 0, 0, q);
  piston.box(0.601, 0, -0.085, 0.121, 0.162, 0.256, frost);
  const rod = piston.build(cut, true);
  rod.position.set(x, y, Z + 0.185);
  // The membrane is fixed at both rims. Its centre bows with the yoke.
  const memGeo = new T.PlaneGeometry(0.481, 0.638, 1, 16);
  const membrane = new T.Mesh(
    memGeo,
    new T.MeshPhongMaterial({ color: 0x00e6d4, side: T.DoubleSide })
  );
  membrane.position.set(0.294, y, Z);
  cut.add(membrane);
  const fluidGeo = new T.PlaneGeometry(0.523, 0.638, 1, 16);
  const chamber = new T.Mesh(
    fluidGeo,
    new T.MeshPhongMaterial({ color: amber, side: T.DoubleSide })
  );
  chamber.position.set(0.294, y, Z + 0.125);
  cut.add(chamber);
  const throat = new Kit();

  throat.box(0.249, y, Z - 0.051, 0.076, 0.735, 0.342, iron);
  for (const side of [-1, 1]) {
    k.box(0.557, y + side * 0.36, Z, 0.71, 0.074, 0.448, ocean);
    k.box(0.248, y + side * 0.382, Z, 0.133, 0.153, 0.61, zinc);
    k.cyl(0.248, y + side * 0.386, Z + 0.316, 0.049, 0.067, ink, 6, q);
  }
  k.box(0.881, y, Z, 0.092, 0.737, 0.466, blue);
  outer.box(0.519, y, Z, 0.73, 0.674, 0.512, blue);
  outer.cyl(0.563, y, Z + 0.292, 0.29, 0.097, zinc, 36, q);
  outer.cyl(0.563, y, Z + 0.358, 0.214, 0.084, blue, 28, q);
  throat.build(cut, true);
  const bubbles = new Kit();
  for (let i = 0; i < 8; i++)
    bubbles.ball(
      0.598 + 0.099 * Math.sin(4 * i),
      y - 0.197 + i * 0.056,
      Z + 0.104,
      0.047,
      0.05,
      0.047,
      ice
    );
  const air = bubbles.build(cut, true);
  // Matching ball checks seat against gravity on the bottom of each cage.
  const balls = [1.046, 2.155].map(h => {
    outer.cyl(head, h, Z, 0.181, 0.311, iron, 20);
    for (const s of [-1, 1]) {
      k.cyl(head, h + s * 0.13, Z, 0.17, 0.05, zinc, 8);
      k.cyl(head + s * 0.147, h, Z, 0.033, 0.247, blue, 8);
    }
    const seat = new Kit();
    seat.ball(0, 0, 0, 0.092, 0.092, 0.092, gold);
    const ball = seat.build(cut, true);
    ball.position.set(head, h - 0.036, Z + 0.101);
    return ball;
  });
  const coords = memGeo.attributes.position;
  return (s: SkidState, angle: number) => {
    const offset = Math.cos(angle) * 0.134;
    cam.rotation.z = angle;
    rod.position.x = x + offset;
    for (let i = 0; i < coords.count; i++) {
      const dy = coords.getY(i) / 0.319;
      const bow = offset * (1 - dy * dy);
      coords.setX(i, bow);
      fluidGeo.attributes.position.setX(i, i % 2 ? 0.545 : bow);
      coords.setZ(i, i % 2 ? 0.211 : -0.209);
    }
    fluidGeo.attributes.position.needsUpdate = true;
    coords.needsUpdate = true;
    memGeo.computeVertexNormals();
    const travel = s.feed > 0 ? Math.sin(angle) : 0;
    balls[0].position.y = 1.006 + 0.086 * Math.max(0, travel);
    balls[1].position.y = 2.115 + 0.086 * Math.max(0, -travel);
    air.visible = s.fault === "air";
    air.position.z = 0.085;
    air.position.y = 0.031 * Math.sin(angle);
    chamber.visible = s.fault !== "empty" && s.fill > 0;
  };
}

function delivery(root: T.Group, cut: T.Group, k: Kit, outer: Kit) {
  const out = line(cut, k, [
    [head, 1.943, Z],
    [head, 2.293, Z],
    [head, 2.477, Z],
    [0.748, header, Z],
    [1.536, header, Z],
    [2.495, header, Z],
    [2.807, header, 0.829],
    [nozzle, 2.455, mainZ],
    [nozzle, 1.87, mainZ],
    [nozzle, 1.545, mainZ],
  ]);
  for (const x of [0.896, 1.639, 2.608]) flange(k, [x, header, Z], 0, 0.098);
  // Gas charge, flexible bladder and process side visible in section.
  const dx = 1.176;
  k.cyl(dx, 2.781, Z, 0.107, 0.481, brass, 12);
  k.cyl(dx, 2.938, Z, 0.231, 0.239, blue, 28, 0, 0, 0, 0.381);
  k.cyl(dx, 4.042, Z, 0.38, 0.226, bright, 32, 0, 0, 0, 0.179);
  k.cyl(dx, 4.184, Z, 0.067, 0.147, brass, 10);
  k.cyl(dx, 4.278, Z, 0.084, 0.064, ink, 12);
  for (const y of [3.053, 3.919])
    k.ring(dx, y, Z, 0.374, 0.043, ocean, q, 0, 0, 28);
  outer.cyl(dx, 3.486, Z, 0.381, 0.876, bright, 36);
  glass(cut, new T.CylinderGeometry(0.384, 0.384, 0.864, 28, 1, true), [
    dx,
    3.489,
    Z,
  ]);
  const cushion = new Kit();
  cushion.cyl(0, 0.5, 0, 0.354, 1, 0x53d1ef, 28);
  const gas = cushion.build(cut, true);
  const face = new Kit();
  face.cyl(0, 0, 0, 0.363, 0.046, ink, 28);
  const separator = face.build(cut, true);
  const level = vessel(cut, dx, 3.051, Z, 0.353, 0.864);
  const px = 2.31,
    py = 3.39;
  k.cyl(px, 2.819, Z, 0.064, 0.502, zinc, 16);
  k.cyl(px, 2.785, Z, 0.132, 0.172, iron, 6);
  k.cyl(px, py, Z, 0.495, 0.218, ink, 44, q);
  k.ring(px, py, Z + 0.111, 0.458, 0.041, zinc);
  k.cyl(px, py, Z + 0.121, 0.437, 0.027, frost, 40, q);
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.231;
    k.box(
      px + 0.358 * Math.sin(a),
      py + 0.358 * Math.cos(a),
      Z + 0.146,
      0.024,
      i % 2 ? 0.066 : 0.112,
      0.016,
      i > 6 ? red : ink,
      0,
      0,
      -a
    );
  }
  const hand = new Kit();
  hand.box(0, 0.129, 0, 0.03, 0.421, 0.016, red);
  hand.cyl(0, 0, 0.013, 0.054, 0.045, ink, 12, q);
  const needle = hand.build(root, true);
  needle.position.set(px, py, Z + 0.171);

  // Spring-loaded injection assembly. Quill tip terminates at pipe centre.
  k.cyl(nozzle, 1.869, mainZ, 0.132, 0.545, iron, 12);
  for (const y of [1.644, 2.048])
    k.cyl(nozzle, y, mainZ, 0.207, 0.112, zinc, 8);
  k.cyl(nozzle, 1.874, mainZ, 0.146, 0.164, blue, 16);
  k.cyl(nozzle, 1.328, mainZ, 0.07, 0.581, brass, 12);
  k.cyl(nozzle, 1.071, mainZ, 0.104, 0.1, amber, 8);
  const blockage = new Kit();
  blockage.ball(nozzle, 1.021, mainZ, 0.129, 0.108, 0.13, red);
  const plug = blockage.build(cut, true);
  return (s: SkidState, angle: number, dt: number, v: number) => {
    const pct =
      s.pressurePct ??
      (s.speed === 0
        ? 0
        : s.fault === "air"
          ? 6.67
          : s.fault === "block"
            ? 100
            : 40);
    const n = ratio(pct);
    needle.rotation.z = (0.5 - n) * 4.62;
    const fill = n * 0.6 + (v > 0 ? 0.047 * (1 + Math.cos(angle)) : 0);
    gas.scale.y = 0.864 * (1 - fill);
    gas.position.set(dx, 3.915 - gas.scale.y, Z);
    separator.position.copy(gas.position);
    level(100 * fill);
    plug.visible = s.fault === "block";
    out(dt, v);
  };
}

// Two static, alternating helical baffles. Fluid tracers divide and cross
// around the fixed blades, with added chemical entering only at the tip.
function mixer(cut: T.Group, k: Kit, outer: Kit) {
  const y = mainY,
    z = mainZ,
    x = 1.784;
  k.pipe(
    [
      [x, y, -2.66],
      [x, y, -1.6],
      [x, y, 0.39],
      [1.819, y, 0.736],
      [1.975, y, 0.966],
      [2.234, y, z],
      [2.473, y, z],
    ],
    0.43,
    bright,
    42
  );
  for (const v of [-2.492, -1.185, 0.213]) flange(k, [x, y, v], 2, 0.444);
  k.cyl(x, y, -2.671, 0.392, 0.031, ink, 28, q);
  outer.cyl(3.757, y, z, 0.443, 2.912, bright, 48, 0, 0, q);
  const open = new Kit();
  const arc = new T.CylinderGeometry(
    0.434,
    0.434,
    2.871,
    36,
    1,
    true,
    q,
    Math.PI
  );
  open.add(arc.rotateZ(q).translate(3.76, y, z), blue);
  open.box(3.76, y, z - 0.154, 2.863, 0.664, 0.07, teal);
  for (const side of [-1, 1])
    open.box(3.757, y + 0.424 * side, z, 2.866, 0.044, 0.08, ice);
  for (const at of [2.424, 3.385, 5.143]) flange(k, [at, y, z], 0, 0.455);
  for (const at of [2.424, 5.03]) {
    k.box(at, 0.386, z, 0.31, 0.109, 1.314, iron);
    k.box(at, 0.486, z, 0.198, 0.201, 0.647, ocean);
    for (const side of [-1, 1])
      k.cyl(at, 0.459, z + 0.526 * side, 0.056, 0.082, zinc, 6);
  }
  k.cyl(5.248, y, z, 0.42, 0.063, ocean, 32, 0, 0, q);
  k.cyl(5.284, y, z, 0.339, 0.021, teal, 32, 0, 0, q);

  for (let half = 0; half < 2; half++) {
    const dir = half === 0 ? 1 : -1;
    for (let i = 0; i < 20; i++) {
      const a = (dir * (i + 0.5) * Math.PI) / 20 + half * q;
      open.box(
        3.49 + 0.765 * half + 0.03825 * (i + 0.5),
        y,
        z,
        0.044,
        0.706,
        0.082,
        half ? zinc : frost,
        a
      );
    }
  }
  open.build(cut);
  glass(
    cut,
    new T.CylinderGeometry(0.445, 0.445, 2.855, 52, 1, true).rotateZ(q),
    [3.768, y, z],
    0.11
  );
  const n = 56,
    object = new T.Object3D();
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial(),
    n
  );
  const color = new T.Color();
  dots.frustumCulled = false;
  cut.add(dots);
  for (let i = 0; i < n; i++)
    dots.setColorAt(i, color.setHex(i < 32 ? 0xa4fbff : 0xff9b02));
  let phase = 0;
  return (s: SkidState, dt: number) => {
    dots.visible = s.flow > 0;
    if (!dots.visible) return;
    dots.count = s.feed > 0 ? n : 32;
    phase = (phase + dt * Math.min(1.6, 0.239 + s.flow / 19000)) % 1;
    for (let i = 0; i < dots.count; i++) {
      const water = i < 32,
        index = water ? i : i - 32;
      const lane = index % 4;
      const u =
        (phase + Math.floor(index / 4) / (water ? 8 : 6) + lane * 0.069) % 1;
      const at = water ? 2.507 + 2.539 * u : nozzle + 2.12 * u;
      const a = Math.max(0, at - 3.479) / 0.765;
      const spin = a < 1 ? a * Math.PI : 3 * q - (a - 1) * Math.PI;
      const distance = water ? 0.319 : 0.27 * Math.min(1, u * 4);
      const angle = spin + lane * Math.PI + 0.465 + (lane > 1 ? 0.795 : 0);
      object.position.set(
        at,
        y + distance * Math.cos(angle),
        z + distance * Math.sin(angle)
      );
      object.scale.set(water ? 0.079 : 0.056, 0.043, 0.043);
      object.updateMatrix();
      dots.setMatrixAt(i, object.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
}

export function skid() {
  const root = new T.Group(),
    cutaway = new T.Group(),
    cover = new T.Group();
  root.name = "Chemical feed and dosing skid";
  root.add(cutaway, cover);
  const fixed = new Kit(),
    outer = new Kit();
  base(fixed);
  const drive = controller(root, fixed);
  const tank = storage(root, fixed, outer);
  const source = feedSelector(root, cutaway, fixed);
  const pump = diaphragmPump(root, cutaway, fixed, outer);
  const discharge = delivery(root, cutaway, fixed, outer);
  const mixing = mixer(cutaway, fixed, outer);
  fixed.build(root);
  outer.build(cover);
  // Keep markers offset from the sight scale, diaphragm, needle and mixer.
  const pins: Point[] = [
    [-3.912, 2.784, 0.94],
    [drawX, 3.528, Z],
    [-0.273, 1.111, 1.36],
    [1.176, 4.138, Z],
    [2.768, 3.652, Z],
    [nozzle, 1.966, mainZ],
    [4.496, 1.485, mainZ],
  ];
  let last: number | undefined,
    angle = 0;
  function tick(seconds: number, s: SkidState, cut: boolean) {
    const dt =
      last === undefined ? 0 : T.MathUtils.clamp(seconds - last, 0, 0.1);
    last = seconds;
    cutaway.visible = cut;
    cover.visible = !cut;
    angle = (angle + dt * ratio(s.speed) * tau * 1.83) % tau;
    const velocity =
      s.feed > 0
        ? 0.36 + ratio(s.speed) * (s.fault === "air" ? 0.46 : 1.48)
        : 0;
    drive(s);
    tank(s, seconds);
    source(s, dt, velocity * Math.max(0, Math.sin(angle)) * Math.PI);
    pump(s, angle);
    discharge(s, angle, dt, velocity);
    mixing(s, dt);
  }
  return { root, pins, tick };
}
