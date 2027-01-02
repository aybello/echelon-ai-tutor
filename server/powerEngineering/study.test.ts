import { describe, expect, it } from "vitest";
import {
  courseSuiteRegistry,
  type CourseSuiteDefinition,
} from "../../shared/courseSuite";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { checkStudySources, fourthClassLessons, sectionLessons } from "./study";

const sample: CourseSuiteDefinition = {
  key: "power-study-test",
  route: "/power-study-test",
  version: "test",
  displayName: "Test",
  locale: "en",
  family: "signed-split",
  subject: "power-engineering",
  access: { authority: "test", label: "Fixture" },
  sources: {
    practice: "test-p",
    mock: "test-m",
    lessons: "test-l",
    cards: "test-f",
  },
  tutorIntroduction: "Test",
  practiceCount: 300,
  sections: ["8"],
  exam: {
    questions: 100,
    poolSize: 200,
    durationMinutes: 180,
    passPercent: 65,
    pool: "reserved",
  },
};

const topics = syllabus["1B4"].map(([key], i) => ({
  key,
  section: "8",
  subject: "Example",
  title: "Topic " + i,
  goal: "Goal " + i,
  principle: "Principle " + i,
  analysis: "Explanation " + i,
  example: "Example " + i,
  mistake: "Mistake " + i,
}));

function fixture() {
  const items = (marker: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: "PE-1B4-" + marker + "-" + (9000 + i),
      area: "8",
      topic: String(topics[i % topics.length].key),
      stem: "Placeholder " + i,
      options: ["w", "x", "y", "z"],
    }));
  return {
    practice: items("P", 300),
    mock: items("M", 200),
    cards: Array.from({ length: 6 }, (_, i) => ({
      id: "PE-1B4-F-" + (9000 + i),
      area: "8",
      front: "Label " + i,
      back: "Value " + i,
    })),
    lessons: sectionLessons("1B4", topics),
  };
}

describe("offline Power Engineering study source checks", () => {
  it("checks sources without registering or exposing them", () => {
    expect(checkStudySources("1B4", sample, fixture())).toBeUndefined();
    expect(() => courseSuiteRegistry.byKey(sample.key)).toThrow(/unregistered/);
    expect(
      courseSuiteRegistry.definitions.some(d => d.subject === sample.subject)
    ).toBe(false);
  });
  it("rejects invalid Fourth Class labels instead of returning a different paper", () => {
    expect(() => fourthClassLessons("4C" as "4B")).toThrow(/Fourth Class/);
  });
  it("preserves the Fourth Class reference fields and uses names for titles", () => {
    let count = 0;
    for (const paper of ["4A", "4B"] as const) {
      const lessons = fourthClassLessons(paper);
      expect(lessons.map(t => t.area)).toEqual(
        syllabus[paper].map(([id]) => id)
      );
      for (const lesson of lessons) {
        expect(lesson.title).not.toBe(lesson.area);
        expect(lesson.lesson.length).toBeGreaterThan(0);
        expect(lesson.mistakes).toHaveLength(1);
        for (const entry of lesson.formulas ?? []) {
          expect(entry.note?.trim()).toBeTruthy();
          count++;
        }
      }
    }
    expect(count).toBe(65);
  });
  it("groups by section and retains every study objective and worked example in syllabus order", () => {
    const lessons = sectionLessons("1B4", [...topics].reverse());
    expect(lessons).toHaveLength(1);
    const [lesson] = lessons;
    expect(lesson.objectives).toEqual(topics.map(t => t.goal));
    expect(lesson.lesson).toEqual(topics.map(t => t.analysis));
    expect(lesson.mistakes).toEqual(topics.map(t => t.mistake));
    expect(lesson.workedExample).toBe(topics[0].example);
    for (const [i, t] of topics.entries()) {
      expect(lesson.topics?.[i].points).toEqual(
        i ? [t.principle, t.example] : [t.principle]
      );
    }
  });
  it("rejects missing, repeated, misfiled and blank topics", () => {
    const rest = topics.slice(1);
    for (const first of [
      topics[1],
      { ...topics[0], key: "bad" },
      { ...topics[0], section: "9" },
      { ...topics[0], example: " " },
      { ...topics[0], subject: "Other" },
    ])
      expect(() => sectionLessons("1B4", [first, ...rest])).toThrow();
    expect(() => sectionLessons("1B4", rest)).toThrow();
    expect(() => sectionLessons("4A", topics)).toThrow(/Fourth Class/);
  });
  it("keeps written, regional and nonstandard profiles separate", () => {
    const source = fixture();
    expect(() => checkStudySources("1A1", sample, source)).toThrow(/written/);
    for (const changes of [
      { subject: "water-operations" },
      { locale: "fr" },
      { family: "standard" },
      { sections: ["7"] },
      { exam: { ...sample.exam, passPercent: 70 } },
      { exam: { ...sample.exam, pool: "shared" } },
      { exam: { ...sample.exam, durationMinutes: 210 } },
    ] satisfies Partial<CourseSuiteDefinition>[])
      expect(() =>
        checkStudySources("1B4", { ...sample, ...changes }, source)
      ).toThrow();
  });
  it("retains subtopics even when the entire paper has one section", () => {
    const source = fixture();
    const check = () => checkStudySources("1B4", sample, source);
    const original = source.mock[0].topic;
    source.mock[0].topic = "8";
    expect(check).toThrow(/topic/);
    source.mock[0].topic = original;
    source.practice[0].area = "9";
    expect(check).toThrow(/topic/);
    source.practice[0].area = "8";
    for (const item of source.practice)
      if (item.topic === topics[1].key) item.topic = topics[0].key;
    expect(check).toThrow(/Unrepresented practice topic/);
    source.practice = fixture().practice;
    for (const item of source.mock)
      if (item.topic === topics[1].key) item.topic = topics[0].key;
    expect(check).toThrow(/Unrepresented mock topic/);
  });
  it("rejects crossed pools, foreign cards, surplus prompt fields and incomplete sources", () => {
    const source = fixture();
    const check = () => checkStudySources("1B4", sample, source);
    const first = source.mock[0];
    source.mock[0] = source.practice[0];
    expect(check).toThrow(/paper or pool/);
    source.mock[0] = { ...first, id: "PE-1B3-M-9000" };
    expect(check).toThrow(/paper or pool/);
    source.mock[0] = Object.assign({ ...first }, { extra: "fixture" });
    expect(check).toThrow(/prompt field/);
    source.mock[0] = first;
    source.cards[5].id = "PE-1B3-F-9005";
    expect(check).toThrow(/paper or pool/);
    const missing = source.cards.pop()!;
    expect(check).toThrow(/six/);
    source.cards.push({ ...missing, id: "PE-1B4-F-9005" });
    source.practice.pop();
    expect(check).toThrow(/300/);
  });
});
