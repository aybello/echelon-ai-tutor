import * as T from "three";
import { Kit } from "../processLab/kit";
import { streets } from "./streets";
import {
  distribution,
  collection,
  westClosed,
  eastClosed,
  waterBreak,
  validMode,
  type Network,
  type Mode,
} from "@shared/municipality";
type Point = [number, number, number];
type Plan = [number, number];
type Rate = (mode: Mode) => number;
type Pipe = { path: Plan[]; rate: Rate; color: number };
const trunk = 0x0c4eb3,
  grid = 0x008dde,
  waste = 0x007268,
  force = 0x963cb2,
  storm = 0xc4670b;
const waterPins: Point[] = [
  [-12.18, 2.5, -5.34],
  [-8.1, 0.53, -3],
  [-5.88, 5.65, -5.72],
  [-1, 1.31, -3],
  [2.65, 1.06, 3.1],
  [5.53, 1.44, -1.5],
  [12.61, 1.4, 5.15],
];
const sewerPins: Point[] = [
  [13.04, 0.94, 6.2],
  [9.12, 1.04, 3.1],
  [4.87, 0.77, 3.1],
  [0.47, 0.96, 3.1],
  [-11.74, 1.08, 5.65],
  [-10.53, 1.42, 0.63],
  [7.9, 1.35, -5.72],
];
const steady = () => 1;
// The selected network is drawn alone. Each layer uses the same alignments
// and station origins. Colour encodes a pressure zone or a conveyance type.
function alignment(water: boolean): Pipe[] {
  if (water) {
    const supply: Rate = m =>
      m === "demand" || (waterBreak(m) && m !== "isolated") ? 1.75 : 1;
    return [
      {
        path: [
          [-11.46, -5.8],
          [-11.46, -3],
          [-5.88, -3],
          [-1, -3],
        ],
        color: trunk,
        rate: supply,
      },
      {
        path: [
          [-5.88, -3],
          [-5.88, -5.72],
        ],
        color: trunk,
        rate: m =>
          m === "low" || m === "demand" || (waterBreak(m) && m !== "isolated")
            ? -1
            : 0.65,
      },
      {
        path: [
          [-1, -3],
          [-1, 3.1],
          [2.65, 3.1],
        ],
        color: grid,
        rate: m => (westClosed(m) ? 0 : supply(m)),
      },
      {
        path: [
          [2.65, 3.1],
          [6.2, 3.1],
        ],
        color: grid,
        rate: m => (eastClosed(m) ? 0 : waterBreak(m) ? -1.4 : 1),
      },
      {
        path: [
          [-1, -3],
          [6.2, -3],
          [6.2, -1.5],
          [6.2, 3.1],
        ],
        color: grid,
        rate: supply,
      },
      {
        path: [
          [6.2, -1.5],
          [4, -1.5],
          [4, -1.02],
        ],
        color: grid,
        rate: steady,
      },
      {
        path: [
          [6.2, 3.1],
          [12.66, 3.1],
          [12.66, 5.18],
        ],
        color: grid,
        rate: steady,
      },
    ];
  }
  const wet: Rate = m => (m === "storm" || m === "assist" ? 1.7 : 1);
  return [
    {
      path: [
        [12.66, 5.18],
        [12.66, 3.1],
        [6.2, 3.1],
        [3.32, 3.1],
      ],
      color: waste,
      rate: wet,
    },
    {
      path: [
        [3.32, 3.1],
        [0.47, 3.1],
        [-11.5, 3.1],
        [-11.5, 5.6],
      ],
      color: waste,
      rate: m => (m === "blockage" ? 0.37 : wet(m)),
    },
    {
      path: [
        [1.24, 5.33],
        [1.24, 3.1],
      ],
      color: waste,
      rate: steady,
    },
    {
      path: [
        [-5.7, 0.56],
        [-5.7, 3.1],
      ],
      color: waste,
      rate: steady,
    },
    {
      path: [
        [-11.5, 5.6],
        [-12.88, 5.6],
        [-12.88, 0.63],
        [-10.06, 0.63],
      ],
      color: force,
      rate: m => (m === "trip" ? 0 : m === "assist" ? 1.8 : 1.2),
    },
    {
      path: [
        [3.71, -5.02],
        [3.71, -3],
        [7.9, -3],
        [7.9, -4.66],
      ],
      color: storm,
      rate: wet,
    },
  ];
}
const point = (p: Plan) => new T.Vector3(p[0], 0, p[1]);
function distanceAlong(
  points: T.Vector3[],
  ratio: number,
  position: T.Vector3
) {
  let i = Math.min(points.length - 2, Math.floor(ratio * (points.length - 1)));
  return position
    .copy(points[i])
    .lerp(points[i + 1], ratio * (points.length - 1) - i);
}

