import * as T from "three";
import { Kit } from "../processLab/kit";
import { motorPump, flange, support, bright } from "../pumping/stationKit";
import {
  ink,
  iron,
  zinc,
  blue,
  ocean,
  brass,
  gravel,
  frost,
  sea,
  yellow,
  red,
  q,
  tau,
  wheel,
  type Point,
} from "../municipality/supplyTools";

export type TwinState = {
  level: number;
  speed: number;
  flow: number;
  demand: number;
  fault: string;
  interlock: boolean;
};

const X = 2.02,
  Z = -0.56,
  R = 1.62,
  bottom = 1.04,
  span = 2.64,
  top = 3.94;
const pumpX = -2.87,
  cyan = 0x01c9df;

function slab(k: Kit) {
  k.box(0, 0.105, 0, 10.52, 0.21, 5.54, ink);
  k.box(0, 0.248, 0, 10.43, 0.084, 5.46, gravel);
  for (let i = -3; i <= 3; i++)
    k.box(i * 1.49, 0.291, 0, 0.017, 0.003, 5.4, zinc);
  for (const z of [-1.13, 1.13]) k.box(0, 0.291, z, 10.38, 0.003, 0.017, zinc);
  for (const x of [-0.27, 2.13]) {
    k.box(x, 0.297, 2.36, 2.15, 0.01, 0.24, iron);
    for (let i = -12; i <= 12; i++)
      k.box(x + i * 0.081, 0.31, 2.36, 0.036, 0.016, 0.23, zinc);
  }
  for (const x of [-4, 4]) {
    k.box(x, 0.111, 2.775, 1.75, 0.14, 0.022, yellow);
    for (let i = -4; i <= 4; i++)
      k.box(x + i * 0.198, 0.111, 2.793, 0.088, 0.15, 0.015, ink, 0, 0, -0.46);
  }
  for (const y of [0.63, 0.966]) {
    k.rod([-3.48, y, -2.58], [5.05, y, -2.58], 0.025, yellow);
    k.rod([5.05, y, -2.58], [5.05, y, 1.21], 0.025, yellow);
  }
  for (let i = 0; i < 12; i++) {
    const x = i < 9 ? -3.48 + (i * 8.53) / 8 : 5.05,
      z = i < 9 ? -2.58 : -2.58 + ((i - 8) * 3.79) / 3;
    k.cyl(x, 0.63, z, 0.028, 0.72, yellow, 10);
    k.cyl(x, 0.34, z, 0.05, 0.09, iron, 10);
  }
}

// A numerical readout built out of one instanced mesh, so the cabinet also
// works with the poster renderer (no canvas textures or downloaded fonts).
function speedDisplay(root: T.Group, x: number, z: number) {
  const digits = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0x94ffe7 }),
    21
  );
  digits.name = "VFD speed feedback in percent";
  digits.frustumCulled = false;
  root.add(digits);
  const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111],
    p = new T.Object3D();
  let last = -1;
  return (speed: number) => {
    const value = Math.round(T.MathUtils.clamp(speed, 0, 100));
    if (value === last) return;
    last = value;
    const label = String(value);
    let n = 0;
    for (let i = 0; i < label.length; i++) {
      const mask = masks[Number(label[i])];
      for (let j = 0; j < 7; j++) {
        if (!(mask & (1 << j))) continue;
        const horizontal = j % 3 === 0;
        p.position.set(
          x +
            (i - label.length + 1) * 0.208 +
            [0, 1, 1, 0, -1, -1, 0][j] * 0.079,
          2.28 + [2, 1, -1, -2, -1, 1, 0][j] * 0.083,
          z
        );
        p.scale.set(
          horizontal ? 0.135 : 0.032,
          horizontal ? 0.032 : 0.137,
          0.017
        );
        p.updateMatrix();
        digits.setMatrixAt(n++, p.matrix);
      }
    }
    digits.count = n;
    digits.instanceMatrix.needsUpdate = true;
  };
}

