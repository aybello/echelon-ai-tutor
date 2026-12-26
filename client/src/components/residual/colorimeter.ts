import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit } from "../processLab/kit";
import { cells, marks, type Cell } from "@shared/residual";

export type ResidualView = {
  selected: Cell;
  reading: string;
  colours: Record<Cell, string>;
  progress: number;
  yaw: number;
  pitch: number;
  inspect: boolean;
};

const navy = 0x0d2640,
  ink = 0x0b1a30,
  blue = 0x215faf,
  porcelain = 0xe9f3fb,
  steel = 0x90aec5,
  teal = 0x0b837e,
  magenta = 0xa32a69,
  q = Math.PI / 2,
  cap = [teal, blue, magenta];
const px = (i: number) => 1.03 + 1.2 * i;
function rounded(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
  c: number,
  angle = 0,
) {
  k.add(
    new RoundedBoxGeometry(w, h, d, 3, r).rotateX(angle).translate(x, y, z),
    c,
  );
}
// Model markings use their own UV scale so annotations stay crisp at the inspection zoom.
function face(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle: number,
) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = Math.round((640 * h) / w);
  const ctx = c.getContext("2d")!;
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = angle;
  mesh.position.set(x, y, z);
  mesh.renderOrder = 5;
  g.add(mesh);
  return { ctx, tex };
}

function text(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  t: string,
  colour: string,
  angle = 0,
) {
  const { ctx, tex } = face(g, x, y, z, w, h, angle);
  ctx.font = "bold " + Math.floor(ctx.canvas.height * 0.85) + "px Arial";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = colour;
  ctx.fillText(t, 320, ctx.canvas.height * 0.54, 615);
  tex.needsUpdate = true;
}

const chamberX = -2.94,
  chamberZ = -0.09;

