import * as T from "three";
import { Kit } from "../processLab/kit";
import {
  blue,
  brass,
  frost,
  ink,
  iron,
  ocean,
  q,
  red,
  wheel,
  yellow,
  zinc,
  type Point,
} from "../municipality/supplyTools";
import {
  bright,
  deliveryTank,
  flange,
  forebay,
  foundation,
  motorPump,
  support,
} from "./stationKit";
import type { Rig, RigState } from "./rigState";

type Motion = (s: number, state: RigState) => void;
type Route = "common" | "a" | "b" | "firstOut" | "secondIn" | "link";

// The bypass between headers is closed in both single and parallel operation.
// For series, the first discharge and second suction are isolated from their
// respective headers, with the entire delivery crossing from A to B.
function fraction(path: Route, mode: RigState["mode"]) {
  switch (path) {
    case "common":
      return 1;
    case "a":
      return mode === "parallel" ? 0.5 : 1;
    case "b":
      return mode === "parallel" ? 0.5 : mode === "series" ? 1 : 0;
    case "firstOut":
      return mode === "parallel" ? 0.5 : mode === "single" ? 1 : 0;
    case "secondIn":
      return mode === "parallel" ? 0.5 : 0;
    case "link":
      return mode === "series" ? 1 : 0;
  }
}

const left = -1.36,
  right = 1.12;
const header = 0.927,
  front = 2.338,
  high = 2.66,
  rear = 0.14;

