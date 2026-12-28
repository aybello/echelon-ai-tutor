import { it, expect } from "vitest";
import { InstancedMesh } from "three";
import { distribution, waterModes, type WaterMode } from "@shared/municipality";
import { supply } from "./supply";

it("keeps the alternate path supplied and reverses the east leg feeding a break", () => {
  const { root, tick } = supply("mains")!;
  const leg = (name: string) => root.getObjectByName(name)! as InstancedMesh;
  const east = leg("East reach"),
    west = leg("West reach");
  const flow = (mode: WaterMode) => {
    const x = (t: number) => {
      tick(t, distribution(mode).fill, true, mode);
      // Translation of one tracer between nearby frames, clear of its wrap point.
      return east.instanceMatrix.array[12];
    };
    const before = x(0.1);
    const dx = x(0.12) - before;
    expect(leg("Alternate feed").visible).toBe(true);
    return [
      west.visible,
      east.visible ? Math.sign(dx) : 0,
      leg("Leak").visible,
    ];
  };
  expect(flow("normal")).toEqual([true, 1, false]);
  expect(flow("break")).toEqual([true, -1, true]);
  expect(flow("west")).toEqual([false, -1, true]);
  expect(flow("east")).toEqual([true, 0, true]);
  expect(flow("isolated")).toEqual([false, 0, false]);
  expect(flow("normal")).toEqual([true, 1, false]);
});

it("tracks the free surface and reverses riser tracers during drawdown", () => {
  const { root, tick, pins } = supply("reservoir")!;
  const water = root.getObjectByName("Stored water")!;
  const tracers = root.getObjectByName("Riser flow") as InstancedMesh;
  function capture(mode: WaterMode) {
    const frame = (t: number) => {
      tick(t, distribution(mode).fill, true, mode);
      // Use a tracer in the horizontal portion of the L-shaped riser.
      return tracers.instanceMatrix.array[16 * 2 + 12];
    };
    const before = frame(0.1);
    const direction = Math.sign(frame(0.12) - before);
    expect(pins[1][1]).toBeGreaterThan(water.position.y);
    expect(pins[1][1]).toBeLessThan(water.position.y + water.scale.y);
    return { direction, depth: water.scale.y };
  }
  const normal = capture("normal"),
    low = capture("low");
  expect(normal.direction).toBe(1);
  expect(low.direction).toBe(-1);
  expect(low.depth / normal.depth).toBeCloseTo(15 / 85);
  expect(capture("normal")).toEqual(normal);
});

it("calibrates both pressure gauges to the model's inlet and outlet", () => {
  const { root, tick } = supply("zones")!;
  const needles = root.children
    .filter(o => o.name === "Dial needle")
    .sort((a, b) => a.position.x - b.position.x);
  expect(needles).toHaveLength(2);
  for (const mode of waterModes) {
    const d = distribution(mode);
    tick(0, d.fill, true, mode);
    const [up, down] = needles.map(o => ((2.23 - o.rotation.z) * 550) / 4.46);
    expect(up).toBeCloseTo(d.inlet);
    expect(down).toBeCloseTo(d.outlet);
  }
});

it("stops both the register and service tracers during a Command outage", () => {
  const { root, tick } = supply("service")!;
  const hand = root.getObjectByName("Dial needle")!;
  const dots = root.getObjectByName("Service flow")!;
  tick(1, 0.85, true, "service-offline");
  const angle = hand.rotation.z;
  tick(3, 0.85, true, "service-offline");
  expect(dots.visible).toBe(false);
  expect(hand.rotation.z).toBe(angle);
  tick(4, 0.85, true, "normal");
  expect(dots.visible).toBe(true);
  expect(hand.rotation.z).not.toBe(angle);
});