function colorimeter(root: T.Group) {
  const k = new Kit();
  const center = -1.79;
  for (const x of [-3.54, -0.04])
    for (const z of [-0.95, 0.95]) {
      k.cyl(x, 0.12, z, 0.21, 0.2, ink, 26);
      k.ring(x, 0.19, z, 0.185, 0.025, steel, q);
    }
  rounded(k, center, 0.73, 0, 4.38, 1.14, 2.88, 0.24, navy);
  rounded(k, center, 0.82, 0, 4.405, 0.115, 2.89, 0.056, 0x2383cc);
  rounded(k, center, 1.34, 0, 4.32, 1.08, 2.83, 0.24, porcelain);
  rounded(k, center, 1.83, 0, 4.08, 0.19, 2.59, 0.088, 0xcaddeb);
  for (const x of [-3.62, 0.05]) {
    k.cyl(x, 0.54, 1.443, 0.085, 0.048, steel, 24, q);
    k.box(x, 0.54, 1.47, 0.108, 0.018, 0.015, navy, 0, 0, -0.47);
  }
  for (let i = 0; i < 9; i++)
    rounded(k, -3.22 + 0.095 * i, 0.515, 1.441, 0.048, 0.26, 0.025, 0.01, ink);
  rounded(k, -1.18, 0.515, 1.446, 1.97, 0.338, 0.04, 0.018, 0x153e72);
  text(root, -1.18, 0.516, 1.47, 1.9, 0.19, "ECHELON   /   CL-04", "#e6f3ff");
  for (let i = 0; i < 5; i++)
    k.box(-3.984, 0.58, -0.9 + i * 0.2, 0.024, 0.25, 0.113, ink);
  // Collared chamber with a keyed orientation mark and a hinged light shield.
  k.cyl(chamberX, 1.97, chamberZ, 0.828, 0.162, navy, 64);
  k.ring(chamberX, 2.056, chamberZ, 0.732, 0.035, steel, q);
  k.cyl(chamberX, 2.056, chamberZ, 0.628, 0.026, 0x020c19, 64);
  k.ring(chamberX, 2.072, chamberZ, 0.52, 0.019, 0x485d71, q);
  k.box(chamberX, 2.073, 0.625, 0.105, 0.027, 0.198, 0xffbc55);
  text(root, chamberX, 1.935, 1.0, 1.16, 0.155, "SAMPLE", "#183b61", -q);
  k.cyl(chamberX, 2.093, -0.973, 0.128, 1.02, navy, 32, 0, 0, q);
  for (const sign of [-1, 1]) {
    k.cyl(
      chamberX + 0.525 * sign,
      2.093,
      -0.973,
      0.086,
      0.036,
      steel,
      32,
      0,
      0,
      q,
    );
  }
  const hood = new T.Group(),
    shield = new Kit();
  hood.position.set(chamberX, 2.095, -0.973);
  shield.cyl(0, 0.44, 0.884, 0.855, 0.88, navy, 72);
  shield.cyl(0, 0.805, 0.884, 0.86, 0.055, blue, 72);
  shield.cyl(0, 0.902, 0.884, 0.775, 0.072, ink, 72);
  shield.cyl(0, 0.918, 0.884, 0.584, 0.056, 0x1c4472, 72);
  shield.cyl(0, -0.004, 0.884, 0.754, 0.018, 0x030c1a, 72);
  shield.ring(0, -0.02, 0.884, 0.649, 0.034, 0x294965, q);
  for (let i = 0; i < 56; i++) {
    const a = (2 * Math.PI * i) / 56;
    shield.box(
      0.847 * Math.sin(a),
      0.454,
      0.884 + 0.847 * Math.cos(a),
      0.044,
      0.46,
      0.025,
      0x26415c,
      0,
      a,
    );
  }
  shield.build(hood, true);
  root.add(hood);
  // The screen is tilted toward the operator.
  const a = -0.89;
  rounded(k, -0.989, 2.188, -0.27, 2.18, 1.365, 0.33, 0.135, navy, a);
  rounded(k, -0.989, 2.327, -0.162, 2.03, 1.19, 0.078, 0.035, ink, a);
  const display = face(root, -0.989, 2.361, -0.131, 1.884, 1.049, a);
  const { ctx, tex } = display;
  let last = "";
  function screen(v: ResidualView) {
    const reading = v.progress ? "···" : v.reading;
    const key = reading + v.selected;
    if (key === last) return;
    last = key;
    const c = ctx.createLinearGradient(0, 0, 640, 360);
    c.addColorStop(0, "#092b43");
    c.addColorStop(1, "#063951");
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = "#8ee9fb";
    ctx.font = "bold 42px Arial";
    ctx.fillText("DPD   /   " + v.selected.toUpperCase(), 28, 63);
    ctx.fillStyle = "#92fbd8";
    for (let n = 0; n < 4; n++)
      ctx.fillRect(527 + 19 * n, 53 - n * 8, 12, 10 + n * 8);
    ctx.fillStyle = "#33778d";
    ctx.fillRect(29, 92, 582, 3);
    ctx.fillStyle = "#f1fffe";
    ctx.font = "bold 152px monospace";
    ctx.fillText(reading, 25, 260, 468);
    ctx.font = "bold 42px Arial";
    ctx.fillStyle = "#9cfcdf";
    ctx.fillText("mg/L", 471, 254);
    ctx.font = "34px Arial";
    ctx.fillStyle = "#9ecddc";
    ctx.fillText("CL-04     •     AS Cl₂", 29, 327);
    tex.needsUpdate = true;
  }
  for (const [x, c, label] of [
    [-1.485, blue, "ZERO"],
    [-0.511, teal, "READ"],
  ] as const) {
    rounded(k, x, 1.973, 0.921, 0.865, 0.13, 0.524, 0.061, navy);
    rounded(k, x, 2.028, 0.921, 0.78, 0.111, 0.443, 0.051, c);
    text(root, x, 2.092, 0.921, 0.638, 0.202, label, "#ffffff", -q);
  }
  k.build(root);
  return { screen, hood };
}

