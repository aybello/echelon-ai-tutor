import * as T from "three";

export const palette: Record<string, string> = {
  concrete: "#b1b1aa",
  light: "#d8dad5",
  steel: "#b4babc",
  dark: "#394347",
  teal: "#336966",
  blue: "#265568",
  green: "#35674d",
  amber: "#cb8e2f",
  red: "#a23f2d",
  water: "#54808a",
  clear: "#80a8ac",
  raw: "#877e62",
  sludge: "#694d39",
  foam: "#cfdbd9",
  glass: "#9baeb1",
  galvanized: "#747d80",
  stainless: "#c4c6c7",
  cast: "#505c59",
  grout: "#85867f",
  gasket: "#23272a",
  brass: "#b09058",
};
type Axis = "x" | "y" | "z";
export type Point = [number, number, number];
type Tick = (seconds: number) => void;
const up = new T.Vector3(0, 1, 0);

/** Curved elbow with short straight sections at both ends, also used by flow markers. */
function pipePath(points: Point[], radius: number) {
  const path = new T.CurvePath<T.Vector3>();
  const route = points.map(p => new T.Vector3(...p));
  let last = route[0];
  for (let i = 1; i < route.length - 1; i++) {
    const a = route[i - 1],
      b = route[i],
      c = route[i + 1];
    const reach = Math.min(1.65 * radius, a.distanceTo(b) * 0.45, b.distanceTo(c) * 0.45);
    const start = a.clone().sub(b).setLength(reach).add(b);
    const end = c.clone().sub(b).setLength(reach).add(b);
    if (last.distanceTo(start) > 0.0001) path.add(new T.LineCurve3(last, start));
    if (reach > 0.0001) path.add(new T.QuadraticBezierCurve3(start, b, end));
    last = end;
  }
  const end = route[route.length - 1];
  if (last.distanceTo(end) > 0.0001) path.add(new T.LineCurve3(last, end));
  return path;
}

