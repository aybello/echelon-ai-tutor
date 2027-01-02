import { describe, expect, it } from "vitest";
import {
  nationalStudyNotes,
  provinceGuides,
  type ProvinceCode,
} from "./provinces";
import {
  paperLabel,
  provinceSelection,
  type RuleEntry,
} from "./provinceSelection";

const keys = (entries: RuleEntry[]) => entries.map(entry => entry.key);
const codes = Object.keys(provinceGuides) as ProvinceCode[];

describe("Jurisdiction and paper selection", () => {
  it("preserves every local rule and class note in the overview", () => {
    expect(codes).toHaveLength(13);
    for (const code of codes) {
      const { guide, mapped, confirm, study, paper, national } =
        provinceSelection(code);
      expect(guide).toBe(provinceGuides[code]);
      expect(paper).toBeUndefined();
      expect(national).toBeUndefined();
      const entries = [...mapped, ...confirm, ...study];
      const original = { ...guide.rules, ...guide.byClass };
      expect(keys(entries).sort()).toEqual(Object.keys(original).sort());
      for (const { key, rule } of entries)
        expect(rule).toBe(original[key as keyof typeof original]);
      expect(confirm.every(({ rule }) => rule.status === "confirm")).toBe(true);
      expect(mapped.every(({ rule }) => rule.status === "mapped")).toBe(true);
      expect(keys(mapped)).not.toContain("study");
    }
  });

  it("offers only the listed classes where national exams are confirmed", () => {
    for (const code of ["AB", "BC", "MB", "SK"] as const) {
      const { papers } = provinceSelection(code);
      expect(papers).toHaveLength(21);
      expect(papers).toContain("5th");
      expect(new Set(papers.map(paperLabel)).size).toBe(21);
    }
    for (const code of ["ON", "NS", "NL", "PE"] as const) {
      const { papers } = provinceSelection(code);
      expect(papers).toHaveLength(20);
      expect(papers).not.toContain("5th");
      expect(provinceSelection(code, "5th")).toEqual(provinceSelection(code));
    }
    expect(paperLabel("4A")).toBe("Fourth Class · 4A");
    expect(paperLabel("5th")).toBe("Fifth Class");
    expect(provinceSelection("AB", "4C")).toEqual(provinceSelection("AB"));
  });

  it("keeps Québec and unconfirmed jurisdictions local on a stale request", () => {
    for (const code of ["QC", "NB", "NT", "NU", "YT"] as const) {
      const result = provinceSelection(code, "4A");
      expect(result.papers).toEqual([]);
      expect(result).toEqual(provinceSelection(code));
    }
    const qc = provinceSelection("QC", "1A1");
    expect(qc.guide.language).toBe("fr");
    expect(qc.guide.examSystem).toBe("MMF");
    expect(keys(qc.mapped)).toContain("format");
    expect(qc.national).toBeUndefined();
  });

  it("separates Nunavut practice targets from disputed exam thresholds", () => {
    const nu = provinceSelection("NU");
    expect(nu.study).toEqual([{ key: "study", rule: nu.guide.rules.study }]);
    expect(nu.study[0].rule.status).toBe("practice");
    expect(keys(nu.confirm)).toContain("format");
    expect(keys(nu.mapped)).not.toContain("format");
  });

  it("limits local class notes without dropping local confirmation flags", () => {
    const bc = provinceSelection("BC", "3B-1");
    expect(keys(bc.confirm)).toContain("3");
    expect(keys(bc.confirm)).toContain("editions");
    expect(keys(bc.confirm)).not.toContain("format");
    expect(keys(bc.mapped)).toContain("law");
    expect(keys(bc.mapped)).not.toContain("4");
    const ab = provinceSelection("AB", "4B");
    expect(ab.mapped[0].rule).toBe(ab.guide.byClass?.[4]);
    expect(keys(ab.confirm)).toContain("rewrite");
    expect(keys(ab.mapped)).not.toContain("3");
  });

  it("shows additional study topics only for the affected papers", () => {
    for (const paper of ["3A-1", "3A-2"])
      expect(keys(provinceSelection("SK", paper).study)).toEqual(["study"]);
    expect(provinceSelection("SK", "3B-2").study).toEqual([]);
    for (const paper of ["3A-1", "3B-2", "2A1"])
      expect(keys(provinceSelection("ON", paper).study)).toEqual(["study"]);
    expect(provinceSelection("ON", "2A2").study).toEqual([]);
  });

  it("keeps written instructions, format changes and code practice distinct", () => {
    for (const paper of provinceSelection("AB").papers) {
      const { national } = provinceSelection("AB", paper);
      const notes = national!.notes;
      const common = ["papers", "syllabus", "day", "transfer"];
      const extra = paper.startsWith("4")
        ? ["code"]
        : ["1B3", "1B4"].includes(paper)
          ? ["changes"]
          : paper.startsWith("1")
            ? ["written"]
            : [];
      expect(keys(notes)).toEqual([...extra, ...common]);
      for (const { key, rule } of notes)
        expect(rule).toBe(
          nationalStudyNotes[key as keyof typeof nationalStudyNotes]
        );
    }
  });

  it("qualifies timing and choice counts without presenting practice defaults as rules", () => {
    const written = provinceSelection("ON", "1B2");
    expect(written.national?.summary).toMatch(/5 of 7.*20 marks.*210 minutes/);
    expect(keys(written.confirm)).toContain("format");
    const changed = provinceSelection("BC", "1B3");
    expect(changed.national?.summary).toMatch(
      /100 multiple-choice.*Saskatchewan.*Confirm the time/
    );
    expect(changed.national?.summary).not.toContain("Allow 180");
    const fifth = provinceSelection("MB", "5th");
    expect(fifth.national?.summary).toContain("180 minutes");
    expect(fifth.national?.summary).toContain(
      "differ on the number of choices"
    );
  });
});
