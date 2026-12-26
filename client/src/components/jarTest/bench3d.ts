import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit } from "../processLab/kit";
import { evaluate, waters, type JarSettings } from "@shared/jarTest";

export type View = {
  settings: JarSettings;
  selected: number;
  time: number; // compressed seconds: dispersion 0–4, flocculation 4–10, settling 10–16
  yaw: number;
  elevation: number;
};
const navy = 0x113d6b,
  ink = 0x102d48,
  silver = 0xbacada,
  white = 0xe0ecf4,
  teal = 0x00a8af;
const turn = Math.PI * 2,
  q = turn / 4,
  xAt = (i: number) => (i - 2.5) * 1.73;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// The frame, graduated cylinders and moving shafts share one laboratory coordinate system.
function frame(group: T.Group) {
  const k = new Kit();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    color: number
  ) {
    k.add(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z), color);
  }
  for (const side of [-1, 1]) {
    const x = side * 5.37;
    for (const z of [-0.89, 0.89]) {
      k.cyl(x, 0.13, z, 0.16, 0.22, ink);
      k.cyl(x, 0.17, z, 0.165, 0.04, 0x889fae);
      k.cyl(x, 0.04, z, 0.18, 0.07, 0x192939);
    }
    k.cyl(x, 2.1, 0, 0.094, 3.55, silver);
    for (const y of [0.6, 3.32]) {
      k.cyl(x, y, 0, 0.2, 0.18, ink);
      k.cyl(x, y + 0.05, 0, 0.205, 0.035, teal);
      k.cyl(x, y, 0, 0.226, 0.06, 0x73869b);
    }
    k.cyl(x, 2.12, -0.66, 0.055, 3.6, silver);
    box(x, 1.94, -0.73, 0.21, 3.05, 0.12, 0.03, navy);
    for (const y of [
      1.08, 1.22, 1.36, 1.5, 1.64, 1.78, 1.92, 2.06, 2.2, 2.34, 2.48,
    ])
      k.box(x, y, -0.655, 0.11, 0.018, 0.015, white);
    k.cyl(x, 3.93, 0, 0.25, 0.13, ink);
    k.cyl(x, 4.02, 0, 0.174, 0.09, 0x7f9cba);
    for (let j = 0; j < 12; j++)
      k.cyl(
        x + 0.163 * Math.sin((j * turn) / 12),
        4,
        0.163 * Math.cos((j * turn) / 12),
        0.022,
        0.082,
        ink,
        8
      );
  }
  box(0, 0.35, 0, 11.45, 0.38, 2.45, 0.11, navy);
  box(0, 0.54, 0, 11.39, 0.09, 2.4, 0.04, white);
  box(0, 0.23, 0, 11.43, 0.06, 2.45, 0.025, teal);
  // The backlight and dark strip provide a contrasting background for the floc.
  box(0, 1.61, -0.98, 10.44, 2.1, 0.11, 0.04, 0xb8d2e1);
  k.box(0, 1.63, -0.91, 10.22, 1.93, 0.04, 0xf6fcff);
  box(0, 3.66, 0, 11.45, 0.6, 1.22, 0.105, navy);
  box(0, 3.89, 0, 11.46, 0.17, 1.235, 0.075, 0x1a598f);
  box(0, 3.44, 0.605, 11.19, 0.04, 0.023, 0.008, teal);
  box(0, 3.98, 0, 9.87, 0.07, 0.97, 0.035, silver);
  for (let i = 0; i < 6; i++) {
    const x = xAt(i);
    k.cyl(x, 0.606, 0, 0.803, 0.045, 0x496077, 48);
    k.cyl(x, 0.63, 0, 0.74, 0.024, white, 48);
    for (const y of [0.68, 2.62])
      k.ring(x, y, 0, 0.71, 0.023, 0x81aaba, q, 0, 0, 56);
    k.ring(x, 2.64, 0, 0.716, 0.014, white, q);
    k.cyl(x, 3.3, 0, 0.225, 0.15, ink);
    k.cyl(x, 3.23, 0, 0.163, 0.1, silver);
    k.cyl(x, 3.16, 0, 0.114, 0.093, ink);
    k.cyl(x, 3.985, 0, 0.285, 0.076, navy);
    k.cyl(x, 4.06, 0, 0.236, 0.089, 0x7195ad);
    k.cyl(x, 4.105, 0, 0.152, 0.048, ink);
    for (const sign of [-1, 1]) {
      k.cyl(x + sign * 0.728, 3.69, 0.614, 0.034, 0.018, silver, 8, q);
      k.cyl(x + sign * 0.729, 0.382, 1.23, 0.03, 0.018, silver, 8, q);
      // Thin vertical highlights along the glass.
      const a = sign * 1.23;
      k.rod(
        [x + 0.707 * Math.sin(a), 0.71, 0.707 * Math.cos(a)],
        [x + 0.707 * Math.sin(a), 2.602, 0.707 * Math.cos(a)],
        0.012,
        0xbad6dd
      );
    }
    for (let j = 0; j <= 10; j++) {
      const w = j % 5 === 0 ? 0.232 : 0.119;
      k.box(
        x - 0.295,
        0.78 + j * 0.155,
        0.661,
        w,
        0.016,
        0.024,
        0x537689,
        0,
        -0.42
      );
    }
    box(x, 3.671, 0.618, 0.964, 0.274, 0.023, 0.012, ink);
    for (let j = 0; j < 4; j++)
      k.box(
        x + 0.3 - j * 0.056,
        3.627 + j * 0.011,
        0.633,
        0.026,
        0.067 + j * 0.018,
        0.012,
        teal
      );
    k.cyl(x - 0.313, 3.666, 0.633, 0.05, 0.009, 0x4ddabd, 16, q);
    for (let j = 0; j < 5; j++)
      k.box(x - 0.2 + j * 0.1, 0.394, 1.226, 0.052, 0.088, 0.016, ink);
    for (let j = 0; j < 3; j++)
      k.box(x - 0.12 + 0.12 * j, 3.66, 0.637, 0.075, 0.037, 0.01, 0x96e7e5);
  }
  k.build(group);
}

