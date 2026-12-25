import * as T from "three";
import { Kit } from "./kit";
import {
  Vessel,
  bridge,
  feed,
  motor,
  port,
  meter,
  half,
  navy,
  sky,
  slab,
  iron,
  silver,
  white,
} from "./drinkingParts";

export function rapidMix() {
  const v = new Vessel(),
    k = v.fixed;
  v.basin(0x1397af);
  port(k, -1, 1.65, 0.99);
  port(k, 1, 1.21, -0.65);
  bridge(k);
  motor(k, 0.17, 0);
  feed(k, [-1.63, 2.18, 1.13]);
  meter(k, 4, -0.98);
  // Baffles disrupt solid-body rotation. A pitched impeller works against
  // them, pulling the chemical plume away from the injection point.
  for (const side of [-1, 1])
    for (const x of [-2.33, 2.33]) {
      k.box(x, 1.4, side * 1.49, 0.104, 2.262, 0.81, iron);
      k.box(x, 2.562, side * 1.49, 0.15, 0.069, 0.86, silver);
      for (const y of [0.52, 2.2])
        k.rod([x, y, side * 1.178], [x + 0.27, y, side * 1.91], 0.04, silver);
    }
  const rotor = new Kit();
  rotor.cyl(0, 1.836, 0, 0.089, 1.798, silver);
  rotor.cyl(0, 1.012, 0, 0.27, 0.341, sky);
  for (let i = 0; i < 4; i++) {
    const blade = new T.BoxGeometry(1.233, 0.102, 0.484)
      .rotateX(0.626)
      .translate(0.799, 1.04, 0)
      .rotateY(i * half);
    rotor.add(blade, white);
    rotor.cyl(
      0.223 * Math.sin(i * half),
      1.201,
      0.223 * Math.cos(i * half),
      0.039,
      0.045,
      navy,
      6
    );
  }
  const impeller = rotor.build(v.root, true);
  impeller.position.x = 0.17;
  const eddy = new Kit();
  for (let i = 0; i < 13; i++) {
    const r = 0.31 + i * 0.106;
    const arc = new T.TorusGeometry(
      r,
      0.013 + 0.005 * Math.cos(i),
      5,
      23,
      0.49 + 0.31 * (i % 4)
    );
    eddy.add(
      arc
        .rotateZ(i * 2.4)
        .rotateX(half)
        .translate(0, 2.353, 0),
      i % 3 ? 0x9fe1e6 : white
    );
  }
  const foam = eddy.build(v.root, true);
  foam.position.x = 0.17;
  v.moving.push(t => {
    impeller.rotation.y = -4.8 * t;
    foam.rotation.y = -1.21 * t;
  });
  v.particles(96, 0xffe7ac, (p, i, t) => {
    const f = (i * 0.618 + t * 0.37) % 1,
      a = 2.535 - 8.62 * f - 0.31 * Math.sin(i) * f,
      r = 2.09 - f * 1.385 + 0.29 * Math.sin(i * 1.29) * f;
    p.set(
      0.17 + r * Math.cos(a),
      2.151 - 1.339 * f + f * 0.413 * Math.sin(5 * i + 6 * f),
      r * Math.sin(a)
    );
    return 0.035 * (1 - 0.46 * f);
  });
  v.path(
    [
      [-3.82, 1.65, 0.99],
      [-2.73, 1.15, 0.77],
      [-1.848, 0.58, 0.446],
      [-1, 0.764, 1.211],
      [0.644, 0.526, 1.508],
      [1.781, 0.903, 0.43],
      [2.485, 1.423, -0.61],
      [3.82, 1.21, -0.65],
    ],
    16,
    0.114,
    0.049
  );
  v.pin([-2.68, 3.215, -1.14]);
  v.pin([-1.63, 2.19, 1.13]);
  v.pin([0.17, 1.047, 0]);
  v.pin([2.33, 1.76, 1.19]);
  return v.finish();
}

export function flocculation() {
  const v = new Vessel(),
    k = v.fixed;
  v.basin(0x379da6);
  port(k, -1, 1.58, -0.94);
  port(k, 1, 1.73, 1.04);
  bridge(k);
  for (const s of [-1, 1]) {
    k.box(1.316 * s, 1.41, s * 0.41, 0.142, 2.3, 2.995, slab);
    k.box(1.316 * s, 2.604, s * 0.41, 0.188, 0.075, 3.017, white);
    for (const y of [0.6, 1.32, 2.04])
      k.box(1.316 * s, y, -1.09 * s, 0.1, 0.024, 0.018, silver);
  }
  // Alternating baffle openings route water through successively gentler
  // paddle cells. Flocs grow by collision, not by the blades cutting solids.
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 2.604;
    motor(k, x, 0);
    const paddle = new Kit();
    paddle.cyl(0, 1.592, 0, 0.063, 2.259, silver);
    for (const y of [0.57, 2.016]) {
      paddle.box(0, y, 0, 2.069, 0.107, 0.117, iron);
      paddle.cyl(0, y, 0, 0.146, 0.157, navy);
    }
    for (const side of [-1, 1])
      for (const r of [0.562, 0.918]) {
        paddle.box(side * r, 1.291, 0, 0.191, 1.37, 0.069, 0xd7aa5c);
        for (const y of [0.692, 1.894]) {
          paddle.box(side * r, y, 0, 0.213, 0.062, 0.09, white);
          paddle.cyl(side * r, y, 0.053, 0.018, 0.028, navy, 6, half);
        }
      }
    const blade = paddle.build(v.root, true);
    blade.position.x = x;
    const speed = [1.09, -0.732, 0.475][j];
    v.moving.push(time => {
      blade.rotation.y = j * 1.27 + 0.44 + time * speed;
    });
    const cloud = new Kit();
    for (let n = 0; n < 87 - j * 24; n++) {
      const a = n * 2.39996;
      const radius = 0.275 + 0.898 * ((n * 0.647) % 1),
        y = 0.425 + 1.821 * ((n * 0.53) % 1);
      const size = (0.026 + j * 0.024) * (1.05 + 0.36 * Math.sin(n * 3.5));
      const u = Math.sin(a) * radius,
        z = Math.cos(a) * radius;
      cloud.ball(
        u,
        y,
        z,
        size * 1.3,
        size,
        size * 0.97,
        n % 2 ? 0xf9c876 : 0xc98338
      );
      if (j === 2)
        cloud.ball(
          u + size * 0.84,
          y + size * 0.72,
          z,
          size,
          size * 0.71,
          size * 0.82,
          0xffdf9e
        );
    }
    const flocs = cloud.build(v.root, true);
    flocs.position.x = x;
    v.moving.push(time => {
      flocs.rotation.y = time * speed * 0.72;
      flocs.position.y = 0.056 * Math.sin(2 * time + j);
    });
  }
  v.path(
    [
      [-3.82, 1.58, -0.94],
      [-3.33, 0.984, 0.632],
      [-2.394, 1.137, 1.5],
      [-1.316, 1.293, 1.502],
      [-0.549, 0.98, 0.698],
      [-0.446, 0.795, -0.708],
      [0.366, 0.913, -1.531],
      [1.316, 1.319, -1.49],
      [2.476, 1.082, -1.026],
      [3.035, 1.473, 0.063],
      [3.82, 1.73, 1.04],
    ],
    24,
    0.077,
    0.043
  );
  v.pin([-2.605, 1.729, 0.467]);
  v.pin([-1.316, 1.182, 1.5]);
  v.pin([0.018, 3.187, 0]);
  v.pin([2.62, 1.313, 0.904]);
  return v.finish();
}