// PLC and drive enclosure. The bar is drive speed feedback, not a second level measurement.
function enclosure(k: Kit, root: T.Group) {
  const x = -4.34,
    z = -1.91;
  k.box(x, 0.432, z, 1.5, 0.29, 0.82, ink);
  k.box(x, 1.71, z, 1.43, 2.38, 0.74, zinc);
  k.box(x, 1.71, z + 0.38, 1.35, 2.23, 0.064, frost);
  k.box(x, 2.22, z + 0.428, 1.11, 0.83, 0.089, ink);
  k.box(x, 2.22, z + 0.479, 0.96, 0.68, 0.025, 0x082643);
  const display = speedDisplay(root, x + 0.31, z + 0.515);
  k.box(x, 2.004, z + 0.511, 0.809, 0.064, 0.018, 0x265163);
  const fill = new Kit();
  fill.box(0.405, 0, 0, 0.81, 0.064, 0.016, cyan);
  const bar = fill.build(root, true);
  bar.position.set(x - 0.405, 2.004, z + 0.531);
  for (let i = 0; i < 3; i++) {
    k.cyl(x + (i - 1) * 0.355, 1.525, z + 0.438, 0.106, 0.092, ink, 16, q);
    k.cyl(
      x + (i - 1) * 0.355,
      1.525,
      z + 0.5,
      0.076,
      0.054,
      [sea, yellow, red][i],
      16,
      q
    );
  }
  for (let i = 0; i < 6; i++)
    k.box(x, 1.18 - 0.078 * i, z + 0.435, 0.93, 0.03, 0.034, iron);
  k.cyl(x + 0.386, 2.955, z, 0.142, 0.09, ink, 20);
  const lamp = new Kit();
  lamp.cyl(0, 0, 0, 0.107, 0.208, 0xffffff, 16);
  const beacon = lamp.build(root, true);
  beacon.position.set(x + 0.386, 3.095, z);
  k.cyl(x + 0.386, 3.219, z, 0.121, 0.044, ink, 16);
  k.pipe(
    [
      [x, 0.88, z],
      [-4.19, 0.51, z],
      [-3.94, 0.382, z],
      [-2.44, 0.382, z],
      [-2.18, 0.48, -1.78],
      [-2.18, 1.21, -1.48],
    ],
    0.046,
    ink
  );
  return { bar, beacon, display };
}

function roof(k: Kit, outer: Kit) {
  // A bolted support ring and a rear handrail stay visible in both views.
  for (const [r, y, d, c] of [
    [R + 0.073, 1, 0.136, ink],
    [R + 0.11, 0.89, 0.126, blue],
  ]) {
    k.cyl(X, y, Z, r, d, c, 72);
  }
  k.ring(X, top, Z, R, 0.088, blue, q, 0, 0, 64);
  // Leave the span between the top supports open in the section.
  // The corresponding exterior cover is toggled independently.
  outer.cyl(X, top + 0.112, Z, R + 0.018, 0.128, frost, 64);
  outer.cyl(X + 0.58, top + 0.197, Z + 0.8, 0.325, 0.07, zinc, 36);
  outer.cyl(X + 0.58, top + 0.245, Z + 0.8, 0.26, 0.05, iron, 32);
  for (const d of [-1, 1])
    outer.box(
      X + 0.58 + 0.092 * d,
      top + 0.296,
      Z + 0.8,
      0.03,
      0.1,
      0.025,
      ink
    );
  outer.box(X + 0.58, top + 0.342, Z + 0.8, 0.209, 0.024, 0.025, ink);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * tau) / 8,
      x = X + 1.32 * Math.sin(a),
      z = Z + 1.32 * Math.cos(a);
    k.box(x, 0.354, z, 0.36, 0.125, 0.36, iron);
    k.cyl(x, 0.596, z, 0.113, 0.526, ocean, 16);
    k.cyl(x, 0.775, z, 0.168, 0.095, zinc, 20);
    k.cyl(x, 0.434, z, 0.159, 0.093, zinc, 20);
    for (const j of [-1, 1])
      k.cyl(x + 0.126 * j, 0.425, z + 0.129, 0.026, 0.039, ink, 6);
  }
  for (let i = 0; i <= 9; i++) {
    const a = q + (i * Math.PI) / 9,
      x = X + 1.58 * Math.sin(a),
      z = Z + 1.58 * Math.cos(a);
    k.cyl(x, top + 0.397, z, 0.023, 0.64, yellow, 12);
    k.cyl(x, top + 0.139, z, 0.05, 0.155, ink, 12);
    if (i === 9) continue;
    const b = a + Math.PI / 9;
    for (const y of [top + 0.416, top + 0.706])
      k.rod(
        [x, y, z],
        [X + 1.58 * Math.sin(b), y, Z + 1.58 * Math.cos(b)],
        0.024,
        yellow
      );
  }
  for (const side of [-1, 1]) {
    const z = Z + 0.312 * side;
    k.cyl(X + 1.88, 2.475, z, 0.033, 4.29, yellow, 12);
    for (const y of [1.04, 2.53, 3.9])
      k.rod([X + 1.58, y, z], [X + 1.89, y, z], 0.046, iron);
  }
  for (let i = 0; i < 14; i++)
    k.rod(
      [X + 1.88, 0.568 + i * 0.255, Z - 0.31],
      [X + 1.88, 0.568 + i * 0.255, Z + 0.31],
      0.024,
      iron
    );
}

