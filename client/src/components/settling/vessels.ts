import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit } from "../processLab/kit";
import { reading, type CaseId } from "@shared/settling";

export type Sample = { id: CaseId; mlss: number };
export type View = {
  samples: [Sample, Sample];
  minute: number;
  yaw: number;
  elevation: number;
  focus: number | null;
};
const navy = 0x123864,
  ink = 0x112c48,
  silver = 0xc6d7e8,
  blue = 0x1267ca,
  teal = 0x048888;
const xAt = (i: number) => (i ? 1.96 : -1.96);
const tint = (i: number) => (i ? blue : teal);
const floor = 0.565,
  height = 2.68,
  top = floor + height,
  rad = 1.04;
const q = Math.PI / 2;

function platform(root: T.Group) {
  const k = new Kit();
  function plate(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    color: number
  ) {
    k.add(new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z), color);
  }
  for (const sign of [-1, 1])
    for (const z of [-1, 1]) {
      k.cyl(sign * 3.2, 0.086, z, 0.215, 0.14, ink);
      k.cyl(sign * 3.2, 0.115, z, 0.219, 0.045, silver);
    }
  plate(0, 0.27, 0, 7.34, 0.33, 2.64, 0.112, navy);
  plate(0, 0.229, 0, 7.346, 0.028, 2.65, 0.013, 0x1c81b9);
  plate(0, 0.428, 0, 7.31, 0.092, 2.6, 0.044, 0xc4d8e6);
  plate(0, 0.478, 0, 7.15, 0.035, 2.47, 0.017, 0xf4faff);
  for (const x of [-3.4, 3.4]) {
    k.cyl(x, 0.342, 1.318, 0.046, 0.02, silver, 16, q);
    k.box(x, 0.342, 1.332, 0.062, 0.012, 0.012, ink);
    for (let i = 0; i < 6; i++)
      k.box(
        x * 0.131 + i * 0.044 - 0.11,
        0.344,
        1.32,
        0.022,
        0.072,
        0.013,
        ink
      );
  }
  for (const i of [0, 1]) {
    const x = xAt(i);
    plate(x, 0.34, 1.318, 1.83, 0.18, 0.039, 0.018, ink);
    plate(x, 0.34, 1.344, 1.63, 0.035, 0.012, 0.005, i ? 0x4caeff : 0x51e3cf);
  }
  plate(0, 1.062, -0.11, 1.16, 1.22, 0.63, 0.092, 0x1e4f79);
  plate(0, 1.06, 0.21, 1.08, 1.154, 0.076, 0.033, ink);
  plate(0, 1.305, 0.251, 0.938, 0.39, 0.04, 0.02, 0x366082);
  for (const sign of [-1, 1]) {
    k.cyl(0.283 * sign, 0.9, 0.262, 0.112, 0.041, 0x9dbcd3, 30, q);
    k.cyl(
      0.283 * sign,
      0.9,
      0.305,
      0.091,
      0.078,
      sign === 1 ? teal : blue,
      30,
      q
    );
    k.cyl(0.283 * sign, 0.9, 0.35, 0.03, 0.01, 0xccf2fc, 24, q);
  }
  k.box(0, 0.682, 0.251, 0.8, 0.023, 0.01, teal);
  for (let i = 0; i < 6; i++)
    k.box(-0.16 + i * 0.064, 1.67, -0.11, 0.023, 0.02, 0.335, ink);
  k.build(root);
}