function rack(root: T.Group) {
  const k = new Kit();
  rounded(k, 2.23, 0.187, 0.14, 3.78, 0.31, 2.3, 0.122, navy);
  rounded(k, 2.23, 0.322, 0.14, 3.75, 0.094, 2.19, 0.044, 0x749abe);
  for (let i = 0; i < 3; i++) {
    const x = px(i);
    k.cyl(x, 0.383, 0.535, 0.531, 0.124, 0x193b65, 50);
    k.ring(x, 0.454, 0.535, 0.483, 0.031, cap[i], q);
    rounded(k, x, 0.186, 1.295, 0.958, 0.263, 0.034, 0.016, cap[i]);
    text(
      root,
      x,
      0.187,
      1.316,
      0.832,
      0.159,
      ["BLANK", "FREE", "TOTAL"][i],
      "#ffffff",
    );
  }
  // Foil sachets show the distinct DPD chemistries for the two sample portions.
  for (let i = 0; i < 2; i++) {
    const x = 2.226 + i * 1.208;
    rounded(k, x, 1.755, -0.645, 1.047, 2.73, 0.123, 0.058, porcelain);
    rounded(k, x, 2.69, -0.575, 0.996, 0.523, 0.03, 0.014, cap[i + 1]);
    for (let n = 0; n < 20; n++)
      k.box(x - 0.475 + n * 0.05, 3.04, -0.577, 0.023, 0.114, 0.013, steel);
    text(root, x, 2.748, -0.548, 0.8, 0.19, "DPD", "#fff");
    text(root, x, 2.556, -0.548, 0.845, 0.144, i ? "TOTAL" : "FREE", "#fff");
  }
  k.build(root);
}

