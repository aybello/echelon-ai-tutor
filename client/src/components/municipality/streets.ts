import * as T from "three";
import { Kit } from "../processLab/kit";

// All locations use one street grid. The route overlay sits above the road
// surface for readability. Underground mode exposes the buried alignment.
const grey = 0x506478,
  steel = 0x284b65,
  ink = 0x143555,
  cream = 0xfaf5dd,
  stone = 0xd1c6a9,
  white = 0xf7fbff,
  blue = 0x2077bd,
  gold = 0xffc145,
  brick = 0xc26042,
  glass = 0x42718c,
  grass = 0x8cbd76,
  half = Math.PI / 2;
const roofs = [0x274760, 0xbc573d, 0x527487, 0x363e57, 0x428687];
const walls = [0xfff2d9, 0xe3e9ec, 0xf5dac0, 0xf1ede2, 0x9fc7d2];

function home(k: Kit, x: number, z: number, i: number, scale = 1) {
  const colour = walls[(i * 3) % 5],
    roof = roofs[i % 5];
  const h = scale * (i % 3 === 1 ? 1.45 : 1.02),
    d = 1.54 * scale,
    w = 1.9 * scale;
  k.box(x, 0.065, z, w + 0.12, 0.13, d + 0.14, grey);
  k.box(x, h / 2 + 0.1, z, w, h, d, colour);
  k.box(x, h + 0.08, z, w + 0.14, 0.12, d + 0.15, cream);
  const angle = 0.55;
  for (const dir of [-1, 1]) {
    k.box(
      x + (dir * (w + 0.18)) / 4,
      h + 0.1 + ((w + 0.18) * Math.tan(angle)) / 4,
      z,
      (w + 0.18) / (2 * Math.cos(angle)),
      0.13,
      d + 0.24,
      roof,
      0,
      0,
      -dir * angle
    );
    for (let j = 0; j < 2; j++) {
      const side = z + (j - 0.5) * d * 0.47;
      k.box(x + (dir * w) / 2, h * 0.65, side, 0.055, 0.34, 0.36, glass);
      k.box(
        x + dir * (w / 2 + 0.03),
        h * 0.65 - 0.2,
        side,
        0.07,
        0.06,
        0.43,
        white
      );
    }
    const pediment = new T.Shape();
    pediment.moveTo(-w / 2, 0);
    pediment.lineTo(0, w * 0.306);
    pediment.lineTo(w / 2, 0);
    k.add(
      new T.ShapeGeometry(pediment)
        .rotateY(dir > 0 ? 0 : Math.PI)
        .translate(x, h + 0.09, z + (dir * d) / 2),
      colour
    );
    const front = z + dir * (d / 2 + 0.02);
    k.box(x, h + 0.28, front, 0.26, 0.24, 0.05, cream);
    k.box(x, h + 0.28, front + dir * 0.02, 0.18, 0.17, 0.05, glass);
    k.box(x, 0.41, front, 0.36, 0.69, 0.052, roof);
    k.box(x, 0.09, front + dir * 0.124, 0.56, 0.1, 0.25, white);
    for (const a of [-1, 1]) {
      const cx = x + a * w * 0.3;
      for (const y of h > 1.32 ? [0.49, 1.14] : [0.64]) {
        k.box(cx, y, front, 0.43, 0.42, 0.05, white);
        k.box(cx, y, front + dir * 0.018, 0.34, 0.34, 0.06, glass);
        k.box(cx, y, front + dir * 0.05, 0.035, 0.34, 0.02, cream);
      }
    }
  }
  k.box(x - w * 0.32, h + 0.47, z - 0.32, 0.25, 0.85, 0.25, brick);
  k.box(x - w * 0.32, h + 0.89, z - 0.32, 0.31, 0.1, 0.31, cream);
}

