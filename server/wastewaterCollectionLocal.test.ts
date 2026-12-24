import { describe, expect, it } from "vitest";
import { wastewaterPaths } from "../shared/wastewaterPaths";
import { curricula } from "./wastewaterCourses/banks";

const chapters = curricula.collection.local;
const editions = wastewaterPaths.filter(path => path.stream === "collection");
const regional = ["CT", "ME", "MA", "RI"];

function gradeTotals(code: string) {
  const { columns, rows } = chapters[code]!.lesson.table!;
  return columns.slice(1).map((_, index) =>
    rows.reduce((sum, row) => sum + Number(row[index + 1]!.replace("%", "")), 0));
}

describe("US collection chapters", () => {
  it("makes each local study decision and reference table available outside the collapsed lesson", () => {
    expect(Object.keys(chapters).sort()).toEqual(editions.map(p => p.code).sort());
    for (const { code } of editions) {
      const { lesson } = chapters[code]!;
      expect(lesson.summary?.trim(), code).toBeTruthy();
      expect(lesson.topics?.length, code).toBeGreaterThanOrEqual(2);
      expect(lesson.formulas?.[0]?.formula.trim(), code).toBeTruthy();
      const table = lesson.table!;
      expect(table.rows.length, code).toBeGreaterThanOrEqual(2);
      for (const row of table.rows) {
        expect(row, code).toHaveLength(table.columns.length);
        expect(row.every(cell => cell.trim().length > 0), code).toBe(true);
      }
    }
  });

  it("keeps voluntary, unconfirmed and forthcoming programs distinct in the visible scope", () => {
    for (const code of [...regional, "AR", "FL", "IN", "KS", "NE", "NY", "WA"]) {
      expect(chapters[code]!.lesson.summary, code).toMatch(/voluntary/i);
    }
    for (const code of ["DE", "HI", "MT", "VA"]) {
      expect(chapters[code]!.lesson.summary, code).toMatch(/unconfirmed/i);
    }
    expect(chapters.NE!.lesson.summary).toMatch(/NWEA.*Title 197/);
    expect(chapters.NE!.sources.some(source => new URL(source.url).hostname === "nebwea.org")).toBe(true);
    const michigan = chapters.MI!.lesson.summary;
    expect(michigan).toMatch(/EGLE estimates.*2028/);
    expect(michigan).toMatch(/MWEA.*voluntary/);
  });

  it("grounds graded decisions in current public sources when association details are uncertain", () => {
    for (const [code, agency, answer] of [
      ["AR", "adeq.state.ar.us", "Responsible charge involving decisions that affect plant operation"],
      ["FL", "floridadep.gov", "The State Watch Office"],
      ["IN", "www.in.gov", "IWEA is a potential source of wastewater training"],
      ["NJ", "www.law.cornell.edu", "NJDEP’s collection course requirements"],
    ] as const) {
      const chapter = chapters[code]!;
      expect(chapter.sources.map(source => new URL(source.url).hostname), code).toContain(agency);
      const items = [...chapter.practice, ...chapter.mock];
      expect(items.map(item => item[1]), code).toContain(answer);
      if (code !== "NJ") {
        expect(items.map(([stem, key]) => stem + " " + key).join(" "), code)
          .not.toMatch(/(?:AWEA|FW&PCOA|IWEA).{0,35}(?:class|level|grade) (?:[A-D]|[1-4]|I{1,3}|IV)\b/i);
      }
    }
    expect(chapters.NJ!.mock.find(([stem]) => stem.includes("C-2"))?.[5]).toContain("advanced collection");
  });

  it("ties the New York scored counts to four published outlines without treating unscored items as a topic", () => {
    const { lesson, sources } = chapters.NY!;
    expect(gradeTotals("NY")).toEqual([100, 100, 100, 100]);
    const outlines = sources.filter(s => new URL(s.url).hostname === "www.gowpi.org");
    expect(new Set(outlines.map(s => s.url)).size).toBe(4);
    expect(lesson.table!.columns.slice(1)).toEqual(["Grade 1", "Grade 2", "Grade 3", "Grade 4"]);
    expect(lesson.topics!.flatMap(t => t.points).join(" ")).toContain("10 unscored");
  });

  it("preserves NEWEA’s published 99% Grade III column and explains the discrepancy", () => {
    for (const code of regional) {
      expect(gradeTotals(code)).toEqual([100, 100, 99, 100]);
      expect(chapters[code]!.lesson.mistakes!.join(" ")).toContain("99%");
    }
  });
});
