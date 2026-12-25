import * as T from "three";
import { Kit } from "./kit";
import type { Section } from "./section";

type Point = [number, number, number];
type Tank = "primary" | "secondary" | "settling";

// Use a shared centre-fed tank design with a separate full wall and open sector.
// The tank floor, scraper and section gauge share a vertical reference.
export function clarifierSection(id: Tank): Section {
  const PI = Math.PI,
    TAU = 2 * PI,
    sin = Math.sin,
    cos = Math.cos;
  const root = new T.Group(),
    sc = new T.Group();
  root.add(sc);
  const scale = 0.87,
    offset = 0.42;
  sc.scale.setScalar(scale);
  sc.position.y = offset;
  const group = (par = sc) => {
    const g = new T.Group();
    par.add(g);
    return g;
  };
  const fixed = group(),
    rotor = group(),
    wet = group(),
    slice = group(),
    full = group();
  const solids = new Map<T.Group, Kit>();
  function batch(p: T.Group) {
    const b = solids.get(p) ?? new Kit();
    solids.set(p, b);
    return b;
  }
  const box = (
    p: T.Group,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    a = 0
  ) => batch(p).box(x, y, z, w, h, d, c, 0, a);
  const cyl = (
    p: T.Group,
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    n = 48,
    r2 = r
  ) => batch(p).cyl(x, y, z, r2, h, c, n, 0, 0, 0, r);
  const bar = (p: T.Group, c: number, a: Point, b: Point, r = 0.02, n = 8) =>
    batch(p).rod(a, b, r, c, n);
  const ring = (
    p: T.Group,
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    b = 0.022,
    start = 0,
    end = TAU
  ) => {
    batch(p).add(
      new T.TorusGeometry(r, b, 8, Math.ceil((end - start) * 20), end - start)
        .rotateZ(PI / 2 - end)
        .rotateX(PI / 2)
        .translate(x, y, z),
      c
    );
  };
  function revolve(
    p: T.Group,
    c: number | T.Material,
    points: [number, number][],
    a = 0,
    b = TAU,
    n = 146
  ) {
    const geo = new T.LatheGeometry(
      points.map(([r, h]) => new T.Vector2(r, h)),
      Math.ceil((n * (b - a)) / TAU),
      a,
      b - a
    );
    if (typeof c === "number") batch(p).add(geo, c);
    else p.add(new T.Mesh(geo, c));
  }
  function band(
    p: T.Group,
    c: number,
    r0: number,
    r1: number,
    y: number,
    h: number,
    a = 0,
    b = TAU
  ) {
    revolve(
      p,
      c,
      [
        [r0, y],
        [r1, y],
        [r1, y + h],
        [r0, y + h],
        [r0, y],
      ],
      a,
      b
    );
    if (b - a < TAU - 0.01)
      for (const theta of [a, b])
        box(
          p,
          c,
          (r0 + r1) * 0.5 * sin(theta),
          y + h / 2,
          (r0 + r1) * 0.5 * cos(theta),
          0.018,
          h,
          r1 - r0,
          theta
        );
  }
  const white = 0xe5edf7,
    cement = 0xc8d6df,
    slate = 0x577490,
    navy = 0x123555,
    dark = 0x0b2947,
    silver = 0xa6c0d4,
    blue = 0x0966ac,
    guard = 0xffa719,
    amber = 0xe5860b,
    pipe = 0x1185b8,
    deep = 0x084879;
  let seed = 117;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const A = 1.035,
    R = 4.86,
    H = 1.95;
  // Foundation, floor and recessed sludge draw-off
  cyl(fixed, slate, 0, -0.39, 0, 5.45, 0.16, 150, 5.32);
  cyl(fixed, cement, 0, -0.325, 0, 5.51, 0.092, 150);
  band(fixed, white, 5.38, 5.495, -0.29, 0.217);
  revolve(fixed, 0x96acbb, [
    [0.13, -0.257],
    [0.86, -0.09],
    [4.92, 0.04],
    [5.41, 0.04],
    [5.41, -0.276],
  ]);
  band(fixed, navy, 0.14, 0.34, -0.32, 0.045);
  for (let i = 0; i < 24; i++) {
    let a = (i * TAU) / 24;
    bar(
      fixed,
      0x859fb2,
      [sin(a) * 0.86, -0.087, cos(a) * 0.86],
      [sin(a) * 4.92, 0.045, cos(a) * 4.92],
      0.008
    );
  }
  // Feed column and radial ports
  cyl(fixed, blue, 0, 0.76, 0, 0.33, 2.1);
  for (let y of [0.17, 0.31, 0.93, 1.57])
    cyl(fixed, navy, 0, y, 0, 0.398, 0.082);
  for (let i = 0; i < 8; i++) {
    let a = (i * TAU) / 8;
    bar(
      fixed,
      pipe,
      [0, 1.44, 0],
      [0.81 * sin(a), 1.44, 0.81 * cos(a)],
      0.108,
      16
    );
  }
  // Feedwell
  band(fixed, deep, 1.025, 1.075, 0.82, 1.32);
  for (let y of [0.82, 1.4, 2.105]) band(fixed, silver, 1.07, 1.1, y, 0.043);
  ring(fixed, white, 0, 2.155, 0, 1.058, 0.039);
  for (let i = 0; i < 24; i++) {
    let a = (i * TAU) / 24;
    box(
      fixed,
      slate,
      1.08 * sin(a),
      1.49,
      1.08 * cos(a),
      0.024,
      1.28,
      0.025,
      a
    );
  }
  // Channels, level weir, baffles, wall panels, safety rail
  function wall(p: T.Group, start: number, end: number) {
    const b = (c: number, x: number, z: number, y: number, h: number) =>
      band(p, c, x, z, y, h, start, end);
    b(0xb6cbd9, 5.3, 5.47, -0.09, 2.23);
    b(white, 5.282, 5.49, 1.92, 0.23);
    b(0x849eb5, 5.466, 5.48, 0.08, 0.088);
    b(deep, 5.469, 5.48, 1.65, 0.14);
    b(0x58bad1, 5.469, 5.479, 1.797, 0.042);
    b(cement, 4.9, 5.32, 1.39, 0.22);
    b(slate, 4.845, 4.925, 1.5, 0.42);
    b(0x007e9d, 4.917, 5.305, 1.6, 0.145);
    b(0x2cc5d7, 4.93, 5.29, 1.74, 0.018);
    b(0xeafaff, 4.833, 4.921, 1.909, 0.039);
    b(silver, 4.59, 4.635, 1.7, 0.37);
    b(white, 4.582, 4.645, 2.06, 0.035);
    for (let y of [2.36, 2.584])
      ring(p, y > 2.5 ? guard : slate, 0, y, 0, 5.37, 0.024, start, end);
    for (let i = 0; i < 168; i++) {
      let a = (TAU * i) / 168;
      if (a < start) a += TAU;
      if (a >= end) continue;
      const edge = (
        c: number,
        r: number,
        y: number,
        w: number,
        h: number,
        d: number
      ) => box(p, c, sin(a) * r, y, cos(a) * r, w, h, d, a);
      edge(silver, 4.886, 1.948, 0.096, 0.065, 0.047);
      edge(0xa4eff5, 4.925, 1.852, 0.076, 0.187, 0.022);
      if (i % 4 === 0) {
        edge(navy, 5.37, 2.36, 0.038, 0.47, 0.038);
        edge(slate, 5.37, 2.18, 0.082, 0.055, 0.08);
        edge(slate, 4.79, 2.015, 0.048, 0.048, 0.394);
        if (i % 8 === 0) {
          edge(0x839eb2, 5.468, 0.91, 0.018, 1.99, 0.014);
          edge(white, 5.476, 0.91, 0.009, 1.99, 0.014);
        }
      }
    }
  }
  wall(fixed, A, TAU - A);
  wall(full, TAU - A, TAU + A);
  for (let s of [-1, 1]) {
    let a = s * A;
    let xx = sin(a),
      zz = cos(a);
    box(slice, 0x728ca1, 5.386 * xx, 1.04, 5.386 * zz, 0.028, 2.22, 0.183, a);
    box(slice, navy, 5.368 * xx, 2.36, 5.368 * zz, 0.036, 0.48, 0.036, a);
  }
  // Bridge spans both sides of the basin, with grating and diagonal steel webbing
  const bridge = group();
  bridge.rotation.y = -0.32;
  for (let s of [-1, 1]) {
    box(bridge, navy, 0, 2.37, 0.331 * s, 10.95, 0.105, 0.062);
    box(bridge, deep, 0, 2.615, 0.33 * s, 10.95, 0.082, 0.062);
    for (let i = -13; i <= 13; i++) {
      let x = 0.398 * i;
      bar(
        bridge,
        silver,
        [x, 2.405, s * 0.33],
        [x + 0.199, 2.596, s * 0.33],
        0.027
      );
      bar(
        bridge,
        slate,
        [x - 0.199, 2.596, s * 0.33],
        [x, 2.405, s * 0.33],
        0.027
      );
    }
    for (let y of [2.89, 3.12])
      bar(bridge, guard, [-5.45, y, 0.345 * s], [5.45, y, 0.345 * s], 0.024);
    for (let i = -8; i <= 8; i++)
      bar(
        bridge,
        amber,
        [0.68 * i, 2.61, s * 0.345],
        [0.68 * i, 3.12, s * 0.345],
        0.023
      );
    box(bridge, slate, 5.32 * s, 2.23, 0, 0.26, 0.26, 0.7);
    box(bridge, white, 5.32 * s, 2.35, 0, 0.44, 0.09, 0.86);
  }
  box(bridge, slate, 0, 2.622, 0, 10.94, 0.066, 0.66);
  for (let i = -54; i <= 54; i++)
    box(bridge, silver, i * 0.1, 2.662, 0, 0.049, 0.018, 0.65);
  box(bridge, navy, 0, 2.72, 0, 1.38, 0.115, 1.24);
  for (let i = 0; i < 8; i++)
    box(bridge, silver, 0, 2.778, i * 0.143 - 0.5, 1.33, 0.025, 0.104);
  cyl(bridge, white, 0, 2.855, 0, 0.545, 0.128);
  cyl(bridge, blue, 0, 3.018, 0, 0.456, 0.211);
  cyl(bridge, dark, 0, 3.132, 0, 0.47, 0.06);
  cyl(bridge, white, 0, 3.182, 0, 0.43, 0.07);
  cyl(bridge, deep, 0, 3.33, 0, 0.245, 0.25);
  for (let i = 0; i < 7; i++)
    cyl(bridge, blue, 0, 3.235 + i * 0.046, 0, 0.278, 0.023);
  cyl(bridge, white, 0, 3.57, 0, 0.278, 0.11, 48, 0.29);
  for (let i = 0; i < 9; i++)
    box(bridge, navy, 0, 3.628, -0.14 + i * 0.035, 0.315, 0.012, 0.013);
  for (let i = 0; i < 16; i++)
    cyl(
      bridge,
      slate,
      0.49 * sin((TAU * i) / 16),
      2.94,
      0.49 * cos((TAU * i) / 16),
      0.025,
      0.06,
      8
    );
  for (let s of [-1, 1]) {
    box(bridge, slate, s * 0.675, 2.62, 0, 0.08, 0.1, 1.29);
    for (let i of [-1, 1])
      bar(
        bridge,
        navy,
        [s * 0.675, 2.6, 0.61 * i],
        [s * 0.821, 2.148, 0.638 * i],
        0.032
      );
  }
  // Gearbox, instrument enclosure and access stair
  box(bridge, white, 3.94, 2.982, -0.27, 0.56, 0.613, 0.265);
  box(bridge, slate, 3.94, 3.313, -0.27, 0.6, 0.062, 0.32);
  box(bridge, navy, 3.94, 3.047, -0.13, 0.38, 0.19, 0.026);
  box(bridge, 0x00daea, 3.91, 3.048, -0.111, 0.24, 0.11, 0.018);
  for (let i = 0; i < 3; i++)
    bar(
      bridge,
      [guard, blue, 0x00b792][i],
      [3.833 + i * 0.11, 2.83, -0.16],
      [3.833 + i * 0.11, 2.83, -0.11],
      0.029
    );
  for (let s of [-1, 1]) {
    bar(bridge, slate, [-5.55, 0, 0.265 * s], [-5.55, 2.67, 0.265 * s], 0.033);
    bar(
      bridge,
      guard,
      [-5.55, 2.66, 0.265 * s],
      [-5.55, 3.11, 0.265 * s],
      0.035
    );
  }
  for (let i = 0; i < 11; i++)
    bar(
      bridge,
      silver,
      [-5.55, 0.21 + i * 0.222, -0.266],
      [-5.55, 0.21 + i * 0.222, 0.266],
      0.024
    );
  // Rotating sludge collectors
  for (let s of [-1, 1]) {
    const along = (u: number, h: number): Point => [u * s, h + u * 0.038, 0];
    bar(rotor, deep, along(0.1, 0.15), along(4.63, 0.15), 0.052);
    bar(rotor, blue, along(0.1, 0.47), along(4.63, 0.47), 0.052);
    for (let i = 0; i < 12; i++) {
      let a = i * 0.35 + 0.35;
      bar(rotor, slate, along(a, 0.15), along(a + 0.175, 0.47), 0.025);
      bar(rotor, silver, along(a + 0.175, 0.47), along(a + 0.35, 0.15), 0.024);
      box(
        rotor,
        deep,
        (a + 0.18) * s,
        0.035 + 0.038 * a,
        0,
        0.39,
        0.14,
        0.087,
        -0.27
      );
    }
    bar(rotor, slate, [0.21 * s, 0.745, 0], [4.55 * s, 0.64, 0], 0.037);
  }
  for (let x of [-0.236, 0.236])
    for (let z of [-0.236, 0.236])
      bar(rotor, navy, [x, 0.25, z], [x, 2.47, z], 0.04);
  cyl(rotor, slate, 0, 2.17, 0, 0.15, 0.94);
  // Smooth water, the visible section and the blanket
  const U = {
    time: { value: 0 },
    load: { value: 0 },
    tint: { value: id === "primary" ? 0.61 : id === "secondary" ? 0.09 : 0.0 },
  };
  const ocean = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: U,
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v; uniform float time,load,tint;
  void main(){
   vec2 p=v.xz;float r=length(p);float t=time*.91;
   float line=sin(p.x*8.+t+sin(4.*p.y))*.19+sin(p.y*22.-t*2.+p.x*3.1)*.18+sin(p.y*12.1+sin(p.x*5.3+t)*2.+t)*.33+sin(41.*r-t*3.)*.1;
   float glint=smoothstep(.52,.8,line)*.46;
   float edge=clamp((r-1.)*.285,0.,1.);
   vec3 c=mix(vec3(.005,.16,.35),vec3(.008,.59,.70),edge*.92+.08);
   c=mix(c,vec3(.18,.37,.26),tint+load*0.45);
   c+=vec3(.18,.25,.28)*(line*.39+.12)+vec3(glint);
   c+=vec3(.015,.165,.174)*smoothstep(.91,1.,sin(20.*r-t*3.+line))*.66;
   c*=.72+.28*smoothstep(.0,.45,abs(p.y+.239*p.x+.32));
   c*=.79+.21*smoothstep(.0,.36,abs(r-1.09));
   c+=vec3(.26,.38,.39)*smoothstep(4.65,4.84,r);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`,
  });
  revolve(
    wet,
    ocean,
    [
      [1.075, H],
      [R, H],
    ],
    A,
    TAU - A
  );
  revolve(
    full,
    ocean,
    [
      [1.075, H],
      [R, H],
    ],
    -A,
    A
  );
  revolve(wet, ocean, [
    [0.14, 1.986],
    [1.028, 1.986],
  ]);
  const mud = group();
  // The floor at the section gauge is the reference for blanket readings.
  const sludge = id === "settling" ? 0xb5906a : 0x996344;
  const faces: T.Mesh[] = [];
  for (let s of [-1, 1]) {
    const a = s * A;
    const b = group(slice);
    b.rotation.y = a;
    const wallMesh = new T.Mesh(
      new T.PlaneGeometry(R - 1.08, 1),
      new T.ShaderMaterial({
        uniforms: U,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 p;uniform float load,tint;void main(){
   vec3 c=mix(vec3(.016,.14,.24),vec3(.008,.55,.74),p.y);
   c=mix(c,vec3(.29,.32,.18),tint+load*.38);
   c+=vec3(.066,.25,.29)*smoothstep(.93,1.,p.y);
   gl_FragColor=vec4(c,.81);
   #include <colorspace_fragment>
  }`,
      })
    );
    wallMesh.position.set(0, 1, (R + 1.08) / 2);
    wallMesh.rotation.y = PI / 2;
    faces.push(wallMesh);
    b.add(wallMesh);
    bar(b, 0x9eeaf7, [0, H, 1.06], [0, H, R], 0.022);
    const strata = group(mud);
    strata.rotation.y = a;
    for (let i = 0; i < 7; i++) {
      let k = i / 7;
      box(
        strata,
        [0x4f372e, 0x634635, 0x785036, 0x865638, 0x99633c, 0xa57548, 0xbc9368][
          i
        ],
        0,
        k + 0.075,
        (R + 0.35) / 2,
        0.022,
        0.153,
        R - 0.35
      );
    }
  }
  revolve(
    mud,
    sludge,
    [
      [0.37, 1],
      [R, 1],
    ],
    A,
    TAU - A
  );
  revolve(
    mud,
    sludge,
    [
      [R, 1],
      [R, -0.06],
    ],
    A,
    TAU - A
  );
  const ruler = group(slice);
  ruler.rotation.y = -A;
  box(ruler, navy, 0.064, 1, 3.79, 0.048, 1.94, 0.134);
  for (let n = 0; n <= 8; n++)
    box(
      ruler,
      white,
      0.093,
      0.033 + n * 0.2155,
      3.79,
      0.015,
      0.025,
      n % 2 === 0 ? 0.134 : 0.068
    );
  // combine geometry to keep each animation frame light
  if (id === "primary") {
    // A skimmer on the rotating cage runs inside the stationary scum baffle.
    bar(rotor, navy, [0.28, 2.21, 0], [4.52, 2.21, 0], 0.05);
    for (const x of [1.48, 3.08, 4.33])
      bar(rotor, slate, [x, 2.22, 0], [x, 1.95, 0], 0.034);
    box(rotor, amber, 2.85, 1.975, 0, 3.3, 0.155, 0.056);
  }
  for (const [holder, batch] of solids) {
    const part = batch.build(holder, holder === rotor);
    part.material.side = T.DoubleSide;
  }
  // suspended floc, particles following the flow, and floating streaks
  function dots(n: number, rad: number, color: number, par: T.Group) {
    let m = new T.InstancedMesh(
      new T.IcosahedronGeometry(rad, 0),
      new T.MeshBasicMaterial({ color }),
      n
    );
    par.add(m);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return m;
  }
  const bubbles = dots(370, 0.023, 0xcefbff, wet),
    floc = dots(460, 0.032, id === "settling" ? 0xc79253 : 0x9a6038, slice),
    carry = dots(136, 0.039, 0x8a582f, wet),
    lightdots = dots(132, 0.027, 0xe3b97d, slice);
  const dp = new T.Object3D();
  function particle(
    m: T.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    s: number,
    l = 1,
    a = 0
  ) {
    dp.position.set(x, y, z);
    dp.scale.set(s * l, s * 0.82, s);
    dp.rotation.y = a;
    dp.updateMatrix();
    m.setMatrixAt(i, dp.matrix);
  }
  const seeds = Array.from({ length: 540 }, () => [
    rnd(),
    rnd(),
    rnd(),
    rnd(),
    rnd(),
  ]);
  function move(
    now: number,
    bh: number,
    load: number,
    cut: boolean,
    elapsed: number
  ) {
    for (let i = 0; i < bubbles.count; i++) {
      let [u, v, q, w, h] = seeds[i],
        a = u * TAU,
        r = i % 3 ? 1.14 + ((v + elapsed * 0.076) % 1) * 3.45 : 4.65 + 0.17 * q;
      particle(
        bubbles,
        i,
        sin(a) * r,
        H + 0.009,
        cos(a) * r,
        !cut || cos(a) < cos(A)
          ? (0.25 + h * 0.51) * (0.83 + 0.17 * cos(now * 2 + 4 * q))
          : 0,
        1.2 + 3 * w,
        a
      );
    }
    for (let m of [floc, lightdots])
      for (let i = 0; i < m.count; i++) {
        let [u, v, q, w, h] = seeds[m === floc ? i : 516 - i],
          s = i % 2 ? 1 : -1,
          r = 1.11 + u * 3.71,
          a = (A - 0.009) * s;
        const y = bh * (0.68 + q * 0.37);
        const pos =
          m === floc
            ? bh +
              (H - 0.045 - bh) *
                ((q + 1 - ((now * (0.031 + w * 0.025)) % 1)) % 1)
            : y;
        particle(
          m,
          i,
          sin(a) * r,
          pos,
          cos(a) * r,
          m === floc && v > 0.24 + load * 0.7 && pos > bh + 0.12
            ? 0
            : 0.32 + 0.64 * h,
          1 + q * 0.68,
          -0.3
        );
      }
    for (let i = 0; i < carry.count; i++) {
      const [u, v, , , h] = seeds[i],
        a = u * TAU,
        r = 4 + ((v + elapsed * 0.15) % 1) * 1.21;
      particle(
        carry,
        i,
        sin(a) * r,
        r < 4.9 ? H + 0.035 : 1.798,
        cos(a) * r,
        h < Math.max(0, (load - 0.43) * 1.72) && (!cut || cos(a) < cos(A))
          ? 1.15
          : 0,
        1.5,
        a
      );
    }
    for (let m of [bubbles, floc, lightdots, carry])
      m.instanceMatrix.needsUpdate = true;
  }

  const anchor = (x: number, y: number, z: number): Point => [
    x * scale,
    y * scale + offset,
    z * scale,
  ];
  const pins: Point[] = [
    anchor(0.68, 1.72, 0.82),
    anchor(-2.35, 0.4, 1.4),
    anchor(4.61, 2.05, 1.97),
    anchor(0, 3.49, 0),
  ];
  let last = 0,
    throughput = 0;
  const tick: Section["tick"] = (time, level, cut, fault) => {
    // Only a measured blanket scenario raises the solids layer. Changing forward
    // flow alone changes travel speed without asserting solids carryover.
    const load = id === "secondary" && fault === "blanket" ? 0.86 : 0;
    const bh =
      (id === "primary" ? 0.36 : id === "settling" ? 0.19 : 0.26) + load;
    mud.scale.y = bh;
    mud.visible = slice.visible = cut;
    full.visible = !cut;
    const angle = -time * 0.099 - 0.669;
    rotor.rotation.y = angle;

    pins[1][1] = (bh + 0.06) * scale + offset;
    for (const m of faces) {
      m.scale.y = H - bh;
      m.position.y = (H + bh) * 0.5;
    }
    U.time.value = time;
    U.load.value = load;
    throughput =
      time < last
        ? time * (1 + level)
        : throughput + (time - last) * (1 + level);
    last = time;
    move(time, bh, load, cut, throughput);
  };
  tick(0, 0, true);
  return { root, pins, tick };
}
