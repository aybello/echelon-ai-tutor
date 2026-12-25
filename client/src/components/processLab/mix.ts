import * as THREE from "three";
import { Kit } from "./kit";

type Surface = (
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  hex: number
) => void;
const pi = Math.PI,
  Q = pi / 2,
  tau = 2 * pi,
  level = 1.05;
const navy = 0x203a54,
  iron = 0x476479,
  zinc = 0xa6bcc8,
  steel = 0xd3e2e8;
const blue = 0x167cce,
  darkBlue = 0x125193,
  yellow = 0xffb222,
  white = 0xf4f6f3;

function shell(k: Kit, water: Surface, color: number) {
  k.box(0, 0.06, 0, 5.94, 0.12, 3.7, 0x8298a2);
  k.box(0, 0.153, 0, 5.57, 0.09, 3.31, 0xa9babf);
  function wall(x: number, z: number, w: number, d: number) {
    k.box(x, 0.625, z, w, 1.01, d, 0xd6dedf);
    k.box(x, 1.135, z, w + 0.006, 0.024, d + 0.006, 0x94a8af);
    k.box(x, 1.18, z, w + 0.034, 0.068, d + 0.034, white);
  }
  for (const s of [-1, 1]) {
    wall(0, s * 1.71, 5.84, 0.16);
    wall(s * 2.84, 0, 0.16, 3.26);
    // Formwork joints and tie holes on the outer faces.
    for (let i = -2; i <= 2; i++) {
      const x = i * 1.16;
      if (i < 2) k.box(x + 0.58, 0.628, s * 1.791, 0.012, 1, 0.005, 0xacbec4);
      for (const y of [0.36, 0.88])
        for (const dx of [-0.36, 0.36])
          k.cyl(x + dx, y, s * 1.791, 0.018, 0.006, 0xa6b7bc, 8, Q);
    }
    for (const z of [-1, 1])
      k.box(2.921 * s, 0.628, z, 0.004, 1, 0.012, 0xacbec4);
    k.cyl(2.751 * s, 0.68, 0, 0.225, 0.046, iron, 24, 0, 0, Q);
    k.cyl(2.723 * s, 0.68, 0, 0.15, 0.02, navy, 20, 0, 0, Q);
  }
  // Access ladder and returns fixed to the outer coping.
  for (const x of [2.21, 2.52]) {
    k.cyl(x, 0.79, 1.929, 0.023, 1.38, yellow, 10);
    for (const h of [0.273, 1.09])
      k.rod([x, h, 1.93], [x, h, 1.784], 0.021, iron, 8);
    k.pipe(
      [
        [x, 1.46, 1.929],
        [x, 1.561, 1.874],
        [x, 1.561, 1.766],
        [x, 1.468, 1.71],
        [x, 1.204, 1.71],
      ],
      0.023,
      yellow,
      12
    );
  }
  for (let i = 0; i < 7; i++)
    k.rod(
      [2.21, 0.156 + i * 0.159, 1.929],
      [2.52, 0.156 + i * 0.159, 1.929],
      0.018,
      steel,
      8
    );
  water(0, level, 0, 5.53, 3.27, color);
}

// A steel maintenance bridge with grating and a two-bar handrail.
function bridge(k: Kit, x: number, z: number, span: number, d: number) {
  for (const s of [-1, 1])
    k.box(x, 1.292, z + s * (d / 2 - 0.045), span, 0.156, 0.09, navy);
  k.box(x, 1.359, z, span, 0.045, d, iron);
  const n = Math.floor(span / 0.091);
  for (let j = 0; j < n; j++)
    k.box(
      x + span * ((j + 0.5) / n - 0.5),
      1.393,
      z,
      (span / n) * 0.65,
      0.023,
      d,
      zinc
    );
  rail(
    k,
    x - span / 2 + 0.04,
    z - d / 2 + 0.035,
    x + span / 2 - 0.04,
    z - d / 2 + 0.035,
    1.405
  );
}
function rail(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  h: number
) {
  const bays = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.94);
  for (let i = 0; i <= bays; i++) {
    const x = x0 + ((x1 - x0) * i) / bays,
      z = z0 + ((z1 - z0) * i) / bays;
    k.box(x, h + 0.016, z, 0.075, 0.032, 0.075, iron);
    k.cyl(x, h + 0.231, z, 0.019, 0.455, yellow, 8);
  }
  for (const y of [h + 0.22, h + 0.45])
    k.rod([x0, y, z0], [x1, y, z1], 0.019, yellow, 8);
}

