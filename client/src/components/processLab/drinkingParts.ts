import * as T from "three";
import { Kit } from "./kit";
import type { Section } from "./section";

export type Point = [number, number, number];
export const iron = 0x496378,
  navy = 0x133657,
  sky = 0x167dbf,
  white = 0xedf3f4,
  silver = 0xadc4d0,
  yellow = 0xffb412,
  teal = 0x12b9c1,
  slab = 0xc4d3d9,
  pi = Math.PI,
  half = pi / 2,
  tau = pi * 2;

// All rectangular drinking-water units share the same maintenance access,
// water depth and inlet direction, left to right as viewed in section.
export class Vessel {
  readonly root = new T.Group();
  readonly fixed = new Kit();
  readonly shell = new Kit();
  readonly moving: Section["tick"][] = [];
  readonly pins: Section["pins"] = [];

  readonly inner = new T.Group();
  readonly outer = new T.Group();
  private elapsed = 0;
  private previous = 0;

  constructor() {
    this.root.add(this.inner, this.outer);
  }
  pin(pos: Point) {
    this.pins.push(pos);
  }
  finish(): Section {
    this.fixed.build(this.root);
    this.shell.build(this.outer);
    const tick: Section["tick"] = (time, flow, cut, fault) => {
      this.inner.visible = cut;
      this.outer.visible = !cut;
      // Integrate throughput separately from wall time. Changing plant flow
      // affects tracers without resetting their phase or speeding up motors.
      const dt = time - this.previous;
      this.elapsed =
        dt < 0 ? time * (1 + flow) : this.elapsed + dt * (1 + flow);
      this.previous = time;
      for (const update of this.moving) update(time, flow, cut, fault);
    };
    tick(0, 0, true);
    return { root: this.root, pins: this.pins, tick };
  }