function sample(root: T.Group, cell: Cell, index: number) {
  const group = new T.Group(),
    k = new Kit();
  root.add(group);
  const r = 0.424;
  k.cyl(0, 1.582, 0, 0.395, 0.18, 0xf3fafe, 56);
  k.cyl(0, 1.804, 0, 0.455, 0.352, cap[index], 60);
  k.ring(0, 1.962, 0, 0.427, 0.029, cap[index], q);
  k.cyl(0, 1.986, 0, 0.37, 0.026, porcelain, 56);
  k.cyl(0, 2.001, 0, 0.316, 0.02, cap[index], 56);
  k.cyl(0, 1.567, 0, 0.426, 0.065, cap[index], 56);
  for (let i = 0; i < 46; i++) {
    const a = (i * 2 * Math.PI) / 46;
    if (Math.cos(a) > 0.9) continue;
    k.box(
      0.455 * Math.sin(a),
      1.8,
      0.455 * Math.cos(a),
      0.025,
      0.28,
      0.03,
      cap[index],
      0,
      a,
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = 0.82,
      w = i % 3 ? 0.073 : 0.14;
    k.box(
      0.427 * Math.sin(a),
      0.34 + 0.15 * i,
      0.427 * Math.cos(a),
      w,
      0.017,
      0.014,
      0x517284,
      0,
      a,
    );
  }
  k.build(group, true);
  text(group, 0, 1.8, 0.457, 0.34, 0.267, marks[cell], "#ffffff");
  text(group, 0, 2.017, 0, 0.411, 0.385, marks[cell], "#ffffff", -q);
  const glass = new T.Mesh(
    new T.CylinderGeometry(r, r, 1.532, 64),
    new T.MeshPhongMaterial({
      color: 0xc0e6fc,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      shininess: 96,
    }),
  );
  glass.position.y = 0.794;
  glass.renderOrder = 2;
  group.add(glass);
  const liquid = new T.Mesh(
    new T.CylinderGeometry(0.387, 0.387, 1.127, 64),
    new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      shininess: 60,
    }),
  );
  liquid.position.y = 0.679;
  liquid.renderOrder = 1;
  group.add(liquid);
  for (const angle of [0.29, 0.519, 5.44]) {
    const gloss = new T.Mesh(
      new T.CylinderGeometry(
        0.426,
        0.426,
        1.31,
        8,
        1,
        true,
        angle,
        angle === 0.29 ? 0.14 : 0.048,
      ),
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    gloss.position.y = 0.81;
    gloss.renderOrder = 3;
    group.add(gloss);
  }
  for (const y of [0.074, 0.133, 1.238, 1.487]) {
    const band = new T.Mesh(
      new T.TorusGeometry(0.403, 0.015, 8, 48).rotateX(q),
      new T.MeshBasicMaterial({
        color: 0xe2f8ff,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    band.position.y = y;
    band.renderOrder = 4;
    group.add(band);
  }
  const marker = new T.Mesh(
    new T.TorusGeometry(0.385, 0.026, 8, 52).rotateX(q),
    new T.MeshBasicMaterial({ color: 0x02ded4 }),
  );
  marker.position.y = 2.077;
  group.add(marker);
  return { group, liquid, marker };
}

export function mountColorimeter(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const scene = new T.Scene(),
    root = new T.Group(),
    base = new T.Group();
  scene.add(root);
  root.add(base);
  const camera = new T.OrthographicCamera(-5, 5, 2, -2, 0.1, 55);
  scene.add(new T.HemisphereLight(0xffffff, 0x98c5e4, 2.17));
  const key = new T.DirectionalLight(0xfffaec, 2.02);
  key.position.set(-3, 7, 4);
  const rim = new T.DirectionalLight(0xdcf5ff, 1.36);
  rim.position.set(4, 1, -5);
  scene.add(key, rim);
  const instrument = colorimeter(base);
  rack(base);
  const vials = cells.map((cell, i) => sample(root, cell, i));
  function render(v: ResidualView) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w < 1 || h < 1) return;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    // Lift, travel, seat and close. Mirror the sequence on the return trip.
    const t = Math.min(v.progress, 1 - v.progress);
    function step(from: number, to: number) {
      const p = Math.max(0, Math.min(1, (t - from) / (to - from)));
      return p * p * (3 - 2 * p);
    }
    const lift = step(0, 0.094),
      travel = step(0.09, 0.255),
      seat = step(0.256, 0.35),
      close = step(0.35, 0.45);
    base.visible = !v.inspect;
    instrument.hood.rotation.x = -(1 - close) * 1.72;
    instrument.screen(v);
    vials.forEach(({ group, liquid, marker }, i) => {
      const active = cells[i] === v.selected;
      group.visible = v.inspect ? active : !(active && close > 0.92);
      marker.visible = active && !v.inspect && !v.progress;
      liquid.material.color.set(v.colours[cells[i]]);
      liquid.material.opacity = i === 0 ? 0.45 : 0.89;
      const x = px(i),
        a = active ? travel : 0;
      group.position.set(
        v.inspect ? 0 : x + (chamberX - x) * a,
        v.inspect ? 0 : 0.418 + (active ? 2.8 * lift - 3.05 * seat : 0),
        v.inspect ? 0 : 0.535 + (chamberZ - 0.535) * a,
      );
    });
    const half = Math.max(
      v.inspect ? 0.94 : 4.42,
      ((v.inspect ? 1.283 : 2.501 + 0.85 * lift) * w) / h,
    );
    camera.left = -half;
    camera.right = half;
    camera.top = (half * h) / w;
    camera.bottom = -camera.top;
    const cy = v.inspect ? 1.027 : 1.87 + 0.79 * lift;
    camera.position.set(
      18 * Math.sin(v.yaw),
      cy + 18 * Math.tan(v.pitch),
      18 * Math.cos(v.yaw),
    );
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function pick(x: number, y: number) {
    const r = canvas.getBoundingClientRect(),
      caster = new T.Raycaster();
    caster.setFromCamera(
      new T.Vector2(
        (2 * (x - r.left)) / r.width - 1,
        1 - (2 * (y - r.top)) / r.height,
      ),
      camera,
    );
    const at = vials.findIndex(
      ({ group }) =>
        group.visible &&
        caster.ray.intersectsBox(new T.Box3().setFromObject(group)),
    );
    return at < 0 ? undefined : cells[at];
  }
  return {
    render,
    pick,
    dispose() {
      root.traverse((n) => {
        if (n instanceof T.Mesh) {
          n.geometry.dispose();
          n.material.map?.dispose();
          n.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
