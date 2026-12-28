// Coordinates in these didactic sections are local to each assembly.
// Tracer motion indicates direction. Particle spacing is qualitative.
import * as T from "three";
import { Kit } from "../processLab/kit";
import type { Section } from "../processLab/section";
export type Point = [number, number, number];
export type State = string | undefined;
export const q = Math.PI / 2,
  tau = 2 * Math.PI;
export const ink = 0x15334b,
  iron = 0x486275,
  zinc = 0x99b2bd,
  frost = 0xeff5f4,
  blue = 0x145daf,
  ocean = 0x0b447c,
  cyan = 0x1aafdb,
  brass = 0xdf952f,
  yellow = 0xffba16,
  red = 0xdf4829,
  sea = 0x138578,
  gravel = 0xc8d3d4;
export function leak(f: State) {
  return f === "break" || f === "west" || f === "east";
}
export function rapid(f: State) {
  return f === "demand" || leak(f);
}

export class SupplyModel {
  root = new T.Group();
  cut = new T.Group();
  fixed = new Kit();
  inside = new Kit();
  outside = new Kit();
  motion: Section["tick"][] = [];
  finish(pins: Section["pins"]): Section {
    this.fixed.build(this.root);
    this.inside.build(this.cut);
    const shell = this.outside.build(this.root);
    this.root.add(this.cut);
    const updates = this.motion;
    const cutGroup = this.cut;
    const tick: Section["tick"] = (s, l, c, f) => {
      shell.visible = !c;
      cutGroup.visible = c;
      for (const play of updates) play(s, l, c, f);
    };
    tick(0, 0.65, true);
    return { root: this.root, pins, tick };
  }
  trace(
    points: Point[],
    count: number,
    size: number,
    rate: (f: State) => number = f => (rapid(f) ? 1.7 : 1),
    color = 0xd4fffc
  ) {
    const track = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const dots = new T.InstancedMesh(
      new T.SphereGeometry(size, 10, 6),
      new T.MeshBasicMaterial({ color }),
      count
    );
    dots.frustumCulled = false;
    this.cut.add(dots);
    const up = new T.Vector3(0, 1, 0),
      aim = new T.Vector3(),
      obj = new T.Object3D(),
      len = track.getLength();
    obj.scale.set(0.86, 1.9, 0.86);
    this.motion.push((t, _, open, f) => {
      if (!open) return;
      const velocity = rate(f);
      dots.visible = velocity !== 0;
      if (!dots.visible) return;
      for (let i = 0; i < count; i++) {
        const u = ((((t * velocity) / len + i / count) % 1) + 1) % 1;
        track.getPointAt(u, obj.position);
        obj.quaternion.setFromUnitVectors(up, track.getTangentAt(u, aim));
        obj.updateMatrix();
        dots.setMatrixAt(i, obj.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
    });
    return dots;
  }
  // Leave rear half of the casing, complete with annular cut surfaces.
  shell(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    colour: number,
    rotation = 0,
    wall = r * 0.12
  ) {
    this.outside.cyl(x, y, z, r, h, colour, 48, 0, 0, rotation);
    const shape = [
      [r - wall, -h / 2],
      [r, -h / 2],
      [r, h / 2],
      [r - wall, h / 2],
      [r - wall, -h / 2],
    ];
    const half = new T.LatheGeometry(
      shape.map(p => new T.Vector2(...p)),
      24,
      q,
      Math.PI
    );
    this.inside.add(half.rotateZ(rotation).translate(x, y, z), colour);
    for (const side of [-1, 1]) {
      const f = side * (r - wall * 0.5);
      this.inside.box(
        x + f * Math.cos(rotation),
        y + f * Math.sin(rotation),
        z,
        wall,
        h,
        0.012,
        colour,
        0,
        0,
        rotation
      );
    }
  }
  bore(a: number, b: number, y: number, z: number, r: number, colour = blue) {
    this.shell((a + b) / 2, y, z, r, b - a, colour, q);
    this.inside.box((a + b) / 2, y, z, b - a, r * 1.73, 0.01, cyan);
  }
  flange(x: number, y: number, z: number, r: number, colour = ocean) {
    const w = r * 0.26;
    for (const side of [-1, 1]) {
      this.shell(x + side * w * 0.56, y, z, r * 1.34, w, colour, q, r * 0.36);
    }
    this.shell(x, y, z, r * 1.28, w * 0.18, zinc, q, r * 0.29);
    for (let j = 0; j < 10; j++) {
      const a = ((j + 0.5) * tau) / 10;
      const k = j >= 5 ? this.outside : this.fixed;
      const Y = y + r * 1.16 * Math.cos(a),
        Z = z - r * 1.16 * Math.sin(a);
      k.cyl(x, Y, Z, r * 0.059, w * 3, zinc, 8, 0, 0, q);
      k.cyl(x + w * 1.2, Y, Z, r * 0.106, w * 0.48, frost, 6, 0, 0, q);
    }
  }
  dial(
    x: number,
    y: number,
    z: number,
    r: number,
    angle: (f: State, fill: number, seconds: number) => number | null
  ) {
    const k = this.fixed;
    k.cyl(x, y, z, r, 0.16, ink, 36, q);
    k.cyl(x, y, z + 0.086, r * 0.89, 0.025, frost, 36, q);
    k.ring(x, y, z + 0.08, r * 0.94, 0.024, zinc);
    for (let i = -10; i <= 10; i++) {
      const a = i * 0.223;
      k.box(
        x + r * 0.73 * Math.sin(a),
        y + r * 0.73 * Math.cos(a),
        z + 0.103,
        0.019,
        r * (i % 2 ? 0.11 : 0.2),
        0.012,
        i > 7 ? red : ink,
        0,
        0,
        -a
      );
    }
    const needle = new Kit();
    needle.box(0, r * 0.245, 0, 0.034, r * 0.73, 0.02, red);
    needle.cyl(0, 0, 0.01, r * 0.108, 0.05, iron, 12, q);
    const hand = needle.build(this.root, true);
    hand.name = "Dial needle";
    hand.position.set(x, y, z + 0.125);
    this.motion.push((s, l, _, f) => {
      const reading = angle(f, l, s);
      // A stopped register holds its position, including the last fraction of a turn.
      if (reading !== null) hand.rotation.z = -reading + Math.sin(s * 3) * 0.014;
    });
  }
}

// Skid and concrete foundation with drainage grooves.
export function plinth(k: Kit, d = 4.5) {
  k.box(0, 0.09, 0, 10, 0.18, d, iron);
  k.box(0, 0.21, 0, 9.92, 0.08, d - 0.07, gravel);
  for (let i = -3; i <= 3; i++)
    k.box(i * 1.36, 0.251, 0, 0.016, 0.006, d - 0.12, zinc);
  k.box(0, 0.25, d / 2 - 0.59, 8.32, 0.02, 0.18, ink);
  for (let i = -48; i <= 48; i++)
    k.box(i * 0.084, 0.268, d / 2 - 0.59, 0.028, 0.025, 0.182, zinc);
}
export function stand(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  floor = 0.25
) {
  const h = y - r - floor;
  k.box(x, floor + 0.07, z, 0.78, 0.14, 1.13, gravel);
  k.box(x, floor + h / 2, z, 0.33, h, 0.51, iron);
  k.box(x, y - r, z, 0.46, 0.096, 2 * r + 0.28, ink);
  for (const s of [-1, 1]) {
    k.cyl(x, floor + 0.161, z + s * 0.4, 0.061, 0.064, iron, 6);
    k.cyl(x, y - r * 0.39, z + s * (r + 0.025), 0.028, r * 1.66, zinc, 8);
  }
  k.ring(x, y, z, r + 0.023, 0.028, zinc, 0, q);
}
export function wheel(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  colour = red
) {
  k.ring(x, y, z, r, 0.092 * r, colour, q);
  k.cyl(x, y, z, 0.215 * r, 0.18 * r, ink, 8);
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5;
    k.rod(
      [x, y, z],
      [x + r * Math.sin(a), y, z + r * Math.cos(a)],
      0.055 * r,
      colour,
      8
    );
  }
}
export function gate(
  m: SupplyModel,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  shut: (f: State) => boolean = () => false
) {
  const k = m.fixed;
  for (const s of [-1, 1]) m.flange(x + s * r * 1.36, y, z, r);
  m.shell(x, y + r * 0.53, z, r * 1.29, r * 3.36, blue);
  k.cyl(x, y + r * 2.25, z, r * 1.48, 0.14, ink);
  k.cyl(x, y + r * 2.37, z, r * 1.48, 0.083, zinc);
  for (let i = 0; i < 8; i++)
    k.cyl(
      x + r * 1.28 * Math.cos((i * tau) / 8),
      y + r * 2.45,
      z + r * 1.28 * Math.sin((i * tau) / 8),
      r * 0.085,
      0.08,
      iron,
      6
    );
  k.cyl(x, y + r * 2.73, z, r * 0.68, r * 0.67, blue, 24, 0, 0, 0, r * 0.34);
  k.cyl(x, (h + y + r * 2.85) / 2, z, 0.055, h - y - r * 2.85, brass);
  const blade = new Kit();
  blade.box(0, 0, 0, r * 0.27, r * 1.92, 0.095, brass);
  blade.cyl(0, r * 0.94, 0, r * 0.114, r * 1.79, zinc);
  const disc = blade.build(m.cut, true);
  const flag = new Kit();
  wheel(flag, 0, 0, 0, r * 1.27, yellow);
  flag.box(0, 0.052, 0, r * 1.67, 0.039, r * 0.34, frost);
  const indicator = flag.build(m.root, true);
  indicator.position.set(x, h, z);
  m.motion.push((_, level, cut, f) => {
    const closed = shut(f);
    disc.position.set(x, y + (closed ? 0 : r * 1.06), z + 0.116);
    disc.scale.y = closed ? 1 : 0.64;
    indicator.rotation.y = closed ? q : 0;
    indicator.material.color.setHex(closed ? 0xff4f31 : 0xffffff);
  });
}
export function cabinet(k: Kit, x: number, z: number, y = 0.25) {
  k.box(x, y + 0.09, z, 1.42, 0.18, 0.64, iron);
  k.box(x, y + 1.28, z, 1.33, 2.24, 0.57, gravel);
  k.box(x, y + 1.3, z + 0.297, 1.19, 2.065, 0.058, frost);
  k.box(x, y + 1.89, z + 0.35, 0.91, 0.58, 0.066, ink);
  k.box(x, y + 1.89, z + 0.39, 0.82, 0.49, 0.02, ocean);
  for (let i = 0; i < 7; i++) {
    const h = 0.241 + 0.12 * Math.sin(i * 0.76);
    k.box(
      x + (i - 3) * 0.099,
      y + 1.695 + h * 0.5,
      z + 0.405,
      0.054,
      h,
      0.012,
      cyan
    );
  }
  for (let i = 0; i < 3; i++) {
    k.cyl(x + (i - 1) * 0.31, y + 1.31, z + 0.371, 0.086, 0.114, ink, 16, q);
    k.cyl(
      x + (i - 1) * 0.31,
      y + 1.31,
      z + 0.433,
      0.064,
      0.044,
      [sea, yellow, red][i],
      16,
      q
    );
  }
  for (let i = 0; i < 5; i++)
    k.box(x, y + 0.497 + i * 0.084, z + 0.334, 0.787, 0.036, 0.045, zinc);
  k.cyl(x + 0.425, y + 2.502, z, 0.105, 0.185, yellow);
}
