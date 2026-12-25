import * as T from "three";
import { Kit } from "./kit";
import {
  Vessel,
  port,
  meter,
  motor,
  rail,
  half,
  tau,
  iron,
  navy,
  sky,
  white,
  silver,
  yellow,
  teal,
  slab,
} from "./drinkingParts";
import type { Point } from "./drinkingParts";

export function intake() {
  const v = new Vessel(),
    k = v.fixed;
  v.basin(0x3d9486);
  port(k, -1, 1.32, 0.018);
  // Inclined trash rack with a reciprocating cleaning rake and debris chute.
  const angle = 0.408,
    c = Math.cos(angle),
    s = Math.sin(angle);
  function rack(h: number, d: number, z: number): Point {
    return [-2.34 + h * s + d * c, 0.293 + h * c - d * s, z];
  }
  for (let j = -15; j <= 15; j++) {
    k.box(
      ...rack(1.618, 0, j * 0.117),
      0.127,
      3.336,
      0.037,
      silver,
      0,
      0,
      -angle
    );
  }
  for (const z of [-1.814, 1.814]) {
    k.box(...rack(1.638, 0, z), 0.258, 3.431, 0.127, navy, 0, 0, -angle);
    k.box(...rack(1.638, -0.133, z), 0.041, 3.431, 0.133, sky, 0, 0, -angle);
    k.rod(rack(3.229, 0.084, z), [-0.121, 2.646, z], 0.057, iron);
    k.box(-0.121, 2.599, z, 0.313, 0.137, 0.367, iron);
    k.cyl(...rack(3.148, -0.108, z), 0.141, 0.315, iron, 19, half);
    k.cyl(...rack(3.148, -0.108, z + 0.157), 0.081, 0.057, yellow, 14, half);
  }
  k.box(...rack(3.249, 0, 0), 0.316, 0.196, 3.826, sky, 0, 0, -angle);
  k.box(...rack(3.383, 0, 0), 0.334, 0.069, 3.861, white, 0, 0, -angle);
  k.box(-0.495, 3.017, 0, 0.91, 0.083, 3.916, iron);
  for (const x of [-0.911, -0.081])
    k.box(x, 3.153, 0, 0.066, 0.361, 3.916, sky);
  for (let j = 0; j < 24; j++)
    k.box(-0.502, 3.076, -1.84 + j * 0.159, 0.77, 0.037, 0.039, silver);
  const rake = new Kit();
  rake.box(0, 0, 0, 0.106, 0.127, 3.567, yellow);
  for (let j = -15; j < 15; j++)
    rake.box(0.098, 0, (j + 0.5) * 0.117, 0.132, 0.063, 0.047, white);
  // Macroscopic leaves held against the face on the cleaning stroke.
  const debris = new Kit();
  for (let i = 0; i < 17; i++)
    debris.ball(
      -0.046,
      0.161 + 0.065 * Math.sin(i),
      Math.sin(4.36 * i) * 1.61,
      0.074,
      0.123,
      0.127,
      i % 2 ? 0x9c6a2b : 0x7ca532
    );
  const comb = rake.build(v.root, true),
    leaves = debris.build(v.root, true);
  const crest = new T.Vector3(...rack(3.022, -0.144, 0)),
    chute = new T.Vector3(-0.516, 3.066, 0);
  comb.rotation.z = leaves.rotation.z = -angle;
  v.moving.push(t => {
    const a = 1.103 * t;
    const up = Math.sin(a) >= 0,
      peak = 1 - Math.cos(a);
    comb.position.set(
      ...rack(
        0.274 + 1.374 * peak,
        -0.144 - 0.236 * Math.max(0, -Math.sin(a)),
        0
      )
    );
    // As the comb pulls clear, its load tumbles over the crest into the chute.
    leaves.visible = up || peak > 1.727;
    leaves.position.copy(comb.position);
    if (!up) {
      const f = Math.min(1, -Math.sin(a) / 0.667);
      leaves.position.lerpVectors(crest, chute, f);
      leaves.position.y += 0.63 * Math.sin(Math.PI * f);
    }
  });
  // Level transmitters on opposite sides of the screen.
  for (const x of [-3.203, 0.624]) {
    k.box(x, 2.719, -1.619, 0.112, 0.153, 0.947, navy);
    k.cyl(x, 2.675, -1.195, 0.083, 0.219, sky, 14);
    k.cyl(x, 2.575, -1.195, 0.121, 0.09, white, 16);
  }
  meter(k, 0.72, -1.987);

  // Vertical pump with submerged suction bell and above-water discharge.
  const x = 2.207;
  k.box(x, 2.727, 0, 1.34, 0.172, 4.091, iron);
  k.box(x, 2.825, 0, 1.34, 0.052, 4.147, silver);
  for (const d of [-1.63, 1.63]) rail(k, x - 0.587, x + 0.587, d, 2.855);
  motor(k, x, 0);
  k.cyl(x, 1.934, 0, 0.183, 1.793, sky);
  k.cyl(x, 0.694, 0, 0.536, 0.427, navy, 32, 0, 0, 0, 0.278);
  k.cyl(x, 0.537, 0, 0.556, 0.08, silver, 34);
  for (const y of [0.947, 1.327, 2.654]) k.cyl(x, y, 0, 0.388, 0.098, iron);
  k.cyl(x, 1.637, 0, 0.069, 2.087, silver);
  const imp = new Kit();
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6;
    imp.add(
      new T.BoxGeometry(0.28, 0.272, 0.056)
        .rotateY(0.546)
        .translate(0.218, 0, 0)
        .rotateY(a),
      yellow
    );
  }
  imp.cyl(0, 0, 0, 0.092, 0.326, iron);
  const rotor = imp.build(v.inner, true);
  rotor.position.set(x, 1.129, 0);
  v.moving.push(t => {
    rotor.rotation.y = -t * 6.552;
  });
  v.shell.cyl(x, 1.13, 0, 0.367, 0.394, sky);
  k.pipe(
    [
      [x, 2.912, 0],
      [x + 0.383, 2.912, 0],
      [x + 0.733, 3.018, 0],
      [4.723, 3.018, 0],
    ],
    0.153,
    sky
  );
  for (const dx of [0.772, 1.554, 2.446])
    k.cyl(x + dx, 3.018, 0, 0.212, 0.087, navy, 20, 0, 0, half);
  k.cyl(4.708, 3.018, 0, 0.126, 0.075, navy, 20, 0, 0, half);
  k.box(4, 2.792, 0, 0.277, 0.326, 0.29, iron);
  k.cyl(3.512, 3.231, 0, 0.098, 0.317, iron);
  k.ring(3.512, 3.418, 0, 0.209, 0.03, yellow, half);
  for (let j = 0; j < 4; j++)
    k.rod(
      [3.512, 3.418, 0],
      [3.512 + 0.2 * Math.cos(j * half), 3.418, 0.2 * Math.sin(j * half)],
      0.023,
      yellow
    );
  v.path(
    [
      [-3.79, 1.32, 0.016],
      [-2.656, 1.187, 0.357],
      [-1.664, 1.303, 0.715],
      [-0.39, 0.809, 0.986],
      [1.056, 0.49, 0.642],
      [1.911, 0.386, 0.145],
      [x, 0.564, 0],
      [x, 0.921, 0.206],
      [x, 1.421, 0.267],
      [x, 2.571, 0.267],
    ],
    19,
    0.119,
    0.049,
    0xf0fffe,
    v.inner
  );
  v.path(
    [
      [2.561, 2.944, 0.155],
      [3.098, 3.016, 0.16],
      [4.629, 3.016, 0.16],
    ],
    5,
    0.38,
    0.043
  );
  v.pin([-1.59, 1.735, 0.802]);
  v.pin([-0.768, 3.152, -0.027]);
  v.pin([0.66, 2.994, -1.844]);
  v.pin([x, 1.121, 0.218]);
  return v.finish();
}

