import { expect, it } from "vitest";
import { paperFormat, papersByClass, practicePlan } from "./papers";
import { syllabus } from "./topics";
import { fourthANotes } from "./fourthA";
const papers = Object.values(papersByClass).flat();
it("describes 21 national papers independently of Québec", () => {
  expect(papers).toHaveLength(21);
  expect(new Set(papers)).toEqual(new Set(Object.keys(syllabus)));
  const all = papers.map(paperFormat);
  const mc = all.filter(x => x.kind === "multiple-choice");
  expect(mc).toHaveLength(15);
  expect(mc.reduce((sum, x) => sum + x.practiceTarget, 0)).toBe(5400);
  expect(mc.reduce((sum, x) => sum + x.reservedTarget, 0)).toBe(3200);
  expect(paperFormat("1B3")).toMatchObject({
    kind: "multiple-choice",
    minutes: 180,
  });
  for (const p of all.filter(x => x.kind === "written")) {
    expect(p).toMatchObject({
      minutes: 210,
      attempt: 5,
      presented: 7,
      marksEach: 20,
      allowCompulsory: true,
    });
    expect(p.practiceTarget + p.reservedTarget).toBe(40);
    expect(p.reservedTarget).toBe(p.presented * 3);
  }
});
it.each(papers)("allocates %s across its own syllabus", paper => {
  const plan = practicePlan(paper);
  expect(new Set(plan.map(x => x.code)).size).toBe(plan.length);
  expect(plan.every(x => x.title && x.planned > 0)).toBe(true);
  expect(plan.reduce((n, x) => n + x.planned, 0)).toBe(
    paperFormat(paper).practiceTarget
  );
});
it("keeps both numbering systems in fourth class", () => {
  expect(practicePlan("4A").map(x => [x.code, x.section])).toEqual(
    fourthANotes.map(x => [x.code, x.section])
  );
  expect(practicePlan("4A")[0].planned).toBe(82);
});

import { fourthAFormulas } from "./fourthA";
import { fourthBFormulas, fourthBNotes } from "./fourthB";
it("requires teaching content in every Fourth Class section", () => {
  for (const note of [...fourthANotes, ...fourthBNotes]) {
    for (const text of [
      note.goal,
      note.title,
      note.example,
      note.mistake,
      ...note.facts,
    ]) {
      expect(text.trim().length).toBeGreaterThan(0);
    }
    expect(note.facts.length).toBeGreaterThan(0);
  }
  expect(fourthAFormulas).toHaveLength(40);
  expect(fourthBFormulas).toHaveLength(25);
  for (const f of [...fourthAFormulas, ...fourthBFormulas]) {
    expect(
      [f.title, f.formula, f.example, f.units, f.mistake].every(
        v => v.trim().length > 0
      )
    ).toBe(true);
    expect(
      [...fourthANotes, ...fourthBNotes].some(n => n.code === f.code)
    ).toBe(true);
  }
});
