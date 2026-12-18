import * as THREE from "three";
import { Kit } from "./kit";

const halfPi = Math.PI / 2;
const turn = Math.PI * 2;
const blue = 0x145bb8,
  navy = 0x103566,
  rim = 0x297bd3,
  iron = 0x102841;
const steel = 0xabc0ce,
  silver = 0xe0ebed,
  pipe = 0x65c5e9,
  flange = 0x2988ab;
const vermilion = 0xe02d19,
  copper = 0xf8932f,
  gold = 0xffcd58;
const shaftY = 1.5,
  rotorX = 4.23,
  faceZ = 5.9,
  motorX = 7.55;

function shell(k: Kit) {
  // Low curb on the open sides so the impeller remains visible from the plant view.
  k.box(5.95, 0.11, 5.05, 8.3, 0.22, 5, 0xb8b9b6);
  k.box(5.95, 2.28, 2.71, 8.3, 4.12, 0.32, 0xe3e3de);
  k.box(9.94, 2.28, 5.21, 0.32, 4.12, 4.68, 0xd8dad8);
  k.box(1.96, 2.28, 3.24, 0.32, 4.12, 0.74, 0xeff0ed);
  k.box(1.96, 0.53, 5.58, 0.32, 0.62, 3.94, 0xe1e3e2);
  k.box(5.95, 4.405, 2.82, 8.3, 0.13, 0.54, 0xf6f6f1);
  k.box(9.925, 4.405, 5.32, 0.35, 0.13, 4.46, 0xf6f6f1);
  k.box(1.96, 4.405, 3.35, 0.32, 0.13, 0.52, 0xf6f6f1);
  for (let i = 0; i < 5; i++) {
    const x = 2.89 + i * 1.53;
    k.box(x, 0.228, 5.21, 1.515, 0.016, 4.68, 0xdad9d3);
    k.box(x, 2.26, 2.881, 1.515, 4.08, 0.022, 0xeaeae7);
  }
  // Trench drain, cable conduit and two wall-mounted strip lights.
  k.box(5.95, 0.24, 7.25, 7.22, 0.02, 0.25, iron);
  for (let j = 0; j < 72; j++) k.box(2.4 + j * 0.1, 0.255, 7.25, 0.042, 0.015, 0.25, steel);
  for (const z of [7.115, 7.385]) k.box(5.95, 0.255, z, 7.22, 0.025, 0.027, steel);
  for (const x of [4.15, 7.62]) {
    k.box(x, 4.045, 2.99, 2.42, 0.18, 0.19, 0x647586);
    k.box(x, 4.025, 3.1, 2.26, 0.115, 0.07, 0xfff7d7);
  }
  for (const z of [4.65, 5.8]) {
    k.box(9.6, 2.17, z, 0.36, 1.09, 0.85, 0x6b8092);
    k.box(9.395, 2.17, z, 0.07, 1.04, 0.81, 0xc6d2d6);
    k.box(9.35, 2.37, z, 0.03, 0.26, 0.53, iron);
    k.box(9.332, 2.37, z, 0.011, 0.16, 0.405, 0x72d7d7);
    k.cyl(9.32, 2.01, z, 0.073, 0.08, vermilion, 10, 0, 0, halfPi);
    for (const u of [-0.14, 0.14]) {
      k.cyl(9.65, 0.94, z + u, 0.035, 1.4, 0x6c8090, 8);
      k.cyl(9.65, 3.08, z + u, 0.035, 0.78, 0x6c8090, 8);
    }
  }
  for (const y of [3.46, 3.6]) {
    k.cyl(9.65, y, 4.47, 0.043, 3, steel, 8, halfPi);
    k.cyl(7.78, y, 2.97, 0.043, 3.74, steel, 8, 0, 0, halfPi);
  }
}

function riser(k: Kit, x: number, z: number) {
  k.cyl(x, 2.46, z, 0.188, 1.84, pipe);
  k.cyl(x, 1.97, z, 0.229, 0.74, blue);
  // Smooth long-radius elbow turning the discharge into the common header.
  k.add(
    new THREE.TorusGeometry(0.32, 0.188, 16, 12, halfPi).rotateY(-halfPi).translate(x, 3.38, z - 0.32),
    pipe
  );
  k.cyl(x, 3.7, (z - 0.32 + 3.3) / 2, 0.188, z - 0.32 - 3.3, pipe, 24, halfPi);
  for (const y of [2.34, 3.12]) {
    k.cyl(x, y, z, 0.296, 0.14, flange);
    k.cyl(x, y, z, 0.302, 0.021, iron);
    for (let i = 0; i < 8; i++) {
      const a = (turn * i) / 8;
      k.cyl(x + Math.sin(a) * 0.25, y, z + Math.cos(a) * 0.25, 0.031, 0.2, silver, 6);
    }
  }
  // Isolation handwheel with fixed spokes, stem and valve body.
  k.cyl(x, 2.73, z, 0.232, 0.27, flange);
  k.cyl(x, 2.73, z + 0.27, 0.121, 0.32, steel, 16, halfPi);
  k.cyl(x, 2.73, z + 0.48, 0.066, 0.23, iron, 12, halfPi);
  k.ring(x, 2.73, z + 0.57, 0.302, 0.046, vermilion);
  for (let j = 0; j < 3; j++) k.box(x, 2.73, z + 0.57, 0.6, 0.046, 0.045, vermilion, 0, 0, (j * Math.PI) / 3);
  k.cyl(x, 2.73, z + 0.57, 0.083, 0.095, vermilion, 14, halfPi);
  k.cyl(x, 2.73, z + 0.63, 0.045, 0.035, steel, 6, halfPi);
}