export function station(): Rig {
  const root = new T.Group(),
    cutaway = new T.Group(),
    exterior = new T.Group();
  root.name = "Pumping station";
  root.add(cutaway, exterior);
  const fixed = new Kit(),
    shell = new Kit(),
    inside = new Kit(),
    changes: Motion[] = [];
  foundation(fixed);
  const ripple = forebay(fixed, shell, inside, root);
  const waves = deliveryTank(fixed, shell, inside, cutaway);
  const phase = { flow: 0, shaftA: 0, shaftB: 0 };
  let previous = 0;
  // Dark sleeves and a bright tracer strip are visible in section view.
  // Use curve length for spacing, so flow slows on the split branches.
  function pipe(points: Point[], path: Route, r = 0.145, color = blue) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const len = curve.getLength(),
      segments = Math.max(4, Math.ceil(len * 11));
    shell.add(new T.TubeGeometry(curve, segments, r, 18, false), color);
    const body = new Kit();
    body.add(
      new T.TubeGeometry(curve, segments, r * 0.91, 14, false),
      0xffffff
    );
    const sleeve = body.build(cutaway);
    const count = Math.max(2, Math.ceil(len / 0.36));
    let offset = 0,
      lastDistance = 0;
    const dots = new T.InstancedMesh(
      new T.SphereGeometry(0.047, 8, 5),
      new T.MeshBasicMaterial({ color: 0xe7ffff }),
      count
    );
    dots.frustumCulled = false;
    dots.name = path + " tracer";
    cutaway.add(dots);
    const pose = new T.Object3D(),
      v = new T.Vector3(),
      normal = new T.Vector3(0, 1, 0);
    pose.scale.set(1, 1.62, 1);
    changes.push((_, state) => {
      const share = fraction(path, state.mode);
      offset = (offset + ((phase.flow - lastDistance) * share) / len) % 1;
      lastDistance = phase.flow;
      if (!cutaway.visible) return;
      dots.visible = state.flow > 0 && state.fault !== "trip" && share > 0;
      sleeve.material.color.setHex(
        dots.visible ? (path === "link" ? 0xf2851b : 0x008bb0) : 0x627e8f
      );
      if (!dots.visible) return;
      for (let i = 0; i < count; i++) {
        const f = (i / count + offset) % 1;
        curve.getPointAt(f, pose.position);
        // Lift markers slightly above the visible bore, toward the initial camera.
        pose.position.z += r * 0.84;
        pose.position.y += r * 0.34;
        pose.quaternion.setFromUnitVectors(normal, curve.getTangentAt(f, v));
        pose.updateMatrix();
        dots.setMatrixAt(i, pose.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
    });
  }

  function valve(p: Point, path: Route | "inlet" | "outlet") {
    const [x, y, z] = p;
    const h = path === "link" ? 0.274 : 0.417;
    fixed.cyl(x, y, z, 0.198, 0.217, ocean, 24, 0, 0, q);
    fixed.cyl(x, y + h / 2, z, 0.055, h, brass, 14);
    fixed.cyl(x, y + 0.147, z, 0.13, 0.09, iron, 20);
    const handle = new Kit();
    wheel(handle, 0, 0, 0, 0.177, frost);
    handle.box(0, 0.027, 0, 0.295, 0.028, 0.05, frost);
    const hand = handle.build(root, true);
    hand.position.set(x, y + h, z);
    changes.push((_, s) => {
      const partial =
        (path === "inlet" && s.fault === "suction") ||
        (path === "outlet" && s.fault === "throttle");
      const closed =
        path !== "inlet" && path !== "outlet" && !fraction(path, s.mode);
      hand.material.color.setHex(partial ? 0xff7019 : closed ? red : yellow);
      hand.rotation.y = closed ? q : partial ? q / 2 : 0;
    });
  }

  pipe(
    [
      [-3.169, header, 2.56],
      [-2.949, header, 2.546],
      [-2.711, header, 2.365],
      [-2.481, header, front],
      [left, header, front],
    ],
    "common",
    0.171
  );
  pipe(
    [
      [left, header, front],
      [right, header, front],
    ],
    "secondIn",
    0.171
  );
  valve([-2.299, header, front], "inlet");
  valve([-0.097, header, front], "secondIn");
  for (const x of [-2.618, -1.727, -0.428, 0.219, 0.841])
    flange(fixed, [x, header, front], 0, 0.17);
  for (const x of [-1.981, 0.547]) support(fixed, x, header, front);

  for (const x of [left, right]) {
    const first = x === left;
    const rotor = motorPump(fixed, shell, cutaway, x);
    fixed.ball(x, header, front, 0.181, 0.18, 0.181, ocean);
    pipe(
      [
        [x, header, front],
        [x, 0.95, 2.186],
        [x, 1.204, 1.842],
        [x, 1.251, 1.578],
        [x, 1.251, 1.315],
      ],
      first ? "a" : "secondIn"
    );
    flange(fixed, [x, 1.251, 1.521], 2);
    pipe(
      [
        [x, 1.251, 1.315],
        [x, 1.251, 0.637],
      ],
      first ? "a" : "b",
      0.138,
      bright
    );
    // Tangential outlet rises through a non-return valve above the volute.
    const dx = x + 0.521;
    pipe(
      [
        [x + 0.418, 1.478, rear],
        [dx, 1.71, rear],
        [dx, 2.022, rear],
      ],
      first ? "a" : "b",
      0.141
    );
    pipe(
      [
        [dx, 2.022, rear],
        [dx, high, rear],
      ],
      first ? "firstOut" : "b",
      0.141
    );
    fixed.cyl(dx, 1.813, rear, 0.201, 0.197, blue, 24);
    fixed.cyl(dx, 1.813, rear + 0.139, 0.135, 0.154, zinc, 20, q);
    fixed.cyl(dx, 1.813, rear + 0.235, 0.087, 0.043, ink, 20, q);
    flange(fixed, [dx, 2.336, rear], 1, 0.141);
    fixed.ball(dx, high, rear, 0.175, 0.175, 0.175, ocean);
    const check = new Kit();
    check.box(0.063, 0, 0, 0.175, 0.038, 0.03, yellow);
    check.cyl(0.126, 0, 0, 0.043, 0.038, yellow, 12, q);
    const lever = check.build(root, true);
    lever.position.set(dx, 1.813, rear + 0.278);

    fixed.cyl(x - 0.617, 0.483, 0.94, 0.131, 0.069, ink, 24, q);
    const signal = new Kit();
    signal.cyl(0, 0, 0, 0.093, 0.067, white, 18, q);
    const bulb = signal.build(root, true);
    bulb.position.set(x - 0.617, 0.483, 0.982);
    const bubbles = new T.InstancedMesh(
      new T.SphereGeometry(1, 7, 5),
      new T.MeshBasicMaterial({ color: 0xb4fbfc }),
      18
    );
    bubbles.frustumCulled = false;
    cutaway.add(bubbles);
    const bubble = new T.Object3D();
    changes.push((s, state) => {
      const on = state.fault !== "trip" && (first || state.mode !== "single");
      const risk =
        on && state.cavitating && (first || state.mode === "parallel");
      rotor.rotation.z = first ? -phase.shaftA : -phase.shaftB;
      lever.rotation.z = on && state.flow > 0 ? 0.871 : -0.398;
      bulb.material.color.setHex(
        state.fault === "trip" ? red : !on ? iron : risk ? yellow : 0x05c978
      );
      bubbles.visible = risk;
      if (!cutaway.visible || !risk) return;
      for (let i = 0; i < 18; i++) {
        const f = (s * 1.742 + i * 0.137) % 1,
          a = i * 2.4 + f * 1.2,
          r = 0.146 + 0.268 * f;
        bubble.position.set(
          x + r * Math.cos(a),
          1.251 + r * Math.sin(a),
          0.673
        );
        bubble.scale.setScalar(0.009 + Math.sin(f * Math.PI) * 0.043);
        bubble.updateMatrix();
        bubbles.setMatrixAt(i, bubble.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    });
  }

  // Series crossover ducks in front of the motor beds into the second eye.
  pipe(
    [
      [left + 0.521, 2.022, rear],
      [-0.551, 2.022, rear],
      [-0.286, 1.94, 0.314],
      [-0.12, 1.493, 0.855],
      [0.019, 1.283, 1.267],
      [0.234, 1.251, 1.315],
      [right, 1.251, 1.315],
    ],
    "link",
    0.121,
    brass
  );
  valve([0.503, 1.251, 1.315], "link");
  flange(fixed, [0.786, 1.251, 1.315], 0, 0.122);
  pipe(
    [
      [left + 0.521, high, rear],
      [right + 0.521, high, rear],
    ],
    "firstOut"
  );
  valve([0.147, high, rear], "firstOut");
  flange(fixed, [-0.387, high, rear], 0);
  flange(fixed, [0.601, high, rear], 0);
  pipe(
    [
      [right + 0.521, high, rear],
      [2.536, high, rear],
      [2.856, high, rear],
      [3.042, 2.548, rear],
      [3.081, 2.35, rear],
      [3.081, 1.646, rear],
      [3.176, 1.475, 0.046],
      [3.641, 1.431, -0.655],
      [3.987, 1.493, -0.895],
      [4.036, 1.774, -0.898],
      [4.036, 2.293, -0.898],
    ],
    "common",
    0.149
  );
  flange(fixed, [1.983, high, rear], 0);
  flange(fixed, [2.751, high, rear], 0);
  flange(fixed, [3.081, 1.914, rear], 1, 0.151);
  fixed.box(2.377, 1.391, rear - 0.224, 0.172, 2.194, 0.172, iron);
  fixed.box(2.377, 0.371, rear - 0.224, 0.451, 0.147, 0.439, iron);
  fixed.box(2.377, 2.477, rear - 0.087, 0.296, 0.077, 0.526, ink);
  valve([2.647, high, rear], "outlet");
  gauge(fixed, root, changes);
  fixed.build(root);
  shell.build(exterior);
  inside.build(cutaway);

  function tick(seconds: number, state: RigState, cut: boolean) {
    const dt = Math.max(0, seconds - previous);
    previous = seconds;
    if (state.fault !== "trip") {
      phase.shaftA += dt * state.speed * 0.036;
      if (state.mode !== "single") phase.shaftB += dt * state.speed * 0.036;
      phase.flow += dt * state.flow * 0.018;
    }
    exterior.visible = !cut;
    cutaway.visible = cut;
    ripple.position.x = Math.sin(phase.flow * 2) * 0.134;
    waves.scale.setScalar(0.842 + 0.119 * Math.sin(phase.flow * 3));
    for (const update of changes) update(seconds, state);
  }
  return {
    root,
    pins: [
      [-4.018, 1.991, 1.161],
      [-1.971, 0.702, front],
      [left - 0.346, 1.81, 0.31],
      [right - 0.346, 1.81, 0.31],
      [-3.743, 2.643, -1.93],
      [2.13, 3.968, rear],
    ],
    tick,
  };
}

const white = 0xffffff;
function gauge(k: Kit, root: T.Group, changes: Motion[]) {
  const x = 2.224,
    y = 3.326,
    z = rear;
  k.cyl(x, 2.975, z, 0.047, 0.485, brass, 12);
  k.cyl(x, y, z, 0.309, 0.159, ink, 40, q);
  k.cyl(x, y, z + 0.086, 0.271, 0.031, white, 36, q);
  k.ring(x, y, z + 0.119, 0.281, 0.028, zinc);
  for (let i = -9; i <= 9; i++) {
    const a = i * 0.252;
    k.box(
      x + 0.217 * Math.sin(a),
      y + 0.217 * Math.cos(a),
      z + 0.118,
      0.019,
      i % 2 ? 0.035 : 0.063,
      0.02,
      i >= 7 ? red : ink,
      0,
      0,
      -a
    );
  }
  const needle = new Kit();
  needle.box(0, 0.083, 0, 0.021, 0.231, 0.022, red);
  needle.cyl(0, 0, 0.017, 0.041, 0.048, ink, 16, q);
  const hand = needle.build(root, true);
  hand.name = "Discharge gauge";
  hand.position.set(x, y, z + 0.153);
  changes.push((s, state) => {
    // The dial is downstream of both check valves. When the checks seat,
    // the receiving reservoir still imposes static pressure on this line.
    // Reference the gauge to the source surface and neglect velocity head.
    const reading =
      state.flow > 0 ? state.head - state.suctionLoss : state.staticHead;
    hand.rotation.z =
      2.268 -
      Math.min(1, reading / 110) * 4.536 +
      (state.cavitating ? 0.054 * Math.sin(41 * s) : 0);
  });
}