function drive(k: Kit, x: number, z: number, large: boolean) {
  const r = large ? 0.245 : 0.157;
  k.box(x, 1.447, z, 2.64 * r, 0.09, 2.64 * r, navy);
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      k.cyl(x + r * dx, 1.51, z + r * dz, 0.024, 0.04, zinc, 6);
  k.cyl(x, 1.576, z, 1.14 * r, 0.17, darkBlue);
  k.cyl(x, 1.668, z, 1.23 * r, 0.05, steel);
  const h = large ? 0.5 : 0.34;
  k.cyl(x, 1.685 + h / 2, z, r, h, blue);
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14;
    k.box(
      x + Math.sin(a) * r,
      1.68 + h / 2,
      z + Math.cos(a) * r,
      0.025,
      h * 0.86,
      0.062,
      darkBlue,
      0,
      a
    );
  }
  k.box(x + r, 1.675 + h * 0.6, z, r * 0.64, h * 0.46, r * 0.98, blue);
  k.cyl(x, 1.7 + h, z, r * 1.11, 0.072, blue);
  k.cyl(x, 1.739 + h, z, r * 0.76, 0.012, navy);
  for (let i = -2; i <= 2; i++)
    k.box(x + i * r * 0.24, 1.75 + h, z, 0.014, 0.012, r * 1.12, zinc);
}