function panel(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return { ctx, texture };
}
function screen(g: T.Group) {
  const { ctx, texture } = panel(384, 138);
  const m = new T.Mesh(
    new T.PlaneGeometry(0.894, 0.339),
    new T.MeshBasicMaterial({ map: texture })
  );
  g.add(m);
  m.position.set(0, 1.305, 0.276);
  let last = "";
  return (minute: number) => {
    const seconds = Math.floor(minute * 60);
    const stamp =
      String(Math.floor(seconds / 60)).padStart(2, "0") +
      ":" +
      String(seconds % 60).padStart(2, "0");
    if (last === stamp) return;
    last = stamp;
    ctx.fillStyle = "#06273a";
    ctx.fillRect(0, 0, 384, 138);
    ctx.fillStyle = "#71fbe4";
    ctx.textAlign = "center";
    ctx.font = "bold 111px monospace";
    ctx.fillText(stamp, 192, 107);
    texture.needsUpdate = true;
  };
}

// A repeatable granular texture bonded to the sludge, with a darker compacted foot.
function solidsSkin() {
  const { ctx, texture } = panel(768, 384);
  const gradient = ctx.createLinearGradient(0, 0, 0, 384);
  gradient.addColorStop(0, "#c48847");
  gradient.addColorStop(0.17, "#ad662f");
  gradient.addColorStop(1, "#723816");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 768, 384);
  let seed = 14573;
  const random = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  for (let i = 0; i < 32000; i++) {
    ctx.fillStyle = i % 3 ? "rgba(67,30,7,.26)" : "rgba(255,210,118,.38)";
    ctx.beginPath();
    ctx.arc(
      random() * 768,
      random() * 384,
      0.45 + random() * 2.4,
      0,
      2 * Math.PI
    );
    ctx.fill();
  }
  return texture;
}
function makeTube(root: T.Group, i: number, texture: T.Texture) {
  const group = new T.Group();
  root.add(group);
  group.position.x = xAt(i);
  const k = new Kit(),
    x = 0;
  k.cyl(x, 0.51, 0, 1.185, 0.051, ink, 80);
  k.cyl(x, 0.54, 0, 1.15, 0.035, tint(i), 80);
  k.cyl(x, 0.558, 0, 1.096, 0.026, 0xd3e1e8, 80);
  k.ring(x, 0.552, 0, 1.142, 0.019, i ? 0x56abff : 0x42dcd2, q, 0, 0, 80);
  // Graduated glass, rolled lip and reinforcing bands.
  for (const y of [floor, top + 0.178]) {
    k.ring(x, y, 0, rad + 0.019, 0.035, 0x8fb7cc, q, 0, 0, 80);
    k.ring(x, y + 0.028, 0, rad + 0.026, 0.016, 0xf4fcff, q, 0, 0, 80);
  }
  k.ring(x, top, 0, rad - 0.024, 0.011, 0xe3f7fa, q, 0, 0, 80);
  k.ring(x, top + 0.094, 0, rad + 0.025, 0.015, tint(i), q, 0, 0, 80);
  for (const side of [-1, 1]) {
    k.cyl(x + side * 1.086, top + 0.119, 0, 0.084, 0.118, navy, 20);
    k.cyl(x + side * 1.086, top + 0.184, 0, 0.05, 0.01, silver, 20);
  }
  k.build(group);
  function mesh<M extends T.Material>(
    geometry: T.BufferGeometry,
    material: M,
    y: number,
    order = 0
  ) {
    const m = new T.Mesh(geometry, material);
    m.position.y = y;
    m.renderOrder = order;
    group.add(m);
    return m;
  }
  const drum = (r: number, h: number) => new T.CylinderGeometry(r, r, h, 80);
  const glass = mesh(
    new T.CylinderGeometry(rad + 0.02, rad + 0.02, height + 0.18, 80, 1, true),
    new T.MeshPhongMaterial({
      color: 0xbcefff,
      opacity: 0.125,
      transparent: true,
      depthWrite: false,
      shininess: 100,
      specular: 0xffffff,
    }),
    floor + (height + 0.18) / 2,
    4
  );
  const water = mesh(
    drum(rad - 0.01, height),
    new T.MeshPhongMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.33,
      color: 0x7ec0dd,
      shininess: 55,
      specular: 0xb4efff,
    }),
    floor + height / 2,
    1
  );
  const blanket = () =>
    mesh(drum(rad - 0.019, 1), new T.MeshLambertMaterial({ map: texture }), 0);
  const bed = blanket(),
    cap = blanket();
  // Markings wrap around each vessel so they stay in place when tilted.
  const { ctx, texture: scale } = panel(384, 1024);
  ctx.fillStyle = "rgba(247,253,255,0.88)";
  ctx.roundRect(8, 8, 368, 1008, 28);
  ctx.fill();
  ctx.fillStyle = "#153a54";
  ctx.textAlign = "right";
  ctx.font = "bold 52px Arial";
  for (let j = 0; j <= 40; j++) {
    const y = 974 - j * 23;
    if (j % 4 === 0) ctx.fillText(String(j * 25), 200, y + 15);
    const w = j % 4 === 0 ? 150 : j % 2 === 0 ? 97 : 55;
    ctx.fillRect(375 - w, y - 3, w, j % 4 === 0 ? 7 : 4);
  }
  const scaleHeight = (height * 1024) / 920;
  mesh(
    new T.CylinderGeometry(1.066, 1.066, scaleHeight, 40, 1, true, -0.94, 0.74),
    new T.MeshBasicMaterial({
      map: scale,
      transparent: true,
      depthWrite: false,
    }),
    floor + height / 2,
    6
  );
  // Long soft highlights define transparent walls even on pale backgrounds.
  for (const [angle, width, opacity] of [
    [0.55, 0.098, 0.35],
    [0.7, 0.028, 0.38],
    [-1.29, 0.107, 0.32],
  ]) {
    mesh(
      new T.CylinderGeometry(
        1.067,
        1.067,
        height + 0.1,
        14,
        1,
        true,
        angle,
        width
      ),
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        opacity,
      }),
      floor + height / 2 + 0.05,
      5
    );
  }
  const { ctx: badge, texture: letter } = panel(192, 192);
  badge.beginPath();
  badge.arc(96, 96, 90, 0, Math.PI * 2);
  badge.fillStyle = i ? "#155bbc" : "#037873";
  badge.fill();
  badge.lineWidth = 8;
  badge.strokeStyle = "#f4fcff";
  badge.stroke();
  badge.fillStyle = "#fff";
  badge.textAlign = "center";
  badge.font = "bold 119px Arial";
  badge.fillText(i ? "B" : "A", 96, 139);
  const tag = mesh(
    new T.PlaneGeometry(0.36, 0.36),
    new T.MeshBasicMaterial({
      map: letter,
      transparent: true,
      depthWrite: false,
    }),
    top - 0.14,
    7
  );
  tag.position.z = 1.088;
  const flocs = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: 0xc28a4a }),
    540
  );
  flocs.frustumCulled = false;
  flocs.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(flocs);
  const tr = new T.Object3D();
  for (let j = 0; j < flocs.count; j++) {
    flocs.setColorAt(
      j,
      new T.Color([0xab6939, 0x99542c, 0xebb264, 0x6d391b][j % 4])
    );
  }
  function update(sample: Sample, minute: number) {
    const data = reading(sample.id, sample.mlss, minute);
    const y = (height * data.volume) / 1000,
      rise = (height * data.float) / 1000;
    bed.scale.y = y;
    bed.position.y = floor + y / 2;
    cap.visible = rise > 0;
    cap.scale.y = Math.max(0.001, rise);
    cap.position.y = top - rise / 2;
    const pin = sample.id === "pin",
      bulky = sample.id === "bulking";
    bed.material.color.setHex(bulky ? 0xffe8c8 : pin ? 0xbc956a : 0xe6c08c);
    water.material.color.setHex(pin ? 0xd8b16b : 0x67c9e3);
    water.material.opacity = pin ? 0.52 : 0.235;
    for (let j = 0; j < flocs.count; j++) {
      const a = j * 2.39996 + i,
        radius = 0.995 * Math.sqrt(((j * 37) % 521) / 521);
      const n = ((j * 23 + 17) % 547) / 547;
      const fleck = j < 210;
      const tracks = j >= 470 && rise > 0;
      const progress = ((minute - 30) / 7 + n * 9) % 1;
      const r = fleck
        ? (pin ? 0.016 : 0.009) * (1 + n)
        : (0.012 + n * 0.018) * (bulky ? 1.2 : 1);
      const level = tracks
        ? y + progress * (height - y - rise)
        : fleck
          ? n * height * (pin ? 1 : Math.max(0.02, 1 - minute / 17)) +
            y * (pin ? 0 : 1 - n)
          : y + (n - 0.5) * (bulky ? 0.16 : 0.09);
      const floatPatch = rise > 0 && j >= 210 && j < 330;
      const pos = floatPatch ? height - rise + (n - 0.5) * 0.09 : level;
      tr.position.set(
        radius * Math.sin(a),
        floor + Math.max(r, Math.min(height - r, pos)),
        radius * Math.cos(a)
      );
      tr.scale.set(r * 1.27, r * 0.76, r);
      tr.rotation.set(0.2 * a, a, 0);
      tr.updateMatrix();
      flocs.setMatrixAt(j, tr.matrix);
    }
    flocs.instanceMatrix.needsUpdate = true;
  }
  return { update, glass, group };
}