  // Tubes of smooth tracer dots show direction. Speeds are illustrative.
  path(
    points: Point[],
    count: number,
    rate: number,
    size: number,
    colour = 0xe8ffff,
    parent = this.root
  ) {
    const c = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const samples = c.getSpacedPoints(420);
    return this.particles(
      count,
      colour,
      (v, i, t) => {
        const f = ((t * rate + i / count) % 1) * 420;
        const j = Math.floor(f);
        v.copy(samples[j]).lerp(samples[j + 1], f - j);
        return size * Math.min(1, f / 5, (420 - f) / 5);
      },
      parent
    );
  }
  particles(
    count: number,
    colour: number,
    set: (v: T.Vector3, i: number, t: number) => number,
    parent = this.root
  ) {
    const dots = new T.InstancedMesh(
      new T.IcosahedronGeometry(1),
      new T.MeshBasicMaterial({ color: colour }),
      count
    );
    dots.frustumCulled = false;
    dots.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(dots);
    const matrix = new T.Matrix4(),
      v = new T.Vector3();
    this.moving.push(() => {
      if (!dots.visible || !parent.visible) return;
      for (let i = 0; i < count; i++) {
        const s = Math.max(0.0001, set(v, i, this.elapsed));
        dots.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(v));
      }
      dots.instanceMatrix.needsUpdate = true;
    });
    return dots;
  }

  water(g: T.BufferGeometry, y: number, tint: number) {
    const uniforms = {
      t: { value: 0 },
      tint: { value: new T.Color(tint) },
      opacity: { value: 0.75 },
    };
    const water = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
        varying vec2 p;
        void main(){
          p=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
        fragmentShader: `
        varying vec2 p;
        uniform vec3 tint;
        uniform float t,opacity;
        void main(){
          float w=sin(p.x*6.4-p.y*15.+t+sin(p.y*9.-p.x*13.))*.33
            + sin(8.*p.y+sin(3.*p.x+t)*3.-t)*.33
            + sin(p.y*38.+p.x*8.-t*1.8+cos(15.*p.x+3.*p.y))*.33;
          vec3 c=tint*(.72+.21*sin(p.y*2.5+p.x+w)+.12*w);
          c+=vec3(.17,.41,.53)*smoothstep(.72,.99,w);
          c+=vec3(.21,.3,.31)*exp(-abs(w)*21.)*.31;
          gl_FragColor=vec4(c,opacity);
          #include <colorspace_fragment>
        }`,
      })
    );
    this.root.add(water);
    water.position.y = y;
    this.moving.push((t, _, cut) => {
      uniforms.t.value = t;
      uniforms.opacity.value = cut ? 0.58 : 0.9;
    });
    return water;
  }

  basin(tint: number, floor = 0.23) {
    const k = this.fixed,
      b = this.shell;
    k.box(0, 0.07, 0, 8.7, 0.14, 4.42, iron);
    k.box(0, 0.185, 0, 8.48, 0.09, 4.26, white);
    k.box(0, 0.248, 0, 8.22, 0.04, 4.03, 0x7996a7);
    k.box(0, 1.4, -1.99, 8.22, 2.37, 0.18, slab);
    b.box(0, 1.4, 1.99, 8.22, 2.37, 0.18, slab);
    for (const s of [-1, 1]) {
      const w = s === 1 ? b : k;
      w.box(0, 2.565, s * 1.99, 8.3, 0.15, 0.23, white);
      w.box(0, 2.31, s * 2.083, 8.2, 0.13, 0.017, sky);
      w.box(0, 0.4, s * 2.083, 8.2, 0.075, 0.017, iron);
      for (let j = -3; j <= 3; j++) {
        w.box(1.14 * j, 1.36, s * 2.081, 0.015, 2.23, 0.01, silver);
        for (const dx of [-0.23, 0.23])
          for (const y of [0.68, 1.95])
            w.cyl(j * 1.14 + dx, y, s * 2.089, 0.024, 0.015, iron, 8, half);
      }
      k.box(4 * s, 1.4, 0, 0.2, 2.37, 3.8, slab);
      k.box(4 * s, 2.565, 0, 0.25, 0.15, 3.82, white);
      k.box(4.11 * s, 2.31, 0, 0.018, 0.13, 3.8, sky);
      for (const y of [0.7, 1.6, 2.45])
        k.box(s * 3.996, y, 1.909, 0.18, 0.022, 0.025, 0x91a9b9);
    }
    rail(k, -4, 4, -2, 2.64);
    this.water(new T.PlaneGeometry(7.82, 3.82).rotateX(-half), 2.34, tint);
    const face = new T.Mesh(
      new T.PlaneGeometry(7.8, 2.34 - floor),
      new T.MeshPhongMaterial({
        color: tint,
        shininess: 75,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: T.DoubleSide,
      })
    );
    face.position.set(0, (2.34 + floor) / 2, 1.9);
    this.inner.add(face);
    k.box(0, 2.34, 1.897, 7.8, 0.021, 0.012, 0x7ae3e4);
    for (const s of [-1, 1]) {
      b.rod(
        [3.21 + s * 0.21, 0.22, 2.29],
        [3.21 + s * 0.21, 2.98, 2.29],
        0.034,
        yellow
      );
      for (const y of [0.37, 1.4, 2.44, 2.96])
        b.rod(
          [3.21 + s * 0.21, y, 2.27],
          [3.21 + s * 0.21, y, y > 2.8 ? 1.99 : 2.05],
          0.025,
          iron
        );
      b.cyl(3.21 + s * 0.21, 2.8, 1.99, 0.031, 0.36, yellow, 10);
    }
    for (let j = 0; j < 11; j++)
      b.box(3.21, 0.34 + j * 0.202, 2.29, 0.46, 0.04, 0.05, silver);
  }
}

export function rail(k: Kit, a: number, b: number, z: number, h: number) {
  const bays = Math.ceil((b - a) / 0.84);
  for (let j = 0; j <= bays; j++) {
    const x = a + ((b - a) * j) / bays;
    k.box(x, h + 0.025, z, 0.11, 0.055, 0.11, iron);
    k.cyl(x, h + 0.275, z, 0.023, 0.548, yellow, 9);
  }
  for (const y of [h + 0.298, h + 0.548])
    k.rod([a, y, z], [b, y, z], 0.023, yellow, 10);
}

export function bridge(k: Kit) {
  k.box(0, 2.716, 0, 8.2, 0.142, 0.84, navy);
  k.box(0, 2.8, 0, 8.2, 0.033, 0.84, iron);
  for (let i = -36; i <= 36; i++)
    k.box(i * 0.111, 2.83, 0, 0.063, 0.04, 0.81, silver);
  rail(k, -4, 4, -0.388, 2.85);
  rail(k, -4, 4, 0.388, 2.85);
}

