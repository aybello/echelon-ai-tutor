import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { selectOhioMock } from "./ohioMockPool";

function load(key: string) {
  const rows: {
    questionNum: number;
    module: string;
    question: string;
    options: string[];
    correctIndex: number;
    difficulty: string;
    explanation: string;
    steps?: string;
    isCalc: "yes" | "no";
  }[] = JSON.parse(
    readFileSync(`content/us-banks/${key}/questions/bank-250.json`, "utf8")
  );
  return rows.map(row => ({
    ...row,
    id: row.questionNum,
    isCalc: row.isCalc === "yes",
    steps: row.steps
      ? (JSON.parse(row.steps) as { l: string; c: string }[])
      : undefined,
  }));
}

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const supply = "oh-water-treatment";
const reclamation = "oh-wastewater-treatment";
const distribution = "oh-water-distribution";
const collection = "oh-wastewater-collection";

describe("Ohio EPA direct program practice", () => {
  for (const [key, module, expected] of [
    [supply, "Disinfection and CT", [15, 15, 18]],
    [reclamation, "Nutrient removal", [5, 8, 12]],
    [distribution, "Pumps and pressure", [12, 18]],
    [collection, "Lift stations and pumps", [12, 19]],
  ] as const) {
    const pool = load(key);
    const grades = ["OH-I", "OH-II", "OH-III"].slice(0, expected.length);
    it(`draws full, rotating and distinct numbered class mixes for ${key}`, () => {
      const mixes = new Set<string>();
      for (const [i, grade] of grades.entries()) {
        const forms = new Set<string>();
        const random = seeded(912);
        let mix: string | undefined;
        for (let n = 0; n < 12; n++) {
          const form = selectOhioMock(key, grade, pool, random);
          expect(form).toHaveLength(110);
          expect(new Set(form.map(row => row.id)).size).toBe(110);
          expect(new Set(form.map(row => row.question)).size).toBe(110);
          if (key === distribution)
            expect(form.some(row => row.id === 172)).toBe(false);
          expect(
            form.some(row =>
              /certification rules|administration/i.test(row.module)
            )
          ).toBe(false);
          expect(form.filter(row => row.module === module)).toHaveLength(
            expected[i]
          );
          expect(form.every(row => pool.includes(row))).toBe(true);
          const topics = form.map(row => row.module);
          const runs = topics.filter((m, j) => m !== topics[j - 1]);
          expect(runs.length).toBeGreaterThan(new Set(topics).size);
          const sorted = topics.sort().join("/");
          mix ??= sorted;
          expect(sorted).toBe(mix);
          mixes.add(sorted);
          forms.add(
            form
              .map(row => row.id)
              .sort()
              .join(",")
          );
        }
        expect(forms.size).toBe(12);
      }
      expect(mixes.size).toBe(grades.length);
    });

    it(`requires coverage of every selected module and unique identities for ${key}`, () => {
      const random = vi.fn(() => 0.5);
      const others = pool.filter(row => row.module !== module);
      expect(others.length).toBeGreaterThan(110);
      expect(() => selectOhioMock(key, "OH-I", others, random)).toThrow(
        /temporarily unavailable/
      );
      expect(() =>
        selectOhioMock(key, "OH-I", [...pool, pool[0]], random)
      ).toThrow(/temporarily unavailable/);
      const copies = pool.map(row =>
        row.module === module ? { ...row, question: "Duplicate stem" } : row
      );
      expect(() => selectOhioMock(key, "OH-I", copies, random)).toThrow(
        /temporarily unavailable/
      );
      expect(random).not.toHaveBeenCalled();
    });

    it(`admits visible additional material only into numbered class topics for ${key}`, () => {
      // A synthetic extension exercises the future 500-row shape without
      // installing a candidate release or substituting draft question IDs.
      const extra = pool.map(row => ({
        ...row,
        id: row.id + 250,
        question: "New example " + row.question,
      }));
      const form = selectOhioMock(
        key,
        "OH-II",
        [...pool, ...extra],
        seeded(321)
      );
      expect(form).toHaveLength(110);
      expect(form.some(item => item.id > 250)).toBe(true);
      expect(form.some(item => item.id <= 250)).toBe(true);
      expect(form.filter(item => item.module === module)).toHaveLength(
        expected[1]
      );
    });
  }

  for (const [key, module, slots, available] of [
    [supply, "Source water and water quality", 7, 70],
    [reclamation, "Lagoons and ponds", 8, 83],
  ] as const) {
    const pool = load(key);
    it(`uses only the pinned small-system cohort for ${key}`, () => {
      const random = seeded(18);
      const seen = new Set<number>();
      const extra = pool.map(row => ({
        ...row,
        id: row.id + 250,
        question: "New example " + row.question,
      }));
      for (let n = 0; n < 40; n++) {
        const form = selectOhioMock(key, "OH-A", [...pool, ...extra], random);
        expect(form).toHaveLength(50);
        expect(new Set(form.map(row => row.id)).size).toBe(50);
        expect(form.every(item => pool.includes(item))).toBe(true);
        expect(
          form.some(row =>
            /certification rules|Nutrient removal|Coagulation|Filtration/.test(
              row.module
            )
          )
        ).toBe(false);
        expect(form.filter(row => row.module === module)).toHaveLength(slots);
        form.forEach(row => seen.add(row.id));
      }
      expect(seen.size).toBe(available);
    });

    it(`blocks changed questions, keys, malformed answers and missing topics for ${key} A`, () => {
      const random = vi.fn(() => 0.25);
      const minimum = selectOhioMock(key, "OH-A", pool, seeded(1));
      const [first, ...others] = minimum;
      for (const change of [
        { question: "Different question" },
        { module: "Other topic" },
        { correctIndex: (first.correctIndex + 1) % 4 },
        { options: [...first.options].reverse() },
        { isCalc: !first.isCalc },
        { steps: [{ l: "Missing content", c: 7 }] },
      ]) {
        const changed = [{ ...first, ...change }, ...others];
        expect(() => selectOhioMock(key, "OH-A", changed, random)).toThrow(
          /temporarily unavailable/
        );
      }
      expect(() =>
        selectOhioMock(
          key,
          "OH-A",
          pool.filter(row => row.module !== module),
          random
        )
      ).toThrow(/temporarily unavailable/);
      expect(random).not.toHaveBeenCalled();
    });
  }

  it("rejects unsupported program, branch and grade combinations", () => {
    for (const [key, grade] of [
      [supply, "OH-IV"],
      [reclamation, "OH-IV"],
      [distribution, "OH-A"],
      [collection, "OH-A"],
      [distribution, "OH-III"],
      [collection, "OH-III"],
      [supply, "I"],
      ["wpi-class1-wastewater", "OH-I"],
      ["__proto__", "OH-I"],
      [supply, "constructor"],
    ]) {
      expect(() => selectOhioMock(key, grade, [])).toThrow(/Unsupported Ohio/);
    }
  });
});
