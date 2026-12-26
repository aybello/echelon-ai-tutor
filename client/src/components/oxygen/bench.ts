import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit } from "../processLab/kit";
import type { Day } from "@shared/oxygen";

export type View = {
  day: Day;
  value?: string;
  yaw: number;
  pitch: number;
  progress: number;
  inspect: boolean;
};

const navy = 0x10325b,
  shell = 0xf2f9ff,
  rubber = 0x172d43,
  chrome = 0x9ab4ca,
  bevel = 0xd2e4ef,
  blue = 0x1264be,
  teal = 0x00877f,
  horizontal = Math.PI / 2;
const px = 0.29;
function rounded(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
  c: number
) {
  k.add(new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z), c);
}
function sign(
  root: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  width: number = 512
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * h) / w);
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const face = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  );
  face.position.set(x, y, z);
  face.renderOrder = 6;
  root.add(face);
  function text(content: string, color: string, scale = 0.8) {
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold " + Math.round(canvas.height * scale) + "px Arial";
    ctx.fillText(
      content,
      canvas.width / 2,
      canvas.height * 0.535,
      width * 0.98
    );
    map.needsUpdate = true;
  }
  return { ctx, map, text, face };
}

function consoleUnit(root: T.Group) {
  const k = new Kit();
  const x = -2.39;
  for (const dx of [-1.37, 1.37]) {
    for (const z of [-0.67, 0.67])
      k.cyl(x + dx, 0.12, z, 0.22, 0.16, rubber, 32);
  }
  rounded(k, x, 0.34, 0, 3.62, 0.4, 1.95, 0.15, navy);
  rounded(k, x, 0.42, 0, 3.67, 0.085, 1.98, 0.041, blue);
  rounded(k, x, 0.58, -0.21, 3.46, 0.21, 1.45, 0.1, chrome);
  rounded(k, x, 1.54, -0.54, 3.53, 2.46, 0.75, 0.21, navy);
  k.cyl(-1.06, 2.75, -0.52, 0.155, 0.28, chrome, 32);
  k.cyl(-1.06, 2.94, -0.52, 0.123, 0.16, rubber, 32);
  for (let i = 0; i < 5; i++)
    k.ring(
      -1.06,
      2.97 + i * 0.04,
      -0.52,
      0.106 - i * 0.009,
      0.022,
      navy,
      horizontal
    );
  for (let i = 0; i < 9; i++)
    rounded(
      k,
      x + 0.85 + i * 0.065,
      0.28,
      0.981,
      0.027,
      0.13,
      0.024,
      0.01,
      rubber
    );
  sign(root, x - 0.45, 0.29, 0.98, 1.96, 0.144).text(
    "ECHELON    /    DO–04",
    "#c4e3ff",
    0.83
  );
  k.build(root);

  const face = new T.Group();
  root.add(face);
  face.rotation.x = -0.34;
  face.position.set(x, 1.63, 0.13);
  const t = new Kit();
  rounded(t, 0, 0, 0, 3.76, 2.73, 0.7, 0.21, navy);
  rounded(t, 0, 0, 0.176, 3.77, 2.75, 0.21, 0.098, blue);
  rounded(t, 0, 0, 0.33, 3.65, 2.59, 0.31, 0.148, bevel);
  rounded(t, 0, 0, 0.435, 3.57, 2.52, 0.23, 0.105, shell);
  rounded(t, 0, 0.351, 0.57, 3.21, 1.58, 0.12, 0.055, chrome);
  rounded(t, 0, 0.351, 0.607, 3.18, 1.55, 0.131, 0.064, rubber);
  const screen = sign(face, 0, 0.351, 0.676, 2.947, 1.329, 800);
  for (const dx of [-1.28, -0.74, 0.74, 1.28]) {
    t.cyl(dx, -0.796, 0.563, 0.223, 0.065, chrome, 34, horizontal);
    t.cyl(
      dx,
      -0.796,
      0.596,
      0.193,
      0.088,
      Math.abs(dx) > 0.8 ? blue : navy,
      40,
      horizontal
    );
    sign(face, dx, -0.796, 0.646, 0.284, 0.188, 96).text(
      dx === -1.28 ? "O₂" : dx === 1.28 ? "OK" : dx < 0 ? "−" : "+",
      "#ffffff",
      0.94
    );
  }
  rounded(t, 0, -0.796, 0.594, 0.832, 0.418, 0.14, 0.07, teal);
  sign(face, 0, -0.796, 0.67, 0.666, 0.191, 180).text("READ", "#ffffff");
  t.build(face);
  let prev = "";
  return (v: View) => {
    const title = v.inspect ? "OPTICAL DO" : "DAY " + v.day;
    const state = title + v.value + Math.floor(100 * v.progress);
    if (prev === state) return;
    prev = state;
    const { ctx, map } = screen;
    const bg = ctx.createLinearGradient(0, 0, 800, 360);
    bg.addColorStop(0, "#123555");
    bg.addColorStop(1, "#032839");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 800, 360);
    ctx.font = "bold 42px Arial";
    ctx.fillStyle = "#daf5f9";
    ctx.fillText("DO    /    " + title, 35, 62);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < 3 ? "#73d3ed" : "#2c566e";
      ctx.fillRect(676 + 22 * i, 59 - i * 10, 13, 12 + i * 10);
    }
    ctx.fillStyle = "#75f7d8";
    ctx.font = "bold 194px monospace";
    ctx.fillText(v.progress ? "···" : (v.value ?? "–.–"), 27, 246, 506);
    ctx.fillStyle = "#c5f7f4";
    ctx.font = "bold 73px Arial";
    ctx.fillText("mg/L", 559, 234);
    ctx.fillStyle = "#305c70";
    ctx.fillRect(35, 285, 728, 10);
    ctx.fillStyle = "#2be4cd";
    ctx.fillRect(
      35,
      285,
      728 * (v.progress || Number(v.value !== undefined)),
      10
    );
    ctx.fillStyle = "#add6ed";
    ctx.font = "bold 30px Arial";
    ctx.fillText(
      v.progress
        ? "REPLAYING RECORD"
        : v.value
          ? "RECORDED VALUE"
          : "ARCHIVE READY",
      35,
      339
    );
    map.needsUpdate = true;
  };
}

