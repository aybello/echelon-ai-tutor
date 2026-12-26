import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit } from "../processLab/kit";
import { cases, step, vessels, type Vessel, type CaseId } from "@shared/probes";

export type Reading = {
  id: CaseId;
  picked: Vessel;
  value: string;
  sub: string;
  failed: boolean;
  progress: number;
};
export type View = Reading & {
  yaw: number;
  pitch: number;
  inspect: boolean;
  carriage: number;
};
const navy = 0x112f53,
  rubber = 0x112235,
  white = 0xf3f9ff,
  steel = 0xb0c7dc,
  blue = 0x135bac,
  mint = 0x048584;
const half = Math.PI / 2;
function block(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
  tint: number,
) {
  k.add(new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z), tint);
}
function panel(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  size = 320,
) {
  const board = document.createElement("canvas");
  board.width = size;
  board.height = Math.floor((size * h) / w);
  const ctx = board.getContext("2d")!;
  const texture = new T.CanvasTexture(board);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.position.set(x, y, z);
  mesh.renderOrder = 5;
  parent.add(mesh);
  return { ctx, texture };
}
function decal(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  text: string,
  color: string,
  background?: string,
) {
  const { ctx, texture } = panel(parent, x, y, z, w, h);
  const { width, height } = ctx.canvas;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = "bold " + Math.floor(height * 0.73) + "px Arial";
  ctx.fillText(text, width / 2, height * 0.53, width * 0.93);
  texture.needsUpdate = true;
}
function instrument(base: T.Group) {
  const body = new Kit();
  const x = -2.97;
  for (const dx of [-1.72, 1.72])
    for (const dz of [-0.85, 0.86]) {
      body.cyl(x + dx, 0.13, dz, 0.21, 0.19, rubber, 32);
      body.cyl(x + dx, 0.21, dz, 0.205, 0.05, steel);
    }
  block(body, x, 0.43, 0, 4.04, 0.5, 2.53, 0.18, navy);
  block(body, x, 0.58, 0, 4.075, 0.08, 2.54, 0.038, blue);
  block(body, x, 0.78, 0, 4.05, 0.37, 2.49, 0.14, 0xc8dce9);
  block(body, x, 1.28, -0.74, 3.61, 0.98, 0.8, 0.12, navy);
  for (let i = 0; i < 12; i++)
    block(
      body,
      x - 1.56 + i * 0.115,
      0.384,
      1.259,
      0.053,
      0.17,
      0.014,
      0.004,
      rubber,
    );
  for (const dx of [-1.82, 1.82]) {
    body.cyl(x + dx, 0.395, 1.257, 0.083, 0.026, steel, 24, half);
    body.box(x + dx, 0.395, 1.275, 0.092, 0.016, 0.01, rubber, 0, 0, 0.44);
  }
  decal(
    base,
    x + 0.66,
    0.39,
    1.27,
    1.82,
    0.22,
    "ECHELON    /    PX-04",
    "#d9edff",
  );
  for (let i = 0; i < 2; i++) {
    const px = x + 1.48 - 0.49 * i;
    body.cyl(px, 2.73, -0.78, 0.17, 0.32, steel, 24);
    body.cyl(px, 2.93, -0.78, 0.137, 0.18, i ? blue : mint, 24);
    body.cyl(px, 3.07, -0.78, 0.104, 0.17, navy);
    for (let j = 0; j < 4; j++)
      body.cyl(px, 3.05 + j * 0.07, -0.78, 0.09 - 0.007 * j, 0.05, rubber, 18);
  }
  body.pipe(
    [
      [x + 0.99, 3.26, -0.78],
      [x + 0.87, 3.61, -1],
      [x + 0.18, 3.47, -1.07],
      [x - 0.1, 2.55, -1.04],
    ],
    0.052,
    rubber,
  );
  body.build(base);
  const face = new T.Group();
  face.position.set(x, 1.88, 0.04);
  face.rotation.x = -0.54;
  base.add(face);
  const f = new Kit();
  block(f, 0, 0, -0.09, 4.02, 2.77, 0.64, 0.21, navy);
  block(f, 0, 0, 0.22, 4.04, 2.8, 0.32, 0.15, white);
  block(f, 0, 0.23, 0.37, 3.74, 1.93, 0.08, 0.039, 0x2b4d6c);
  block(f, 0, 0.23, 0.41, 3.64, 1.84, 0.05, 0.023, 0x052b38);
  const display = panel(face, 0, 0.23, 0.438, 3.53, 1.74, 800);
  for (let i = 0; i < 3; i++) {
    const px = -1.5 + i * 0.565;
    f.cyl(px, -1.037, 0.413, 0.211, 0.08, steel, 36, half);
    f.cyl(px, -1.037, 0.482, 0.186, 0.082, i === 0 ? navy : blue, 36, half);
    decal(face, px, -1.037, 0.529, 0.31, 0.23, ["⏻", "CAL", "↵"][i], "#ffffff");
  }
  for (let i = 0; i < 6; i++)
    f.box(
      0.067 + i * 0.088,
      -1.048,
      0.397,
      0.046,
      0.16,
      0.045,
      i < 4 ? mint : steel,
    );
  block(f, 1.178, -1.035, 0.44, 1.08, 0.4, 0.145, 0.072, mint);
  decal(face, 1.178, -1.035, 0.52, 0.79, 0.236, "READ", "#fff");
  f.build(face);
  const { ctx: c, texture } = display;
  let prev = "";
  return ({ sub, value, failed, progress, id }: View) => {
    const text = progress > 0 ? "···" : value;
    const caption = progress ? "STABILIZING" : sub.toUpperCase();
    const stamp = [text, caption, id, failed, Math.floor(progress * 24)].join(
      "-",
    );
    if (stamp === prev) return;
    prev = stamp;
    const color = failed ? "#ffc274" : "#80ffde";
    c.fillStyle = "#052b38";
    c.fillRect(0, 0, 800, 400);
    c.fillStyle = "#a8dbe7";
    c.font = "600 39px Arial";
    c.fillText("PX-04     /     " + cases[id].channel, 23, 60);
    c.fillStyle = color;
    c.textAlign = "right";
    c.fillText("ATC", 682, 60);
    c.textAlign = "left";
    for (let i = 0; i < 3; i++)
      c.fillRect(706 + i * 20, 46 - i * 12, 12, 14 + i * 12);
    c.fillStyle = "#235465";
    c.fillRect(20, 84, 757, 3);
    c.fillStyle = color;
    c.font = "bold 133px monospace";
    c.fillText(text, 22, 241, 750);
    c.fillStyle = "#c4eaf4";
    c.font = "600 45px Arial";
    c.fillText(caption, 25, 321, 740);
    for (let i = 0; i < 24; i++) {
      c.fillStyle = i < Math.floor(progress * 24) ? color : "#285462";
      c.fillRect(25 + i * 31, 355, 24, 13);
    }
    texture.needsUpdate = true;
  };
}

