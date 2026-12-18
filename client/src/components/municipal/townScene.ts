import * as THREE from "three";
import { mountUtilityScene } from "../utilityOrbit";

// One draw call per repeated shape, from the office windows down to the bridge rails.
// Horizontal coordinates are x and z. Heights start at street level.
function buildTown() {
  const scene = new THREE.Scene();
  const white = 0xfafcff,
    wall = 0xe2eff7,
    blue = 0x2565bf,
    roof = 0x244970;
  const glass = 0x3488b1,
    ink = 0x143962,
    steel = 0x90afc2,
    gold = 0xffac24;
  const green = 0x83caaa,
    lawn = 0xafe1be,
    teal = 0x107864,
    water = 0x1caacf;
  const concrete = 0xcedeea,
    road = 0x547392;
  const paint = new THREE.MeshLambertMaterial();
  const shapes = {
    block: new THREE.BoxGeometry(),
    round: new THREE.CylinderGeometry(1, 1, 1, 40),
    cone: new THREE.CylinderGeometry(0, 1, 1, 9),
    hip: new THREE.CylinderGeometry(0, 1, 1, 4).rotateY(Math.PI / 4),
    bowl: new THREE.CylinderGeometry(1, 0.45, 1, 48),
    cap: new THREE.CylinderGeometry(0.43, 1, 1, 48),
    crown: new THREE.DodecahedronGeometry(1),
    hoop: new THREE.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2),
  };
  type Shape = keyof typeof shapes;
  const pieces = new Map<Shape, { matrix: THREE.Matrix4; color: THREE.Color }[]>();
  const transform = new THREE.Object3D();
  function add(
    shape: Shape,
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    transform.position.set(x, y, z);
    transform.rotation.set(rx, ry, rz);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    if (!pieces.has(shape)) pieces.set(shape, []);
    pieces.get(shape)!.push({ matrix: transform.matrix.clone(), color: new THREE.Color(c) });
  }
  function box(x: number, z: number, y: number, w: number, d: number, h: number, c: number) {
    add("block", x, z, y + h / 2, w, d, h, c);
  }
  function cyl(x: number, z: number, y: number, r: number, h: number, c: number) {
    add("round", x, z, y + h / 2, r, r, h, c);
  }
  function pine(x: number, z: number, h: number, y = 0) {
    box(x, z, y, 1.9, 1.9, h * 0.34, 0x865c45);
    for (let i = 0; i < 3; i++) {
      const r = h * (0.26 - i * 0.04);
      add("cone", x, z, y + h * (0.37 + 0.2 * i), r, r, h * 0.52, [0x0c675e, 0x198770, 0x2ba47e][i]);
    }
  }
  function maple(x: number, z: number, h: number, color = 0x54b282) {
    box(x, z, 0, 1.5, 1.5, h * 0.55, 0x87694f);
    add("crown", x, z, h * 0.69, h * 0.36, h * 0.36, h * 0.39, color);
  }

  // River channel and two raised banks.
  box(0, 0, -17, 300, 300, 10, 0x779bb8);
  box(0, 0, -9, 300, 300, 3, 0xb8d7e4);
  box(0, 0, -6, 300, 300, 2, water);
  for (const [z, depth] of [
    [-40, 220],
    [140, 20],
  ]) {
    box(0, z, -5, 300, depth, 5, green);
    box(0, z, -3, 300, depth, 3, lawn);
    box(0, z, -1.6, 300, depth, 1, 0x89bfa6);
  }
  for (const z of [69, 131]) {
    box(0, z, -4, 300, 2.4, 4.2, steel);
    box(0, z, 0, 300, 3, 0.5, white);
  }
  for (let i = 0; i < 58; i++) {
    const x = ((73 * i) % 276) - 138,
      z = 76 + ((19 * i) % 49);
    if (Math.abs(x + 31) > 17) box(x, z, -3.9, 3 + (i % 8), 0.68, 0.16, i % 3 ? 0x7edfeb : 0x20bcd8);
  }
  // Two intersecting streets continue across the river.
  box(0, -12, 0, 300, 30, 0.6, concrete);
  box(-31, -40, 0, 30, 220, 0.6, concrete);
  box(0, -12, 0.6, 300, 21, 0.28, road);
  box(-31, -40, 0.6, 21, 220, 0.29, road);
  box(-31, 109, -1.4, 26, 82, 2.2, white);
  box(-31, 109, 0.8, 21, 82, 0.1, road);
  for (let i = -145; i < 150; i += 11) {
    if (Math.abs(i + 31) > 21) box(i, -12, 0.91, 6, 0.7, 0.12, 0xffd37b);
    if (Math.abs(i + 12) > 21) box(-31, i, 0.92, 0.7, 6, 0.12, 0xffd37b);
  }
  // Bridge parapets and lane crossings.
  for (const sign of [-1, 1]) {
    for (const n of [-7, -3.5, 0, 3.5, 7]) {
      box(-31 + sign * 15, -12 + n, 0.94, 4, 1.6, 0.1, white);
      box(-31 + n, -12 + sign * 15, 0.94, 1.6, 4, 0.1, white);
    }
    const x = -31 + sign * 12;
    box(x, 100, -1.8, 2.2, 66, 3, blue);
    box(x, 100, 4.4, 1, 66, 1.2, white);
    for (let i = 0; i < 12; i++) box(x, 69 + 5.6 * i, 1, 1, 1, 3.6, white);
    for (const z of [82, 117]) {
      box(x, z, -4, 3.8, 6, 4, steel);
      box(x, z, 1, 1.4, 1.4, 12, roof);
      box(x - sign * 1.7, z, 13, 4.6, 1, 1.15, white);
    }
  }
  function vehicle(x: number, z: number, color: number, north = false) {
    const part = (dx: number, y: number, w: number, d: number, h: number, c: number) =>
      box(x + (north ? 0 : dx), z + (north ? dx : 0), y, north ? d : w, north ? w : d, h, c);
    part(0, 1.3, 14, 6, 2, ink);
    part(0, 2.3, 14, 6.3, 3, color);
    part(-1, 5, 8.6, 5.6, 2.7, ink);
    part(-1, 7.7, 8.7, 5.7, 1, color);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        box(x + (north ? b * 3 : a * 4), z + (north ? a * 4 : b * 3), 1, 2, 2, 2, ink);
      }
  }
  vehicle(-26, 102, gold, true);
  vehicle(-36, -72, white, true);
  vehicle(47, -6, white);
  vehicle(-108, -18, 0xf36e42);
  for (const x of [-138, -75, 10, 91, 138]) {
    cyl(x, -25, 0, 0.52, 16, roof);
    box(x, -23, 15, 1, 5, 1, roof);
    box(x, -20, 14.5, 2, 3, 1.2, white);
  }
  // The civic centre and surrounding offices have windows on all elevations.
  function office(x: number, z: number, w: number, d: number, floors: number, accent: number) {
    const h = 11 * floors;
    box(x, z, 0, w + 4, d + 4, 1.6, concrete);
    box(x, z, 1, w, d, h, wall);
    for (let floor = 0; floor < floors; floor++) {
      const y = 4 + floor * 11;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) box(x + (a * w) / 2, z + (b * d) / 2, y, 1.4, 1.4, 6, white);
      box(x, z, y, w + 0.45, d + 0.45, 6, accent);
      for (let j = 1; j < Math.round(w / 8); j++)
        box(x - w / 2 + (j * w) / Math.round(w / 8), z, y, 1.45, d + 1, 6, white);
      for (let j = 1; j < Math.round(d / 8); j++)
        box(x, z - d / 2 + (j * d) / Math.round(d / 8), y, w + 1, 1.45, 6, white);
    }
    box(x, z, h, w + 2, d + 2, 2, white);
    box(x, z, h + 2, w - 3, d - 3, 0.5, steel);
    box(x - w * 0.2, z + 3, h + 2.5, 9, 8, 4, white);
    box(x + 3, z - d * 0.22, h + 2.5, 12, 6, 2.5, wall);
    box(x, z + d / 2 + 1, 1, 9, 2, 8, ink);
    box(x, z + d / 2 + 3, 9, 14, 7, 1.3, blue);
  }
  office(-110, -112, 36, 36, 5, glass);
  office(-66, -108, 31, 36, 7, 0x22649a);
  office(-119, -54, 28, 29, 3, glass);
  office(-78, -55, 36, 27, 3, 0x26669f);
  for (const [x, z, h] of [
    [-141, -140, 27],
    [-142, -116, 21],
    [-141, -78, 29],
    [-92, -77, 22],
    [-51, -57, 19],
    [-72, -139, 23],
    [135, -113, 26],
    [133, -88, 22],
    [139, -132, 25],
  ])
    pine(x, z, h);
  for (const x of [-126, -108, -88, -66, -51]) maple(x, -32, 13);
  // Street-facing flag at the civic centre.
  cyl(-57, -34, 0, 0.55, 31, steel);
  box(-52, -34, 24, 10, 0.55, 6, white);
  for (const x of [-55.7, -48.3]) box(x, -34, 24, 2.6, 0.8, 6, 0xe3493a);
  add("block", -52, -34, 27, 2, 0.8, 2.3, 0xe3493a, 0, 0, Math.PI / 4);
  // Red-roofed houses along the river.
  for (const x of [-124, -81]) {
    box(x, 34, 0, 25, 25, 17, white);
    box(x, 34, 1, 25.5, 25.5, 3, steel);
    for (const a of [-1, 1]) {
      box(x + a * 7, 34, 7, 5, 25.4, 6, glass);
      box(x, 34 + a * 6, 7, 25.5, 4, 6, glass);
    }
    box(x, 21, 1, 6, 2, 10, roof);
    box(x, 12, 0, 7, 18, 0.5, concrete);
    add("hip", x, 34, 22, 21, 21, 12, x === -81 ? blue : 0xd66640);
    box(x + 8, 36, 19, 3, 3, 9, 0xbf5c3b);
  }
  pine(-100, 41, 24);
  pine(-56, 37, 28);
  pine(-140, 58, 19);
  for (const x of [-135, -112, -88, -71, -49, -8, 15, 35, 63, 81, 116, 135]) {
    pine(x, x % 2 ? 139 : 142, 14 + Math.abs(x % 13));
  }
  for (const x of [-137, -104, -78, -52]) maple(x, 10, 14);
  box(-95, 55, 0, 106, 4, 0.5, white);
  // Treatment works: horizontal settling basins, service building and elevated tank.
  box(65, -85, 0, 141, 109, 0.8, concrete);
  office(24, -101, 43, 52, 2, glass);
  box(26, -57, 1, 52, 26, 12, white);
  box(26, -57, 12, 54, 28, 2, blue);
  for (const x of [9, 26, 43]) box(x, -43.8, 1, 12, 1, 9, steel);
  for (const x of [74, 102, 130]) {
    box(x, -49, 0.8, 25, 35, 6, white);
    box(x, -49, 6.8, 22, 32, 0.5, water);
    for (const row of [-56, -44]) box(x, row, 7.4, 22, 1.4, 0.7, steel);
  }
  const tx = 88,
    tz = -100;
  cyl(tx, tz, 1, 17, 6, steel);
  cyl(tx, tz, 5, 10, 50, white);
  for (const h of [9, 49]) cyl(tx, tz, h, 10.4, 3, blue);
  add("bowl", tx, tz, 60, 28, 28, 17, blue);
  cyl(tx, tz, 68, 28, 13, white);
  cyl(tx, tz, 75, 28.25, 2, blue);
  add("cap", tx, tz, 85, 28.5, 28.5, 8, blue);
  cyl(tx, tz, 89, 12, 1.6, white);
  cyl(tx, tz, 90, 1, 12, roof);
  cyl(tx, tz, 102, 1.5, 2, 0xfc6643);
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12;
    cyl(tx + 28 * Math.sin(angle), tz + 28 * Math.cos(angle), 80, 0.43, 4.4, steel);
  }
  add("hoop", tx, tz, 84, 28, 28, 28, steel);
  for (const [x, z] of [
    [-10, -114],
    [-10, -76],
    [54, -120],
    [127, -72],
    [6, -141],
    [111, -141],
  ])
    pine(x, z, 21);
  box(63, 36, 0, 147, 58, 0.6, concrete);
  for (const x of [24, 81]) {
    cyl(x, 35, 0.6, 24, 9, white);
    cyl(x, 35, 2, 24.3, 1.8, steel);
    cyl(x, 35, 9.7, 22.2, 0.75, glass);
    cyl(x, 35, 10.5, 21, 0.4, water);
    for (const r of [11, 17]) add("hoop", x, 35, 10.95, r, r, r, 0x6fd9e8);
    cyl(x, 35, 11, 4, 6, blue);
    add("hoop", x, 35, 14.8, 23.6, 23.6, 23.6, gold);
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10;
      cyl(x + 23.6 * Math.cos(a), 35 + 23.6 * Math.sin(a), 9, 0.37, 6, gold);
    }
  }
  for (const x of [117, 125]) {
    box(x, 33, 1, 4, 42, 4, blue);
    for (const z of [18, 37, 49]) box(x, z, 1, 5, 2, 5, gold);
  }
  pine(141, 15, 28);
  pine(141, 43, 21);
  maple(140, 57, 12);
  box(78, 67, 0, 140, 2.3, 0.7, white);
  const meshes: THREE.InstancedMesh[] = [];
  for (const [shape, instances] of pieces) {
    const mesh = new THREE.InstancedMesh(shapes[shape], paint, instances.length);
    instances.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.receiveShadow = mesh.castShadow = true;
    meshes.push(mesh);
    scene.add(mesh);
  }
  const arm = new THREE.BoxGeometry(44, 1.6, 3);
  const bridgePaint = new THREE.MeshLambertMaterial({ color: ink });
  const bridges = [24, 81].map((x, i) => {
    const mesh = new THREE.Mesh(arm, bridgePaint);
    mesh.position.set(x, 14, 35);
    mesh.rotation.y = i * 0.87 + 0.2;
    scene.add(mesh);
    return mesh;
  });
  const sun = new THREE.DirectionalLight(0xfff8ed, 2.24);
  sun.position.set(-125, 290, 172);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -226, right: 226, bottom: -226, top: 226, near: 1, far: 720 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.34;
  sun.shadow.bias = -0.00018;
  const rim = new THREE.DirectionalLight(0xdcedff, 0.7);
  rim.position.set(5, 4, -3);
  scene.add(sun, rim, new THREE.HemisphereLight(0xf3faff, 0xbdd3ea, 1.63));
  return {
    scene,
    bridges,
    dispose() {
      meshes.forEach(m => m.dispose());
      Object.values(shapes).forEach(g => g.dispose());
      paint.dispose();
      arm.dispose();
      bridgePaint.dispose();
      sun.shadow.dispose();
    },
  };
}
export function mountTown(canvas: HTMLCanvasElement) {
  return mountUtilityScene(canvas, buildTown, {
    target: [0, 21, 0],
    width: 458,
    height: 338,
    elevation: 0.68,
    initialAngle: 0.62,
    speed: 0.053,
  });
}