function probe(root: T.Group) {
  const group = new T.Group();
  root.add(group);
  const k = new Kit();
  // Optical sensor, cable strain relief and slotted guard.
  k.cyl(px, 2.46, 0, 0.221, 0.99, navy, 52);
  k.cyl(px, 2.5, 0, 0.226, 0.66, blue, 52);
  k.cyl(px, 2.92, 0, 0.24, 0.14, rubber, 52);
  for (let i = 0; i < 7; i++)
    k.cyl(px, 3.01 + i * 0.043, 0, 0.167 - i * 0.009, 0.032, navy, 32);
  k.cyl(px, 2.04, 0, 0.231, 0.12, teal, 52);
  k.cyl(px, 1.541, 0, 0.163, 0.92, chrome, 52);
  k.cyl(px, 1.6, 0, 0.166, 0.32, shell, 52);
  k.cyl(px, 1.04, 0, 0.221, 0.154, rubber, 44);
  k.cyl(px, 0.84, 0, 0.118, 0.279, 0x056878, 44);
  k.cyl(px, 0.701, 0, 0.103, 0.027, 0x13e7d1, 44);
  k.ring(px, 0.656, 0, 0.189, 0.024, navy, horizontal);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    k.cyl(
      px + 0.186 * Math.sin(a),
      0.821,
      0.186 * Math.cos(a),
      0.024,
      0.33,
      navy,
      10
    );
  }
  for (let i = 0; i < 5; i++)
    k.ring(px, 1.148 + i * 0.038, 0, 0.16, 0.013, navy, horizontal);
  sign(group, px, 2.53, 0.235, 0.336, 0.186, 112).text("DO", "#fff");
  k.build(group);
  // Recessed sensor indicator, visible through the guard during playback.
  const glow = new T.Mesh(
    new T.TorusGeometry(0.144, 0.023, 8, 42),
    new T.MeshBasicMaterial({ color: 0x3affd2 })
  );
  glow.position.set(px, 0.721, 0);
  glow.rotation.x = horizontal;
  group.add(glow);
  return glow;
}
function mount(root: T.Group) {
  const k = new Kit();
  k.pipe(
    [
      [-1.06, 3.08, -0.52],
      [-1.04, 3.33, -0.51],
      [-0.78, 3.56, -0.49],
      [-0.22, 3.65, -0.22],
      [0.22, 3.52, -0.04],
      [px, 3.21, 0],
    ],
    0.062,
    rubber,
    36
  );
  k.cyl(px, 0.149, -0.036, 0.59, 0.203, navy, 56);
  k.cyl(px, 0.25, -0.036, 0.537, 0.069, bevel, 56);
  k.ring(px, 0.288, 0, 0.408, 0.024, chrome, horizontal);
  k.cyl(px, 1.57, -0.433, 0.069, 2.63, chrome, 32);
  k.cyl(px, 2.896, -0.433, 0.078, 0.058, rubber, 32);
  k.cyl(px, 0.441, -0.433, 0.101, 0.34, rubber, 32);
  rounded(k, px, 2.252, -0.302, 0.43, 0.198, 0.607, 0.063, navy);
  k.cyl(px, 2.252, 0, 0.256, 0.176, rubber, 52);
  k.cyl(px + 0.255, 2.252, -0.402, 0.097, 0.192, blue, 24, 0, 0, horizontal);
  k.build(root);
}
function bottle(root: T.Group, day: Day) {
  const group = new T.Group();
  root.add(group);
  const k = new Kit();
  const color = day === 0 ? teal : blue;
  group.position.x = day === 0 ? 1.776 : 3.444;
  const shape = [
    [0.01, 0.23],
    [0.57, 0.23],
    [0.645, 0.255],
    [0.692, 0.31],
    [0.708, 0.43],
    [0.708, 1.814],
    [0.692, 1.927],
    [0.642, 2.032],
    [0.56, 2.138],
    [0.406, 2.26],
    [0.333, 2.343],
    [0.302, 2.432],
    [0.302, 2.759],
    [0.388, 2.796],
    [0.397, 2.858],
    [0.386, 2.921],
    [0.33, 2.941],
    [0.25, 2.927],
  ];
  const glass = (
    profile: number[][],
    color: number,
    alpha: number,
    order: number,
    angle = 0,
    span = 2 * Math.PI
  ) => {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      72,
      angle,
      span
    );
    const m = new T.Mesh(
      g,
      new T.MeshPhongMaterial({
        color,
        opacity: alpha,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        shininess: 90,
        specular: 0xe9faff,
      })
    );
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  glass(shape, 0xbfe7f9, 0.236, 2);
  glass(
    shape
      .slice(0, 13)
      .map(([r, y]) => [r * 0.94, y + 0.026])
      .concat([[0.003, 2.776]]),
    0x57bedf,
    0.476,
    1
  );
  for (const angle of [-0.98, -0.755, 0.81])
    glass(
      shape.slice(2, 13),
      0xffffff,
      angle < -0.9 ? 0.6 : 0.32,
      3,
      angle,
      angle < -0.9 ? 0.108 : 0.055
    );
  glass(
    [
      [0.65, 0.34],
      [0.673, 0.443],
      [0.673, 0.54],
    ],
    0x2486b9,
    0.27,
    4
  );
  k.ring(0, 0.28, 0, 0.649, 0.027, 0x9dcce6, horizontal, 0, 0, 66);
  k.ring(0, 2.932, 0, 0.34, 0.029, 0x99c8e1, horizontal, 0, 0, 60);
  k.ring(0, 2.414, 0, 0.304, 0.013, chrome, horizontal);
  k.cyl(0, 2.88, 0, 0.21, 0.31, 0xe1f0fb, 52, 0, 0, 0, 0.269);
  k.cyl(0, 3.083, 0, 0.368, 0.13, color, 60);
  k.ring(0, 3.138, 0, 0.326, 0.02, shell, horizontal);
  k.cyl(0, 3.19, 0, 0.203, 0.086, chrome, 52);
  k.cyl(0, 3.255, 0, 0.229, 0.069, 0xe6f6ff, 52);
  for (let i = 0; i < 8; i++) {
    const a = 0.813;
    k.box(
      0.712 * Math.sin(a),
      0.625 + 0.173 * i,
      0.712 * Math.cos(a),
      i % 2 ? 0.083 : 0.168,
      0.023,
      0.022,
      0x315d78,
      0,
      a
    );
  }
  // Curved archive labels stay fixed to the front glass as the viewer rotates.
  const tag = sign(group, 0, 0, 0, 1.15, 0.57);
  tag.ctx.fillStyle = "#fcffff";
  tag.ctx.fillRect(0, 0, 512, 260);
  tag.ctx.fillStyle = day === 0 ? "#007671" : "#1559b0";
  tag.ctx.fillRect(0, 0, 512, 67);
  tag.ctx.font = "bold 41px Arial";
  tag.ctx.fillStyle = "#fff";
  tag.ctx.textAlign = "center";
  tag.ctx.fillText("O₂    /    RECORD", 256, 48);
  tag.ctx.fillStyle = "#133b61";
  tag.ctx.font = "bold 117px Arial";
  tag.ctx.fillText("DAY " + day, 256, 203, 470);
  tag.map.needsUpdate = true;
  const label = tag.face;
  label.geometry.dispose();
  label.geometry = new T.CylinderGeometry(
    0.722,
    0.722,
    0.57,
    52,
    1,
    true,
    -0.89,
    1.78
  );
  label.position.set(0, 1.294, 0);
  k.build(group);
  const ring = new T.Mesh(
    new T.TorusGeometry(0.732, 0.035, 10, 64),
    new T.MeshBasicMaterial({ color: day === 0 ? 0x00b69b : 0x2f8fff })
  );
  ring.rotation.x = horizontal;
  group.add(ring);
  return { day, group, ring };
}

