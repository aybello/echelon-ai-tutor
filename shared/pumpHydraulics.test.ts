import { describe, expect, it } from "vitest";
import {
  defaults,
  pumpHead,
  solve,
  systemHead,
  type Settings,
} from "./pumpHydraulics";

describe("pumping station duty", () => {
  it("reproduces the reference operating point and water-power balance", () => {
    const d = solve(defaults);
    expect(d.flow).toBeCloseTo(64.5497, 4);
    expect(d.head).toBeCloseTo(28.3333, 4);
    expect(d.loss).toBeCloseTo(8.3333, 4);
    expect(d.suctionLoss).toBeCloseTo(0.20833, 5);
    expect(d.npsha).toBeCloseTo(5.29167, 5);
    expect(d.npshr).toBeCloseTo(4.83333, 5);
    expect(d.status).toBe("running");
    expect(d.hydraulicPower).toBeCloseTo(17.94, 2);
    expect((d.power * d.efficiency) / 100).toBeCloseTo(d.hydraulicPower, 8);
    expect(solve({ ...defaults, staticHead: 15.6 }).efficiency).toBeCloseTo(82);
  });

  it("adds flow at equal head, and head at equal flow, then intersects the system curve", () => {
    const series = { ...defaults, mode: "series" } as const;
    const parallel = { ...defaults, mode: "parallel" } as const;
    const a = solve(defaults);
    const b = solve(series);
    const c = solve(parallel);
    expect(pumpHead(parallel, 100)).toBeCloseTo(pumpHead(defaults, 50));
    expect(pumpHead(series, 50)).toBeCloseTo(2 * pumpHead(defaults, 50));
    expect(b.flow).toBeCloseTo(83.666, 3);
    expect(c.flow).toBeCloseTo(91.287, 3);
    expect(c.flow).toBeLessThan(2 * a.flow);
    expect(b.head).toBeLessThan(2 * a.head);
    expect(c.perPumpFlow).toBe(c.flow / 2);
    expect(c.perPumpHead).toBe(c.head);
    expect(b.perPumpFlow).toBe(b.flow);
    expect(b.perPumpHead).toBe(b.head / 2);
    expect(c.npshr).toBeCloseTo(3.16667, 5);
    expect(c.suctionLoss).toBeCloseTo(0.41667, 5);
    expect(c.bepFlow).toBe(140);
    expect(b.bepFlow).toBe(70);
  });

  it("applies affinity at homologous points, not blindly across static lift", () => {
    const full = solve({ ...defaults, staticHead: 0 });
    const slow = solve({ ...defaults, speed: 80, staticHead: 0 });
    expect(slow.flow / full.flow).toBeCloseTo(0.8);
    expect(slow.head / full.head).toBeCloseTo(0.8 ** 2);
    expect(slow.npshr / full.npshr).toBeCloseTo(0.8 ** 2);
    expect(slow.efficiency).toBeCloseTo(full.efficiency);
    expect(slow.power / full.power).toBeCloseTo(0.8 ** 3);
    const lifted = solve({ ...defaults, speed: 80 });
    expect(lifted.flow).toBeLessThan(solve(defaults).flow * 0.8);
  });

  it("keeps inlet losses in both the common system and the suction budget", () => {
    const clear = solve(defaults);
    const suction = solve({ ...defaults, fault: "suction" });
    const throttle = solve({ ...defaults, fault: "throttle" });
    expect(suction.flow).toBeCloseTo(Math.sqrt(4000));
    expect(suction.suctionLoss).toBeCloseTo(1.2);
    expect(suction.margin).toBeCloseTo(-0.4);
    expect(suction.status).toBe("risk");
    expect(suction.cavitating).toBe(true);
    expect(throttle.flow).toBeCloseTo(50);
    expect(throttle.head).toBeCloseTo(35);
    expect(throttle.npsha).toBeGreaterThan(clear.npsha);
    expect(throttle.cavitating).toBe(false);
  });

  it("distinguishes a stopped station from shutoff against a closed check", () => {
    const off = { ...defaults, fault: "trip" } as const;
    const low = { ...defaults, speed: 60 };
    expect(solve(off)).toMatchObject({
      status: "tripped",
      flow: 0,
      head: 0,
      npshr: 0,
      power: 0,
    });
    expect(systemHead(off, 0)).toBe(20);
    expect(solve(low)).toMatchObject({
      status: "shutoff",
      flow: 0,
      hydraulicPower: 0,
      efficiency: 0,
    });
    expect(solve(low).head).toBeCloseTo(16.2);
    expect(solve({ ...low, staticHead: 16.2 }).flow).toBe(0);
    expect(solve({ ...low, staticHead: 16.1 }).flow).toBeGreaterThan(0);
  });

  it("keeps physically consistent units and operating points across control limits", () => {
    for (const mode of ["single", "parallel", "series"] as const)
      for (const fault of ["none", "trip", "throttle", "suction"] as const)
        for (const speed of [60, 75, 100, 110])
          for (const staticHead of [0, 20, 40]) {
            const s: Settings = { mode, fault, speed, staticHead };
            const d = solve(s);
            for (const v of Object.values(d))
              if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
            expect(d.flow).toBeGreaterThanOrEqual(0);
            expect(d.head).toBeCloseTo(pumpHead(s, d.flow));
            expect(d.efficiency).toBeLessThanOrEqual(82);
            expect(d.power).toBeGreaterThanOrEqual(d.hydraulicPower);
            if (d.flow > 0) expect(d.head).toBeCloseTo(systemHead(s, d.flow));
            else expect(d.head).toBeLessThanOrEqual(staticHead);
          }
  });
});
