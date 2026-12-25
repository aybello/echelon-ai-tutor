// Teaching sections use an exaggerated fall and flow tracers. Particle
// spacing is qualitative, not a measured velocity or hydraulic simulation.
import * as T from "three";
import { Kit } from "../processLab/kit";
import type { Section } from "../processLab/section";

export type P = [number, number, number];
export const Q = Math.PI / 2;
export const navy = 0x193752,
  steel = 0x506a7c,
  zinc = 0x9fb7c4,
  silver = 0xd2e0e4,
  concrete = 0xbac6c9,
  cap = 0xe7edeb,
  yellow = 0xffb51b,
  brass = 0xcb8428,
  blue = 0x196c9a,
  water = 0x168f9f,
  bright = 0x65d5d8,
  clay = 0xc57042,
  joint = 0x87462c,
  red = 0xd85036;
export const wet = (fault?: string) => fault === "storm" || fault === "assist";

type Animated = (fault?: string) => boolean;
export class SewerModel {
  root = new T.Group();
  cut = new T.Group();
  base = new Kit();
  shell = new Kit();
  detail = new Kit();
  animations: Section["tick"][] = [];

  // The rear wall of an installed pipe stays intact behind each free surface.
  // Both inner and outer radii are material, so the crown and invert read even
  // nearly edge-on. Middle of section plane is at z.
  barrel(
    a: number,
    b: number,
    y: number,
    endY: number,
    z: number,
    r: number,
    colour = clay,
    spacing = 1.31,
    wall = r * 0.14
  ) {
    const length = Math.hypot(b - a, endY - y),
      rot = Math.atan2(endY - y, b - a) - Q;
    half(
      this.detail,
      [(a + b) / 2, (y + endY) / 2, z],
      r,
      length,
      wall,
      colour,
      rot
    );
    for (let x = a + 0.12; x < b - 0.035; x += spacing) {
      const h = y + ((endY - y) * (x - a)) / (b - a);
      half(
        this.detail,
        [x, h, z],
        r * 1.105,
        Math.min(r * 0.32, 0.16),
        r * 0.125,
        colour === clay ? joint : steel,
        rot
      );
      half(
        this.detail,
        [x, h, z],
        r * 1.11,
        0.024,
        r * 0.106,
        colour === clay ? 0xe5a368 : zinc,
        rot
      );
    }
  }

  // Half of a wetted circular segment sliced down the pipe axis.
  flow(
    a: number,
    b: number,
    y: number,
    endY: number,
    z: number,
    r: number,
    depth: number,
    show: Animated = () => true,
    n = 7,
    speed = 0.96
  ) {
    const k = new Kit(),
      shape = new T.Shape(),
      h = r * (2 * depth - 1);
    shape.moveTo(0, h);
    shape.lineTo(0, -r);
    shape.absarc(0, 0, r, -Q, Math.asin(h / r), false);
    shape.lineTo(0, h);
    const seg = new T.ExtrudeGeometry(shape, {
      depth: Math.hypot(b - a, endY - y),
      bevelEnabled: false,
      curveSegments: 16,
    });
    k.add(
      seg
        .rotateY(Q)
        .rotateZ(Math.atan2(endY - y, b - a))
        .translate(a, y, z),
      water
    );
    const face = k.build(this.cut, true);
    this.animations.push((_t, _l, _c, f) => (face.visible = show(f)));
    const d = h - 0.035;
    this.tracers(
      [
        [a, y + d, z + 0.017],
        [b, endY + d, z + 0.017],
      ],
      n,
      show,
      speed,
      0.043
    );
  }