export function mountVessels(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.OrthographicCamera(-4, 4, 2, -2, 0.1, 60);
  scene.add(root, new T.HemisphereLight(0xf3fbff, 0xd2e4fb, 1.92));
  const key = new T.DirectionalLight(0xfff3dc, 2.13);
  key.position.set(-4, 7, 5);
  const edge = new T.DirectionalLight(0xe1faff, 1.34);
  edge.position.set(6, 5, -6);
  scene.add(key, edge);
  const base = new T.Group();
  root.add(base);
  platform(base);
  const clock = screen(base),
    texture = solidsSkin();
  const tubes = [makeTube(root, 0, texture), makeTube(root, 1, texture)];
  function render({ samples, minute, yaw, elevation, focus }: View) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    const hw = Math.max(
      focus === null ? 4.09 : 1.4,
      ((focus === null ? 2.18 : 1.65 + 0.62 * Math.sin(elevation)) * w) / h
    );
    camera.left = -hw;
    camera.right = hw;
    camera.top = (hw * h) / w;
    camera.bottom = -camera.top;
    const center = focus === null ? 0 : xAt(focus);
    const mid = focus === null ? 1.73 : 1.97;
    base.visible = focus === null;
    camera.position.set(
      center + 18 * Math.sin(yaw),
      mid + 18 * Math.tan(elevation),
      18 * Math.cos(yaw)
    );
    camera.lookAt(center, mid, 0);
    camera.updateProjectionMatrix();
    tubes.forEach((t, i) => {
      t.group.visible = focus === null || focus === i;
      if (t.group.visible) t.update(samples[i], minute);
    });
    if (base.visible) clock(minute);
    renderer.render(scene, camera);
  }
  function pick(x: number, y: number) {
    const ray = new T.Raycaster(),
      bounds = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((x - bounds.left) * 2) / bounds.width - 1,
        1 - ((y - bounds.top) * 2) / bounds.height
      ),
      camera
    );
    const hit = ray.intersectObjects(
      tubes.filter(t => t.group.visible).map(t => t.glass),
      false
    )[0];
    return hit ? tubes.findIndex(t => t.glass === hit.object) : null;
  }
  return {
    render,
    pick,
    dispose() {
      const maps = new Set<T.Texture>();
      root.traverse(m => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          if (m.material.map) maps.add(m.material.map);
          m.material.dispose();
          if (m instanceof T.InstancedMesh) m.dispose();
        }
      });
      maps.forEach(map => map.dispose());
      renderer.dispose();
    },
  };
}
