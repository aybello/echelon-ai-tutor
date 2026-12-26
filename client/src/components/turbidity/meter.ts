import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit } from "../processLab/kit";
import { marks, tubes, ntu, type Tube } from "@shared/turbidity";

export type View = {
  selected: Tube;
  issue?: string;
  value?: number;
  inspect: boolean;
  yaw: number;
  pitch: number;
  progress: number;
};
const ink = 0x102b4c,
  blue = 0x11579e,
  aqua = 0x00867d,
  steel = 0x99b4cb,
  white = 0xf4faff,
  colors = [aqua, blue, 0x5c52a7],
  pi = Math.PI,
  q = pi / 2;
const rackX = (i: number) => 1.23 + 1.12 * i;
function box(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
  c: number,
  rx = 0
) {
  k.add(
    new RoundedBoxGeometry(w, h, d, 3, r).rotateX(rx).translate(x, y, z),
    c
  );
}
function decal(
  root: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle = 0
) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = Math.round((640 * h) / w);
  const ctx = canvas.getContext("2d")!;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    })
  );
  mesh.position.set(x, y, z);
  mesh.rotation.x = angle;
  mesh.renderOrder = 7;
  root.add(mesh);
  return { ctx, texture, mesh };
}
function label(
  root: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  text: string,
  fg: string,
  bg: string,
  rx = 0
) {
  const { ctx, texture } = decal(root, x, y, z, w, h, rx);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, ctx.canvas.height);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold " + Math.floor(0.76 * ctx.canvas.height) + "px Arial";
  ctx.fillText(text, 320, ctx.canvas.height * 0.54, 596);
  texture.needsUpdate = true;
}
function meter(root: T.Group) {
  const k = new Kit();
  // Two-piece case, resilient base, moulded fascia, control pad and hinge.
  const x = -1.57;
  for (const dx of [-1.63, 1.63])
    for (const z of [-0.91, 0.91]) {
      k.cyl(x + dx, 0.16, z, 0.199, 0.27, ink, 32);
      k.cyl(x + dx, 0.22, z, 0.203, 0.065, steel, 32);
    }
  box(k, x, 0.67, 0, 4.26, 0.96, 2.67, 0.17, ink);
  box(k, x, 0.69, 0, 4.29, 0.09, 2.7, 0.04, blue);
  box(k, x, 1.17, 0, 4.35, 0.88, 2.75, 0.155, 0xd6e6f1);
  box(k, x, 1.58, 0, 4.29, 0.18, 2.66, 0.086, white);
  box(k, x, 0.62, 1.34, 4.07, 0.56, 0.072, 0.035, 0x143f71);
  for (let i = 0; i < 13; i++)
    box(k, -3.29 + i * 0.097, 0.58, 1.38, 0.051, 0.267, 0.019, 0.008, ink);
  for (const dx of [-1.91, 1.91]) {
    k.cyl(x + dx, 0.61, 1.39, 0.065, 0.04, steel, 24, q);
    k.box(x + dx, 0.61, 1.415, 0.076, 0.014, 0.01, ink, 0, 0, 0.6);
  }
  label(
    root,
    -0.91,
    0.62,
    1.383,
    1.68,
    0.186,
    "ECHELON   /   TM-02",
    "#c7dfef",
    "#143f71"
  );
  box(k, x, 1.38, 1.12, 4.1, 1.25, 0.39, 0.15, blue, -0.41);
  box(k, x, 1.4, 1.173, 3.99, 1.16, 0.39, 0.12, 0x183453, -0.41);
  box(k, -2.14, 1.467, 1.363, 2.44, 0.93, 0.054, 0.027, 0x4a7390, -0.41);
  const display = decal(root, -2.14, 1.485, 1.398, 2.34, 0.84, -0.41);
  const axis = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(-0.41, 0, 0));
  for (let n = 0; n < 3; n++) {
    const bx = -0.54 + (n % 2) * 0.47,
      by = n === 2 ? 1.2 : 1.66;
    const bz = 1.36 - (by - 1.46) * 0.435;
    if (n === 2) {
      box(k, -0.305, by, bz, 0.94, 0.337, 0.104, 0.051, 0x008f86, -0.41);
      label(
        root,
        -0.305,
        by + 0.024,
        bz + 0.054,
        0.73,
        0.19,
        "READ",
        "#ffffff",
        "#008f86",
        -0.41
      );
    } else {
      k.cyl(bx, by, bz, 0.204, 0.071, steel, 40, q - 0.41);
      const p = new T.Vector3(bx, by, bz).addScaledVector(axis, 0.047);
      k.cyl(p.x, p.y, p.z, 0.168, 0.062, n ? blue : 0x193b57, 40, q - 0.41);
      label(
        root,
        bx,
        by + 0.037,
        bz + 0.078,
        0.224,
        0.179,
        n ? "OK" : "‹",
        "#fff",
        "transparent",
        -0.41
      );
    }
  }
  const bore = -2.61;
  k.cyl(bore, 1.715, -0.21, 0.845, 0.137, steel, 72);
  k.cyl(bore, 1.8, -0.21, 0.772, 0.176, ink, 72);
  k.cyl(bore, 1.889, -0.21, 0.61, 0.018, 0x051226, 72);
  k.ring(bore, 1.892, -0.21, 0.56, 0.038, 0x58c5cc, q, 0, 0, 72);
  k.box(bore, 1.913, 0.445, 0.067, 0.02, 0.124, white);
  k.cyl(bore, 1.82, -1.01, 0.123, 1.18, ink, 32, 0, 0, q);
  for (const dx of [-0.44, 0.44])
    k.cyl(bore + dx, 1.82, -1.01, 0.137, 0.144, steel, 32, 0, 0, q);
  box(k, -0.47, 1.686, -0.26, 1.73, 0.044, 1.6, 0.022, 0xbed3e6);
  box(k, -0.47, 1.715, -0.26, 1.65, 0.036, 1.52, 0.018, 0xeef7fd);
  label(
    root,
    -0.47,
    1.74,
    -0.54,
    1.37,
    0.22,
    "TURBIDITY",
    "#214468",
    "#eef7fd",
    -q
  );
  label(
    root,
    -0.47,
    1.74,
    -0.18,
    1.37,
    0.18,
    "NEPHELOMETER",
    "#487492",
    "#eef7fd",
    -q
  );
  for (let i = 0; i < 10; i++)
    k.box(
      -1.06 + i * 0.129,
      1.744,
      0.192,
      0.078,
      0.016,
      0.163,
      i < 3 ? aqua : steel
    );
  k.build(root);
  const lid = new T.Group();
  root.add(lid);
  lid.position.set(bore, 1.82, -1.01);
  const b = new Kit();
  b.cyl(0, 0.247, 0.8, 0.799, 0.48, ink, 72);
  b.cyl(0, 0.439, 0.8, 0.81, 0.064, blue, 72);
  b.cyl(0, 0.52, 0.8, 0.743, 0.095, 0x2a5074, 72);
  b.cyl(0, 0.571, 0.8, 0.617, 0.018, ink, 72);
  b.ring(0, 0.578, 0.8, 0.514, 0.018, steel, q, 0, 0, 64);
  b.cyl(0, 0.01, 0.8, 0.592, 0.026, 0x061424, 72);
  box(b, 0, 0.25, 1.596, 0.52, 0.21, 0.16, 0.055, ink);
  b.build(lid);
  label(lid, 0, 0.588, 0.796, 0.773, 0.233, "90°", "#c3ddee", "#102b4c", -q);
  let last = "";
  return {
    lid,
    show(text: string, subtitle: string) {
      if (text + subtitle === last) return;
      last = text + subtitle;
      const { ctx, texture } = display;
      const h = ctx.canvas.height;
      ctx.fillStyle = "#032936";
      ctx.fillRect(0, 0, 640, h);
      ctx.fillStyle = "#a5e0dc";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(subtitle, 30, 53, 578);
      ctx.fillStyle = "#73ffdd";
      ctx.font = "bold 153px monospace";
      ctx.fillText(text, 23, 198, 410);
      ctx.font = "bold 62px monospace";
      ctx.fillText("NTU", 460, 193);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 2 ? "#2e8584" : "#66ddce";
        ctx.fillRect(548 + i * 19, 43 - i * 9, 11, 11 + i * 9);
      }
      texture.needsUpdate = true;
    },
  };
}