function building(
  k: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  floors: number,
  c: number
) {
  const h = floors * 0.67 + 0.16;
  k.box(x, h / 2, z, w, h, d, c);
  for (let j = 0; j < floors; j++) {
    const y = 0.48 + j * 0.67;
    k.box(x, y, z, w + 0.04, 0.39, d + 0.04, glass);
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 4; i++)
        k.box(x + (i / 4 - 0.5) * w, y, z + (sign * d) / 2, 0.1, 0.42, 0.1, c);
      for (let i = 0; i <= 3; i++)
        k.box(x + (sign * w) / 2, y, z + (i / 3 - 0.5) * d, 0.11, 0.44, 0.1, c);
    }
    k.box(x, y + 0.23, z, w + 0.12, 0.08, d + 0.12, white);
  }
  k.box(x, h + 0.07, z, w + 0.08, 0.14, d + 0.08, grey);
  k.box(x, h + 0.16, z, w - 0.2, 0.07, d - 0.2, 0xb5c2c7);
  k.box(x - w * 0.2, h + 0.32, z, 0.72, 0.32, 0.62, white);
  k.cyl(x - w * 0.2, h + 0.49, z, 0.23, 0.06, grey, 12);
  k.box(x, h + 0.26, z - 0.4, 0.48, 0.15, 0.43, steel);
  k.box(x, 0.38, z + d / 2, 0.72, 0.76, 0.1, ink);
  k.box(x, 0.83, z + d / 2, 0.99, 0.095, 0.54, white);
}
function vehicle(k: Kit, x: number, z: number, c: number, van = false) {
  k.box(x, 0.235, z, 1.05, 0.24, 0.54, c);
  k.box(x - 0.04, 0.411, z, 0.69, 0.228, 0.495, ink);
  k.box(x - 0.04, 0.544, z, 0.64, 0.064, 0.504, c);
  k.box(x - 0.02, 0.425, z, 0.05, 0.232, 0.513, c);
  if (van) k.box(x - 0.24, 0.49, z, 0.62, 0.42, 0.57, cream);
  for (const s of [-1, 1]) {
    k.box(x + 0.515, 0.25, z + 0.16 * s, 0.04, 0.08, 0.11, cream);
    k.box(x - 0.515, 0.25, z + 0.16 * s, 0.04, 0.08, 0.11, 0xe13d21);
    for (const end of [-1, 1]) {
      k.cyl(x + end * 0.32, 0.139, z + s * 0.26, 0.127, 0.09, ink, 10, half);
      k.cyl(x + end * 0.32, 0.139, z + s * 0.312, 0.066, 0.024, white, 8, half);
    }
  }
}