function header(k: Kit) {
  k.cyl(2.57, 1.78, 3.3, 0.228, 3.1, pipe);
  k.add(
    new THREE.TorusGeometry(0.37, 0.228, 20, 14, halfPi).rotateZ(halfPi).translate(2.94, 3.33, 3.3),
    pipe
  );
  k.cyl(5.77, 3.7, 3.3, 0.228, 5.66, pipe, 24, 0, 0, halfPi);
  k.cyl(8.61, 3.7, 3.3, 0.287, 0.09, flange, 24, 0, 0, halfPi);
  for (const y of [0.31, 2.08]) {
    k.cyl(2.57, y, 3.3, 0.328, 0.14, flange);
    k.cyl(2.57, y, 3.3, 0.336, 0.026, iron);
  }
  for (const x of [3.25, 4.55, 5.39, 6.72, 7.78]) {
    k.cyl(x, 3.7, 3.3, 0.277, 0.125, flange, 20, 0, 0, halfPi);
    k.cyl(x, 3.7, 3.3, 0.283, 0.03, steel, 20, 0, 0, halfPi);
    k.box(x, 3.7, 3.07, 0.105, 0.26, 0.32, steel);
  }
}

function pump(k: Kit, x: number, cutaway: boolean) {
  const sign = cutaway ? 1 : -1;
  const z = cutaway ? faceZ - 0.25 : 4.09;
  const motorZ = z - sign * 1.62;
  const y = shaftY;

  // Grouted plinth, anchored steel skid and coupling.
  k.box(x, 0.355, 5.11, 2.1, 0.24, 3.64, 0xb1babd);
  k.box(x, 0.525, 5.11, 1.92, 0.11, 3.48, iron);
  k.box(x, 0.597, 5.11, 1.87, 0.034, 3.41, navy);
  for (const s of [-1, 1]) {
    k.box(x + 0.433 * s, 0.83, motorZ, 0.237, 0.45, 1.18, navy);
    k.box(x + 0.46 * s, 0.66, motorZ, 0.52, 0.1, 1.37, blue);
    k.box(x + 0.461 * s, 0.738, z, 0.23, 0.25, 0.42, blue);
    for (const end of [-1, 1]) k.cyl(x + 0.631 * s, 0.74, motorZ + end * 0.55, 0.06, 0.064, silver, 6);
  }
  k.cyl(x, y, z - sign * 0.59, 0.247, 0.89, steel, 24, halfPi);
  k.cyl(x, y, z - sign * 0.6, 0.346, 0.33, 0xe9a224, 24, halfPi);
  // The rear casing plate is visible on the assembled unit beside the cutaway.
  k.cyl(x, y, z - sign * 0.301, 0.734, 0.096, 0x1e65ae, 40, halfPi);
  k.ring(x, y, z - sign * 0.349, 0.538, 0.046, navy);
  k.cyl(x, y, z - sign * 0.366, 0.46, 0.075, rim, 32, halfPi);
  for (let i = 0; i < 10; i++) {
    const a = (turn * i) / 10;
    k.cyl(x + Math.sin(a) * 0.647, y + Math.cos(a) * 0.647, z - sign * 0.37, 0.042, 0.054, steel, 6, halfPi);
  }

  // Cooling ribs, end bells and terminal box.
  k.cyl(x, y, motorZ, 0.587, 1.43, navy, 36, halfPi);
  for (let i = 0; i < 28; i++) {
    const a = (turn * i) / 28;
    k.box(x + Math.cos(a) * 0.625, y + Math.sin(a) * 0.625, motorZ, 0.115, 0.054, 1.265, 0x2666a4, 0, 0, a);
  }
  for (const s of [-1, 1]) {
    k.cyl(x, y, motorZ + s * 0.682, 0.69, 0.132, 0x16528b, 36, halfPi);
    k.cyl(x, y, motorZ + s * 0.755, 0.642, 0.08, 0x2468a2, 36, halfPi);
  }
  k.box(x, 2.175, motorZ, 0.52, 0.25, 0.57, navy);
  k.box(x, 2.313, motorZ, 0.57, 0.064, 0.61, 0x296aa6);
  k.box(x, 2.353, motorZ, 0.29, 0.019, 0.27, steel);
  for (const dx of [-0.22, 0.22]) {
    for (const dz of [-0.25, 0.25]) k.cyl(x + dx, 2.36, motorZ + dz, 0.025, 0.034, silver, 6);
  }

  k.cyl(x, y, z, 0.869, 0.51, blue, 48, halfPi);
  k.ring(x, y, z, 0.78, 0.155, blue, 0, 0, 0, 48);
  k.cyl(x, y, z + sign * 0.25, 0.919, 0.09, rim, 48, halfPi);
  k.ring(x, y, z + sign * 0.3, 0.777, 0.035, silver, 0, 0, 0, 48);
  for (let i = 0; i < 12; i++) {
    const a = (turn * i) / 12;
    k.cyl(
      x + Math.sin(a) * 0.844,
      y + Math.cos(a) * 0.844,
      z + sign * 0.319,
      0.048,
      0.066,
      silver,
      6,
      halfPi
    );
  }
  if (cutaway) {
    k.cyl(x, y, faceZ + 0.052, 0.755, 0.024, iron, 48, halfPi);
    k.ring(x, y, faceZ + 0.074, 0.735, 0.031, 0x157895);
  } else {
    k.cyl(x, y, z - 0.725, 0.222, 0.95, pipe, 24, halfPi);
    k.cyl(x, y, z - 0.45, 0.316, 0.145, flange, 24, halfPi);
    const guardZ = motorZ + 0.92;
    k.cyl(x, y, guardZ - 0.121, 0.526, 0.03, iron, 32, halfPi);
    k.ring(x, y, guardZ - 0.041, 0.561, 0.078, navy);
    for (const r of [0.18, 0.33, 0.48]) k.ring(x, y, guardZ, r, 0.016, steel, 0, 0, 0, 24);
    for (let i = 0; i < 4; i++) k.box(x, y, guardZ, 1, 0.024, 0.035, steel, 0, 0, (i * Math.PI) / 4);
  }

  riser(k, x + 0.738, z);
  const gaugeX = x - 0.38;
  k.cyl(gaugeX, 2.454, z, 0.042, 0.47, steel, 10);
  k.cyl(gaugeX, 2.704, z, 0.22, 0.135, iron, 24, halfPi);
  k.cyl(gaugeX, 2.704, z + 0.072, 0.182, 0.015, 0xfcf7dd, 24, halfPi);
  for (let j = 0; j < 7; j++) {
    const a = (j - 3) * 0.65;
    k.box(
      gaugeX - 0.137 * Math.sin(a),
      2.704 + 0.137 * Math.cos(a),
      z + 0.085,
      0.016,
      0.043,
      0.01,
      iron,
      0,
      0,
      a
    );
  }
  const angle = cutaway ? -0.602 : -0.2;
  k.box(
    gaugeX - 0.06 * Math.sin(angle),
    2.704 + 0.06 * Math.cos(angle),
    z + 0.094,
    0.025,
    0.167,
    0.012,
    vermilion,
    0,
    0,
    angle
  );
  k.cyl(gaugeX, 2.704, z + 0.102, 0.026, 0.012, iron, 8, halfPi);
}