export function city(network: Network) {
  const site = new T.Group(),
    water = network === "supply";
  const {
    blocks,
    drive,
    tank,
    shell,
    surface,
    streets: asphalt,
    road,
  } = streets(site);
  const ground = [blocks, drive, tank, shell, surface, road];
  const buried = new Kit();
  for (const [x, z] of water
    ? [
        [-11.46, -5.8],
        [-5.88, -5.72],
        [12.66, 5.18],
        [4, -1.02],
      ]
    : [
        [12.66, 5.18],
        [1.24, 5.33],
        [-5.7, 0.56],
        [-10.06, 0.63],
        [7.9, -4.66],
        [3.71, -5.02],
        [-11.5, 5.6],
      ]) {
    buried.cyl(x, 0.51, z, 0.204, 1.04, water ? trunk : waste, 18);
    buried.cyl(x, 1.08, z, 0.259, 0.117, 0xe0e6e1, 18);
  }
  const risers = buried.build(site, true);
  const cover = new Kit();
  for (const [x, z] of [
    [0.47, 3.1],
    [-8.4, 3.1],
    [6.2, 3.1],
  ]) {
    cover.cyl(x, 0.35, z, 0.37, 1.12, 0xa9bac2, 18);
    cover.cyl(x, 0.984, z, 0.485, 0.133, 0x3e5569, 18);
  }
  const drains = cover.build(site, true);
  const stations = (water ? waterPins : sewerPins).map(p => ({
    pin: new T.Vector3(...p),
  }));
  const overlay = new T.Group();
  site.add(overlay);
  const k = new Kit(),
    casing = new Kit(),
    matrix = new T.Matrix4();
  const paths = alignment(water);
  const beads: ((time: number, m: Mode) => void)[] = [];
  for (const { path, color, rate } of paths) {
    const route = new T.CurvePath<T.Vector3>();
    for (let i = 1; i < path.length; i++) {
      const a = point(path[i - 1]),
        b = point(path[i]);
      route.add(new T.LineCurve3(a, b));
      k.rod([a.x, 0, a.z], [b.x, 0, b.z], 0.155, color, 12);
      casing.rod([a.x, -0.025, a.z], [b.x, -0.025, b.z], 0.246, 0x2b4053, 12);
      for (const v of [a, b]) k.ball(v.x, 0, v.z, 0.163, 0.16, 0.163, color);
    }
    const len = route.getLength(),
      n = Math.max(2, Math.floor(len / 1.12));
    const dots = new T.InstancedMesh(
      new T.SphereGeometry(0.087, 8, 6),
      new T.MeshBasicMaterial({ color: 0xecffff }),
      n
    );
    dots.frustumCulled = false;
    overlay.add(dots);
    const at = new T.Vector3();
    beads.push((time, m) => {
      const speed = rate(m);
      dots.visible = speed !== 0;
      if (speed === 0) return;
      for (let i = 0; i < n; i++) {
        const f = (((i / n + (time * speed) / len) % 1) + 1) % 1;
        route.getPoint(f, at);
        matrix.makeTranslation(at.x, 0.151, at.z);
        dots.setMatrixAt(i, matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
    });
  }
  const chambers = new Kit();
  const wheels: T.Mesh[] = [];
  if (water) {
    for (const x of [0.72, 4.68]) {
      k.rod([x - 0.26, 0, 3.1], [x + 0.26, 0, 3.1], 0.242, 0x315c83);
      k.cyl(x, 0.29, 3.1, 0.09, 0.46, 0xf9dd70);
      const valve = new Kit();
      valve.box(0, 0, 0, 0.68, 0.132, 0.16, 0xffae1a);
      const handle = valve.build(overlay, true);
      handle.position.set(x, 0.57, 3.1);
      wheels.push(handle);
    }
    for (const [x, z] of [
      [-1, -3],
      [5.27, -1.5],
    ]) {
      k.box(x, 0.01, z, 0.64, 0.48, 0.52, 0x274467);
      k.box(x, 0.28, z, 0.53, 0.09, 0.51, 0xf8bd36);
      k.cyl(x, 0.43, z, 0.132, 0.27, 0xb8cadc, 14);
    }
  } else {
    for (const x of [0.47, -8.4, 6.2]) {
      k.cyl(x, 0, 3.1, 0.316, 0.46, 0xb2bfbb, 20);
      k.cyl(x, 0.25, 3.1, 0.295, 0.069, 0x324a58, 20);
      for (const a of [-0.08, 0.08])
        k.box(x + a, 0.296, 3.1, 0.04, 0.02, 0.27, 0x94b6ad);
    }
  }
  k.build(overlay, true);
  const sleeve = casing.build(overlay, true);
  sleeve.material.transparent = true;
  sleeve.material.opacity = 0.34;
  sleeve.material.depthWrite = false;
  // Dark bedding beneath the street, visible only in the open-trench view.
  for (const { path } of paths)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [a, b] = path[i];
      chambers.box(
        (x + a) / 2,
        -0.29,
        (z + b) / 2,
        Math.abs(x - a) + 0.82,
        0.2,
        Math.abs(z - b) + 0.82,
        0x8c6f50
      );
      chambers.box(
        (x + a) / 2,
        -0.184,
        (z + b) / 2,
        Math.abs(x - a) + 0.64,
        0.04,
        Math.abs(z - b) + 0.64,
        0x594839
      );
    }
  const bed = chambers.build(overlay, true);
  const station = new Kit();
  if (!water) {
    station.cyl(-11.5, 0.03, 5.6, 1, 0.87, 0x5c7276, 32);
    station.cyl(-11.5, 0.49, 5.6, 0.91, 0.13, 0x1a9a9e, 32);
    station.ring(-11.5, 0.62, 5.6, 0.96, 0.068, 0xe9eddc, Math.PI / 2);
    station.cyl(7.9, 0.08, -4.76, 0.63, 0.8, 0xad9475);
  } else {
    station.cyl(-5.88, 0.08, -5.72, 0.91, 0.32, 0x5f708a, 30);
    station.cyl(-5.88, 0.28, -5.72, 0.68, 0.22, 0x839fae, 30);
  }
  const chambersMesh = station.build(overlay, true);
  const droplets = new T.InstancedMesh(
    new T.SphereGeometry(0.077, 6, 5),
    new T.MeshBasicMaterial({ color: 0x0c9de3 }),
    36
  );
  droplets.frustumCulled = false;
  site.add(droplets);
  const warning = new T.Mesh(
    new T.TorusGeometry(0.44, 0.085, 8, 28),
    new T.MeshBasicMaterial({ color: 0xec531a })
  );
  warning.rotation.x = Math.PI / 2;
  site.add(warning);
  const rain = new T.InstancedMesh(
    new T.CylinderGeometry(0.016, 0.018, 0.43, 4),
    new T.MeshBasicMaterial({ color: 0x389bd8 }),
    218
  );
  rain.frustumCulled = false;
  site.add(rain);
  const well = new T.Mesh(
    new T.CylinderGeometry(0.89, 0.89, 1, 32),
    new T.MeshPhongMaterial({ color: 0x149a9b })
  );
  well.position.set(-11.52, 1, 5.6);
  site.add(well);
  const guide = new T.Group();
  const sphere = new T.Mesh(
    new T.SphereGeometry(0.38, 20, 14),
    new T.MeshPhongMaterial({
      color: 0xffb915,
      emissive: 0xce5d00,
      emissiveIntensity: 0.35,
    })
  );
  const halo = new T.Mesh(
    new T.TorusGeometry(0.55, 0.063, 10, 36),
    new T.MeshBasicMaterial({ color: 0xffd751 })
  );
  halo.rotation.x = Math.PI / 2;
  guide.add(sphere, halo);
  site.add(guide);
  // These are route stops, including a branch visit at the tower, backflow
  // device and combined district. No link between sanitary and combined lines.
  const tour = (
    water
      ? [
          [
            [-11.46, -5.7],
            [-11.46, -3],
            [-8.43, -3],
          ],
          [
            [-8.43, -3],
            [-5.88, -3],
            [-5.88, -5.72],
          ],
          [
            [-5.88, -5.72],
            [-5.88, -3],
            [-1, -3],
          ],
          [
            [-1, -3],
            [-1, 3.1],
            [2.65, 3.1],
          ],
          [
            [2.65, 3.1],
            [6.2, 3.1],
            [6.2, -1.5],
            [5.27, -1.5],
          ],
          [
            [5.27, -1.5],
            [6.2, -1.5],
            [6.2, 3.1],
            [12.66, 3.1],
            [12.66, 5.18],
          ],
        ]
      : ([
          [
            [12.66, 5.18],
            [12.66, 3.1],
            [9.45, 3.1],
          ],
          [
            [9.45, 3.1],
            [5.32, 3.1],
          ],
          [
            [5.32, 3.1],
            [0.47, 3.1],
          ],
          [
            [0.47, 3.1],
            [-11.5, 3.1],
            [-11.5, 5.6],
          ],
          [
            [-11.5, 5.6],
            [-12.88, 5.6],
            [-12.88, 0.63],
            [-10.69, 0.63],
          ],
          [
            [-10.69, 0.63],
            [-10.06, 0.63],
          ],
        ] as Plan[][])
  ).map(segment => segment.map(p => point(p as Plan)));
  const markers = stations.map((_, i) => i / 6);
  let progress = -1;
  return {
    site,
    stations,
    markers,
    follow(f: number) {
      progress = f;
      guide.visible = f >= 0;
    },
    tick(t: number, phase: number, layer: number, command?: string) {
      const mode =
        command && validMode(network, command)
          ? command
          : water
            ? "normal"
            : "dry";
      const wet = mode === "storm" || mode === "assist";
      const trench = layer === 1;
      for (const item of ground) item.visible = !trench;
      well.visible = !trench;
      for (const [i, station] of stations.entries()) {
        const anchor = (water ? waterPins : sewerPins)[i];
        station.pin.y = trench ? 0.68 : anchor[1];
      }
      asphalt.material.transparent = trench;
      asphalt.material.depthWrite = !trench;
      asphalt.material.opacity = trench ? 0.12 : 1;
      risers.visible = trench;
      risers.position.y = -0.22;
      drains.visible = trench && !water;
      drains.position.y = -0.23;
      overlay.visible = layer !== 2;
      overlay.position.y = trench ? -0.207 : 0.385;
      bed.visible = chambersMesh.visible = trench;
      for (const step of beads) step(phase, mode);
      tank.scale.y =
        1.37 * (validMode("supply", mode) ? distribution(mode).fill : 0.85);
      tank.position.y = 3.405 + tank.scale.y / 2;
      drive.rotation.y =
        mode === "trip" ? 0 : t * (mode === "assist" ? 3.1 : 1.65);
      well.scale.y =
        0.07 + (validMode("sewer", mode) ? collection(mode).fill : 0.46) * 0.74;
      well.position.y = 0.811 + well.scale.y / 2;
      drive.position.y = 0.905 + well.scale.y;
      const broken = waterBreak(mode) && mode !== "isolated";
      wheels.forEach((obj, i) => {
        obj.rotation.y = (i ? eastClosed(mode) : westClosed(mode))
          ? Math.PI / 2
          : 0;
      });
      droplets.visible = broken;
      warning.visible = broken || mode === "blockage" || mode === "trip";
      if (broken) warning.position.set(2.65, 0.68, 3.1);
      else if (mode === "trip") warning.position.set(-11.52, 1.72, 5.6);
      else warning.position.set(3.32, 0.67, 3.1);
      warning.scale.setScalar(1 + 0.15 * Math.sin(t * 5));
      if (broken)
        for (let i = 0; i < 36; i++) {
          const f = (i / 36 + t * 0.97) % 1,
            a = i * 2.4;
          const y = mode === "break" ? 2.7 : 1.73;
          droplets.setMatrixAt(
            i,
            matrix.makeTranslation(
              2.65 + f * Math.cos(a),
              0.38 + 4 * y * f * (1 - f),
              3.1 + f * Math.sin(a)
            )
          );
        }
      droplets.instanceMatrix.needsUpdate = broken;
      rain.visible = wet;
      if (wet)
        for (let i = 0; i < 218; i++) {
          rain.setMatrixAt(
            i,
            matrix.makeTranslation(
              ((i * 13.33) % 28) - 14,
              (((i * 0.673 - t * 5) % 6) + 6) % 6,
              ((i * 3.742) % 15.8) - 7.9
            )
          );
        }
      rain.instanceMatrix.needsUpdate = wet;
      if (progress >= 0) {
        const s = Math.min(5, Math.floor(progress * 6)),
          ratio = progress * 6 - s;
        if (!water && s === 5 && ratio >= 0.5) guide.position.set(7.9, 0, -4.7);
        else distanceAlong(tour[s], ratio, guide.position);
        guide.position.y = 0.95 + 0.125 * Math.sin(t * 5);
        if (water && Math.abs(progress * 6 - 2) < 0.34)
          guide.position.y += 4.78 * (1 - Math.abs(progress * 6 - 2) / 0.34);
      }
    },
  };
}