function reservoir(root: T.Group, k: Kit, outer: Kit) {
  const transparent = new T.Mesh(
    new T.CylinderGeometry(R, R, top - bottom, 72, 1, true),
    new T.MeshPhongMaterial({
      color: 0x9bdaef,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      side: T.DoubleSide,
      specular: 0xaddfff,
      shininess: 80,
    })
  );
  transparent.position.set(X, (top + bottom) / 2, Z);
  transparent.renderOrder = 3;
  root.add(transparent);
  for (const y of [bottom + 0.086, top - 0.119])
    k.ring(X, y, Z, R, 0.053, zinc, q, 0, 0, 64);
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4 + 0.395;
    k.cyl(
      X + R * Math.sin(a),
      2.477,
      Z + R * Math.cos(a),
      0.027,
      2.836,
      zinc,
      10
    );
  }
  // Independent physical sight scale. The red line marks 90% of the measuring span.
  const gx = X - 0.991,
    gz = Z + 1.331;
  k.box(gx, 2.36, gz, 0.309, 2.738, 0.04, frost, 0, -0.641);
  for (let i = 0; i <= 20; i++) {
    const h = bottom + (span * i) / 20;
    k.box(
      gx + 0.02,
      h,
      gz + 0.037,
      i % 2 ? 0.096 : 0.207,
      i === 18 ? 0.048 : 0.021,
      0.021,
      i === 18 ? red : ink,
      0,
      -0.641
    );
  }
  const water = new T.Mesh(
    new T.CylinderGeometry(R - 0.037, R - 0.037, 1, 72, 1, true),
    new T.MeshPhongMaterial({
      color: 0x009bbd,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
      side: T.DoubleSide,
      specular: 0x40c6dd,
      shininess: 76,
    })
  );
  water.renderOrder = 2;
  root.add(water);
  const lake = new T.Group();
  const cap = new Kit();
  cap.cyl(0, 0, 0, R - 0.038, 0.031, 0x27c6db, 72);
  cap.ring(0, 0.012, 0, R - 0.059, 0.018, 0xb3f7ff, q, 0, 0, 64);
  cap.build(lake, true);
  const sheen = new Kit();
  for (let i = 0; i < 21; i++) {
    const a = i * 2.406,
      r = 0.42 + (0.864 * ((i * 13) % 21)) / 21;
    sheen.box(
      Math.sin(a) * r,
      0,
      Math.cos(a) * r,
      0.11 + (i % 4) * 0.041,
      0.008,
      0.028,
      i % 2 ? 0x71dce9 : 0x9feef5
    );
  }
  const glints = sheen.build(lake, true);
  glints.position.y = 0.022;
  root.add(lake);
  k.box(X, top + 0.14, Z, 3.316, 0.117, 0.26, iron);
  // Ultrasonic face on the bridge, independent high-high switch on a separate stem.
  const tx = X - 0.496;
  k.cyl(tx, top + 0.236, Z, 0.26, 0.089, zinc, 28);
  k.cyl(tx, top + 0.303, Z, 0.145, 0.12, brass, 16);
  k.cyl(tx, top + 0.486, Z, 0.279, 0.432, bright, 32, q);
  k.ring(tx, top + 0.486, Z + 0.222, 0.239, 0.038, ocean);
  k.cyl(tx, top + 0.486, Z + 0.217, 0.193, 0.038, ink, 24, q);
  const indicator = new T.Mesh(
    new T.BoxGeometry(0.254, 0.113, 0.031),
    new T.MeshBasicMaterial({ color: 0x74f6dc })
  );
  indicator.position.set(tx, top + 0.486, Z + 0.25);
  root.add(indicator);
  k.cyl(tx, top - 0.036, Z, 0.153, 0.294, iron, 20);
  k.cyl(tx, top - 0.196, Z, 0.19, 0.07, ink, 20);
  const echo = new T.Mesh(
    new T.TorusGeometry(1, 0.047, 6, 28),
    new T.MeshBasicMaterial({ color: 0x17a6e7 })
  );
  echo.rotation.x = q;
  root.add(echo);
  const hx = X + 0.981,
    hz = Z + 0.27;
  k.box(hx, top + 0.128, Z + 0.175, 0.245, 0.115, 0.46, zinc);
  k.cyl(hx, top + 0.23, hz, 0.139, 0.139, brass, 16);
  k.cyl(hx, top + 0.402, hz, 0.169, 0.243, red, 20);
  k.cyl(hx, top + 0.529, hz, 0.18, 0.046, ink, 16);
  k.cyl(hx, 3.741, hz, 0.035, 1.164, iron, 12);
  k.cyl(hx, 3.152, hz, 0.103, 0.047, iron, 16);
  const buoy = new Kit();
  buoy.cyl(0, 0, 0, 0.164, 0.191, yellow, 24);
  buoy.cyl(0, 0, 0, 0.167, 0.064, red, 24);
  const float = buoy.build(root, true);
  return (s: TwinState, t: number, cut: boolean) => {
    const depth = span * T.MathUtils.clamp(s.level / 100, 0, 1);
    water.visible = lake.visible = depth > 0;
    water.scale.y = depth;
    water.position.set(X, bottom + depth / 2, Z);
    lake.position.set(X, bottom + depth, Z);
    glints.position.x = Math.sin(t * 1.93) * 0.059;
    float.position.set(hx, T.MathUtils.clamp(bottom + depth, 3.277, 3.71), hz);
    const phase = (t * 0.83) % 1;
    const f = 1 - Math.abs(2 * phase - 1);
    indicator.material.color.setHex(s.fault === "signal" ? yellow : 0x74f6dc);
    echo.visible = cut && s.fault !== "signal";
    echo.position.set(
      tx,
      T.MathUtils.lerp(top - 0.244, bottom + depth + 0.04, f),
      Z
    );
    echo.scale.setScalar(0.107 + 0.241 * f);
  };
}