function impeller() {
  const k = new Kit();
  // Vanes sweep back clockwise from the eye for counterclockwise rotation.
  const profile = new THREE.Shape();
  profile.moveTo(0, 0.131);
  profile.bezierCurveTo(0, 0.36, 0.19, 0.54, 0.418, 0.534);
  profile.lineTo(0.385, 0.478);
  profile.bezierCurveTo(0.205, 0.442, 0.094, 0.29, 0.073, 0.131);
  profile.closePath();
  for (let i = 0; i < 7; i++) {
    const vane = new THREE.ExtrudeGeometry(profile, {
      curveSegments: 8,
      depth: 0.104,
      bevelSegments: 1,
      bevelSize: 0.012,
      bevelThickness: 0.012,
    });
    k.add(vane.rotateZ((turn * i) / 7), i % 2 === 0 ? gold : 0xffb038);
  }
  k.cyl(0, 0, 0.046, 0.183, 0.165, copper, 22, halfPi);
  k.cyl(0, 0, 0.145, 0.111, 0.075, silver, 6, halfPi);
  k.cyl(0, 0, 0.189, 0.042, 0.019, iron, 12, halfPi);
  const rotor = new THREE.Group();
  k.build(rotor, true);
  rotor.position.set(rotorX, shaftY, faceZ + 0.092);
  return rotor;
}

export function buildPumpRoom(scene: THREE.Group): (seconds: number) => void {
  const k = new Kit();
  shell(k);
  header(k);
  pump(k, rotorX, true);
  pump(k, motorX, false);
  k.build(scene);

  const rotor = impeller();
  const fan = new THREE.Group();
  const blades = new Kit();
  for (let i = 0; i < 5; i++) {
    const a = (turn * i) / 5;
    blades.box(0.245 * Math.cos(a), 0.245 * Math.sin(a), 0, 0.405, 0.133, 0.04, 0x4e97c6, 0, 0, a + 0.3);
  }
  blades.cyl(0, 0, 0.015, 0.12, 0.05, steel, 16, halfPi);
  blades.build(fan, true);
  fan.position.set(motorX, shaftY, 6.567);
  scene.add(rotor, fan);
  return seconds => {
    rotor.rotation.z = seconds * 1.87;
    fan.rotation.z = -seconds * 3.5;
  };
}
