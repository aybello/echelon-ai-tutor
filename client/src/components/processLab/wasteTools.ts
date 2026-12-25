import * as T from "three";
import { Kit } from "./kit";
import type { Section } from "./section";

export type Point = [number, number, number];
export const half = Math.PI / 2,
  tau = 2 * Math.PI;
export const navy = 0x143b5e,
  steel = 0x56738c,
  zinc = 0x9eb7c9,
  cap = 0xe6eff4,
  concrete = 0xc4d3db,
  blue = 0x1167b5,
  teal = 0x079fba,
  yellow = 0xffae18;

/** Rigid parts are merged by visibility group. Internal parts stay in place
 * while the upstream/downstream ends and the front walls change visibility. */
export class Vessel {
  throughput = 0;
  root = new T.Group();
  full = new T.Group();
  cut = new T.Group();
  frame = new Kit();
  cover = new Kit();
  motions: Section["tick"][] = [];
  constructor() {
    this.root.add(this.full, this.cut);
  }
  section(pins: Point[]): Section {
    this.frame.build(this.root);
    this.cover.build(this.full);
    let last = 0;
    const tick: Section["tick"] = (t, level, open, fault) => {
      // Integrate flow so a slider change does not jump or reverse the
      // surface tracers, and so mechanical drives retain their own speed.
      this.throughput =
        t < last ? t * (1 + level) : this.throughput + (t - last) * (1 + level);
      last = t;
      this.full.visible = !open;
      this.cut.visible = open;
      for (const move of this.motions) move(t, level, open, fault);
    };
    tick(0, 0, true);
    return { root: this.root, pins, tick };
  }
  /** Each group of flecks shares a mesh. Seeds are deterministic so the
   * same paused frame can be used for a still image and the live scene. */
  flecks(
    n: number,
    color: number,
    radius: number,
    place: (
      point: T.Object3D,
      index: number,
      t: number,
      flow: number,
      fault?: string
    ) => void,
    holder = this.root
  ) {
    const mesh = new T.InstancedMesh(
      new T.IcosahedronGeometry(radius, 0),
      new T.MeshBasicMaterial({ color }),
      n
    );
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    holder.add(mesh);
    const p = new T.Object3D();
    this.motions.push((t, level, _open, fault) => {
      if (!holder.visible) return;
      for (let i = 0; i < n; i++) {
        place(p, i, t, level, fault);
        p.updateMatrix();
        mesh.setMatrixAt(i, p.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
  water(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    tint: number,
    opacity: number,
    holder = this.root
  ) {
    const mat = new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        tint: { value: new T.Color(tint) },
        opacity: { value: opacity },
      },
      vertexShader: `varying vec2 p;
    void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
    uniform float time,opacity;
    uniform vec3 tint;
    void main(){
     float a=sin(8.*p.x+3.*p.y-time*2.+sin(11.*p.y+time)*2.);
     float b=sin(14.*p.x+33.*p.y+time*1.3+sin(23.*p.x-time*2.)*.85);
     float c=sin(35.*p.x-14.*p.y-time+a*1.3);
     vec3 col=tint*(.84+a*.08+b*.14+c*.13)+vec3(.05,.14,.20)*smoothstep(.55,.98,a*b)+vec3(.69,.89,1.)*smoothstep(.8,1.,c*a*b);
     gl_FragColor=vec4(col,opacity);
     #include <colorspace_fragment>
    }`,
      side: T.DoubleSide,
      transparent: opacity < 1,
      depthWrite: opacity === 1,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = -half;
    holder.add(mesh);
    this.motions.push(() => (mat.uniforms.time.value = this.throughput));
  }
  pane(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    color: number,
    opacity: number
  ) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: T.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.position.set(x, y, z);
    this.cut.add(mesh);
  }
}

export function railing(k: Kit, x1: number, x2: number, y: number, z: number) {
  const n = Math.ceil((x2 - x1) / 0.85);
  for (let j = 0; j <= n; j++) {
    const x = x1 + (j * (x2 - x1)) / n;
    k.box(x, y + 0.027, z, 0.115, 0.054, 0.112, steel);
    k.cyl(x, y + 0.31, z, 0.025, 0.62, yellow, 10);
  }
  for (const h of [0.32, 0.625])
    k.rod([x1, y + h, z], [x2, y + h, z], 0.025, yellow);
}

export function boxPanel(k: Kit, x: number, y: number, z: number) {
  k.box(x, y + 0.105, z, 0.63, 0.21, 0.37, steel);
  k.box(x, y + 0.57, z, 0.72, 0.83, 0.38, zinc);
  k.box(x, y + 0.57, z + 0.21, 0.686, 0.787, 0.057, cap);
  k.box(x, y + 0.675, z + 0.25, 0.49, 0.29, 0.04, navy);
  k.box(x - 0.04, y + 0.679, z + 0.277, 0.307, 0.158, 0.015, teal);
  for (let i = -1; i <= 1; i++)
    k.cyl(
      x + 0.14 * i,
      y + 0.389,
      z + 0.25,
      0.04,
      0.076,
      [0x0fb28a, blue, yellow][i + 1],
      14,
      half
    );
  k.box(x, y + 0.99, z, 0.757, 0.052, 0.42, steel);
}

export function channel(v: Vessel, tint: number, opacity: number) {
  const k = v.frame,
    c = v.cover;
  // Water runs from left to right. Remove only the near wall for a section.
  k.box(0, 0.084, 0, 9.6, 0.168, 4.83, steel);
  k.box(0, 0.204, 0, 9.5, 0.094, 4.72, concrete);
  for (const side of [-1, 1]) {
    const wall = side === 1 ? c : k;
    const z = 2.18 * side;
    wall.box(0, 1.28, z, 9.23, 2.12, 0.23, concrete);
    wall.box(0, 2.36, z, 9.3, 0.116, 0.32, cap);
    wall.box(0, 0.372, 2.299 * side, 9.22, 0.103, 0.038, zinc);
    for (let i = -4; i <= 4; i++) {
      wall.box(i * 0.91, 1.3, 2.3 * side, 0.013, 2.065, 0.014, zinc);
      for (const h of [0.58, 1.28, 2])
        wall.cyl(
          i * 0.91 + 0.135,
          h,
          2.31 * side,
          0.031,
          0.016,
          steel,
          10,
          half
        );
    }
    railing(wall, -4.56, 4.56, 2.416, z);
    k.box(4.49 * side, 1.28, 0, 0.255, 2.12, 4.19, concrete);
    k.box(4.49 * side, 2.36, 0, 0.272, 0.116, 4.19, cap);
    // Side flanges for influent and discharge.
    k.cyl(4.663 * side, 1.396, 0, 0.43, 0.64, blue, 40, 0, 0, half);
    k.cyl(4.91 * side, 1.396, 0, 0.52, 0.091, navy, 40, 0, 0, half);
    k.cyl(4.99 * side, 1.396, 0, 0.37, 0.018, navy, 40, 0, 0, half);
    for (let i = 0; i < 12; i++)
      k.cyl(
        4.97 * side,
        1.396 + 0.474 * Math.sin((tau * i) / 12),
        0.474 * Math.cos((tau * i) / 12),
        0.023,
        0.075,
        zinc,
        6,
        0,
        0,
        half
      );
  }
  for (const dx of [-0.208, 0.208])
    c.cyl(3.83 + dx, 1.47, 2.49, 0.034, 2.88, yellow);
  for (let j = 0; j < 10; j++)
    c.rod(
      [3.61, 0.22 + j * 0.27, 2.49],
      [4.05, 0.22 + j * 0.27, 2.49],
      0.021,
      steel
    );
  for (const x of [3.63, 4.04])
    for (const y of [0.29, 2.29])
      c.rod([x, y, 2.29], [x, y, 2.49], 0.027, steel);
  // Darker surface on the intact basin, clear foreground on the open view.
  v.water(0, 2.05, -0.51, 8.73, 3.15, tint, opacity);
  v.water(0, 2.05, 1.57, 8.73, 1.01, tint, opacity, v.full);
  v.pane(0, 1.145, 1.064, 8.72, 1.798, tint, 0.21);
  const line = new Kit();
  line.rod([-4.36, 2.048, 1.064], [4.36, 2.048, 1.064], 0.016, 0x9be8ef);
  line.build(v.cut, true);
  v.flecks(115, 0xd1f8ff, 0.023, (p, i) => {
    p.position.set(
      -4.31 +
        8.62 *
          ((i * 0.6123 + v.throughput * (0.079 + 0.014 * Math.sin(i))) % 1),
      2.063,
      -1.95 + 2.91 * ((i * 0.2928) % 1)
    );
    p.scale.set(0.75 + 1.8 * ((i * 0.743) % 1), 0.47, 0.78);
  });
}