/** The same geometry is used for the live model and the pre-rendered stills. */
export function createKit() {
  const root = new T.Group();
  const ticks: Tick[] = [];
  let parent = root;
  const materials = new Map<string, T.MeshStandardMaterial>();
  const geometries = new Map<string, T.BufferGeometry>();
  function material(name: string) {
    if (!materials.has(name)) {
      const glass = name === "glass";
      materials.set(
        name,
        new T.MeshStandardMaterial({
          color: palette[name] ?? name,
          roughness: 0.56,
          metalness: 0.1,
          transparent: glass,
          opacity: glass ? 0.32 : 1,
          depthWrite: !glass,
        })
      );
      materials.get(name)!.name = name;
    }
    return materials.get(name)!;
  }
  function make(geometry: T.BufferGeometry, color: string, x: number, y: number, z: number) {
    const mesh = new T.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function cache(key: string, create: () => T.BufferGeometry) {
    if (!geometries.has(key)) geometries.set(key, create());
    return geometries.get(key)!;
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const m = make(
      cache("box", () => new T.BoxGeometry()),
      color,
      x,
      y,
      z
    );
    m.scale.set(w, h, d);
    return m;
  }
  function cyl(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: string,
    axis: Axis = "y",
    segments = 32
  ) {
    const m = make(
      cache("cyl" + segments, () => new T.CylinderGeometry(1, 1, 1, segments)),
      color,
      x,
      y,
      z
    );
    m.scale.set(r, h, r);
    if (axis === "x") m.rotation.z = -Math.PI / 2;
    if (axis === "z") m.rotation.x = Math.PI / 2;
    return m;
  }
  function cone(
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    h: number,
    color: string,
    segments = 32
  ) {
    return make(new T.CylinderGeometry(top, bottom, h, segments), color, x, y, z);
  }
  function ball(x: number, y: number, z: number, r: number, color: string) {
    const m = make(
      cache("ball", () => new T.SphereGeometry(1, 12, 8)),
      color,
      x,
      y,
      z
    );
    m.scale.setScalar(r);
    return m;
  }
  function group(x: number, y: number, z: number, draw: () => void) {
    const target = new T.Group();
    const previous = parent;
    target.position.set(x, y, z);
    previous.add(target);
    parent = target;
    draw();
    parent = previous;
    return target;
  }
  function rotor(x: number, y: number, z: number, axis: Axis, speed: number, draw: () => void) {
    const part = group(x, y, z, draw);
    ticks.push(t => {
      part.rotation[axis] = speed * t;
    });
    return part;
  }
  function pipe(points: Point[], r: number, color: string, flow = false) {
    const curve = pipePath(points, r);
    if (!curve.curves.length) return;
    const length = curve.getLength();
    const mesh = make(
      new T.TubeGeometry(
        curve,
        points.length === 2 ? 1 : Math.max(points.length * 5, Math.ceil(length / Math.max(r, 0.08))),
        r,
        r > 0.045 ? 24 : 10,
        false
      ),
      color,
      0,
      0,
      0
    );
    if (flow) {
      // Clamp pairs sit on straight runs, clear of elbows and instruments.
      for (let i = 1; i < points.length && r > 0.04; i++) {
        const start = new T.Vector3(...points[i - 1]);
        const delta = new T.Vector3(...points[i]).sub(start);
        if (delta.length() < Math.max(0.84, r * 11)) continue;
        const at = start.addScaledVector(delta, 0.32);
        const clamp = group(at.x, at.y, at.z, () => {
          cyl(0, 0, 0, r * 1.38, r * 0.6, "galvanized", "y", 18);
          cyl(0, 0, 0, r * 1.39, r * 0.08, "gasket", "y", 18);
          for (let j = 0; j < 6; j++) {
            const arc = (j * Math.PI) / 3;
            cyl(
              Math.cos(arc) * 1.18 * r,
              0,
              Math.sin(arc) * 1.18 * r,
              r * 0.12,
              r * 0.8,
              "stainless",
              "y",
              6
            );
          }
        });
        clamp.quaternion.setFromUnitVectors(up, delta.normalize());
      }
      // A narrow travelling band reads as a flow indication without covering the joints.
      const count = Math.max(1, Math.floor(length / 1.8));
      for (let i = 0; i < count; i++) {
        const marker = group(0, 0, 0, () => {
          cyl(0, 0, 0, r * 1.033, r * 0.76, "foam", "y", 20);
          cyl(0, -r * 0.88, 0, r * 1.025, r * 0.18, "foam", "y", 20);
        });
        ticks.push(t => {
          const u = ((t * 0.37) / length + i / count) % 1;
          marker.position.copy(curve.getPoint(u));
          marker.quaternion.setFromUnitVectors(up, curve.getTangent(Math.max(0.001, Math.min(0.999, u))));
          marker.scale.y = Math.max(0.001, Math.min(1, (u * length) / r, ((1 - u) * length) / r));
        });
      }
    }
    return mesh;
  }
  function rail(x1: number, z1: number, x2: number, z2: number, y: number, h = 0.26, color = "amber") {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x2, z1 - z2) / 0.55));
    for (let i = 0; i <= n; i++) {
      const x = x1 + ((x2 - x1) * i) / n,
        z = z1 + ((z2 - z1) * i) / n;
      cyl(x, y + h / 2, z, 0.0105, h, color, "y", 8);
      box(x, y + 0.01, z, 0.048, 0.02, 0.048, "galvanized");
    }
    const toe = box(
      (x1 + x2) / 2,
      y + 0.026,
      (z1 + z2) / 2,
      Math.hypot(x2 - x1, z2 - z1),
      0.05,
      0.012,
      "galvanized"
    );
    toe.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    for (const level of [0.48, 1])
      pipe(
        [
          [x1, y + h * level, z1],
          [x2, y + h * level, z2],
        ],
        level === 1 ? 0.012 : 0.008,
        color
      );
  }
  function ladder(x: number, y: number, z: number, h: number, w = 0.25) {
    for (const s of [-1, 1]) cyl(x + (s * w) / 2, y + h / 2, z, 0.014, h, "galvanized", "y", 10);
    for (let i = 0.08; i < h; i += 0.115) cyl(x, y + i, z, 0.012, w, "steel", "x", 8);
  }
  function bubbles(x: number, y: number, z: number, w: number, d: number, n = 22, color = "foam") {
    // Separate rising plumes break the surface at different phases.
    for (let j = 0; j < 4; j++) {
      const plume = group(x, y, z, () => {
        for (let i = j; i < n * 2; i += 4) {
          const a = Math.sin(i * 28.9231 + 2),
            b = Math.cos(i * 11.6458 + 1);
          const r = 0.008 + 0.014 * Math.abs(Math.cos(6.64 * i));
          ball(a * 0.48 * w, 0.008 * Math.sin(i), b * d * 0.47, r, color).scale.y = r * 0.64;
        }
      });
      ticks.push(t => {
        const phase = t * (3.1 + j * 0.48) + j * 1.81 + x * 3;
        plume.position.y = y + 0.004 + 0.012 * Math.sin(phase);
        plume.position.z = z + 0.011 * Math.cos(phase * 0.46 + z);
        plume.position.x = x + 0.009 * Math.sin(phase * 0.71 + x);
      });
    }
  }
  function pump(x: number, y: number, z: number, s = 1) {
    const base = group(x, y, z, () => {
      // End-suction pump on grouted channels, guarded coupling and finned TEFC motor.
      box(0, 0.025, 0, 1.23, 0.05, 0.6, "grout");
      for (const side of [-1, 1]) {
        box(0, 0.071, 0.21 * side, 1.19, 0.05, 0.085, "dark");
        box(0.225, 0.12, side * 0.141, 0.42, 0.052, 0.12, "green");
        for (const end of [-1, 1]) {
          cyl(0.53 * end, 0.104, 0.21 * side, 0.023, 0.03, "stainless", "y", 6);
          cyl(0.22 * end + 0.225, 0.151, 0.174 * side, 0.02, 0.027, "galvanized", "y", 6);
        }
      }
      cyl(0.216, 0.334, 0, 0.185, 0.515, "green", "x");
      for (let i = 0; i < 22; i++) {
        const a = (i * Math.PI) / 11;
        box(0.217, 0.334 + 0.19 * Math.cos(a), 0.19 * Math.sin(a), 0.425, 0.04, 0.013, "green").rotation.x =
          a;
      }
      for (const end of [-0.034, 0.47]) cyl(end, 0.334, 0, 0.211, 0.035, "green", "x");
      cyl(0.526, 0.334, 0, 0.201, 0.091, "cast", "x");
      for (let i = -4; i <= 4; i++)
        box(0.574, 0.334 + i * 0.035, 0, 0.011, 0.013, 0.35 * Math.sqrt(1 - (i * i) / 25), "galvanized");
      cyl(-0.16, 0.334, 0, 0.095, 0.21, "amber", "x");
      box(-0.36, 0.137, 0, 0.215, 0.091, 0.312, "teal");
      cyl(-0.373, 0.334, 0, 0.221, 0.248, "teal", "x");
      for (const x of [-0.477, -0.275]) {
        cyl(x, 0.334, 0, 0.248, 0.045, "teal", "x");
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5;
          cyl(x, 0.334 + 0.219 * Math.cos(a), 0.219 * Math.sin(a), 0.017, 0.067, "stainless", "x", 6);
        }
      }
      cyl(-0.538, 0.334, 0, 0.107, 0.14, "teal", "x");
      cyl(-0.587, 0.334, 0, 0.136, 0.035, "galvanized", "x");
      cyl(-0.607, 0.334, 0, 0.084, 0.006, "gasket", "x");
      cyl(-0.35, 0.552, 0.05, 0.092, 0.19, "teal");
      cyl(-0.35, 0.651, 0.05, 0.128, 0.035, "galvanized");
      cyl(-0.35, 0.67, 0.05, 0.073, 0.004, "gasket");
      box(0.215, 0.558, 0, 0.18, 0.09, 0.168, "green");
      box(0.215, 0.607, 0, 0.196, 0.016, 0.18, "cast");
      cyl(0.336, 0.562, 0, 0.027, 0.065, "brass", "x", 6);
      box(0.215, 0.362, 0.211, 0.158, 0.079, 0.012, "galvanized");
      for (const y of [0.346, 0.373]) box(0.215, y, 0.219, 0.119, 0.008, 0.003, "steel");
    });
    base.scale.setScalar(s);
  }
  function valve(x: number, y: number, z: number, s = 1) {
    const unit = group(x, y, z, () => {
      cyl(0, 0, 0, 0.098, 0.22, "dark", "x", 16);
      for (const d of [-1, 1]) cyl(d * 0.108, 0, 0, 0.122, 0.04, "steel", "x", 16);
      cyl(0, 0.074, 0, 0.078, 0.086, "cast");
      cyl(0, 0.133, 0, 0.049, 0.046, "brass", "y", 6);
      cyl(0, 0.12, 0, 0.018, 0.19, "stainless");
      make(
        cache("wheel", () => new T.TorusGeometry(0.104, 0.013, 6, 18)),
        "red",
        0,
        0.22,
        0
      ).rotation.x = Math.PI / 2;
      for (const a of [0, Math.PI / 2]) box(0, 0.22, 0, 0.21, 0.018, 0.018, "red").rotation.y = a;
    });
    unit.scale.setScalar(s);
  }
  function tank(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    liquid = "water",
    wall = "concrete"
  ) {
    const side = 0.085;
    box(x, y + 0.045, z, w, 0.09, d, wall);
    for (const s of [-1, 1]) {
      box(x + (s * (w - side)) / 2, y + h / 2, z, side, h, d, wall);
      box(x, y + h - 0.03, z + (s * (d - side)) / 2, w, 0.06, side, wall);
      box(x, y + h / 2, z + (s * (d - side)) / 2, w - side * 2, h - 0.065, side, s === 1 ? "glass" : wall);
    }
    for (const end of [-1, 1]) {
      const lip = z + (end * (d - side)) / 2;
      box(x, y + h + 0.006, lip, w + 0.018, 0.012, side + 0.012, "galvanized");
      for (let i = 0; i < 4; i++)
        cyl(x + (i / 3 - 0.5) * (w - 0.1), y + h + 0.017, lip, 0.016, 0.014, "stainless", "y", 6);
    }
    box(x, y + h - 0.121, z, w - 0.15, 0.022, d - 0.15, liquid);
    box(x, y + 0.094, z, w - 0.15, 0.011, d - 0.15, liquid);
    for (let i = 0; i <= 3; i++)
      box(x + (i / 3 - 0.5) * (w - 0.1), y + h / 2, z + d / 2, 0.034, h, 0.046, "steel");
  }
  return { root, ticks, box, cyl, ball, cone, pipe, group, rotor, rail, ladder, pump, valve, tank, bubbles };
}
export type Kit = ReturnType<typeof createKit>;
