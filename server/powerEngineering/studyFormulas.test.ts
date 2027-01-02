import { describe, expect, it } from "vitest";
import type { Paper } from "../../client/src/powerEngineering/papers";
import { areaFor } from "../../client/src/powerEngineering/practiceTopics";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { sectionLessons, type FormulaSheet } from "./study";

function topics(paper: Paper) {
  return syllabus[paper].map(([key]) => ({
    key,
    section: areaFor(paper, key),
    subject: "Sample section",
    title: "Sample topic",
    goal: "Sample goal",
    principle: "Sample principle",
    analysis: "Sample analysis",
    example: "Sample example",
    mistake: "Sample mistake",
  }));
}

function sheet(paper: Paper, ...keys: string[]): FormulaSheet {
  return {
    paper,
    version: "fixture",
    entries: keys.map(key => ({
      key,
      title: "Title " + key,
      formula: "Expression",
      units: "Unit text",
      use: "Use text",
      example: "Example text",
      mistake: "Mistake text",
    })),
  };
}

describe("offline Power Engineering formula sheets", () => {
  it("keeps sheet order within each lesson and projects only study fields", () => {
    const paper = "3A-2";
    const notes = topics(paper).reverse();
    const source = sheet(paper, "10f-03", "7d-7e-01", "10a-02", "10f-01");
    const lessons = sectionLessons(paper, notes, source);
    const original = sectionLessons(paper, notes);
    expect(lessons.map(({ formulas, ...lesson }) => lesson)).toEqual(original);
    expect(lessons.filter(l => l.formulas).map(l => l.area)).toEqual([
      "7",
      "10",
    ]);
    expect(lessons.find(l => l.area === "7")?.formulas).toEqual([
      {
        name: "Title 7d-7e-01",
        formula: "Expression",
        note: "Units: Unit text Use: Use text Example: Example text Mistake: Mistake text",
      },
    ]);
    expect(
      lessons.find(l => l.area === "10")?.formulas?.map(f => f.name)
    ).toEqual(["Title 10f-03", "Title 10a-02", "Title 10f-01"]);
    expect(lessons.find(l => l.area === "8")).not.toHaveProperty("formulas");
  });

  it("projects exact and grouped keys once even for split syllabus topics", () => {
    for (const [paper, area, keys] of [
      ["5th", "A", ["A"]],
      ["3A-1", "4", ["4b(i)-(v)"]],
      ["3A-2", "7", ["7d", "7e"]],
      ["3A-2", "8", ["8d"]],
      ["3A-2", "10", ["10a", "10b", "10c", "10d", "10e", "10f"]],
      ["3B-1", "13", ["13e"]],
      ["3B-1", "15", ["15a", "15b"]],
      ["3B-2", "19", ["19a", "19b"]],
      ["3B-2", "22", ["22b"]],
      ["2B2", "16", ["16g", "16g-iii"]],
      ["1A1", "1", ["1c", "1d", "1e", "1f", "1h", "1l"]],
      ["1A2", "2", ["2i", "2j", "2i and 2j"]],
      ["1A3", "3", ["3b-1"]],
      ["1B2", "6", ["6g"]],
      ["1B4", "8", ["8a"]],
    ] as const) {
      const source = sheet(paper, ...keys.map(key => key + "-01"));
      const lessons = sectionLessons(paper, topics(paper), source);
      expect(
        lessons.flatMap(l => l.formulas?.map(f => [l.area, f.name]) ?? [])
      ).toEqual(source.entries.map(entry => [area, entry.title]));
    }
  });

  it("rejects missing or mismatched metadata and empty supplied sheets", () => {
    const paper = "3A-2";
    const valid = sheet(paper, "7d-01");
    for (const source of [
      { ...valid, paper: "3B-1" },
      { ...valid, paper: " " },
      { ...valid, version: " " },
      { ...valid, version: undefined },
      { ...valid, entries: null },
      sheet(paper),
      null,
    ])
      expect(() =>
        sectionLessons(paper, topics(paper), source as FormulaSheet)
      ).toThrow(/formula sheet/);
    expect(() => sectionLessons("unknown" as Paper, [], valid)).toThrow(
      /paper/
    );
  });

  it("rejects blank fields, duplicate keys, unknown topics and invalid suffixes", () => {
    const paper = "3A-2";
    const valid = sheet(paper, "7d-01");
    const entry = valid.entries[0];
    const project = (source: FormulaSheet) =>
      sectionLessons(paper, topics(paper), source);
    for (const field of Object.keys(entry))
      expect(() =>
        project({ ...valid, entries: [{ ...entry, [field]: " " }] })
      ).toThrow();
    for (const key of [
      "7d-01",
      "7-02",
      "7z-02",
      "8c-02",
      "13e-02",
      "7d-00",
      "7d-1",
      "7d-001",
      "7d-02-extra",
      "7d-02 ",
      "7D-02",
    ])
      expect(() => project(sheet(paper, "7d-01", key))).toThrow(/formula key/);
  });

  it("keeps Fourth Class separate and 1B1 available without a sheet", () => {
    expect(() =>
      sectionLessons("4B", topics("4B"), sheet("4B", "B1-01"))
    ).toThrow(/Fourth Class/);
    expect(() =>
      sectionLessons("1B1", topics("1B1"), sheet("1B1", "5a-01"))
    ).toThrow(/formula sheet/);
    expect(sectionLessons("1B1", topics("1B1"))[0]).not.toHaveProperty(
      "formulas"
    );
  });
});
