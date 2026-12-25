import * as THREE from "three";
import { Kit } from "./kit";

const yellow = 0xffbe10;
const steel = 0x688295;
const silver = 0xc4d1d7;
const graphite = 0x294359;
const concrete = 0xe9e8e0;

// Formwork joints, tie recesses and a darker damp apron, in a single draw.
// Mipmaps let the small details soften when the camera leaves this tank.
export function tankWall(start = 0, arc = Math.PI * 2) {
  const width = 1536,
    height = 120;
  const data = new Uint8Array(width * height * 4);
  let seed = 1783;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let x = 0; x < width; x++) {
    const streak = 4 * Math.sin(x * 0.16) + 3 * Math.sin(x * 0.024) + 7 * random();
    for (let y = 0; y < height; y++) {
      const u = x % 48,
        v = y % 60;
      const join = u === 0 || v === 0 ? -42 : u === 1 || v === 1 ? 14 : 0;
      const hole = (Math.abs(u - 24) - 16) ** 2 + (Math.abs(v - 30) - 19) ** 2;
      const recess = hole <= 1 ? -91 : hole <= 4 ? 13 : 0;
      const tone = 202 + streak + join + recess + 20 * random() - 65 * Math.exp(-y / 14);
      const i = 4 * (y * width + x);
      data[i] = tone + 3;
      data[i + 1] = tone + 1;
      data[i + 2] = tone - 6;
      data[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(4.58, 4.58, 2.23, 128, 1, true, start, arc),
    new THREE.MeshLambertMaterial({ map })
  );
  wall.position.y = 1.115;
  wall.receiveShadow = wall.castShadow = true;
  return wall;
}

function buildTank(root: THREE.Group) {
  const k = new Kit();
  root.add(tankWall());

  // Concrete coping and the recessed track for the bridge bogie.
  const annulus = (r0: number, y0: number, r1: number, y1: number, color: number) =>
    k.add(new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], 128), color);
  annulus(4.58, 2.23, 4.56, 2.25, concrete);
  annulus(4.56, 2.25, 4.36, 2.25, concrete);
  annulus(4.36, 2.25, 4.34, 2.23, concrete);
  annulus(4.34, 2.23, 4.34, 2.07, 0xb7c0c0);
  annulus(4.34, 2.07, 4.34, 1.99, 0x4c787a);
  annulus(4.46, 2.255, 4.39, 2.255, steel);

  // Curved handrail outside the rolling track along the access side.
  const start = Math.PI * 1.08,
    sweep = Math.PI * 0.59;
  for (const y of [2.54, 2.78]) {
    const rail = new THREE.TorusGeometry(4.55, 0.018, 7, 48, sweep)
      .rotateX(-Math.PI / 2)
      .rotateY(start - Math.PI / 2)
      .translate(0, y, 0);
    k.add(rail, yellow);
  }
  for (let i = 0; i <= 12; i++) {
    const a = start + (sweep * i) / 12;
    const x = 4.55 * Math.sin(a),
      z = 4.55 * Math.cos(a);
    k.cyl(x, 2.52, z, 0.018, 0.54, yellow, 8);
    k.cyl(x, 2.265, z, 0.037, 0.03, yellow, 8);
  }

  // Effluent launder. Individual, curved rivulets break up the edge of the water.
  annulus(3.95, 2.06, 3.95, 2.005, 0x246768);
  annulus(3.99, 2.06, 3.95, 2.06, 0x96c4be);
  annulus(3.99, 2.005, 3.99, 2.06, 0x215769);
  for (let i = 0; i < 156; i++) {
    const angle = (2 * Math.PI * i) / 156;
    const stream = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(3.92, 2.025, 0),
      new THREE.Vector3(4.012, 2.14, 0),
      new THREE.Vector3(4.12, 2.01, 0)
    );
    k.add(new THREE.TubeGeometry(stream, 5, 0.012, 4).rotateY(angle), 0xbdfff8);
    k.add(
      new THREE.CircleGeometry(0.028 + 0.007 * Math.sin(i), 6)
        .rotateX(-Math.PI / 2)
        .translate(4.1, 2.039, 0)
        .rotateY(angle),
      0x91ded8
    );
  }

  // The fixed center column carries the rotating bearing and drive.
  k.cyl(0, 2.2, 0, 0.76, 0.48, 0xd0d1ca, 64);
  k.cyl(0, 2.05, 0, 0.766, 0.055, 0x48706d, 64);
  k.cyl(0, 2.433, 0, 0.76, 0.028, concrete, 64);
  k.cyl(0, 2.46, 0, 0.64, 0.035, steel, 48);
  k.cyl(0, 2.555, 0, 0.51, 0.18, graphite, 48);
  k.cyl(0, 2.61, 0, 0.585, 0.055, silver, 48);
  for (let i = 0; i < 16; i++) {
    const a = (2 * Math.PI * i) / 16;
    k.cyl(Math.cos(a) * 0.59, 2.49, Math.sin(a) * 0.59, 0.027, 0.04, graphite, 6);
  }

  // Conduit and a junction cabinet set on standoffs at the front of the tank.
  const cabinet = 0.2;
  const front = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    k.box(
      x * Math.cos(cabinet) + z * Math.sin(cabinet),
      y,
      z * Math.cos(cabinet) - x * Math.sin(cabinet),
      w,
      h,
      d,
      color,
      0,
      cabinet
    );
  front(0, 1.21, 4.65, 0.42, 0.59, 0.2, steel);
  front(0, 1.21, 4.76, 0.43, 0.6, 0.037, 0xc3cfd3);
  front(0, 1.22, 4.782, 0.39, 0.54, 0.026, 0xd9e0e2);
  front(0.145, 1.21, 4.805, 0.026, 0.08, 0.016, graphite);
  for (const x of [-0.085, 0, 0.085]) {
    const pipe = new THREE.CylinderGeometry(0.02, 0.02, 0.96, 8).translate(x, 0.48, 4.65).rotateY(cabinet);
    k.add(pipe, steel);
    front(x, 0.89, 4.65, 0.055, 0.065, 0.055, graphite);
  }
  for (const y of [0.26, 0.74]) front(0, y, 4.63, 0.33, 0.028, 0.12, silver);
  k.build(root);
}

