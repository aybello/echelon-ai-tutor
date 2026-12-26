import { describe, it, expect } from "vitest";
import {
  start,
  status,
  update,
  caseIds,
  cases,
  vessels,
  validSlope,
  percentSlope,
  validCheck,
  atReference,
  temperatureFactor,
} from "./probes";
type State = ReturnType<typeof start>;
const read = (s: State) => update(s, { type: "read" });
const service = (s: State) => update(s, { type: "service" });
describe("dual meter", () => {
  it.each(caseIds)(
    "keeps the %s record in order through verification and decision",
    (id) => {
      let s = start(id);
      const needsRepair = id === "slope" || id === "cell";
      expect(service(s)).toBe(s);
      for (let pass = 0; pass < (needsRepair ? 2 : 1); pass++) {
        for (const vessel of vessels(id)) {
          expect(status(s).expected).toBe(vessel);
          expect(update(s, { type: "answer", index: 0 })).toBe(s);
          expect(status(s).canRead).toBe(true);
          s = read(s);
          expect(s.observations.at(-1)?.vessel).toBe(vessel);
          if (status(s).failure) {
            expect(pass).toBe(0);
            expect(read(s)).toBe(s);
            expect(update(s, { type: "pick", vessel: "sample" })).toBe(s);
            expect(s.observations.some((r) => r.vessel === "sample")).toBe(
              false,
            );
            expect(update(s, { type: "answer", index: 0 })).toBe(s);
            const old = s.observations;
            s = service(s);
            expect(s.observations).toEqual(old);
            expect(s.serviced).toBe(true);
            expect(s.stage).toBe(0);
            break;
          }
        }
      }
      expect(s.observations.filter((row) => row.failed)).toHaveLength(
        needsRepair ? 1 : 0,
      );
      expect(status(s).complete).toBe(true);
      expect(status(s).canRead).toBe(false);
      expect(read(s)).toBe(s);
      expect(service(s)).toBe(s);
      for (const index of [NaN, -1, 1.5, 3])
        expect(update(s, { type: "answer", index })).toBe(s);
      s = update(s, { type: "answer", index: cases[id].correct });
      expect(s.answer).toEqual(cases[id].correct);
      expect(s.observations.at(-1)?.reading).toContain(
        String(cases[id].sample),
      );
      expect(update(s, { type: "restart", id: "outlet" })).toEqual(start());
    },
  );
  it("blocks an out-of-sequence sample and ignores unknown rack positions", () => {
    const s = start();
    expect(update(s, { type: "pick", vessel: "standard" })).toBe(s);
    const jump = update(s, { type: "pick", vessel: "sample" });
    expect(read(jump)).toBe(jump);
    const back = update(jump, { type: "pick", vessel: "neutral" });
    expect(read(back).observations).toHaveLength(1);
  });
  it("keeps slope and verification criteria distinct, with inclusive endpoints", () => {
    expect(percentSlope(174)).toBeCloseTo(98.04, 2);
    expect(percentSlope(-144)).toBeCloseTo(81.14, 2);
    expect([94.99, 95, 105, 105.01].map(validSlope)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(
      [7.94, 7.95, 8.05, 8.06].map((x) => validCheck("outlet", x)),
    ).toEqual([false, true, true, false]);
    expect([979, 980, 1020, 1021].map((x) => validCheck("warm", x))).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(read(read(start("slope"))).observations.at(-1)?.result).toBe(
      "81.1% slope",
    );
    expect(read(read(start("outlet"))).observations.at(-1)?.result).toBe(
      "98.0% slope",
    );
  });
  it("uses the stated reference basis in both directions", () => {
    expect(atReference(852, 35)).toBeCloseTo(710, 6);
    expect(atReference(676.2, 21)).toBeCloseTo(735, 6);
    expect(temperatureFactor(25)).toBe(1);
    for (let c = 5; c <= 45; c++)
      expect(atReference(812 * temperatureFactor(c), c)).toBeCloseTo(812, 8);
  });

  it("keeps exploration independent and updates the graph when a probe is replaced", () => {
    const original = start("slope");
    expect(status(original).chartSetting).toBe(144);
    const adjusted = update(original, { type: "chart", value: 175 });
    expect(status(adjusted).chartSetting).toBe(175);
    expect(status(adjusted).span).toBe(144);
    const failed = update(update(adjusted, { type: "read" }), { type: "read" });
    expect(status(failed).failure).toBe(true);
    const repaired = update(failed, { type: "service" });
    expect(status(repaired).chartSetting).toBe(174);
    expect(repaired.observations).toEqual(failed.observations);
    expect(update(repaired, { type: "chart", value: NaN })).toBe(repaired);
    expect(update(repaired, { type: "chart", value: 40 })).toBe(repaired);
    expect(
      status(update(repaired, { type: "restart", id: "slope" })).chartSetting,
    ).toBe(144);
  });
});