export function streets(site: T.Group) {
  const earth = new Kit(),
    base = new Kit(),
    k = new Kit(),
    buildings = new Kit(),
    asphalt = new Kit();
  let seed = 819;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees = (x: number, z: number, size: number, leafy = false) => {
    const h = size * (1.1 + rand() * 0.44);
    const c = [0x227560, 0x27916b, 0x287753, 0x649d56, 0x478958][
      Math.floor(rand() * 5)
    ];
    buildings.cyl(x, h * 0.32, z, 0.073, h * 0.6, 0x795731, 7);
    if (leafy) {
      buildings.add(
        new T.DodecahedronGeometry(0.39)
          .scale(size, h * 0.79, size)
          .translate(x, h * 0.68, z),
        c
      );
      buildings.add(
        new T.DodecahedronGeometry(0.28)
          .scale(size, h * 0.84, size)
          .translate(x + 0.04, h * 0.91, z),
        0x82b953
      );
    } else {
      for (let i = 0; i < 3; i++)
        buildings.cyl(
          x,
          h * (0.51 + i * 0.21),
          z,
          (0.405 - i * 0.074) * size,
          h * 0.54,
          i === 2 ? 0x439567 : c,
          9,
          0,
          0,
          0,
          0.015
        );
    }
  };
  // Cut earth edges and a stream crossed by two bridges.
  earth.box(0, -1.48, 0, 29.5, 0.24, 16.35, 0x354f67);
  earth.box(0, -0.95, 0, 29.4, 0.86, 16.25, 0xa98058);
  earth.box(0, -0.58, 0, 29.38, 0.21, 16.24, 0xc39b71);
  earth.box(0, -1.19, 0, 29.424, 0.062, 16.259, 0xe1bc85);
  for (const [x, w] of [
    [-2.83, 23.72],
    [12.76, 3.86],
  ]) {
    base.box(x, -0.34, 0, w, 0.43, 16.2, 0x896748);
    base.box(x, -0.081, 0, w, 0.16, 16.2, grass);
  }
  base.box(9.93, -0.455, 0, 1.98, 0.17, 16.21, 0x24a3be);
  for (let i = 0; i < 60; i++)
    base.box(
      9.24 + rand() * 1.34,
      -0.36,
      rand() * 15.4 - 7.7,
      0.035,
      0.01,
      rand() * 0.49 + 0.13,
      i % 3 ? 0x7ad2d5 : 0xceefeb
    );
  for (const x of [9.05, 10.79]) {
    for (let i = 0; i < 35; i++)
      base.add(
        new T.DodecahedronGeometry(0.19 + rand() * 0.12)
          .scale(1, 0.78, 1.24)
          .translate(x, -0.21, i * 0.46 - 7.88),
        i % 3 ? 0xa3a694 : 0x808a82
      );
  }
  earth.build(site);
  const surface = base.build(site);
  for (const x of [-8.4, -1, 6.2]) {
    asphalt.box(x, 0.004, 0, 2.06, 0.065, 16.26, 0xdce1d9);
    asphalt.box(x, 0.03, 0, 1.55, 0.034, 16.26, grey);
    for (let j = -8; j < 8; j++)
      asphalt.box(x, 0.053, j + 0.5, 0.037, 0.014, 0.5, 0xf8df95);
  }
  for (const z of [-3, 3.1]) {
    asphalt.box(0, 0.043, z, 29.5, 0.055, 2.05, 0xdce1d9);
    asphalt.box(0, 0.066, z, 29.5, 0.041, 1.58, grey);
    for (let i = -14; i <= 14; i++)
      asphalt.box(i, 0.09, z, 0.52, 0.015, 0.04, 0xffe9b2);
    for (const x of [-8.4, -1, 6.2]) {
      asphalt.box(x, 0.07, z, 1.55, 0.045, 2.12, grey);
      for (const a of [-1, 1])
        for (let i = -2; i <= 2; i++) {
          asphalt.box(
            x + a * 1.12,
            0.104,
            z + i * 0.267,
            0.25,
            0.012,
            0.14,
            cream
          );
          asphalt.box(
            x + i * 0.267,
            0.104,
            z + a * 1.12,
            0.14,
            0.013,
            0.23,
            cream
          );
        }
      k.cyl(x + 0.97, 0.68, z + 0.98, 0.043, 1.3, steel, 8);
      k.rod(
        [x + 0.97, 1.32, z + 0.98],
        [x + 0.64, 1.5, z + 0.66],
        0.039,
        steel,
        8
      );
      k.box(x + 0.64, 1.49, z + 0.66, 0.24, 0.09, 0.22, white);
    }
    for (const s of [-1, 1]) {
      k.box(9.94, -0.116, z + s * 0.71, 2.64, 0.246, 0.38, steel);
      k.rod(
        [8.8, 0.46, z + s * 0.94],
        [11.09, 0.46, z + s * 0.94],
        0.048,
        cream
      );
      for (let j = 0; j <= 7; j++)
        k.cyl(8.8 + j * 0.326, 0.26, z + s * 0.94, 0.037, 0.43, steel, 7);
    }
  }
  for (let i = 0; i < 48; i++)
    trees(-14.23 + i * 0.478, -7.61, 0.65 + rand() * 0.58, i % 5 === 0);
  for (const x of [-14.18, 14.13]) {
    for (const z of [-6.8, -5.5, -1.27, 0.05, 1.35, 4.65, 6.1, 7.31])
      trees(x, z, 0.85 + rand() * 0.48, true);
  }
  for (const [x, z] of [
    [-9.83, -6.53],
    [-13.46, -6.93],
    [-7, 1.25],
    [-7, -1.39],
    [-2.32, -7.04],
    [4.67, -4.58],
    [7.98, 1.46],
    [7.98, 0.3],
    [11.55, -5],
    [11.55, -6.7],
    [13.82, -6.9],
    [4.64, 6.74],
    [-7.1, 7.48],
    [-5.42, 7.72],
    [-10.03, 6.84],
    [-9.7, 4.81],
    [-9.88, -1.19],
    [-12.98, 1.4],
    [7.68, 7.57],
    [11.47, 7.37],
    [13.53, 7.29],
    [-2.19, 0.87],
  ])
    trees(x, z, 0.92 + rand() * 0.59, z > 0);
  for (const [x, z, w, d] of [
    [-4.72, 0.08, 4.98, 3.28],
    [2.58, -5.66, 4.7, 2.66],
    [2.63, 5.72, 4.62, 2.52],
    [12.54, 5.84, 2.25, 2.88],
    [-11.8, -0.13, 3.61, 2.47],
  ]) {
    k.box(x, 0.032, z, w, 0.061, d, stone);
  }
  for (const [i, [x, z]] of [
    [-5.75, -0.1],
    [-3.52, -0.1],
    [1.29, 5.79],
    [3.64, 5.79],
    [-11.42, -0.23],
    [12.66, 5.76],
    [12.88, -5.68],
    [-3.06, -5.66],
    [3.55, -5.76],
  ].entries()) {
    home(buildings, x, z, i, 0.94);
    k.box(x, 0.044, z + (z > 3 ? -1.2 : 1.29), 0.6, 0.06, 1.2, 0xdedfcc);
  }
  // A clock tower, downtown blocks, a small business and park.
  building(buildings, 1.23, -5.87, 1.94, 1.85, 4, 0xe5ba8b);
  building(buildings, 1.54, -0.37, 2.26, 2.12, 3, white);
  building(buildings, 3.88, -0.3, 1.67, 2.25, 2, 0xd68465);
  building(buildings, 12.52, -0.17, 2.18, 2.06, 2, cream);
  buildings.box(1.23, 3.51, -5.87, 1.09, 1.5, 1.09, cream);
  buildings.cyl(1.23, 4.48, -5.87, 0.98, 1.01, steel, 4, 0, Math.PI / 4, 0, 0);
  buildings.cyl(1.23, 5.02, -5.87, 0.069, 0.33, gold, 8);
  buildings.cyl(1.23, 3.64, -5.304, 0.376, 0.045, ink, 28, half);
  buildings.cyl(1.23, 3.64, -5.271, 0.32, 0.05, white, 28, half);
  buildings.rod([1.23, 3.64, -5.22], [1.23, 3.89, -5.22], 0.031, ink);
  buildings.rod([1.23, 3.64, -5.22], [1.44, 3.61, -5.22], 0.031, ink);
  k.box(-4.67, 0.024, 5.83, 4.42, 0.04, 2.59, 0x61ab66);
  for (const x of [-6.78, -4.67, -2.56])
    k.box(x, 0.06, 5.83, 0.035, 0.035, 2.48, white);
  for (const z of [4.59, 7.07])
    k.box(-4.67, 0.065, z, 4.25, 0.033, 0.043, white);
  k.ring(-4.67, 0.065, 5.83, 0.5, 0.026, white, half);
  for (const x of [-6.78, -2.56]) {
    k.box(x, 0.28, 5.83, 0.05, 0.05, 0.98, white);
    for (const z of [5.34, 6.32]) k.cyl(x, 0.16, z, 0.027, 0.265, white, 6);
  }
  for (const [x, z] of [
    [-9.9, -3.49],
    [3.55, 2.7],
    [-4.77, 3.63],
    [12.41, -2.51],
    [-3.7, -2.54],
    [0.66, -3.45],
  ])
    vehicle(
      buildings,
      x,
      z,
      [blue, white, brick, gold][Math.floor(rand() * 4)],
      x < 0
    );
  // Landmark water tower with a visible water column, ventilator and catwalk.
  const tx = -5.88,
    tz = -5.72;
  k.cyl(tx, 0.1, tz, 1.21, 0.2, 0xc9d3d8, 36);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      b = a + Math.PI / 3;
    const px = tx + Math.cos(a) * 0.9,
      pz = tz + Math.sin(a) * 0.9;
    k.cyl(px, 1.58, pz, 0.084, 3, cream, 10);
    k.rod(
      [px, 0.38, pz],
      [tx + Math.cos(b) * 0.9, 2.71, tz + Math.sin(b) * 0.9],
      0.04,
      steel
    );
    k.rod(
      [px, 2.71, pz],
      [tx + Math.cos(b) * 0.9, 0.38, tz + Math.sin(b) * 0.9],
      0.04,
      steel
    );
  }
  k.cyl(tx, 1.5, tz, 0.26, 2.93, blue);
  k.cyl(tx, 2.94, tz, 0.48, 0.72, white, 40, 0, 0, 0, 1.3);
  k.cyl(tx, 3.34, tz, 1.37, 0.16, blue, 40);
  k.cyl(tx, 4.89, tz, 1.32, 0.26, white, 40);
  k.cyl(tx, 5.12, tz, 1.44, 0.32, steel, 40, 0, 0, 0, 0.45);
  k.cyl(tx, 5.37, tz, 0.18, 0.25, white);
  k.ring(tx, 3.72, tz, 1.39, 0.035, steel, half);
  for (let i = 0; i < 20; i++)
    k.cyl(
      tx + Math.cos((i * Math.PI) / 10) * 1.39,
      3.56,
      tz + Math.sin((i * Math.PI) / 10) * 1.39,
      0.021,
      0.34,
      steel,
      6
    );
  const shell = new T.Mesh(
    new T.CylinderGeometry(1.29, 1.29, 1.4, 40, 1, true),
    new T.MeshPhongMaterial({
      color: 0x9ce9fa,
      transparent: true,
      opacity: 0.37,
      depthWrite: false,
    })
  );
  shell.position.set(tx, 4.1, tz);
  site.add(shell);
  const tank = new T.Mesh(
    new T.CylinderGeometry(1.26, 1.26, 1, 40),
    new T.MeshPhongMaterial({ color: 0x188bd1, shininess: 82 })
  );
  tank.position.set(tx, 4.1, tz);
  site.add(tank);
  // Pump house and forebay at the western edge.
  k.box(-11.93, 0.1, -5.89, 3.58, 0.19, 2.32, 0xc4d4d7);
  building(k, -12.65, -5.85, 1.42, 1.88, 2, white);
  for (let i = 0; i < 2; i++) {
    const x = -11.45 + i * 0.74;
    k.cyl(x, 0.61, -5.7, 0.29, 0.95, blue, 18);
    for (const h of [0.25, 0.58, 0.94]) k.cyl(x, h, -5.7, 0.355, 0.075, steel);
    k.cyl(x, 1.16, -5.7, 0.22, 0.16, 0xb8cfdb);
    k.rod([x, 0.44, -5.83], [x, 0.44, -4.83], 0.125, blue);
  }
  k.box(-11.89, 0.17, 5.8, 3.24, 0.31, 2.77, stone);
  k.cyl(-11.52, 0.49, 5.6, 1.02, 0.52, grey, 28);
  k.cyl(-11.52, 0.77, 5.6, 0.9, 0.12, 0x377e7a, 28);
  k.ring(-11.52, 0.85, 5.6, 1.015, 0.054, white, half);
  for (const x of [-12.86, -12.37]) {
    k.box(x, 0.89, 6, 0.39, 1.12, 0.52, steel);
    k.box(x, 1.5, 6, 0.46, 0.14, 0.59, gold);
  }
  const rotor = new Kit();
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    rotor.box(
      0.46 * Math.sin(a),
      0,
      0.46 * Math.cos(a),
      0.14,
      0.14,
      0.66,
      cream,
      0,
      a
    );
  }
  const drive = rotor.build(site, true);
  drive.position.set(-11.52, 0.88, 5.6);
  for (const x of [7.77, 8.19]) {
    k.box(x, 0.48, 5.9, 0.35, 0.93, 1.17, 0xcae4ec);
    k.cyl(x, 0.96, 5.9, 0.19, 0.12, blue);
  }
  // Detention basin and separate combined catchment.
  k.box(7.89, 0.35, -5.87, 1.91, 0.72, 2.54, 0xc9d3d8);
  k.box(7.89, 0.76, -5.87, 1.65, 0.11, 2.28, 0x3f8280);
  for (const z of [-6.65, -5.08]) k.box(7.89, 0.86, z, 1.76, 0.1, 0.09, gold);
  for (const [x, z] of [
    [-6.85, 2.11],
    [4.4, 2.1],
    [-2.09, -2.13],
    [7.65, -2.1],
    [-13.1, 2.11],
  ]) {
    k.cyl(x, 0.33, z, 0.108, 0.63, 0xda3f24, 14);
    k.cyl(x, 0.57, z, 0.139, 0.12, 0xffcb38, 14);
    k.rod([x - 0.18, 0.4, z], [x + 0.18, 0.4, z], 0.071, 0xc73825);
  }
  const road = k.build(site);
  const streets = asphalt.build(site);
  const blocks = buildings.build(site);
  return { road, blocks, tank, drive, shell, surface, streets };
}