export function buildBridge(root: THREE.Group) {
  const k = new Kit();
  const quarter = Math.PI / 2;
  // Tapered edges on the girders, a Warren truss and galvanized grating.
  for (const z of [-0.33, 0.33]) {
    for (const y of [2.345, 2.695]) {
      k.box(2.585, y, z, 3.71, 0.065, 0.04, steel);
      k.box(2.585, y + 0.032, z, 3.71, 0.018, 0.077, silver);
    }
    for (let i = 0; i < 10; i++) {
      const x = 0.74 + i * 0.366;
      k.box(x + 0.183, 2.52, z, 0.49, 0.045, 0.046, silver, 0, 0, (i % 2 ? -1 : 1) * 0.74);
    }
    for (let i = 0; i <= 5; i++) {
      const x = 0.65 + i * 0.75;
      k.box(0.74 + i * 0.732, 2.52, z, 0.052, 0.36, 0.057, steel);
      k.box(x, 2.748, z, 0.076, 0.032, 0.08, yellow);
      k.cyl(x, 3.04, z, 0.023, 0.6, yellow, 8);
    }
    for (const y of [3.03, 3.33]) k.rod([0.65, y, z], [4.4, y, z], 0.024, yellow, 8);
    k.box(2.53, 2.785, z, 3.76, 0.066, 0.025, yellow);
  }
  for (let i = 0; i < 67; i++) k.box(0.66 + i * 0.057, 2.725, 0, 0.038, 0.04, 0.64, silver);
  for (let i = -3; i <= 3; i++) k.box(2.535, 2.704, i * 0.085, 3.81, 0.038, 0.022, steel);
  for (const y of [3.03, 3.33]) k.rod([4.4, y, -0.34], [4.4, y, 0.34], 0.024, yellow);
  for (const z of [-0.205, 0.205]) {
    k.cyl(4.42, 2.355, z, 0.1, 0.068, graphite, 18, 0, 0, quarter);
    k.cyl(4.42, 2.355, z, 0.05, 0.095, silver, 12, 0, 0, quarter);
  }
  k.box(4.41, 2.55, 0, 0.125, 0.212, 0.676, steel);
  k.box(4.25, 2.53, 0, 0.2, 0.21, 0.29, graphite);

  // Open guardrail around the drive, leaving the walk-on side accessible.
  k.cyl(0, 2.674, 0, 0.73, 0.07, steel, 48);
  k.cyl(0, 2.716, 0, 0.73, 0.042, silver, 48);
  const arc = Math.PI * 2 - 0.94;
  for (const y of [2.76, 3.03, 3.33]) {
    k.add(
      new THREE.TorusGeometry(0.73, 0.025, 8, 46, arc).rotateX(-quarter).rotateY(0.47).translate(0, y, 0),
      yellow
    );
  }
  for (let i = 1; i < 8; i++) {
    const a = 0.47 + (arc * i) / 8;
    k.cyl(0.73 * Math.cos(a), 3.04, 0.73 * Math.sin(a), 0.022, 0.6, yellow, 8);
  }
  k.cyl(0, 2.77, 0, 0.36, 0.07, graphite, 32);
  k.cyl(0, 2.825, 0, 0.31, 0.046, steel, 32);
  k.cyl(0, 2.985, 0, 0.21, 0.3, graphite, 24);
  for (const y of [2.87, 3.12]) k.cyl(0, y, 0, 0.237, 0.03, silver);
  k.box(0, 3.21, 0, 0.32, 0.16, 0.29, steel);
  k.cyl(0, 3.48, 0, 0.138, 0.41, 0x1a689f);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    k.cyl(Math.cos(a) * 0.137, 3.47, Math.sin(a) * 0.137, 0.014, 0.27, 0x4a98bf, 6);
    k.cyl(Math.cos(a) * 0.267, 2.86, Math.sin(a) * 0.267, 0.019, 0.035, graphite, 6);
  }
  k.box(0.135, 3.5, 0, 0.12, 0.155, 0.15, 0x185587);
  k.cyl(0, 3.68, 0, 0.157, 0.1, graphite);
  k.build(root, true);
}

// Put a feathered shadow on the basin as the bridge sweeps over the water.
// It shares the bridge heading, with the offset fixed to the sun's direction.
function bridgeShadow() {
  const geometry = new THREE.PlaneGeometry(3.53, 1.03, 1, 3);
  const shades = [0, 0.29, 0.29, 0];
  const colors = shades.flatMap(alpha => [0, 0.055, 0.065, alpha, 0, 0.055, 0.065, alpha]);
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.rotateX(-Math.PI / 2).translate(2.05, 0, 0);
  const shadow = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.position.set(0.31, 2.046, -0.35);
  return shadow;
}

export function buildClarifier(scene: THREE.Group, offset: [number, number, number] = [-5.15, 0, 2.5]): (seconds: number) => void {
  const root = new THREE.Group();
  root.position.set(...offset);
  scene.add(root);
  buildTank(root);
  const bridge = new THREE.Group(),
    shadow = bridgeShadow();
  root.add(bridge, shadow);
  buildBridge(bridge);
  function update(seconds: number) {
    bridge.rotation.y = shadow.rotation.y = -2.69 - 0.165 * seconds;
  }
  update(0);
  return update;
}