function makeJar(group: T.Group, i: number) {
  const x = xAt(i);
  const paddleKit = new Kit();
  const shaftKit = new Kit();
  shaftKit.cyl(0, -1, 0, 0.034, 2, 0x8597a9, 12);
  const shaft = shaftKit.build(group, true);
  shaft.position.set(x, 3.18, 0);
  paddleKit.box(0, 1.21, 0, 1.03, 0.307, 0.052, 0x65849a);
  paddleKit.box(0, 1.21, 0, 0.107, 0.34, 0.11, ink);
  for (const s of [-1, 1])
    paddleKit.cyl(0, 1.21, s * 0.065, 0.024, 0.043, silver, 10, q);
  const paddle = paddleKit.build(group, true);
  paddle.position.x = x;
  const make = <M extends T.Material>(
    g: T.BufferGeometry,
    mat: M,
    y: number
  ) => {
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, 0);
    group.add(m);
    return m;
  };
  // Draw the far wall, then liquid, then highlights. Transparent shells don't mask the shaft.
  const glass = new T.MeshPhongMaterial({
    color: 0xb3e8f7,
    transparent: true,
    opacity: 0.145,
    shininess: 100,
    specular: 0xffffff,
    depthWrite: false,
  });
  const wall = make(
    new T.CylinderGeometry(0.705, 0.699, 1.942, 56, 1, true),
    glass,
    1.65
  );
  wall.renderOrder = 3;
  const water = make(
    new T.CylinderGeometry(0.688, 0.688, 1.622, 56),
    new T.MeshPhongMaterial({
      transparent: true,
      depthWrite: false,
      specular: 0xa3cbd5,
      shininess: 60,
    }),
    1.507
  );
  water.renderOrder = 1;
  const rim = make(
    new T.TorusGeometry(0.679, 0.014, 6, 56),
    new T.MeshBasicMaterial({ color: 0xddeff2 }),
    2.32
  );
  rim.rotation.x = q;
  const bed = make(
    new T.CylinderGeometry(0.661, 0.682, 1, 44),
    new T.MeshLambertMaterial({ color: 0xb4814e }),
    0.709
  );
  const select = make(
    new T.TorusGeometry(0.812, 0.039, 8, 48),
    new T.MeshBasicMaterial({ color: 0x1271fc }),
    0.659
  );
  select.rotation.x = q;
  const marker = make(
    new T.BoxGeometry(1.46, 0.055, 0.026),
    new T.MeshBasicMaterial({ color: 0x50ddff }),
    0.301
  );
  marker.position.z = 1.226;
  const grains = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: 0x96602f }),
    particleCount
  );
  grains.frustumCulled = false;
  grains.instanceMatrix.setUsage(T.DynamicDrawUsage);
  grains.position.x = x;
  group.add(grains);
  return { shaft, paddle, grains, bed, water, select, marker, wall };
}
const particleCount = 90;