const vesselX = (i: number, n: number) =>
  2.21 + (i - (n - 1) * 0.5) * (n === 4 ? 1.38 : 1.64);
function rack(parent: T.Group) {
  const k = new Kit();
  block(k, 2.22, 0.16, 0.08, 5.65, 0.24, 2.44, 0.11, navy);
  block(k, 2.22, 0.3, 0.08, 5.59, 0.13, 2.36, 0.06, steel);
  block(k, 2.22, 0.372, 0.08, 5.48, 0.05, 2.32, 0.024, white);
  // A rear linear rail and sliding carriage guide the electrode vertically.
  for (const x of [-0.14, 4.6]) {
    k.cyl(x, 0.51, -0.81, 0.22, 0.2, navy);
    k.cyl(x, 1.88, -0.81, 0.082, 2.68, steel);
    k.cyl(x, 3.17, -0.81, 0.139, 0.226, navy);
    for (let i = 0; i < 2; i++)
      k.cyl(x, 0.62 + i * 2.42, -0.81, 0.111, 0.055, mint);
  }
  for (const y of [2.98, 3.18])
    k.rod([-0.3, y, -0.81], [4.78, y, -0.81], 0.052, steel, 20);
  k.build(parent);
}

function beaker(parent: T.Group, id: CaseId, v: Vessel, x: number) {
  const group = new T.Group();
  parent.add(group);
  group.position.set(x, 0, 0.34);
  const kit = new Kit(),
    meta = step(id, v),
    tint = parseInt(meta.color.slice(1), 16);
  const liquid =
    v === "sample"
      ? 0x79cbe6
      : v === "alkaline"
        ? 0x468cee
        : v === "neutral"
          ? 0x40ceb1
          : 0xa3dced;
  kit.cyl(0, 0.415, 0, 0.603, 0.06, tint, 48);
  kit.ring(0, 0.455, 0, 0.57, 0.026, 0xc8d5e2, half);
  kit.ring(0, 0.548, 0, 0.502, 0.035, 0x91bed3, half);
  kit.ring(0, 2.09, 0, 0.526, 0.033, 0x9cbdd1, half);
  for (let i = 0; i < 7; i++) {
    kit.box(
      0.297,
      1.01 + i * 0.138,
      0.44,
      i % 2 ? 0.097 : 0.175,
      0.017,
      0.018,
      navy,
      0,
      0.59,
    );
  }
  block(kit, 0, 0.835, 0.533, 0.977, 0.337, 0.063, 0.03, tint);
  decal(group, 0, 0.835, 0.571, 0.882, 0.244, meta.mark, "#fff");
  kit.build(group);
  function layer(
    g: T.BufferGeometry,
    y: number,
    color: number,
    opacity: number,
    order: number,
  ) {
    const mesh = new T.Mesh(
      g,
      new T.MeshPhongMaterial({
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        shininess: 70,
      }),
    );
    mesh.position.y = y;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  }
  layer(new T.CylinderGeometry(0.497, 0.49, 1.033, 56), 1.109, liquid, 0.52, 1);
  layer(
    new T.CylinderGeometry(0.525, 0.51, 1.55, 56, 1, true),
    1.322,
    0xbbeaff,
    0.22,
    2,
  );
  layer(
    new T.TorusGeometry(0.495, 0.018, 8, 48).rotateX(half),
    1.631,
    0xc1f9ff,
    1,
    3,
  );
  for (const start of [-0.86, -0.72, 1.03]) {
    layer(
      new T.CylinderGeometry(
        0.531,
        0.523,
        1.437,
        6,
        1,
        true,
        start,
        start === -0.72 ? 0.16 : 0.056,
      ),
      1.31,
      0xffffff,
      0.84,
      3,
    );
  }
  const halo = layer(
    new T.TorusGeometry(0.605, 0.034, 10, 56).rotateX(half),
    0.501,
    0x08c8d0,
    0.97,
    4,
  );
  return { group, halo };
}
function electrode(parent: T.Object3D, ph: boolean) {
  const probe = new T.Group();
  parent.add(probe);
  const k = new Kit();
  k.cyl(0, 1.667, 0, 0.175, 0.588, navy, 38);
  for (let i = 0; i < 18; i++) {
    const angle = (i * Math.PI) / 9;
    k.cyl(
      0.175 * Math.sin(angle),
      1.66,
      0.175 * Math.cos(angle),
      0.013,
      0.36,
      0x456885,
      8,
    );
  }
  k.cyl(0, 1.188, 0, 0.117, 0.532, white, 32);
  k.cyl(0, 1.409, 0, 0.181, 0.066, ph ? mint : blue, 36);
  k.cyl(0, 1.951, 0, 0.149, 0.091, steel, 36);
  k.cyl(0, 2.074, 0, 0.091, 0.21, rubber, 24);
  for (let i = 0; i < 3; i++)
    k.cyl(0, 2.035 + 0.06 * i, 0, 0.107 - i * 0.011, 0.034, navy);
  if (ph) {
    k.cyl(0, 0.597, 0, 0.047, 0.771, 0x88b4bd);
    k.cyl(0, 0.255, 0, 0.023, 0.312, steel);
    const glass = new T.MeshPhongMaterial({
      color: 0x91ead9,
      transparent: true,
      opacity: 0.63,
      shininess: 90,
      depthWrite: false,
    });
    const bulb = new T.Mesh(
      new T.SphereGeometry(0.134, 32, 20).scale(0.82, 1, 0.82),
      glass,
    );
    bulb.position.y = 0.14;
    probe.add(bulb);
    const stem = new T.Mesh(
      new T.CylinderGeometry(0.117, 0.092, 0.682, 36),
      glass,
    );
    stem.position.y = 0.598;
    probe.add(stem);
    k.cyl(0, 0.377, 0, 0.106, 0.073, 0xf2e2c6);
    k.cyl(0, 0.935, 0, 0.126, 0.05, mint);
    k.ball(-0.045, 0.163, 0.098, 0.012, 0.044, 0.012, white);
  } else {
    k.cyl(0, 0.58, 0, 0.141, 0.87, navy, 36);
    for (let i = 0; i < 2; i++) {
      k.cyl(0, 0.235 + 0.291 * i, 0, 0.146, 0.136, 0x8d9da6, 40);
      k.ring(0, 0.239 + 0.291 * i, 0, 0.145, 0.007, white, half);
    }
    for (const x of [-0.122, 0.122]) k.cyl(x, 0.087, 0, 0.025, 0.15, navy, 12);
    k.ring(0, 0.046, 0, 0.122, 0.028, navy, half);
    k.cyl(0, 0.92, 0, 0.149, 0.055, blue);
  }
  k.build(probe);
  return probe;
}
export function mountProbeBench(canvas: HTMLCanvasElement, id: CaseId) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene(),
    base = new T.Group(),
    camera = new T.OrthographicCamera(-5, 5, 2, -2, 0.1, 72);
  scene.add(base, new T.HemisphereLight(0xf7ffff, 0xc7d6eb, 1.8));
  const key = new T.DirectionalLight(0xfff9f0, 2);
  key.position.set(-5, 8, 4);
  const fill = new T.DirectionalLight(0xd2eeff, 1.28);
  fill.position.set(4, 4, -5);
  scene.add(key, fill);
  const drawScreen = instrument(base);
  rack(base);
  const rackIds = vessels(id);
  const glasses = rackIds.map((v, i) =>
    beaker(base, id, v, vesselX(i, rackIds.length)),
  );
  const probe = electrode(scene, cases[id].channel === "pH");
  const carriage = new T.Group();
  base.add(carriage);
  const support = new Kit();
  block(support, 0, 3.08, -0.803, 0.54, 0.451, 0.33, 0.08, navy);
  block(support, 0, 3.066, -0.26, 0.244, 0.181, 1.21, 0.06, 0x708eae);
  support.cyl(0, 3.064, 0.34, 0.22, 0.222, blue, 32);
  support.ring(0, 3.176, 0.34, 0.205, 0.022, steel, half);
  support.build(carriage);
  const cable = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshPhongMaterial({ color: rubber }),
  );
  base.add(cable);
  let lastPosition = "";
  function render(v: View) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = width / height;
    if (
      canvas.width !== Math.floor(width * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(height * renderer.getPixelRatio())
    )
      renderer.setSize(width, height, false);
    const index = rackIds.indexOf(v.picked),
      x = vesselX(v.carriage, rackIds.length);
    const immersion = Math.sin(Math.PI * Math.min(1, v.progress * 1.86)) ** 2;
    // Pause at depth for the reading before lifting clear of the vessel.
    const depth =
      v.progress > 0.269 && v.progress < 0.731
        ? 1
        : v.progress >= 0.731
          ? Math.sin(Math.PI * (1 - v.progress) * 1.86) ** 2
          : immersion;
    const y = 2.185 - 1.372 * depth;
    carriage.position.x = x;
    probe.position.set(
      v.inspect ? 0 : x,
      v.inspect ? 0 : y,
      v.inspect ? 0 : 0.34,
    );
    base.visible = !v.inspect;
    glasses.forEach((item, i) => (item.halo.visible = i === index));
    const cableKey = x + "/" + y.toFixed(3);
    if (cableKey !== lastPosition) {
      lastPosition = cableKey;
      cable.geometry.dispose();
      cable.geometry = new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(-1.49, 3.239, -0.78),
          new T.Vector3(-1.4, 3.92, -0.83),
          new T.Vector3(-0.32, 4.38, -0.71),
          new T.Vector3(x - 0.26, 4.74, -0.11),
          new T.Vector3(x, 4.6, 0.34),
          new T.Vector3(x, y + 2.129, 0.34),
        ]),
        44,
        0.048,
        10,
        false,
      );
    }
    drawScreen(v);
    // Keep all four glasses and the loop of cable in view while orbiting.
    const extra = Math.max(0, Math.abs(v.yaw) - 0.14) * Math.sin(v.pitch);
    const span = v.inspect
      ? Math.max(0.73, 1.23 * ratio)
      : Math.max(5.48, (2.69 + 4.25 * extra) * ratio);
    camera.left = -span;
    camera.right = span;
    camera.top = span / ratio;
    camera.bottom = -span / ratio;
    const center = v.inspect ? 1.08 : 2.26;
    camera.position.set(
      16 * Math.sin(v.yaw),
      center + 16 * Math.tan(v.pitch),
      16 * Math.cos(v.yaw),
    );
    camera.lookAt(0, center, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function pick(x: number, y: number) {
    const frame = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((x - frame.left) / frame.width) * 2 - 1,
        1 - ((y - frame.top) / frame.height) * 2,
      ),
      camera,
    );
    if (ray.intersectObject(probe, true).length) return "probe" as const;
    const i = glasses.findIndex(
      (g) => ray.intersectObject(g.group, true).length > 0,
    );
    return rackIds[i] as Vessel | undefined;
  }
  function dispose() {
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
    renderer.dispose();
  }
  return { render, pick, dispose };
}