export function mountOxygen(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new T.Scene(),
    root = new T.Group(),
    fixed = new T.Group();
  const camera = new T.OrthographicCamera(-5, 5, 2.5, -2.5, 0.12, 52);
  const key = new T.DirectionalLight(0xfffaf1, 2.04),
    rim = new T.DirectionalLight(0xb9ddff, 1.48);
  key.position.set(-4, 6, 4);
  rim.position.set(5, 2, -4);
  scene.add(root, key, rim, new T.HemisphereLight(0xf8ffff, 0xb6cee4, 1.98));
  root.add(fixed);
  const show = consoleUnit(fixed);
  mount(fixed);
  const stand = new Kit();
  rounded(stand, 2.61, 0.135, 0, 3.32, 0.231, 1.806, 0.098, navy);
  rounded(stand, 2.61, 0.221, 0, 3.28, 0.07, 1.756, 0.034, chrome);
  stand.build(fixed);
  const glow = probe(root);
  const bottles = [bottle(fixed, 0), bottle(fixed, 5)];
  function render(v: View) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    fixed.visible = !v.inspect;
    glow.visible = v.inspect || !!v.progress;
    for (const b of bottles) {
      b.ring.visible = v.day === b.day;
      b.ring.position.y = 0.3 + 1.68 * Math.sin(v.progress * Math.PI) ** 2;
    }
    show(v);
    const x = v.inspect ? px : 0,
      y = v.inspect ? 1.95 : 1.78;
    // Project separate equipment bounds. At a high pitch, the rear stopper
    // and the nearest rubber foot can otherwise fall outside a wide viewport.
    const sy = Math.abs(Math.sin(v.yaw)),
      cy = Math.cos(v.yaw);
    const sp = Math.abs(Math.sin(v.pitch)),
      cp = Math.cos(v.pitch);
    const elevation = v.inspect
      ? 1.54
      : Math.max(
          2.235,
          1.79 * cp + (4.32 * sy + 1.23 * cy) * sp + 0.12,
          1.88 * cp + (1.3 * sy + 0.6 * cy) * sp + 0.12
        );
    const half = Math.max(v.inspect ? 0.71 : 4.79, (elevation * w) / h);
    camera.left = -half;
    camera.right = half;
    camera.top = (half * h) / w;
    camera.bottom = -camera.top;
    camera.position.set(
      x + 19 * Math.sin(v.yaw),
      y + 19 * Math.tan(v.pitch),
      19 * Math.cos(v.yaw)
    );
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function pick(x: number, y: number) {
    if (!fixed.visible) return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (x - rect.left)) / rect.width - 1,
        1 - (2 * (y - rect.top)) / rect.height
      ),
      camera
    );
    const hit = ray.intersectObjects(
      bottles.map(b => b.group),
      true
    )[0];
    return bottles.find(b => b.group === hit?.object.parent)?.day;
  }
  return {
    render,
    pick,
    dispose() {
      root.traverse(obj => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