export function mountBench(
  canvas: HTMLCanvasElement,
  choose: (index: number) => void
) {
  const scene = new T.Scene(),
    group = new T.Group();
  scene.add(group);
  const camera = new T.OrthographicCamera(-6.45, 6.45, 2.92, -2.92, 0.1, 90);
  const sun = new T.DirectionalLight(0xfff8ed, 2.12);
  sun.position.set(-4, 10, 7);
  scene.add(sun, new T.HemisphereLight(0xeaf7ff, 0xbfd5ec, 1.94));
  const edge = new T.DirectionalLight(0xd5eeff, 1.42);
  edge.position.set(8, 2, -5);
  scene.add(edge);
  frame(group);
  const beakers = Array.from({ length: 6 }, (_, i) => makeJar(group, i));
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const tmp = new T.Object3D(),
    frosty = new T.Color(0x55def6),
    clay = new T.Color(0xcc812b);
  let last: JarSettings | undefined,
    data: ReturnType<typeof evaluate>["jars"] = [],
    raw = 0;
  function render({ settings, time, yaw, elevation, selected }: View) {
    if (last !== settings) {
      last = settings;
      data = evaluate(settings).jars;
      raw = waters.find(w => w.id === settings.water)!.ntu;
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    const hw = Math.max(6.2, (2.83 * w) / h);
    camera.left = -hw;
    camera.right = hw;
    camera.top = (hw * h) / w;
    camera.bottom = -camera.top;
    camera.position.set(
      19 * Math.sin(yaw),
      2.05 + 19 * Math.tan(elevation),
      19 * Math.cos(yaw)
    );
    camera.lookAt(0, 2.05, 0);
    camera.updateProjectionMatrix();
    // Spread, grow and settle particles according to the same bench data as the readings.
    const fraction = clamp((time - 10) / 6);
    const growth = clamp((time - 4) / 6);
    const lift = clamp((time - 9.54) / 0.46);
    const angle =
      (turn / 60) *
      (settings.rapid * Math.min(time, 4) +
        settings.slow * Math.min(6, Math.max(0, time - 4)));
    beakers.forEach(
      ({ water, shaft, paddle, grains, bed, select, marker }, i) => {
        const jar = data[i];
        const turbidity = raw * (1 - jar.settled * fraction);
        const remaining = turbidity / (turbidity + 13);
        water.material.color.copy(frosty).lerp(clay, clamp(remaining * 1.32));
        water.material.opacity = 0.28 + 0.67 * remaining;
        const thickness =
          0.002 + 0.162 * fraction * jar.settled * (raw / 120) ** 0.34;
        bed.visible = fraction > 0;
        bed.scale.y = thickness;
        bed.position.y = 0.7 + thickness / 2;
        paddle.position.y = lift * 1.68;
        shaft.scale.y = 1 - lift * 0.84;
        paddle.rotation.y =
          angle * (1 - lift) + Math.round(angle / Math.PI) * Math.PI * lift;
        select.visible = marker.visible = selected === i;
        for (let j = 0; j < grains.count; j++) {
          const a = j * 2.39996 + i + angle * (0.25 + (j % 6) / 75);
          const r = 0.15 + 0.475 * Math.sqrt(((j * 67) % 97) / 97);
          const base = ((j * 17 + 23 * i) % grains.count) / grains.count;
          const fall = clamp(fraction * (1.04 + (0.38 * ((j * 23) % 41)) / 41));
          const y =
            0.76 +
            1.46 * base +
            (1 - lift) * 0.048 * Math.sin(j + angle * 0.31);
          const drops = ((j * 37) % 89) / 89 < jar.settled;
          const level = drops
            ? y + (0.721 + (thickness * (j % 10)) / 10 - y) * fall
            : y;
          const size =
            (0.017 +
              (0.007 + 0.054 * jar.floc) * growth * (0.57 + (j % 9) / 12)) *
            (drops ? 1 : 1 - growth * fraction * 0.62);
          tmp.position.set(r * Math.cos(a), level, r * Math.sin(a));
          tmp.scale.set(size, size * 0.85, size * 0.92);
          tmp.rotation.y = a;
          tmp.updateMatrix();
          grains.setMatrixAt(j, tmp.matrix);
        }
        grains.instanceMatrix.needsUpdate = true;
      }
    );
    renderer.render(scene, camera);
  }
  function pick(x: number, y: number) {
    const ray = new T.Raycaster();
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (x - rect.left)) / rect.width - 1,
        1 - (2 * (y - rect.top)) / rect.height
      ),
      camera
    );
    const hit = ray.intersectObjects(
      beakers.map(b => b.wall),
      false
    )[0];
    if (hit) choose(beakers.findIndex(b => b.wall === hit.object));
  }
  return {
    render,
    pick,
    dispose() {
      group.traverse(obj => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
        if (obj instanceof T.InstancedMesh) obj.dispose();
      });
      renderer.dispose();
    },
  };
}
