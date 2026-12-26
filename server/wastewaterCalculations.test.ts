import { maTreatmentExtra } from "./wastewaterCourses/maTreatmentExtra";
import { md5aEquipment } from "./wastewaterCourses/md5aEquipment";
import { md5aProcesses } from "./wastewaterCourses/md5aProcesses";
import { md5aSolids } from "./wastewaterCourses/md5aSolids";
import { calculate } from "./nyGrade/arithmetic";
import { nyTreatmentExtra } from "./wastewaterCourses/nyTreatmentExtra";
import { nyActivatedExtra } from "./wastewaterCourses/nyActivatedExtra";
import { nyNonactivatedExtra } from "./wastewaterCourses/nyNonactivatedExtra";
import { nyCollectionExtra } from "./wastewaterCourses/nyCollectionExtra";
import { describe, expect, it } from "vitest";
import { banks, curricula } from "./wastewaterCourses/banks";
import { withWorkedSteps } from "./wastewaterCourses/workedCalculations";

// Walk authored modules once, before the shared core is copied to each state.
const rows = Object.entries(curricula).flatMap(([stream, { core, local }]) =>
  [...core.map(mod => [mod.lesson.area, mod] as const), ...Object.entries(local)]
    .flatMap(([area, mod]) => (["practice", "mock"] as const).flatMap(pool =>
      mod[pool].map((item, index) => ({
        stream, area, pool, index, item, label: [stream, area, pool, index + 1].join("."),
      }))
    ))
);
for (const [name, groups] of Object.entries({
  nyTreatmentExtra, nyActivatedExtra, nyNonactivatedExtra, nyCollectionExtra,
  maTreatmentExtra: Object.values(maTreatmentExtra), md5aEquipment: Object.values(md5aEquipment),
  md5aProcesses: Object.values(md5aProcesses), md5aSolids: Object.values(md5aSolids),
})) {
  groups.forEach((group, i) => group.forEach((item, index) => rows.push({
    stream: name === "nyCollectionExtra" ? "collection" : "treatment", area: name + "-" + i,
    pool: "mock", index, item, label: [name, i, index + 1].join("."),
  })));
}

describe("US wastewater assessment authorship", () => {
  it("respects precedence, rounds once and rejects malformed arithmetic", () => {
    expect(calculate("1 + 2 * (5 - 1) / 3", 2)).toBe(367n);
    expect(calculate("1.005", 2)).toBe(101n);
    for (const bad of ["", "4 / (1 - 1)", "1 +", "2 3", "(7", "x * 8", "1.2.3"]) {
      expect(() => calculate(bad, 2)).toThrow();
    }
  });

  it("recomputes the keyed answer at its printed precision for both pools and streams", () => {
    const covered = new Set<string>();
    for (const { stream, pool, label, item } of rows) {
      const [, answer, , , , , , expression] = item;
      if (expression === undefined) continue;
      covered.add(stream + "." + pool);
      const key = /^(-?(?:\d{1,3}(?:,\d{3})+|\d+))(?:\.(\d+))?(?=\s|%|$)/.exec(answer);
      if (!key) throw new Error(label + " has no numeric key: " + answer);
      const decimals = key[2] ?? "";
      const expected = BigInt(key[1].replaceAll(",", "") + decimals);
      expect.soft(calculate(expression, decimals.length), label + " · " + expression + " → " + answer).toBe(expected);
    }
    expect(covered).toEqual(new Set(["collection.practice", "collection.mock", "treatment.practice", "treatment.mock"]));
  });

  it("binds supplemental working to the authored keys without changing score inputs", () => {
    const ids = new Set<string>();
    for (const { practice, mock } of Object.values(banks)) {
      for (const row of [...practice, ...mock]) {
        const graded = withWorkedSteps(row);
        if (graded === row) continue;
        ids.add(graded.id);
        expect(row.steps).toEqual([]);
        expect(graded.steps.length).toBeGreaterThan(0);
        expect({ ...graded, steps: [] }).toEqual(row);
        expect(withWorkedSteps(graded)).toBe(graded);
      }
    }
    // Two shared collection items in 22 editions, plus 14 state-specific items.
    expect(ids.size).toBe(2 * 22 + 14);
    const moved = { ...banks["us-ww-hi-collection"]!.practice[5], options: ["x", "y", "z", "w"] };
    expect(withWorkedSteps(moved)).toBe(moved);
  });

  it("keeps practice and reserved prompts distinct, including across state editions", () => {
    const regional = new Set(["CT", "MA", "ME", "RI"]);
    const seen = new Map<string, typeof rows[number]>();
    for (const row of rows) {
      const stem = row.item[0].normalize("NFKC").toLowerCase()
        .replace(/(?<=\d),(?=\d{3}\b)/g, "").replace(/[’']/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      const previous = seen.get(stem);
      if (!previous) {
        seen.set(stem, row);
        continue;
      }
      // NEWEA shares three practice and two reserved items across four states.
      const shared = previous.stream === "collection" && row.stream === "collection"
        && previous.area !== row.area && regional.has(previous.area) && regional.has(row.area)
        && previous.pool === row.pool && previous.index === row.index
        && row.index < (row.pool === "practice" ? 3 : 2);
      const message = previous.label + " / " + row.label + " · " + row.item[0];
      expect.soft(shared, message).toBe(true);
      if (shared) expect.soft(row.item, message).toEqual(previous.item);
    }
  });
});