function rack(root: T.Group) {
  const k = new Kit();
  const x = rackX(1);
  box(k, x, 0.164, 0.13, 3.57, 0.246, 1.38, 0.097, ink);
  box(k, x, 0.265, 0.13, 3.535, 0.104, 1.346, 0.051, steel);
  box(k, x, 0.79, 0.738, 3.55, 0.45, 0.135, 0.054, 0xe3f0fc);
  box(k, x, 0.79, -0.478, 3.55, 0.45, 0.135, 0.054, 0xc8deef);
  for (const dx of [-1.701, 1.701]) {
    box(k, x + dx, 0.615, 0.13, 0.107, 0.79, 1.26, 0.045, white);
    for (const z of [-0.44, 0.708])
      k.cyl(x + dx, 0.629, z, 0.049, 0.814, steel);
  }
  for (let i = 0; i < 3; i++) {
    const px = rackX(i);
    k.cyl(px, 0.334, 0.13, 0.527, 0.098, 0x376085, 52);
    k.ring(px, 0.389, 0.13, 0.506, 0.025, colors[i], q, 0, 0, 60);
    k.ring(px, 1.013, 0.13, 0.514, 0.034, steel, q, 0, 0, 60);
    box(k, px, 0.806, 0.813, 0.867, 0.31, 0.063, 0.03, colors[i]);
    label(
      root,
      px,
      0.806,
      0.85,
      0.71,
      0.217,
      marks[tubes[i]],
      "#fff",
      "#" + colors[i].toString(16).padStart(6, "0")
    );
  }
  k.build(root);
}
function vial(parent: T.Group, i: number) {
  const group = new T.Group();
  parent.add(group);
  const k = new Kit();
  k.cyl(0, 2.065, 0, 0.459, 0.424, colors[i], 60);
  k.cyl(0, 1.87, 0, 0.462, 0.069, ink, 60);
  k.cyl(0, 2.28, 0, 0.417, 0.039, colors[i], 60);
  k.ring(0, 1.823, 0, 0.403, 0.024, white, q);
  k.ring(0, 0.084, 0, 0.41, 0.032, steel, q, 0, 0, 64);
  for (let j = 0; j < 38; j++) {
    const a = (2 * pi * j) / 38;
    k.cyl(
      0.46 * Math.cos(a),
      2.093,
      0.46 * Math.sin(a),
      0.016,
      0.28,
      colors[i],
      7
    );
  }
  k.box(0, 1.888, 0.463, 0.052, 0.128, 0.019, white);
  for (let j = 0; j < 6; j++)
    k.box(
      -0.226,
      0.713 + j * 0.157,
      0.371,
      j % 2 ? 0.097 : 0.151,
      0.023,
      0.02,
      0x477997,
      0,
      -0.51
    );
  k.build(group);
  const layer = (
    geometry: T.BufferGeometry,
    material: T.Material,
    y: number,
    order: number
  ) => {
    const m = new T.Mesh(geometry, material);
    m.position.y = y;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  layer(
    new T.CylinderGeometry(0.428, 0.428, 1.751, 60),
    new T.MeshPhongMaterial({
      color: 0xb5e9fc,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
      shininess: 75,
    }),
    0.95,
    2
  );
  layer(
    new T.CylinderGeometry(0.398, 0.398, 1.425, 60),
    new T.MeshPhongMaterial({
      color: 0x55b9de,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
    0.818,
    1
  );
  for (const a of [0.45, 0.67, 5.46]) {
    layer(
      new T.CylinderGeometry(
        0.432,
        0.432,
        1.59,
        6,
        1,
        true,
        a,
        a === 0.45 ? 0.138 : 0.044
      ),
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.67,
        depthWrite: false,
      }),
      0.955,
      3
    );
  }
  for (const y of [0.136, 1.52, 1.769])
    layer(
      new T.TorusGeometry(0.405, 0.016, 8, 64).rotateX(q),
      new T.MeshBasicMaterial({ color: 0xdaffff }),
      y,
      4
    );
  const film = decal(group, 0.046, 1.194, 0.429, 0.42, 0.46);
  film.ctx.strokeStyle = "#a36830";
  film.ctx.lineWidth = 9;
  for (let j = 0; j < 9; j++) {
    film.ctx.beginPath();
    film.ctx.ellipse(
      319,
      350,
      54 + j * 27,
      64 + j * 31,
      0.39,
      0.4 + j * 0.061,
      6.15 - j * 0.065
    );
    film.ctx.stroke();
  }
  const air = new T.Group();
  group.add(air);
  const bubbles = new Kit();
  for (let j = 0; j < 28; j++) {
    const a = j * 2.39,
      y = 0.5 + ((j * 37) % 27) / 28;
    bubbles.ball(
      Math.sin(a) * 0.324,
      y,
      Math.cos(a) * 0.324,
      0.034,
      0.038,
      0.034,
      white
    );
  }
  bubbles.build(air);
  const flag = layer(
    new T.TorusGeometry(0.508, 0.026, 8, 64).rotateX(q),
    new T.MeshBasicMaterial({ color: 0x00d8d8 }),
    2.36,
    5
  );
  return { group, flag, film: film.mesh, air };
}

export function mountMeter(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(),
    root = new T.Group(),
    base = new T.Group();
  const camera = new T.OrthographicCamera(-5, 5, 2, -2, 0.1, 60);
  root.add(base);
  scene.add(root, new T.HemisphereLight(0xf8ffff, 0xaccbea, 2.13));
  const key = new T.DirectionalLight(0xfff7ec, 2.08);
  key.position.set(-3, 7, 4);
  const rim = new T.DirectionalLight(0xcbe7ff, 1.55);
  rim.position.set(5, 2, -5);
  scene.add(key, rim);
  const instrument = meter(base);
  rack(base);
  const vials = tubes.map((_, i) => vial(root, i));
  function render({
    selected,
    inspect,
    issue,
    value,
    yaw,
    pitch,
    progress,
  }: View) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    base.visible = !inspect;
    const stage = (a: number, b: number) => {
      const x = Math.max(0, Math.min(1, (progress - a) / (b - a)));
      return x * x * (3 - 2 * x);
    };
    const t = progress <= 0.5 ? progress : 1 - progress;
    const lift = stage(0, 0.092),
      move = stage(0.092, 0.26),
      down = stage(0.26, 0.39),
      close = stage(0.39, 0.47);
    instrument.lid.rotation.x = -(1 - close) * 1.58;
    instrument.show(
      progress ? "···" : value == null ? "− −" : ntu(value),
      marks[selected] +
        "  /  " +
        (progress ? "READING" : value == null ? "READY" : "RESULT")
    );
    vials.forEach((v, i) => {
      const active = selected === tubes[i];
      v.group.visible = !inspect || active;
      v.flag.visible = active && !inspect && !progress;
      v.film.visible = i === 1 && issue === "print";
      v.air.visible = i === 1 && issue === "air";
      const x = rackX(i),
        travel = active ? move : 0;
      v.group.position.set(
        inspect ? 0 : x + travel * (-2.61 - x),
        inspect ? 0 : 0.321 + (active ? 2.51 * lift - 2.745 * down : 0),
        inspect ? 0 : 0.13 - 0.34 * travel
      );
      // The meter housing occludes the inserted cell including its transparent labels.
      v.group.visible &&= !(active && close > 0.94);
    });
    const zoom = inspect ? 0 : lift;
    const halfWidth = Math.max(
      inspect ? 1.1 : 4.45,
      ((inspect ? 1.38 : 2.26 + 1.01 * zoom) * w) / h
    );
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = (halfWidth * h) / w;
    camera.bottom = -camera.top;
    const centerY = inspect ? 1.16 : 1.51 + 0.97 * zoom;
    const centerX = inspect ? 0 : 0.17;
    camera.position.set(
      centerX + 18 * Math.sin(yaw),
      centerY + 18 * Math.tan(pitch),
      18 * Math.cos(yaw)
    );
    camera.lookAt(centerX, centerY, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function pick(x: number, y: number) {
    const ray = new T.Raycaster(),
      rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (x - rect.left)) / rect.width - 1,
        1 - (2 * (y - rect.top)) / rect.height
      ),
      camera
    );
    const boxes = vials.map(({ group }) => new T.Box3().setFromObject(group));
    const index = boxes.findIndex(
      (b, i) => vials[i].group.visible && ray.ray.intersectsBox(b)
    );
    return index < 0 ? null : tubes[index];
  }
  return {
    render,
    pick,
    dispose() {
      root.traverse(mesh => {
        if (mesh instanceof T.Mesh) {
          mesh.geometry.dispose();
          mesh.material.map?.dispose();
          mesh.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