// The common riser reverses with the balance of supply and demand.
// A small, recurring draw-and-refill cycle is deliberately time-compressed.
export function tower() {
  const v = new Vessel(),
    k = v.fixed,
    skin = v.shell;
  const x = -1.572,
    z = 0,
    R = 1.949,
    A = 1.127;
  k.box(0, 0.08, 0, 9.68, 0.159, 4.81, iron);
  k.box(0, 0.197, 0, 9.566, 0.09, 4.717, 0x98bd9e);
  k.cyl(x, 0.293, z, 2.225, 0.126, slab, 72);
  k.cyl(x, 0.368, z, 2.074, 0.041, white, 72);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6 + tau / 12;
    const post = (y: number, n: number): Point => [
      x + 1.512 * Math.sin(a + (n * tau) / 6),
      y,
      1.512 * Math.cos(a + (n * tau) / 6),
    ];
    const [u, , w] = post(0.46, 0);
    k.cyl(u, 0.473, w, 0.209, 0.199, iron, 12);
    k.cyl(u, 1.131, w, 0.138, 1.21, silver, 20);
    k.cyl(u, 1.659, w, 0.235, 0.091, navy, 16);
    for (const dir of [0, 1])
      k.rod(post(0.531, dir), post(1.573, 1 - dir), 0.026, iron);
  }
  k.cyl(x, 1.812, z, 0.85, 0.465, white, 64, 0, 0, 0, R + 0.026);
  k.cyl(x, 2.054, z, R + 0.035, 0.089, navy, 80);
  // The wall is split along two radii. Hiding the forward part and roof
  // exposes the fill level, inlet and overflow instead of tinting the shell.
  for (const [shell, from, to] of [
    [k, A, tau - A],
    [skin, -A, A],
  ] as const) {
    const band = (r: number, y: number, h: number, color: number) => {
      const points = [
        [r, y],
        [r + 0.057, y],
        [r + 0.057, y + h],
        [r, y + h],
        [r, y],
      ];
      shell.add(
        new T.LatheGeometry(
          points.map(([r, y]) => new T.Vector2(r, y)),
          62,
          from,
          to - from
        ).translate(x, 0, 0),
        color
      );
    };
    band(R, 2.085, 1.297, sky);
    band(R + 0.059, 2.449, 0.418, teal);
    band(R + 0.059, 3.303, 0.079, navy);
    band(R + 0.059, 2.148, 0.043, white);
    for (let j = 0; j < 20; j++) {
      const a = from + ((to - from) * j) / 20;
      for (const y of [2.112, 3.227])
        shell.cyl(
          x + (R + 0.067) * Math.sin(a),
          y,
          (R + 0.067) * Math.cos(a),
          0.023,
          0.06,
          silver,
          6,
          half,
          a
        );
    }
  }
  for (const a of [-A, A]) {
    k.box(
      x + (R + 0.026) * Math.sin(a),
      2.729,
      (R + 0.026) * Math.cos(a),
      0.027,
      1.309,
      0.074,
      silver,
      0,
      a
    );
  }
  skin.cyl(x, 3.486, z, R + 0.12, 0.212, white, 80, 0, 0, 0, 0.34);
  skin.ring(x, 3.397, z, R + 0.122, 0.032, navy, half, 0, 0, 80);
  skin.cyl(x, 3.715, z, 0.129, 0.279, iron, 20);
  for (let i = 0; i < 4; i++)
    skin.cyl(x, 3.681 + i * 0.041, z, 0.187, 0.026, navy);
  skin.cyl(x, 3.872, z, 0.215, 0.082, white, 24, 0, 0, 0, 0.107);
  skin.cyl(x - 0.894, 3.572, -0.28, 0.22, 0.131, sky, 20);
  skin.cyl(x - 0.894, 3.655, -0.28, 0.238, 0.045, navy, 20);
  // A covered overflow line terminates above a separate splash pad.
  const overflowX = x - 1.41;
  k.cyl(overflowX, 2.606, -0.71, 0.095, 1.305, silver, 22);
  k.cyl(overflowX, 3.206, -0.71, 0.096, 0.151, iron, 24, 0, 0, 0, 0.216);
  k.ring(overflowX, 3.281, -0.71, 0.209, 0.021, yellow, half);
  k.cyl(overflowX, 3.276, -0.71, 0.175, 0.013, navy, 28);
  k.pipe(
    [
      [overflowX, 1.982, -0.71],
      [overflowX, 1.607, -0.71],
      [overflowX - 0.091, 1.43, -0.71],
      [-4, 1.43, -0.71],
      [-4.172, 1.284, -0.71],
      [-4.172, 0.635, -0.71],
    ],
    0.092,
    silver
  );
  k.box(-4.142, 0.304, -0.71, 0.717, 0.116, 0.735, slab);
  k.cyl(-4.172, 0.641, -0.71, 0.108, 0.093, navy);
  // Network main, common riser and water elevation gauge.
  k.cyl(0, 0.598, 0, 0.111, 9.48, sky, 20, 0, 0, half);
  k.cyl(x, 1.407, 0, 0.122, 1.817, sky, 24);
  for (const h of [0.751, 1.302, 2.201]) k.cyl(x, h, 0, 0.153, 0.083, navy, 20);
  k.cyl(x, 2.316, 0, 0.154, 0.067, silver);
  k.cyl(x, 2.354, 0, 0.106, 0.018, navy);
  for (let j = 0; j < 10; j++) {
    const u = -4.656 + j * 1.031;
    k.cyl(u, 0.6, 0, 0.15, 0.096, navy, 20, 0, 0, half);
    if (Math.abs(u - x) > 2.03) k.box(u, 0.396, 0, 0.17, 0.338, 0.188, iron);
  }
  const gauge = x + 1.505;
  k.box(gauge, 2.742, -1.109, 0.169, 1.304, 0.087, white);
  for (let j = 0; j < 11; j++)
    k.box(
      gauge + (j % 2 ? 0.033 : 0),
      2.183 + j * 0.104,
      -1.05,
      j % 2 ? 0.078 : 0.14,
      0.025,
      0.043,
      navy
    );
  const surface = v.water(
    new T.CircleGeometry(R - 0.005, 80).rotateX(-half),
    2.83,
    0x057cbc
  );
  const body = new T.Mesh(
    new T.CylinderGeometry(R - 0.009, R - 0.009, 1, 80, 1, true),
    new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.54,
      color: 0x159fd0,
      shininess: 53,
      depthWrite: false,
    })
  );
  body.position.x = x;
  surface.position.x = x;
  v.inner.add(body);
  for (const dx of [-0.169, 0.169]) {
    k.rod(
      [x + 2.094, 0.29, dx - 0.211],
      [x + 2.094, 3.46, dx - 0.211],
      0.024,
      iron
    );
    for (const height of [2.14, 3.29])
      k.rod(
        [x + 1.889, height, dx - 0.211],
        [x + 2.095, height, dx - 0.211],
        0.024,
        iron
      );
  }
  for (let j = 0; j < 15; j++)
    k.box(x + 2.106, 0.423 + j * 0.205, -0.211, 0.057, 0.04, 0.391, yellow);
  // Small service connections on the right, downstream from the tank tee.
  for (let j = 0; j < 2; j++) {
    const u = 1.735 + j * 1.911;
    k.box(u, 0.34, -1.39, 1.785, 0.186, 1.58, slab);
    k.box(u, 0.884, -1.384, 1.484, 0.962, 1.348, white);
    k.box(u, 0.537, -1.38, 1.51, 0.128, 1.364, silver);
    for (const side of [-1, 1]) {
      k.box(
        u,
        1.53,
        -1.38 + side * 0.389,
        1.69,
        0.136,
        0.896,
        navy,
        0.369 * side
      );
      k.box(u + side * 0.455, 0.959, -0.688, 0.341, 0.361, 0.051, sky);
      k.box(u + side * 0.455, 0.959, -0.655, 0.024, 0.38, 0.033, white);
      k.box(u + side * 0.455, 0.959, -0.655, 0.361, 0.024, 0.033, white);
    }
    k.box(u, 1.415, -1.384, 1.471, 0.252, 0.719, white);
    k.box(u, 0.815, -0.686, 0.341, 0.776, 0.056, iron);
    k.rod([u, 0.598, 0], [u, 0.598, -0.722], 0.065, sky);
    k.cyl(u, 0.598, -0.386, 0.089, 0.058, navy, 12, half);
  }
  k.rod([3.091, 0.598, 0], [3.091, 0.598, 1.641], 0.092, sky);
  k.cyl(3.091, 0.813, 1.641, 0.143, 0.641, 0xdb531b);
  k.cyl(3.091, 1.146, 1.641, 0.186, 0.08, yellow);
  k.cyl(3.091, 1.241, 1.641, 0.171, 0.136, 0xdb531b, 16, 0, 0, 0, 0.076);
  k.cyl(3.091, 0.933, 1.641, 0.088, 0.49, 0xdb531b, 16, 0, 0, half);
  for (const side of [-1, 1])
    k.cyl(
      3.091 + 0.217 * side,
      0.933,
      1.641,
      0.112,
      0.082,
      navy,
      16,
      0,
      0,
      half
    );
  k.box(2.01, 0.292, 1.715, 1.19, 0.125, 0.903, slab);
  meter(k, 2.01, 1.715, 0.35);
  k.pipe(
    [
      [2.01, 0.599, 0.021],
      [2.01, 0.6, 1.009],
      [2.01, 0.823, 1.295],
      [2.01, 0.823, 1.651],
    ],
    0.037,
    iron
  );

  v.path(
    [
      [-4.688, 0.688, 0.092],
      [-2.45, 0.688, 0.092],
      [1.245, 0.688, 0.092],
      [4.634, 0.688, 0.092],
    ],
    17,
    0.141,
    0.041
  );
  const branch = v.path(
    [
      [3.091, 0.683, 0.053],
      [3.091, 0.685, 1.513],
      [3.091, 1.016, 1.781],
    ],
    6,
    0.281,
    0.039
  );
  let phase = 0;
  v.moving.push(t => {
    phase = t * 0.632;
    // Supply-demand imbalance, rather than total plant flow, drives level.
    const level = 2.886 - 0.263 * Math.cos(phase);
    body.scale.y = level - 2.075;
    body.position.y = (level + 2.075) / 2;
    surface.position.y = level;
    branch.visible = Math.sin(phase) < 0;
  });
  v.particles(
    7,
    0xf6ffff,
    (p, i) => {
      const f = (i / 7 + 0.25 - 0.86 * Math.cos(phase)) % 1;
      p.set(x, 0.71 + ((f + 1) % 1) * 1.766, 0.141);
      return 0.053;
    },
    v.inner
  );
  v.pin([x, 1.116, 0]);
  v.pin([gauge, 2.969, -0.991]);
  v.pin([overflowX, 3.236, -0.688]);
  v.pin([2.009, 0.796, 1.644]);
  return v.finish();
}