export function motor(k: Kit, x: number, z: number) {
  k.box(x, 2.902, z, 0.69, 0.102, 0.7, navy);
  k.cyl(x, 3.04, z, 0.333, 0.2, sky);
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14;
    k.cyl(
      x + 0.288 * Math.cos(a),
      3.148,
      z + 0.288 * Math.sin(a),
      0.025,
      0.054,
      silver,
      6
    );
    k.box(
      x + 0.239 * Math.sin(a),
      3.406,
      z + 0.239 * Math.cos(a),
      0.038,
      0.43,
      0.076,
      sky,
      0,
      a
    );
  }
  k.cyl(x, 3.118, z, 0.355, 0.055, silver);
  k.cyl(x, 3.401, z, 0.233, 0.53, navy);
  k.cyl(x, 3.687, z, 0.276, 0.083, sky);
  k.cyl(x, 3.74, z, 0.187, 0.027, navy);
  for (let i = -3; i <= 3; i++)
    k.box(x + i * 0.038, 3.758, z, 0.019, 0.021, 0.267, silver);
  k.box(x + 0.281, 3.409, z, 0.143, 0.231, 0.237, sky);
}

export function port(k: Kit, side: number, y: number, z: number) {
  k.cyl(side * 4.29, y, z, 0.223, 0.923, sky, 32, 0, 0, half);
  for (const x of [3.82, 4.13, 4.51, 4.723])
    k.cyl(x * side, y, z, 0.296, 0.068, navy, 32, 0, 0, half);
  for (const x of [3.776, 4.768])
    k.cyl(x * side, y, z, 0.185, 0.043, 0x071c30, 24, 0, 0, half);
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10;
    k.cyl(
      4.768 * side,
      y + 0.253 * Math.sin(a),
      z + 0.253 * Math.cos(a),
      0.019,
      0.039,
      silver,
      6,
      0,
      0,
      half
    );
  }
}

export function meter(k: Kit, x: number, z: number, y = 2.64) {
  k.box(x, y + 0.058, z, 0.53, 0.11, 0.39, navy);
  k.box(x, y + 0.386, z, 0.486, 0.58, 0.274, white);
  k.box(x, y + 0.464, z + 0.142, 0.355, 0.177, 0.044, navy);
  k.box(x, y + 0.466, z + 0.17, 0.293, 0.102, 0.018, 0x28d1ce);
  for (let j = -1; j <= 1; j++)
    k.cyl(
      x + j * 0.109,
      y + 0.253,
      z + 0.146,
      0.033,
      0.044,
      [sky, yellow, teal][j + 1],
      10,
      half
    );
}

// Scaled day tank, diaphragm pump and dosing line, on a bunded deck.
export function feed(k: Kit, tip: Point) {
  const x = -3.08,
    z = -1.22;
  k.box(x, 2.696, z, 1.98, 0.127, 1.39, iron);
  k.box(x, 2.794, z, 1.98, 0.084, 1.39, white);
  for (const s of [-1, 1]) {
    k.box(x + s * 0.959, 2.909, z, 0.074, 0.16, 1.4, silver);
    k.box(x, 2.909, z + s * 0.672, 1.98, 0.16, 0.07, silver);
  }
  k.cyl(-3.43, 3.317, z, 0.412, 0.966, white, 36);
  k.cyl(-3.43, 3.825, z, 0.412, 0.064, white, 36, 0, 0, 0, 0.244);
  k.cyl(-3.43, 3.89, z, 0.179, 0.092, navy);
  for (const y of [2.996, 3.641]) k.cyl(-3.43, y, z, 0.418, 0.058, sky, 36);
  k.box(-3.43, 3.335, z + 0.417, 0.085, 0.458, 0.046, iron);
  k.box(-3.43, 3.262, z + 0.447, 0.045, 0.24, 0.029, teal);
  k.box(-2.5, 3.033, z, 0.47, 0.395, 0.42, sky);
  k.cyl(-2.5, 3.051, z + 0.25, 0.152, 0.138, navy, 22, half);
  k.cyl(-2.5, 3.051, z + 0.338, 0.115, 0.057, yellow, 20, half);
  k.rod([-3.07, 3.057, z], [-2.709, 3.057, z], 0.041, iron);
  const [a, b, c] = tip;
  k.pipe(
    [
      [-2.5, 3.144, z + 0.37],
      [-2.5, 3.311, z + 0.39],
      [-2.5, 3.355, z + 0.55],
      [a, 3.355, c - 0.136],
      [a, 3.27, c],
      [a, b, c],
    ],
    0.036,
    yellow,
    32
  );
  k.cyl(a, b + 0.06, c, 0.069, 0.113, iron, 12);
}