// Draw the same centreline in both views. White slugs trace the direction of
// water in section; speed is exaggerated for study rather than a velocity scale.
function pipe(root: T.Group, points: Point[], r: number, color: number) {
  const spline = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const length = spline.getLength();
  const metal = new T.Mesh(
    new T.TubeGeometry(spline, Math.ceil(length * 15), r, 18, false),
    new T.MeshPhongMaterial({ color, shininess: 44 })
  );
  metal.castShadow = metal.receiveShadow = true;
  const n = Math.ceil(length / 0.434);
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xe6ffff }),
    n
  );
  dots.frustumCulled = false;
  root.add(metal, dots);
  const p = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    direction = new T.Vector3();
  p.scale.set(0.055, 0.117, 0.055);
  let fraction = 0;
  return (flow: number, dt: number, cut: boolean) => {
    dots.visible = cut && flow > 0;
    metal.material.color.setHex(flow > 0 || !cut ? color : iron);
    if (!dots.visible) return;
    fraction = (fraction + (dt * flow * 0.021) / length) % 1;
    for (let j = 0; j < n; j++) {
      const u = (fraction + j / n) % 1;
      spline.getPointAt(u, p.position);
      spline.getTangentAt(u, direction);
      p.position.y += r * 0.465;
      p.position.z += r * 0.824;
      p.quaternion.setFromUnitVectors(up, direction);
      p.updateMatrix();
      dots.setMatrixAt(j, p.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
}

function magMeter(k: Kit, root: T.Group) {
  const x = -1.02,
    y = 2.42,
    z = 0.14;
  k.cyl(x, y, z, 0.298, 0.581, bright, 32, 0, 0, q);
  for (const side of [-1, 1]) {
    flange(k, [x + 0.426 * side, y, z], 0, 0.184);
    k.cyl(x + 0.271 * side, y, z, 0.317, 0.069, ocean, 28, 0, 0, q);
  }
  k.cyl(x, y + 0.338, z, 0.078, 0.209, zinc, 16);
  k.box(x, y + 0.643, z, 0.628, 0.45, 0.44, yellow);
  k.box(x, y + 0.643, z + 0.235, 0.534, 0.359, 0.072, ink);
  k.box(x, y + 0.667, z + 0.276, 0.414, 0.183, 0.014, 0x95f4dc);
  for (let i = -1; i <= 1; i++)
    k.box(x + i * 0.14, y + 0.526, z + 0.277, 0.073, 0.039, 0.017, frost);
  k.cyl(x, y, z + 0.298, 0.129, 0.044, iron, 20, q);
  k.cyl(x, y, z + 0.337, 0.084, 0.06, brass, 12, q);
  const indicator = new Kit();
  indicator.box(0, 0, 0, 0.324, 0.065, 0.014, ink);
  const bar = indicator.build(root, true);
  bar.position.set(x, y + 0.667, z + 0.292);
  // Conduit goes to the cable tray, not into the measuring tube.
  k.pipe(
    [
      [x, 3.073, z - 0.193],
      [x, 3.073, -0.24],
      [x, 2.932, -0.36],
      [x, 2.517, -0.416],
      [x, 0.77, -0.416],
      [x, 0.431, -0.48],
      [x - 0.193, 0.363, -0.746],
      [x - 0.193, 0.363, -2.301],
    ],
    0.027,
    ink
  );
  return bar;
}

export function twin() {
  const root = new T.Group(),
    cutaway = new T.Group(),
    cover = new T.Group();
  root.name = "Buffer tank and level control";
  root.add(cutaway, cover);
  const fixed = new Kit(),
    shell = new Kit();
  slab(fixed);
  const { bar, beacon, display } = enclosure(fixed, root);
  const rotor = motorPump(fixed, shell, cutaway, pumpX);
  const meter = magMeter(fixed, root);
  roof(fixed, shell);
  const animateTank = reservoir(root, fixed, shell);
  const inlet = pipe(
    root,
    [
      [-5.16, 1.251, 1.819],
      [-3.31, 1.251, 1.819],
      [-3.025, 1.251, 1.741],
      [pumpX, 1.251, 1.49],
      [pumpX, 1.251, 1.275],
      [pumpX, 1.251, 0.925],
      [pumpX, 1.251, 0.644],
    ],
    0.157,
    blue
  );
  flange(fixed, [-5.093, 1.251, 1.819], 0, 0.17);
  flange(fixed, [-3.67, 1.251, 1.819], 0, 0.159);
  flange(fixed, [pumpX, 1.251, 1.278], 2, 0.149);
  fixed.cyl(-5.16, 1.251, 1.819, 0.148, 0.012, ink, 24, 0, 0, q);
  support(fixed, -4.473, 1.251, 1.819);
  const discharge = pipe(
    root,
    [
      [pumpX + 0.385, 1.489, 0.14],
      [pumpX + 0.5, 1.7, 0.14],
      [pumpX + 0.5, 2.079, 0.14],
      [-2.276, 2.314, 0.14],
      [-2.015, 2.42, 0.14],
      [-1.715, 2.42, 0.14],
      [0.607, 2.42, 0.14],
    ],
    0.157,
    blue
  );
  flange(fixed, [-2.37, 1.904, 0.14], 1, 0.157);
  flange(fixed, [0.396, 2.42, 0.14], 0, 0.171);
  support(fixed, -0.171, 2.42, 0.14);
  // The outlet drains below the measuring span and passes through HV-102.
  const outlet = pipe(
    root,
    [
      [2.005, 1.054, Z],
      [2.005, 0.843, Z],
      [2.005, 0.671, -0.38],
      [2.005, 0.662, 0.18],
      [2.005, 0.662, 1.36],
      [2.12, 0.662, 1.617],
      [2.367, 0.662, 1.72],
      [3.009, 0.662, 1.72],
      [5.16, 0.662, 1.72],
    ],
    0.152,
    sea
  );
  for (const x of [2.643, 3.364, 3.987, 5.088])
    flange(fixed, [x, 0.662, 1.72], 0, 0.155);
  support(fixed, 3.021, 0.662, 1.72);
  support(fixed, 4.58, 0.662, 1.72);
  fixed.cyl(5.16, 0.662, 1.72, 0.142, 0.012, ink, 22, 0, 0, q);
  fixed.cyl(3.68, 0.724, 1.72, 0.242, 0.382, sea, 30);
  fixed.cyl(3.68, 0.958, 1.72, 0.246, 0.111, iron, 28);
  fixed.cyl(3.68, 1.122, 1.72, 0.161, 0.284, sea, 24, 0, 0, 0, 0.095);
  fixed.cyl(3.68, 1.346, 1.72, 0.058, 0.321, brass, 12);
  for (let j = 0; j < 8; j++)
    fixed.cyl(
      3.68 + 0.211 * Math.sin((j * tau) / 8),
      0.968,
      1.72 + 0.211 * Math.cos((j * tau) / 8),
      0.026,
      0.147,
      zinc,
      6
    );
  const handle = new Kit();
  wheel(handle, 0, 0, 0, 0.323, red);
  const valve = handle.build(root, true);
  valve.position.set(3.68, 1.476, 1.72);
  // Signal cable across the bridge to a rigid conduit down the rear wall.
  fixed.pipe(
    [
      [X - 0.502, 4.427, Z - 0.19],
      [X - 0.502, 4.427, Z - 0.309],
      [X - 0.443, 4.279, Z - 0.354],
      [X, 4.181, Z - 0.468],
      [X, 4.181, -2.212],
      [X, 4.119, -2.308],
      [X, 3.944, -2.345],
    ],
    0.03,
    ink
  );
  fixed.rod([X, 0.39, -2.345], [X, 3.944, -2.345], 0.053, iron);
  fixed.rod([X, 0.38, -2.345], [-4.331, 0.38, -2.345], 0.052, iron);
  for (let i = -4; i < 3; i++)
    fixed.box(i, 0.387, -2.345, 0.075, 0.134, 0.152, zinc);
  fixed.build(root);
  shell.build(cover);
  let last: number | undefined;
  const pins: Point[] = [
    [-3.33, 1.82, 0.57],
    [-1.02, 3.12, 0.45],
    [1.524, 4.62, -0.35],
    [2.05, 2.04, 1.07],
    [3.68, 1.54, 1.72],
    [-4.78, 2.68, -1.51],
    [3.27, 3.95, -0.28],
  ];
  function tick(seconds: number, s: TwinState, cut: boolean) {
    const dt = last == null ? 0 : T.MathUtils.clamp(seconds - last, 0, 0.1);
    last = seconds;
    cutaway.visible = cut;
    cover.visible = !cut;
    rotor.rotation.z += dt * s.speed * 0.046;
    display(s.speed);
    bar.scale.x = Math.max(0.001, s.speed / 100);
    meter.scale.x = Math.max(0.001, s.flow / 100);
    meter.position.x = -1.02 - 0.162 * (1 - meter.scale.x);
    valve.rotation.y = (s.demand / 80) * tau * 0.74;
    animateTank(s, seconds, cut);
    inlet(s.flow, dt, cut);
    discharge(s.flow, dt, cut);
    outlet(s.demand, dt, cut);
    const color =
      s.interlock || s.fault === "trip"
        ? red
        : s.fault === "signal"
          ? yellow
          : 0x15da88;
    beacon.material.color.setHex(color);
    beacon.material.emissive.setHex(color);
    beacon.material.emissiveIntensity = 0.46;
  }
  return { root, pins, tick };
}