function aeration(parent: THREE.Group, k: Kit) {
  // Two banks fed by a central air header. Each drop leg tees into
  // a floor lateral with a pair of membrane diffusers either side.
  k.box(0, 0.704, 0, 4.55, 1, 0.126, 0xcbd8da);
  k.box(0, 1.201, 0, 4.57, 0.05, 0.19, white);
  k.box(-2.36, 1.266, 0, 1.09, 0.103, 3.55, iron);
  k.box(-2.36, 1.334, 0, 1.09, 0.048, 3.55, steel);
  rail(k, -2.84, -1.69, -2.84, 1.69, 1.358);
  for (const s of [-1, 1]) rail(k, -1.86, s * 0.51, -1.86, s * 1.69, 1.358);
  // Blower on isolation mounts with a finned motor, inlet and volute.
  k.box(-2.38, 1.418, -0.186, 0.862, 0.12, 1.92, navy);
  k.cyl(-2.38, 1.795, -0.572, 0.32, 0.851, blue, 28, Q);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    k.box(
      -2.38 + 0.32 * Math.sin(a),
      1.795 + 0.32 * Math.cos(a),
      -0.585,
      0.026,
      0.069,
      0.639,
      darkBlue,
      0,
      0,
      -a
    );
  }
  k.cyl(-2.38, 1.795, -1.012, 0.344, 0.121, darkBlue, 28, Q);
  k.cyl(-2.38, 1.831, 0.144, 0.415, 0.55, white, 32, Q);
  k.cyl(-2.38, 1.831, 0.439, 0.329, 0.078, iron, 32, Q);
  k.cyl(-2.38, 1.831, 0.484, 0.255, 0.055, navy, 28, Q);
  for (let i = -3; i <= 3; i++)
    k.box(
      -2.38,
      1.831 + i * 0.061,
      0.516,
      2 * Math.sqrt(0.25 ** 2 - (i * 0.061) ** 2),
      0.022,
      0.024,
      zinc
    );
  k.pipe(
    [
      [-2.12, 1.969, 0],
      [-1.823, 1.969, 0],
      [-1.69, 1.889, 0],
      [-1.64, 1.54, 0],
      [-1.55, 1.435, 0],
      [-1.39, 1.431, 0],
    ],
    0.086,
    zinc
  );
  k.rod([-1.39, 1.431, 0], [2.32, 1.431, 0], 0.086, zinc, 18);
  const sources: [number, number][] = [];
  for (const x of [-1.22, -0.11, 1, 2.11]) {
    k.box(x, 1.303, 0, 0.096, 0.169, 0.158, iron);
    k.cyl(x - 0.142, 1.431, 0, 0.114, 0.074, darkBlue, 16, 0, 0, Q);
    for (const s of [-1, 1]) {
      k.pipe(
        [
          [x, 1.431, 0],
          [x, 1.431, s * 0.191],
          [x, 1.385, s * 0.29],
          [x, 1.26, s * 0.325],
          [x, 1.14, s * 0.325],
        ],
        0.046,
        steel,
        12
      );
      k.cyl(x, 0.73, s * 0.325, 0.046, 0.832, steel, 12);
      k.cyl(x, 1.193, s * 0.325, 0.065, 0.09, blue, 12);
      k.rod([x, 0.31, s * 0.325], [x, 0.31, s * 1.18], 0.049, zinc);
      for (const z of [0.576, 1.121]) {
        k.rod([x - 0.268, 0.31, s * z], [x + 0.268, 0.31, s * z], 0.04, zinc);
        for (const dx of [-0.268, 0.268]) {
          k.cyl(x + dx, 0.342, s * z, 0.142, 0.068, iron, 16);
          k.cyl(x + dx, 0.38, s * z, 0.118, 0.018, steel, 16);
          sources.push([x + dx, s * z]);
        }
      }
    }
  }
  // Reuse one sphere and one transform for the entire air curtain. The
  // bubbles widen into small patches of foam as they break the surface.
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 5),
    new THREE.MeshPhongMaterial({
      color: 0xe0fffa,
      specular: 0xffffff,
      shininess: 85,
    }),
    sources.length * 17
  );
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubbles.frustumCulled = false;
  parent.add(bubbles);
  const matrix = new THREE.Matrix4();
  return (time: number) => {
    for (let i = 0; i < bubbles.count; i++) {
      const [x, z] = sources[i % sources.length];
      const age = (time * (0.65 + 0.19 * Math.cos(i * 25)) + i * 0.618034) % 1;
      const a = 2.4 * i + age * 1.6 + 0.28 * Math.sin(6 * age + i);
      const radius = 0.035 + (0.096 + 0.081 * Math.sin(7 * i)) * age;
      const size =
        (0.029 + 0.012 * Math.cos(i * 5)) *
        Math.max(0.001, Math.min(1, age * 11, (1 - age) * 9));
      const foam = age > 0.72;
      const height = foam
        ? level + 0.011 + 0.019 * Math.sin((age - 0.72) * 11)
        : 0.405 + 0.898 * age;
      matrix.makeScale(size, foam ? size * 0.65 : size, size);
      matrix.setPosition(
        x + radius * Math.sin(a),
        height,
        z + radius * Math.cos(a)
      );
      bubbles.setMatrixAt(i, matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
}

function flocculation(parent: THREE.Group, k: Kit) {
  // Alternating openings route the water through three successively
  // gentler cells. The rotating flocs get larger along the train.
  for (const s of [-1, 1]) {
    k.box(0.92 * s, 0.68, 0.31 * s, 0.094, 0.97, 2.65, 0xd6dfe0);
    k.box(0.92 * s, 1.175, 0.31 * s, 0.14, 0.078, 2.65, white);
  }
  bridge(k, 0, 0, 5.8, 0.54);
  const rates = [0.72, -0.49, 0.31];
  const rotors = [-1.84, 0, 1.84].map((x, i) => {
    drive(k, x, 0, false);
    const rotor = new Kit();
    rotor.cyl(0, 0.805, 0, 0.05, 1.13, zinc);
    for (const y of [0.424, 0.937]) {
      rotor.cyl(0, y, 0, 0.095, 0.103, navy);
      rotor.box(0, y, 0, 1.48, 0.058, 0.067, steel);
    }
    for (const s of [-1, 1])
      for (const r of [0.419, 0.654]) {
        rotor.box(s * r, 0.686, 0, 0.145, 0.59, 0.048, 0xeac27a);
        rotor.box(s * r, 0.984, 0, 0.144, 0.027, 0.061, white);
      }
    for (let j = 0; j < 23; j++) {
      const a = 2.397 * j + i,
        r = 0.276 + 0.475 * ((j * 0.772) % 1);
      const size = (0.014 + 0.006 * i) * (1 + 0.38 * Math.sin(j * 3.9));
      rotor.ball(
        r * Math.cos(a),
        1.024 + 0.018 * Math.sin(7.4 * j),
        r * Math.sin(a),
        size * 1.28,
        size,
        size,
        0xffdc94
      );
    }
    const mesh = rotor.build(parent, true);
    mesh.position.x = x;
    return mesh;
  });
  return (time: number) =>
    rotors.forEach((mesh, i) => {
      mesh.rotation.y = 1.05 + i * 1.31 + time * rates[i];
    });
}

function rapidMix(parent: THREE.Group, k: Kit) {
  const x = 0.36;
  bridge(k, 0, 0, 5.8, 0.76);
  drive(k, x, 0, true);
  // A small day tank and metering pump on the inlet-side service deck.
  k.box(-2.097, 1.262, -0.882, 1.58, 0.096, 1.708, iron);
  k.box(-2.097, 1.329, -0.882, 1.58, 0.064, 1.708, zinc);
  rail(k, -2.82, -1.68, -1.37, -1.68, 1.361);
  const tx = -2.22,
    tz = -0.98;
  k.cyl(tx, 1.419, tz, 0.527, 0.12, navy);
  k.cyl(tx, 1.892, tz, 0.469, 0.889, white, 36);
  k.cyl(tx, 2.393, tz, 0.469, 0.125, white, 36, 0, 0, 0, 0.303);
  k.cyl(tx, 2.498, tz, 0.155, 0.089, darkBlue);
  for (const y of [1.592, 2.207]) k.cyl(tx, y, tz, 0.476, 0.054, blue, 36);
  k.box(tx, 1.89, tz + 0.465, 0.087, 0.531, 0.048, iron);
  k.box(tx, 1.806, tz + 0.494, 0.044, 0.313, 0.018, 0x38d6eb);
  k.box(-1.551, 1.542, -0.699, 0.312, 0.36, 0.339, darkBlue);
  k.cyl(-1.551, 1.542, -0.496, 0.114, 0.112, yellow, 16, Q);
  k.rod([-1.858, 1.593, -0.699], [-1.67, 1.593, -0.699], 0.034, iron);
  k.pipe(
    [
      [-1.551, 1.591, -0.51],
      [-1.551, 1.725, 0.286],
      [-1.506, 1.725, 0.53],
      [-1.319, 1.725, 0.563],
      [-0.474, 1.725, 0.563],
      [-0.368, 1.631, 0.563],
      [-0.368, 1.265, 0.563],
    ],
    0.033,
    yellow
  );
  k.cyl(-0.368, 1.247, 0.563, 0.057, 0.083, iron, 12);
  k.cyl(-0.368, 1.125, 0.563, 0.021, 0.19, 0xb5ffff, 10);
  k.ring(-0.368, 1.065, 0.563, 0.09, 0.011, 0xdffffd, Q);
  for (const s of [-1, 1])
    for (const dx of [-1.114, 1.114]) {
      k.box(x + dx, 0.678, s * 1.399, 0.07, 0.944, 0.466, iron);
      k.box(x + dx, 1.151, s * 1.399, 0.098, 0.052, 0.466, zinc);
    }
  const turbine = new Kit();
  turbine.cyl(0, 0.953, 0, 0.076, 0.902, steel);
  turbine.cyl(0, 0.628, 0, 0.172, 0.227, navy);
  for (let i = 0; i < 4; i++) {
    const a = i * Q;
    const blade = new THREE.BoxGeometry(0.528, 0.071, 0.225)
      .rotateX(0.66)
      .translate(0.376, 0.622, 0)
      .rotateY(a);
    turbine.add(blade, white);
  }
  const impeller = turbine.build(parent, true);
  impeller.position.x = x;
  // Broken arcs of foam trace the surface current at a fraction of
  // the impeller speed. The injector ripple above stays stationary.
  const eddy = new Kit();
  for (let j = 0; j < 9; j++) {
    const r = 0.169 + j * 0.097,
      a = j * 2.4;
    const arc = new THREE.TorusGeometry(
      r,
      0.009 + 0.004 * Math.cos(j * 2),
      5,
      16,
      0.53 + 0.67 * (j % 3)
    );
    eddy.add(
      arc
        .rotateZ(a)
        .rotateX(Q)
        .translate(0, level + 0.012, 0),
      j % 3 ? 0xaff2ed : 0xfaffff
    );
    for (let i = 0; i < 5; i++) {
      const theta = a - 0.12 * i,
        dr = r + 0.037 * Math.sin(i * 3.5 + j);
      eddy.ball(
        dr * Math.cos(theta),
        level + 0.012,
        dr * Math.sin(theta),
        0.021,
        0.013,
        0.021,
        white
      );
    }
  }
  const foam = eddy.build(parent, true);
  foam.position.x = x;
  return (time: number) => {
    impeller.rotation.y = -time * 7.4;
    foam.rotation.y = -time * 1.36;
  };
}

export function buildMix(
  parent: THREE.Group,
  type: "aeration" | "floc" | "rapid",
  water: Surface
): (seconds: number) => void {
  const k = new Kit();
  shell(
    k,
    water,
    type === "aeration" ? 0x6dafa0 : type === "floc" ? 0x55b8bd : 0x25b9d4
  );
  const animate =
    type === "aeration"
      ? aeration(parent, k)
      : type === "floc"
        ? flocculation(parent, k)
        : rapidMix(parent, k);
  k.build(parent);
  animate(0);
  return animate;
}
