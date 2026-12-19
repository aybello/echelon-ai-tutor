import * as T from "three";

export const palette: Record<string, string> = {
  concrete: "#adbaba",
  light: "#f2f4ec",
  steel: "#94acb5",
  dark: "#233d4a",
  teal: "#087c7a",
  blue: "#137ba0",
  green: "#468a61",
  amber: "#e8a531",
  red: "#c1523a",
  water: "#52b1c7",
  clear: "#7ad6d9",
  raw: "#9e9870",
  sludge: "#80543e",
  foam: "#f5ffff",
  glass: "#8ad6df",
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
        12,
        false
      ),
      color,
      0,
      0,
      0
    );
    if (flow) {
      const count = Math.max(1, Math.floor(length / 1.1));
      for (let i = 0; i < count; i++) {
        const marker = group(0, 0, 0, () => {
          cone(0, 0, 0, 0, r * 1.68, r * 2.2, "foam", 12);
          cyl(0, -r, 0, r * 1.13, r * 1.06, "foam", "y", 12);
        });
        ticks.push(t => {
          const u = ((t * 0.54) / length + i / count) % 1;
          marker.position.copy(curve.getPoint(u));
          marker.quaternion.setFromUnitVectors(up, curve.getTangent(Math.max(0.001, Math.min(0.999, u))));
          marker.scale.setScalar(Math.min(1, (u * length) / (1.4 * r), ((1 - u) * length) / (1.4 * r)));
        });
      }
    }
    return mesh;
  }
  function rail(x1: number, z1: number, x2: number, z2: number, y: number, h = 0.26, color = "amber") {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x2, z1 - z2) / 0.55));
    for (let i = 0; i <= n; i++)
      cyl(x1 + ((x2 - x1) * i) / n, y + h / 2, z1 + ((z2 - z1) * i) / n, 0.013, h, color, "y", 8);
    for (const level of [0.48, 1])
      pipe(
        [
          [x1, y + h * level, z1],
          [x2, y + h * level, z2],
        ],
        0.014,
        color
      );
  }
  function ladder(x: number, y: number, z: number, h: number, w = 0.25) {
    for (const s of [-1, 1]) cyl(x + (s * w) / 2, y + h / 2, z, 0.019, h, "amber", "y", 10);
    for (let i = 0.08; i < h; i += 0.115) cyl(x, y + i, z, 0.012, w, "steel", "x", 8);
  }
  function bubbles(x: number, y: number, z: number, w: number, d: number, n = 22, color = "foam") {
    const bubbles = group(x, y, z, () => {
      for (let i = 0; i < n; i++) {
        const a = Math.sin(i * 28.9231 + 2),
          b = Math.cos(i * 11.6458 + 1);
        ball(
          a * 0.48 * w,
          0.02 * Math.sin(i),
          b * d * 0.47,
          0.016 + 0.019 * Math.abs(Math.cos(6.64 * i)),
          color
        );
      }
    });
    ticks.push(t => {
      bubbles.position.y = y + 0.012 + 0.018 * Math.sin(t * 4 + x);
      bubbles.position.z = z + 0.026 * Math.sin(t * 1.8 + z);
    });
  }
  function pump(x: number, y: number, z: number, s = 1) {
    const base = group(x, y, z, () => {
      box(0, 0.04, 0, 1.19, 0.08, 0.55, "dark");
      box(0.2, 0.117, 0, 0.48, 0.09, 0.36, "teal");
      cyl(0.21, 0.334, 0, 0.202, 0.61, "teal", "x");
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7;
        box(0.215, 0.334 + 0.2 * Math.cos(a), 0.2 * Math.sin(a), 0.44, 0.036, 0.018, "#135e60").rotation.x =
          a;
      }
      cyl(0.527, 0.334, 0, 0.212, 0.08, "green", "x");
      cyl(-0.17, 0.334, 0, 0.081, 0.2, "steel", "x");
      box(-0.36, 0.12, 0, 0.2, 0.14, 0.29, "teal");
      cyl(-0.373, 0.334, 0, 0.24, 0.248, "teal", "x");
      cyl(-0.538, 0.334, 0, 0.107, 0.14, "teal", "x");
      cyl(-0.587, 0.334, 0, 0.136, 0.035, "dark", "x");
      cyl(-0.35, 0.552, 0.05, 0.092, 0.19, "teal");
      cyl(-0.35, 0.651, 0.05, 0.128, 0.035, "dark");
      for (const side of [-1, 1])
        for (const end of [-1, 1]) cyl(0.52 * side, 0.092, 0.224 * end, 0.021, 0.026, "steel", "y", 6);
      box(0.2, 0.56, 0, 0.15, 0.09, 0.17, "dark");
    });
    base.scale.setScalar(s);
  }
  function valve(x: number, y: number, z: number, s = 1) {
    const unit = group(x, y, z, () => {
      cyl(0, 0, 0, 0.098, 0.22, "dark", "x", 16);
      for (const d of [-1, 1]) cyl(d * 0.108, 0, 0, 0.122, 0.04, "steel", "x", 16);
      cyl(0, 0.12, 0, 0.029, 0.19, "steel");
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
    box(x, y + h - 0.121, z, w - 0.15, 0.022, d - 0.15, liquid);
    box(x, y + 0.094, z, w - 0.15, 0.011, d - 0.15, liquid);
    for (let i = 0; i <= 3; i++)
      box(x + (i / 3 - 0.5) * (w - 0.1), y + h / 2, z + d / 2, 0.034, h, 0.046, "steel");
  }
  return { root, ticks, box, cyl, ball, cone, pipe, group, rotor, rail, ladder, pump, valve, tank, bubbles };
}
export type Kit = ReturnType<typeof createKit>;