  tracers(
    points: P[],
    count: number,
    show: Animated = () => true,
    speed = 0.8,
    r = 0.04,
    tint = 0xdafbf4,
    sharedHeader = false
  ) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const dots = new T.InstancedMesh(
      new T.SphereGeometry(r, 8, 6),
      new T.MeshBasicMaterial({ color: tint }),
      count
    );
    dots.frustumCulled = false;
    this.cut.add(dots);
    const obj = new T.Object3D(),
      up = new T.Vector3(0, 1, 0),
      tangent = new T.Vector3(),
      length = path.getLength();
    obj.scale.set(0.78, 1.9, 0.78);
    this.animations.push((t, _level, cut, fault) => {
      if (!cut) return;
      dots.visible = show(fault);
      if (!dots.visible) return;
      const rate =
        sharedHeader && fault === "assist" ? speed * (56 / 30) : speed;
      for (let i = 0; i < count; i++) {
        const u = ((t * rate) / length + i / count) % 1;
        path.getPointAt(u, obj.position);
        obj.quaternion.setFromUnitVectors(up, path.getTangentAt(u, tangent));
        obj.updateMatrix();
        dots.setMatrixAt(i, obj.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
    });
  }

  pool(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    height: (level: number, fault?: string) => number
  ) {
    const body = new Kit(),
      lip = new Kit();
    body.box(0, 0.5, 0, w, 1, d, water);
    lip.box(0, 0, 0, w, 0.024, d, bright);
    for (let i = 1; i < 25; i++) {
      const offset = ((i * 0.618) % 1) - 0.5;
      lip.box(
        offset * w * 0.84,
        0.016,
        (((i * 0.29) % 1) - 0.5) * d * 0.89,
        0.04 + 0.03 * (i % 4),
        0.008,
        0.022,
        cap
      );
    }
    const liquid = body.build(this.cut, true),
      crest = lip.build(this.cut, true);
    Object.assign(liquid.material, {
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    Object.assign(crest.material, {
      transparent: true,
      opacity: 0.69,
      depthWrite: false,
    });
    crest.renderOrder = 1;
    liquid.position.set(x, y, z);
    this.animations.push((t, l, _c, f) => {
      const h = height(l, f);
      liquid.visible = crest.visible = h > 0;
      liquid.scale.y = Math.max(0.001, h);
      crest.position.set(x, y + h + 0.009 * Math.sin(3.1 * t), z);
    });
  }

  slab(width = 10.36, depth = 5) {
    this.base.box(0, 0.078, 0, width, 0.156, depth, steel);
    this.base.box(0, 0.175, 0, width - 0.05, 0.052, depth - 0.05, zinc);
  }
  finish(pins: [P, P, P, P]): Section {
    this.base.build(this.root);
    const exterior = this.shell.build(this.root);
    this.detail.build(this.cut);
    this.root.add(this.cut);
    const tick: Section["tick"] = (t, level, cut, fault) => {
      exterior.visible = !cut;
      this.cut.visible = cut;
      this.animations.forEach(fn => fn(t, level, cut, fault));
    };
    tick(0, 0.4, true);
    return { tick, pins, root: this.root };
  }
}

export function half(
  k: Kit,
  [x, y, z]: P,
  r: number,
  h: number,
  w: number,
  tint: number,
  theta = 0
) {
  const profile = [
    [r - w, -h / 2],
    [r, -h / 2],
    [r, h / 2],
    [r - w, h / 2],
    [r - w, -h / 2],
  ].map(([a, b]) => new T.Vector2(a, b));
  const g = new T.LatheGeometry(profile, 40, Q, Math.PI);
  k.add(g.rotateZ(theta).translate(x, y, z), tint);
  for (const s of [-1, 1]) {
    const d = (r - w * 0.5) * s;
    k.box(
      x + d * Math.cos(theta),
      y + d * Math.sin(theta),
      z,
      w,
      h,
      0.018,
      tint,
      0,
      0,
      theta
    );
  }
}

export function rail(k: Kit, x: number, end: number, y: number, z: number) {
  const n = Math.ceil((end - x) / 1.14);
  for (let i = 0; i <= n; i++) {
    const u = x + ((end - x) * i) / n;
    k.box(u, y + 0.025, z, 0.156, 0.05, 0.15, steel);
    k.cyl(u, y + 0.34, z, 0.029, 0.68, yellow, 10);
  }
  for (const v of [0.34, 0.68])
    k.rod([x - 0.027, y + v, z], [end + 0.027, y + v, z], 0.032, yellow, 10);
}

export function cover(k: Kit, x: number, y: number, z: number, r: number) {
  k.cyl(x, y - 0.055, z, r, 0.13, navy, 44);
  k.cyl(x, y + 0.02, z, r * 0.87, 0.041, steel, 44);
  k.ring(x, y + 0.04, z, r * 0.8, 0.018, navy, Q);
  for (let i = -5; i <= 5; i++) {
    const h = i * 0.124;
    k.box(
      x,
      y + 0.046,
      z + h * r,
      r * 2 * Math.sqrt(0.478 - h * h),
      0.013,
      0.055 * r,
      zinc
    );
  }
  for (const s of [-1, 1])
    k.box(x + s * r * 0.514, y + 0.055, z, 0.12 * r, 0.013, 0.19 * r, navy);
}

export function pine(k: Kit, x: number, y: number, z: number, h: number) {
  k.cyl(x, y + h * 0.22, z, 0.047 * h, 0.44 * h, 0x875d45, 8);
  for (let j = 0; j < 3; j++)
    k.cyl(
      x,
      y + h * (0.4 + j * 0.19),
      z,
      (0.296 - j * 0.053) * h,
      h * 0.473,
      [0x216858, 0x258262, 0x539a5d][j],
      10,
      0,
      0,
      0,
      0.018
    );
}

export function panel(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number
) {
  k.box(x, y, z, w, h, 0.076, navy);
  k.box(x, y, z + 0.044, w * 0.82, h * 0.78, 0.03, 0x5ab6cd);
  k.box(x, y, z + 0.069, w * 0.063, h * 0.8, 0.024, cap);
  k.box(x, y, z + 0.069, w * 0.85, h * 0.06, 0.024, cap);
  k.box(x, y - h * 0.5, z + 0.035, w + 0.06, h * 0.06, 0.15, silver);
}
