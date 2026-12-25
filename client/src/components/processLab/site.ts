import * as T from "three";
import { Kit } from "./kit";
import { waveMap } from "../partnerships/water";
import { buildClarifier } from "../partnerships/clarifier";
import { buildMix } from "./mix";
import { buildUnit } from "./units";

const PI = Math.PI,
  TAU = 2 * PI,
  half = PI / 2,
  navy = 0x153859,
  slate = 0x6d8ca0,
  blue = 0x1368b1,
  zinc = 0xabc6d6,
  cream = 0xf4fafc,
  teal = 0x108cad,
  gold = 0xffb420;
type Point = [number, number, number];
type Update = (t: number, distance: number, layer: number) => void;
type Surface = (
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  c: number
) => void;
type Unit =
  | Parameters<typeof buildUnit>[1]
  | Parameters<typeof buildMix>[1]
  | "tower"
  | "secondary"
  | "primary"
  | "settling"
  | "outfall";
const V = (...v: Point) => new T.Vector3(...v);
const pos: [number, number, Unit, number][][] = [
  [
    [-10.8, -3.45, "screens", 2.77],
    [-3.9, -3.45, "primary", 2.43],
    [3.68, -3.45, "aeration", 2.65],
    [4.07, 3.36, "secondary", 2.67],
    [-3.55, 3.36, "uv", 2.3],
    [-10.8, 3.36, "outfall", 1.32],
    [11.54, 3.28, "digester", 3.79],
  ],
  [
    [-11.42, -3.45, "intake", 2.77],
    [-4.72, -3.45, "rapid", 2.85],
    [3.04, -3.45, "floc", 2.63],
    [10.96, -3.45, "settling", 2.43],
    [10.96, 3.5, "filters", 2.5],
    [3.04, 3.5, "contact", 2.66],
    [-5.85, 3.5, "tower", 4.89],
  ],
];
function environment(k: Kit, drinking: boolean) {
  let seed = 8348;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // Landscape slab
  k.box(0, -0.62, 0, 30.22, 0.46, 15.2, 0x65869c);
  k.box(0, -0.368, 0, 30.33, 0.114, 15.31, 0xa8c4d4);
  k.box(0, -0.247, 0, 30.32, 0.15, 15.3, 0x779aa9);
  k.box(0, -0.11, 0, 30.42, 0.18, 15.4, cream);
  k.box(0, -0.034, 0, 30.36, 0.055, 15.33, 0x89c5a3);
  function trees(
    x: number,
    z: number,
    n: number,
    dx: number,
    dz: number,
    ha = 0.96
  ) {
    for (let i = 0; i < n; i++) {
      const u = x + i * dx + rand() * 0.21 - 0.1,
        w = z + i * dz + rand() * 0.22 - 0.11,
        a = (0.77 + rand() * 0.61) * ha;
      k.cyl(u, 0.37 * a, w, 0.066 * a, 0.78 * a, 0x715640, 7);
      if (rand() < 0.59) {
        for (let j = 0; j < 3; j++)
          k.cyl(
            u,
            (0.71 + j * 0.374) * a,
            w,
            (0.51 - 0.098 * j) * a,
            (0.8 + j * 0.05) * a,
            [0x136862, 0x20836e, 0x39a57e][j],
            10,
            0,
            0,
            0,
            0.022
          );
      } else {
        for (let j = 0; j < 4; j++) {
          const geo = new T.DodecahedronGeometry(1, 0);
          k.add(
            geo
              .scale(0.38 * a, (0.435 + 0.04 * j) * a, 0.379 * a)
              .translate(
                u + a * 0.22 * Math.cos(j * 2.02),
                (1.02 + (j % 3) * 0.125) * a,
                w + a * 0.16 * Math.sin(j * 2.02)
              ),
            [0x378963, 0x428c58, 0x75b35c, 0x51a05d][j]
          );
        }
      }
      k.ball(u, 0.03, w, 0.53 * a, 0.095, 0.49 * a, 0x63a677);
      if (rand() < 0.55)
        k.ball(u + 0.39, 0.19, w + 0.29, 0.23, 0.23, 0.22, 0x75bc6b);
    }
  }
  // Paved court and raised utility pads
  k.box(0.17, -0.005, -0.05, 27.94, 0.045, 12.45, 0xb9cfdb);
  k.box(0.24, 0.016, -0.05, 27.82, 0.033, 12.36, 0xdce6e9);
  for (let i = -6; i <= 6; i++)
    k.box(i * 2.09, 0.033, 0, 0.022, 0.006, 12.3, 0xafc5d0);
  for (let i = -3; i <= 3; i++)
    k.box(0.21, 0.033, i * 1.72, 27.79, 0.006, 0.024, 0xb6cbd5);
  // Striped service road
  k.box(0.22, 0.017, 6.631, 28.2, 0.09, 0.985, 0xe9eddf);
  k.box(0.22, 0.069, 6.631, 28.2, 0.035, 0.85, 0x7290a3);
  for (let i = -19; i <= 19; ++i)
    k.box(i * 0.7, 0.092, 6.65, 0.29, 0.007, 0.036, 0xffffff);
  k.box(13.71, 0.015, -0.11, 1.03, 0.075, 13.6, 0xe9eddf);
  k.box(13.71, 0.067, -0.06, 0.88, 0.034, 13.49, 0x7290a3);
  for (let i = -9; i <= 8; ++i)
    k.box(13.7, 0.09, i * 0.7, 0.036, 0.007, 0.29, 0xffffff);
  function lamp(x: number, z: number, sign = 1) {
    k.cyl(x, 0.15, z, 0.076, 0.29, navy, 10);
    k.cyl(x, 0.86, z, 0.029, 1.67, slate, 9, 0, 0, 0, 0.019);
    k.rod([x, 1.68, z], [x + 0.28 * sign, 1.78, z], 0.022, slate);
    k.box(x + 0.32 * sign, 1.78, z, 0.22, 0.05, 0.1, navy);
    k.box(x + 0.32 * sign, 1.748, z, 0.2, 0.02, 0.097, 0xfff6be);
  }
  for (let x of [-7.3, -0.35, 8.3, 13.18]) lamp(x, 6.06);
  for (let x of [-7.3, -0.35, 8.3, 13.18]) lamp(x, -6.36, -1);
  trees(-14.3, -6.74, 5, 1.22, 0);
  trees(-6.77, -6.85, 4, 1.4, 0, 0.92);
  trees(1.4, -6.83, 5, 1.24, 0);
  trees(10.02, -6.87, 4, 1.37, 0);
  trees(14.66, -5.4, 4, 0, 1.04, 0.77);
  trees(14.64, 2.49, 4, 0, 1.2, 0.74);
  trees(-14.31, -5.29, 4, 0, 1.15, 0.85);
  trees(-7.85, 5.75, 2, 0.98, 0, 0.76);
  trees(9.35, 5.68, 3, 0.99, 0, 0.65);
  trees(-0.63, 5.61, 2, 0.84, 0, 0.65);
  if (drinking) {
    trees(-14.37, 0.23, 5, 0, 1.19, 0.79);
    trees(-2.92, 4.25, 2, 0, 1.1, 0.7);
  } else {
    trees(-7.48, -2.08, 2, 0, 0.92, 0.73);
    trees(8.9, -5.77, 2, -1, 0, 0.91);
  }
  // Site service van
  function truck(x: number, z: number) {
    k.box(x, 0.183, z, 1.14, 0.2, 0.46, navy);
    k.box(x - 0.14, 0.409, z, 0.88, 0.4, 0.508, cream);
    k.box(x + 0.358, 0.371, z, 0.385, 0.32, 0.463, cream);
    k.box(x + 0.445, 0.47, z, 0.196, 0.148, 0.449, navy, 0, 0, 0.06);
    for (let a of [-1, 1]) {
      k.box(x - 0.15, 0.366, z + a * 0.257, 0.808, 0.099, 0.026, blue);
      k.box(x + 0.297, 0.456, z + a * 0.238, 0.17, 0.135, 0.019, 0x2c5369);
      for (let dx of [-0.38, 0.38]) {
        k.cyl(x + dx, 0.204, z + a * 0.223, 0.115, 0.109, 0x1d3341, 14, half);
        k.cyl(x + dx, 0.204, z + a * 0.279, 0.061, 0.012, silver, 14, half);
      }
    }
    k.box(x + 0.296, 0.56, z, 0.125, 0.069, 0.21, 0xff9a0b);
  }
  const silver = zinc;
  truck(6.32, 6.65);
}
function building(
  k: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  home = false
) {
  k.box(x, 0.11, z, w + 0.32, 0.22, d + 0.3, 0x8aa4b4);
  k.box(x, h / 2 + 0.1, z, w, h, d, 0xfbfbf4);
  k.box(x, 0.32, z, w + 0.02, 0.22, d + 0.024, 0x345f79);
  k.box(x, h + 0.1, z, w + 0.15, 0.136, d + 0.16, blue);
  k.box(x, h + 0.19, z, w + 0.22, 0.07, d + 0.23, cream);
  if (home) {
    for (let s of [-1, 1]) {
      k.box(
        x,
        h + 0.431,
        z + s * d * 0.255,
        w + 0.27,
        0.126,
        d * 0.62,
        navy,
        s * 0.46
      );
      k.box(x - 0.38, h + 0.14, z, 0.225, 0.864, 0.24, 0x98a6ad);
    }
  } else {
    k.box(x, h + 0.238, z, w - 0.22, 0.03, d - 0.22, 0xb5ced9);
    for (let r of [-1, 0, 1]) {
      let X = x + r * w * 0.27;
      k.box(X, h + 0.391, z - 0.13, 0.897, 0.35, 0.85, cream);
      k.cyl(X, h + 0.58, z - 0.13, 0.355, 0.052, navy, 20);
      for (let i = -3; i <= 3; i++)
        k.box(
          X + 0.085 * i,
          h + 0.616,
          z - 0.13,
          0.029,
          0.016,
          0.65 - 0.03 * i * i,
          zinc
        );
      k.box(X + 0.062, h + 0.28, z + 0.68, 0.9, 0.04, 0.6, 0x194877, -0.084);
      for (let i = -1; i <= 1; i++)
        k.box(
          X + 0.27 * i,
          h + 0.308,
          z + 0.68,
          0.01,
          0.045,
          0.59,
          0x628ea9,
          -0.084
        );
    }
  }
  const cnt = home ? 2 : 7;
  for (let i = 0; i < cnt; i++) {
    let X = x - 0.44 * w + ((0.88 * w) / cnt) * (i + 0.5),
      Y = h * 0.66 + 0.114;
    k.box(X, Y, z + d / 2, (0.774 * w) / cnt, h * 0.348, 0.076, navy);
    k.box(
      X,
      Y + 0.08,
      z + d / 2 + 0.04,
      (0.668 * w) / cnt,
      h * 0.205,
      0.025,
      0x5fa4c5
    );
    k.box(X, Y, z + d / 2 + 0.056, 0.024, h * 0.35, 0.02, cream);
  }
  k.box(
    x + 0.04,
    h * 0.277,
    z + d / 2 + 0.05,
    w * 0.24,
    h * 0.541,
    0.056,
    navy
  );
  for (let side of [-1, 1]) {
    k.box(x + (side * w) / 2, 1.04, z, 0.047, 1.348, d * 0.73, slate);
    for (let j = -4; j <= 4; j++)
      k.box(
        x + side * (w / 2 + 0.03),
        1.08 + 0.149 * j,
        z,
        0.021,
        0.04,
        d * 0.73,
        0xa1b9c9
      );
  }
}
function tower(k: Kit) {
  const ring = (r: number, y: number, a: number, c: number) =>
    k.ring(0, y, 0, r, a, c, half, 0, 0, 60);
  k.cyl(0, 0.083, 0, 1.44, 0.166, 0x829eaf, 60);
  k.cyl(0, 1.62, 0, 1.03, 3, 0xeaf7f7, 64, 0, 0, 0, 0.54);
  k.cyl(0, 2.995, 0, 0.69, 0.63, navy, 64, 0, 0, 0, 1.54);
  k.cyl(0, 3.8, 0, 1.54, 1.056, blue, 72);
  k.cyl(0, 3.83, 0, 1.546, 0.47, 0x2ac7db, 72);
  k.cyl(0, 4.41, 0, 1.6, 0.21, 0xe2f2fc, 72, 0, 0, 0, 0.35);
  k.cyl(0, 4.565, 0, 0.25, 0.12, navy, 24);
  for (let y of [3.28, 4.29, 4.62]) ring(1.54, y, 0.034, navy);
  for (let i = 0; i < 36; i++)
    k.cyl(
      Math.cos((i * TAU) / 36) * 1.542,
      4.465,
      Math.sin((i * TAU) / 36) * 1.542,
      0.016,
      0.354,
      navy,
      8
    );
  for (let s of [-0.155, 0.155])
    k.rod([s, 0.075, 1.061], [s, 2.94, 0.744], 0.024, slate);
  for (let i = 0; i < 16; i++)
    k.rod(
      [-0.155, 0.165 + i * 0.17, 1.054 - i * 0.019],
      [0.155, 0.165 + i * 0.17, 1.054 - i * 0.019],
      0.019,
      slate
    );
  k.cyl(0, 4.83, 0, 0.027, 0.42, navy, 10);
  k.ball(0, 5.04, 0, 0.066, 0.076, 0.066, 0xff6435);
}
function surf(
  waves: T.Texture,
  clock: { value: number },
  color: number,
  round = false,
  glass = false
) {
  return new T.ShaderMaterial({
    transparent: glass,
    depthWrite: !glass,
    uniforms: {
      clock,
      waves: { value: waves },
      tint: { value: new T.Color(color) },
      round: { value: round },
      opacity: { value: glass ? 0.745 : 1 },
    },
    vertexShader: `varying vec2 p;varying vec2 u;void main(){u=uv;p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;varying vec2 u;uniform sampler2D waves;uniform vec3 tint;uniform bool round;uniform float opacity,clock;
 void main(){
 vec2 n=texture2D(waves,p*vec2(.295,.46)+clock*vec2(.014,.03)).rg-.5;
 n+=.57*(texture2D(waves,p.yx*vec2(.734,.388)+clock*vec2(-.06,.027)).gr-.5);
 float depth=round?1.-length(2.*u-1.):min(min(u.x,1.-u.x),min(u.y,1.-u.y))*2.;
 float d=1.-exp(-depth*14.);
 vec3 c=tint*(.38+d*(.63+.28*cos(2.*p.x-p.y+n.x*4.)+.26*n.y));
 c+=vec3(.21,.42,.47)*pow(max(0.,1.-abs(n.y-n.x*1.6)),10.)*.34;
 c+=vec3(.9,.99,1.)*smoothstep(.38,.68,n.y+n.x*.25)*.67;
 c+=vec3(.27,.65,.68)*exp(-depth*48.)*.52;
 if(round)c*=.58+.42*smoothstep(.7,1.7,length(p));
 gl_FragColor=vec4(c,opacity);
 #include <colorspace_fragment>
 }`,
  });
}
function groundShadows(k: T.Group) {
  let cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 512;
  let c = cv.getContext("2d");
  if (!c) return;
  c.fillStyle = "#093050";
  c.filter = "blur(15px)";
  c.globalAlpha = 0.3;
  c.fillRect(63, 39, 894, 440);
  c.filter = "blur(5px)";
  c.globalAlpha = 0.22;
  c.fillRect(66, 40, 887, 430);
  const m = new T.Mesh(
    new T.PlaneGeometry(35, 17.8),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(cv),
      transparent: true,
      depthWrite: false,
    })
  );
  m.rotation.x = -half;
  m.position.set(0.16, -0.89, 0.18);
  k.add(m);
}
function pond(k: Kit, water: Surface) {
  // A rocky receiving stream with an apron under the discharge pipe.
  k.box(-0.68, 0.08, 0.04, 6.085, 0.095, 4.84, 0x77bc8f);
  water(-1.55, 0.161, 0.03, 4.24, 4.78, 0x0795bf);
  for (let j = 0; j < 22; j++) {
    let z = -2.12 + j * 0.21,
      x = 0.44 + 0.16 * Math.cos(j * 0.51);
    k.ball(
      x,
      0.18,
      z,
      0.19 + (j % 5) * 0.067,
      0.18 + (j % 3) * 0.09,
      0.33,
      [0x819ba6, 0x9eaead, 0x548792][j % 3]
    );
    if (j % 4 === 0)
      for (let b = -1; b <= 1; b++)
        k.rod(
          [x + 0.26, 0.2, z],
          [x + 0.29 + 0.12 * b, 0.67 + 0.065 * b, z + 0.11 * b],
          0.034,
          0x459358
        );
  }
  for (let j = 0; j < 15; j++) {
    let a = -half + (j / 14) * PI;
    k.ball(1.97, 0.16, 1.62 * Math.sin(a), 0.32, 0.13, 0.24, 0x7ab183);
  }
  k.box(1.23, 0.403, 0, 0.65, 0.67, 1.6, 0xcdd6d4);
  k.cyl(0.625, 0.68, 0, 0.367, 2, 0x425f71, 40, 0, 0, half);
  k.cyl(-0.36, 0.68, 0, 0.405, 0.108, zinc, 40, 0, 0, half);
  k.cyl(-0.425, 0.68, 0, 0.32, 0.042, 0x133d58, 36, 0, 0, half);
  k.pipe(
    [
      [-0.42, 0.68, 0],
      [-0.689, 0.656, 0],
      [-0.901, 0.55, 0],
      [-1.108, 0.318, 0],
      [-1.17, 0.167, 0],
    ],
    0.227,
    0x48c2de
  );
}
function addPipe(
  points: Point[],
  kind: number,
  all: Kit,
  group: T.Group,
  anim: Update[]
) {
  let color = [0x156fd4, 0xd98616, 0x965036][kind];
  const base = new T.CurvePath<T.Vector3>();
  let prev = V(...points[0]);
  for (let i = 1; i < points.length; i++) {
    const curr = V(...points[i]);
    if (i === points.length - 1) {
      base.add(new T.LineCurve3(prev, curr));
      break;
    }
    const a = V(...points[i - 1]),
      b = V(...points[i + 1]),
      d = Math.min(a.distanceTo(curr) * 0.37, b.distanceTo(curr) * 0.37, 0.385);
    const pre = curr.clone().lerp(a, d / a.distanceTo(curr)),
      post = curr.clone().lerp(b, d / b.distanceTo(curr));
    base.add(new T.LineCurve3(prev, pre));
    base.add(new T.QuadraticBezierCurve3(pre, curr, post));
    prev = post;
  }
  const len = base.getLength(),
    r = kind === 0 ? 0.158 : 0.107;
  all.add(
    new T.TubeGeometry(base, Math.max(12, Math.ceil(len * 6)), r, 12, false),
    color
  );
  for (let j = 0.22; j < len - 0.14; j += 2.35) {
    let p = base.getPointAt(j / len),
      v = base.getTangentAt(j / len).multiplyScalar(0.053);
    all.rod(
      p.clone().sub(v).toArray(),
      p.clone().add(v).toArray(),
      r + 0.032,
      navy,
      14
    );
    if (p.y > 0.4) {
      all.box(p.x, p.y * 0.4, p.z, 0.14, p.y * 0.77, 0.14, slate);
      all.box(p.x, 0.081, p.z, 0.28, 0.12, 0.28, slate);
    }
  }
  // A band of arrows travels from upstream to downstream.
  let count = Math.max(1, Math.round(len / 1.1));
  const arrows = new T.InstancedMesh(
    new T.ConeGeometry(r * 1.69, 0.44, 10),
    new T.MeshBasicMaterial({ color: kind ? 0xffedb5 : 0xd9ffff }),
    count
  );
  arrows.frustumCulled = false;
  group.add(arrows);
  const obj = new T.Object3D(),
    up = V(0, 1, 0);
  const sample: T.Matrix4[] = [];
  for (let i = 0; i <= 300; i++) {
    let p = base.getPointAt(i / 300);
    obj.position.copy(p);
    obj.quaternion.setFromUnitVectors(up, base.getTangentAt(i / 300));
    obj.updateMatrix();
    sample.push(obj.matrix.clone());
  }
  anim.push((t, phase, layer) => {
    arrows.visible = layer === 0 || layer === kind + 1;
    if (arrows.visible) {
      for (let i = 0; i < count; i++) {
        let v = (i / count + (kind > 0 ? t * 0.68 : phase) / len) % 1;
        arrows.setMatrixAt(i, sample[Math.floor(v * 300)]);
      }
      arrows.instanceMatrix.needsUpdate = true;
    }
  });
}
export function buildSite(drinking: boolean, clock: { value: number }) {
  let site = new T.Group(),
    sn = drinking ? 1 : 0,
    env = new Kit(),
    pipes = [new Kit(), new Kit(), new Kit()],
    anim: Update[] = [],
    stations: { id: Unit; center: T.Vector3; pin: T.Vector3 }[] = [],
    waves = waveMap(),
    routes = new T.Group();
  environment(env, drinking);
  groundShadows(site);
  site.add(routes);
  for (const [x, z, id, height] of pos[sn]) {
    const part = new T.Group(),
      k = new Kit();
    part.position.set(x, 0.042, z);
    site.add(part);
    const water: Surface = (X, y, Z, w, d, c) => {
      const mat = surf(
        waves,
        clock,
        c,
        false,
        ["aeration", "rapid", "floc"].includes(id)
      );
      const mesh = new T.Mesh(new T.PlaneGeometry(w, d), mat);
      mesh.rotation.x = -half;
      mesh.position.set(X, y, Z);
      part.add(mesh);
    };
    let width = 4.86,
      depth = 3.65,
      round = false;
    let radius = 0;
    if (id === "primary" || id === "secondary" || id === "settling") {
      round = true;
      radius = id === "primary" ? 2.51 : 2.804;
      width = depth = radius * 2;
      const shell = new T.Group();
      shell.scale.setScalar(radius / 4.58);
      part.add(shell);
      const turn = buildClarifier(shell, [0, 0, 0]);
      const wr = new T.Mesh(
        new T.CircleGeometry(4.36, 112),
        surf(
          waves,
          clock,
          id === "primary"
            ? 0x588c83
            : id === "secondary"
              ? 0x079fae
              : 0x10aacc,
          true
        )
      );
      wr.position.set(0, 2.03, 0);
      wr.rotation.x = -half;
      shell.add(wr);
      anim.push(t => turn(t + (id === "primary" ? 6 : 0)));
      k.cyl(0, 0.039, 0, radius + 0.108, 0.085, slate, 96);
      k.cyl(0, 1, 0, radius * 0.95, 0.038, 0x216984, 80);
    } else if (id === "rapid" || id === "floc" || id === "aeration") {
      anim.push(buildMix(part, id, water));
      width = 6.34;
      depth = 4.12;
    } else if (id === "outfall") {
      pond(k, water);
      const foam = new T.InstancedMesh(
          new T.IcosahedronGeometry(0.07),
          new T.MeshBasicMaterial({ color: 0xcbfaff }),
          90
        ),
        obj = new T.Object3D();
      part.add(foam);
      foam.frustumCulled = false;
      anim.push((t, ph) => {
        for (let i = 0; i < 90; i++) {
          const f = (i * 0.619 + ph * 0.79) % 1,
            a = i * 2.38;
          obj.position.set(
            -1.09 - f * 0.48 + Math.cos(a) * f * 0.48,
            0.19 + 0.16 * Math.sin(f * PI),
            Math.sin(a) * (0.21 + f * 0.56)
          );
          obj.scale.setScalar(0.9 - f * 0.78);
          obj.updateMatrix();
          foam.setMatrixAt(i, obj.matrix);
        }
        foam.instanceMatrix.needsUpdate = true;
      });
      width = 6.4;
      depth = 4.88;
    } else if (id === "tower") {
      tower(k);
      width = 3.73;
      depth = 3.68;
      round = true;
      radius = 1.76;
      for (let h = 0; h < 3; h++)
        building(
          env,
          -11.1 + 1.17 * (h % 2),
          h * 1.85 + 1.56,
          2.86,
          1.44,
          1.39,
          true
        );
      env.box(-9.7, 0.064, 3.27, 0.588, 0.055, 5.01, 0xb9cace);
    } else {
      anim.push(buildUnit(part, id, water));
      if (id === "digester") depth = 3.81;
    }
    if (!round && id !== "outfall") {
      k.box(0, 0.015, 0, width, 0.055, depth, 0xa9b7b8);
      k.box(0, 0.04, 0, width - 0.08, 0.036, depth - 0.085, 0xeaf0f3);
    }
    k.build(part);
    stations.push({
      id,
      center: V(x, id === "tower" ? 2.26 : height * 0.41, z),
      pin: V(x, height + 0.18, z),
    });
  }
  const liquid: T.Vector3[] = [];
  const chain = (p: [number, number, number?][], kind = 0) => {
    const pts: Point[] = p.map(([x, z, y]) => [
      x,
      y ?? (kind ? 0.32 : 0.72),
      z,
    ]);
    addPipe(pts, kind, pipes[kind], routes, anim);
    if (kind === 0) liquid.push(...pts.map(p => V(...p)));
  };
  if (!drinking) {
    building(env, 11.05, -3.51, 4.35, 3.16, 2.245);
    chain([
      [-15.05, -3.45],
      [-12.95, -3.45],
    ]);
    chain([
      [-8.6, -3.45],
      [-6.38, -3.45],
    ]);
    chain([
      [-1.43, -3.45],
      [0.84, -3.45],
    ]);
    chain([
      [6.55, -3.45],
      [7.85, -3.45],
      [7.85, 3.36],
      [6.83, 3.36],
    ]);
    chain([
      [1.34, 3.36],
      [-1.36, 3.36],
    ]);
    chain([
      [-5.74, 3.36],
      [-9.4, 3.36],
    ]);
    // RAS over the sludge header. Two physically separate streams from secondary settling.
    chain(
      [
        [2.18, 1.48, 0.96],
        [2.18, 1.0, 0.96],
        [0.27, 1, 0.96],
        [0.27, -1.24, 0.96],
        [1.4, -1.24, 0.96],
        [1.4, -1.75, 0.96],
      ],
      1
    );
    chain(
      [
        [-3.9, -1.01],
        [-3.9, -0.051],
        [10.79, -0.051],
        [10.79, 2.08],
      ],
      2
    );
    chain(
      [
        [5.26, 0.88],
        [5.26, -0.051],
      ],
      2
    );
  } else {
    chain([
      [-15.11, -3.45],
      [-13.6, -3.45],
    ]);
    chain([
      [-9.23, -3.45],
      [-7.6, -3.45],
    ]);
    chain([
      [-1.86, -3.45],
      [0.18, -3.45],
    ]);
    chain([
      [5.93, -3.45],
      [8.2, -3.45],
    ]);
    chain([
      [10.96, -0.72],
      [10.96, 1.84],
    ]);
    chain([
      [8.78, 3.5],
      [5.22, 3.5],
    ]);
    chain([
      [0.87, 3.5],
      [-1.01, 3.5],
      [-1.01, 0.36],
      [-12.1, 0.36],
      [-12.1, 1.51],
    ]);
    chain([
      [-5.85, 0.36],
      [-5.85, 2.74],
    ]);
  }
  const pipesets = pipes.slice(0, drinking ? 1 : 3).map(p => p.build(routes));
  env.build(site);
  // The last pipe is a storage branch. The drop continues along the main to a customer.
  if (drinking) liquid.splice(-2);
  else liquid.push(V(-12, 0.16, 3.36));
  const journey = new T.CurvePath<T.Vector3>();
  for (let i = 1; i < liquid.length; i++)
    journey.add(new T.LineCurve3(liquid[i - 1], liquid[i]));
  const drop = new T.Group();
  const core = new T.Mesh(
    new T.SphereGeometry(0.3, 24, 16),
    new T.MeshBasicMaterial({ color: 0x0451cb })
  );
  const rim = new T.Mesh(
    new T.SphereGeometry(0.43, 24, 16),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide })
  );
  const pointer = new T.Mesh(
    new T.ConeGeometry(0.19, 0.39, 12),
    new T.MeshBasicMaterial({ color: 0x0847ad })
  );
  pointer.rotation.z = PI;
  pointer.position.y = -0.59;
  drop.add(core, rim, pointer);
  site.add(drop);
  const markers = stations.slice(0, drinking ? 7 : 6).map(({ center }, i) => {
    let distance = Infinity,
      at = 0;
    // Storage is shown at its tee into the main.
    const target = drinking && i === 6 ? V(-5.85, 0.72, 0.36) : center;
    for (let j = 0; j <= 260; j++) {
      const d = target.distanceToSquared(journey.getPoint(j / 260));
      if (d < distance) {
        distance = d;
        at = j / 260;
      }
    }
    return at;
  });
  return {
    site,
    stations,
    markers,
    follow(f: number) {
      drop.visible = f >= 0;
      if (drop.visible) {
        journey.getPoint(f, drop.position);
        drop.position.y += 2.08;
      }
    },
    tick: (t: number, phase: number, layer: number) => {
      anim.forEach(f => f(t, phase, layer));
      pipesets.forEach((p, i) => {
        if (p) p.visible = !layer || layer === i + 1;
      });
    },
  };
}
