import { describe, it, expect } from "vitest";
import type { InstancedMesh } from "three";
import { readFileSync } from "node:fs";
import { views, details } from "@shared/pumpLessons";
import { defaults, solve, performanceAt } from "@shared/pumpHydraulics";
import { readTrial, trialLink, steps } from "./practice";
import { models } from "./models";
import { pins } from "./pins";
import type { RigState } from "./rigState";
import { pumpQuestions } from "./questions";

describe("pumping guide", () => {
  it.each(views)(
    "aligns the %s geometry, still and keyboard controls",
    view => {
      const rig = models[view]();
      const n = details[view].length;
      expect(rig.pins).toHaveLength(n);
      expect(pins[view]).toHaveLength(n);
      for (const [x, y] of pins[view]) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(884);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(514);
      }
      const bytes = readFileSync(
        "client/public/process-lab/rig" + view + ".webp"
      );
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      const vertices = rig.root.children.length;
      let t = 1;
      for (const mode of ["single", "series", "parallel"] as const)
        for (const fault of ["none", "suction", "throttle", "trip"] as const) {
          const s = { ...defaults, mode, fault };
          const d = solve(s);
          for (const cut of [true, false]) {
            rig.tick((t += 0.05), { ...s, ...d }, cut);
            rig.root.updateMatrixWorld(true);
            expect(rig.root.children.length).toBe(vertices);
            let finite = true;
            rig.root.traverse(o => {
              if (o.matrixWorld.elements.some(x => !Number.isFinite(x)))
                finite = false;
            });
            expect(finite).toBe(true);
          }
        }
    }
  );
  it("shows vapour and collapses only in a flowing cutaway with an NPSH shortfall", () => {
    const { root, tick } = models.impeller();
    const settings = { ...defaults, fault: "suction" } as const;
    const risk = { ...settings, ...solve(settings) };
    const visible = (state: RigState, cut = true) => {
      tick(1.3, state, cut);
      return ["Passage water", "Vapour bubbles", "Collapse rings"].map(
        name => root.getObjectByName(name)!.visible
      );
    };
    const slower = { ...settings, speed: 95 };
    const faster = { ...defaults, speed: 110 };
    expect(visible(risk)).toEqual([true, true, true]);
    const flowing = [true, false, false];
    expect(visible({ ...slower, ...solve(slower) })).toEqual(flowing);
    expect(visible({ ...defaults, ...solve(defaults) })).toEqual(flowing);
    expect(visible({ ...faster, ...solve(faster) })).toEqual([true, true, true]);
    expect(visible(risk, false)).toEqual([false, false, false]);
    expect(visible({ ...risk, flow: 0 })).toEqual([false, false, false]);
    expect(visible({ ...risk, fault: "trip" })).toEqual([false, false, false]);
    expect(visible(risk)).toEqual([true, true, true]);
  });
  it("grows bubbles near the eye, collapses them farther along the rotating vane and freezes on pause", () => {
    const { root, tick } = models.impeller();
    const settings = { ...defaults, fault: "suction" } as const;
    const risk = { ...settings, ...solve(settings) };
    const bubbles = root.getObjectByName("Vapour bubbles") as InstancedMesh;
    const rings = root.getObjectByName("Collapse rings") as InstancedMesh;
    const first = (mesh: InstancedMesh) => {
      expect(mesh.count).toBeGreaterThan(0);
      const m = mesh.instanceMatrix.array;
      return { distance: Math.hypot(m[12], m[13]), size: m[0] };
    };
    const water = root.getObjectByName("Passage water") as InstancedMesh;
    let t = 0;
    const sample = (seconds: number) => {
      while (t + 0.1 < seconds) {
        t += 0.1;
        tick(t, risk, true);
      }
      t = seconds;
      tick(t, risk, true);
      return {
        bubble: first(bubbles),
        ring: first(rings),
        water: first(water).distance,
        angle: bubbles.parent!.rotation.z,
      };
    };
    // Follow the first cavity from the eye to its pressure pulse.
    const eye = sample(0.05);
    const grown = sample(0.45);
    const shrinking = sample(0.95);
    const collapse = sample(1);
    const pulse = sample(1.1);
    expect(eye.bubble.distance).toBeLessThan(0.4);
    expect(grown.bubble.size).toBeGreaterThan(eye.bubble.size);
    expect(shrinking.bubble.size).toBeLessThan(grown.bubble.size);
    expect(shrinking.bubble.distance).toBeGreaterThan(0.7);
    expect(collapse.ring.distance).toBeCloseTo(shrinking.bubble.distance, 1);
    expect(pulse.ring.size).toBeGreaterThan(collapse.ring.size);
    expect(pulse.angle).toBeLessThan(eye.angle);
    expect(pulse.water).toBeGreaterThan(eye.water);
    expect(sample(1.1)).toEqual(pulse);
  });
  it("pairs each practice item to a real part and a full set of choices", () => {
    expect(new Set(pumpQuestions.map(x => x.question.prompt)).size).toBe(16);
    for (const { view, part, question: q } of pumpQuestions) {
      expect(details[view][part]).toBeDefined();
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices[q.correct].length).toBeGreaterThan(0);
      expect(q.explanation.length).toBeGreaterThan(40);
    }
    for (const step of steps)
      expect(pumpQuestions.filter(x => x.step === step)).toHaveLength(4);
  });
  it("keeps the exact trial, course and state on return without forwarding unrelated inputs", () => {
    const trial = readTrial(
      "speed=86&mode=parallel&step=config&view=station&lift=12&part=5&fault=trip",
      null
    );
    const url = trialLink(
      "state=GA&country=US&course=us-class1-water&token=ignore",
      trial,
      true,
      "echelonpass.com"
    );
    expect(url).toContain("state=GA");
    expect(url).toContain("course=us-class1-water");
    expect(url).not.toContain("token");
    expect(readTrial(url.split("?")[1], null)).toEqual(trial);
    expect(
      readTrial(
        "part=5&view=valves&speed=80&speed=81&mode=other&lift=-1&fault=constructor",
        null
      )
    ).toMatchObject({ part: null, s: defaults });
  });
  it("distinguishes discharge pressure from head rise across a restricted inlet", () => {
    const rig = models.station();
    const hand = rig.root.getObjectByName("Discharge gauge")!;
    const dial = (fault: "none" | "suction" | "trip") => {
      const settings = { ...defaults, fault };
      const duty = solve(settings);
      rig.tick(0, { ...settings, ...duty }, true);
      return ((2.268 - hand.rotation.z) / 4.536) * 110;
    };
    expect(dial("none")).toBeCloseTo(28.125);
    expect(dial("suction")).toBeCloseTo(27.8);
    expect(dial("trip")).toBeCloseTo(defaults.staticHead);
  });
  it("plots the same per-pump quantities as the gauge panel", () => {
    for (const mode of ["single", "series", "parallel"] as const) {
      const s = { ...defaults, mode },
        d = solve(s);
      expect(d).toMatchObject(performanceAt(s, d.flow));
    }
  });
});
