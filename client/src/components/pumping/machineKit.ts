import { Kit } from "../processLab/kit";
import {
  SupplyModel,
  ink,
  zinc,
  q,
  frost,
  red,
  sea,
  type Point,
} from "../municipality/supplyTools";
import type { Rig, RigState } from "./rigState";

// Separate speed and throughput to keep a closed-discharge shaft visibly turning.
// The display is in slow motion and never integrates the time spent offscreen.
export class Machine extends SupplyModel {
  rotorTime = 0;
  waterTime = 0;
  movements: ((state: RigState) => void)[] = [];
  assemble(pins: Point[]): Rig {
    const model = this.finish(pins);
    let last: number | undefined;
    const tick: Rig["tick"] = (t, state, cut) => {
      const dt = last == null ? t : Math.min(Math.max(t - last, 0), 0.1);
      last = t;
      const running = state.fault !== "trip";
      if (running) {
        this.rotorTime += (dt * state.speed) / 100;
        this.waterTime += (dt * state.flow) / 42;
      }
      model.tick(
        this.waterTime,
        state.head,
        cut,
        running && state.flow > 0 ? undefined : "stopped"
      );
      for (const fn of this.movements) fn(state);
    };
    return { root: model.root, pins, tick };
  }
  current(path: Point[], count: number, radius = 0.05) {
    this.trace(path, count, radius, f => (f === "stopped" ? 0 : 1));
  }
  status(x: number, y: number, z: number) {
    const k = new Kit();
    k.cyl(0, 0, 0, 0.057, 0.04, frost, 18, q);
    const led = k.build(this.root, true);
    led.position.set(x, y, z);
    this.movements.push(s =>
      led.material.emissive.setHex(s.fault === "trip" ? red : 0x16d983)
    );
  }
  // Seven-segment readout uses the same rounded value as the guide.
  digits(
    x: number,
    y: number,
    z: number,
    size: number,
    read: (s: RigState) => number
  ) {
    const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
    for (let i = 0; i < 3; i++) {
      const count = 10 ** (2 - i);
      for (let j = 0; j < 7; j++) {
        const horizontal = j % 3 === 0;
        const k = new Kit();
        k.box(
          0,
          0,
          0,
          (horizontal ? 0.38 : 0.072) * size,
          (horizontal ? 0.072 : 0.38) * size,
          0.012,
          0x95ffe3
        );
        const bar = k.build(this.root, true);
        bar.position.set(
          x + (i - 1) * size * 0.67 + [0, 1, 1, 0, -1, -1, 0][j] * 0.224 * size,
          y + [2, 1, -1, -2, -1, 1, 0][j] * 0.225 * size,
          z
        );
        bar.material.emissive.setHex(0x4bb999);
        this.movements.push(s => {
          const value = Math.min(999, Math.max(0, Math.round(read(s))));
          bar.visible =
            (value >= count || count === 1) &&
            Boolean(masks[Math.floor(value / count) % 10] & (1 << j));
        });
      }
    }
  }
}

export function cradle(
  k: Kit,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number
) {
  for (const d of [-1, 1]) {
    const Z = z + d * (depth / 2 - 0.16);
    k.box(x, 0.33, Z, width, 0.16, 0.38, ink);
    k.box(x, 0.37 + y / 2, Z, width * 0.68, y - 0.07, 0.18, sea);
    k.box(x, 0.39 + y, Z, width * 0.78, 0.12, 0.32, ink);
    for (const s of [-1, 1])
      k.cyl(x + s * width * 0.43, 0.457, Z, 0.064, 0.1, zinc, 6);
  }
}
