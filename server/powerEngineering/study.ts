import {
  defineCourseSuite,
  validateCourseSuiteSources,
  type CourseSuiteDefinition,
  type StudyLesson,
} from "../../shared/courseSuite";
import {
  paperFormat,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import { syllabus } from "../../client/src/powerEngineering/topics";

import {
  fourthANotes,
  fourthAFormulas,
} from "../../client/src/powerEngineering/fourthA";
import {
  fourthBNotes,
  fourthBFormulas,
} from "../../client/src/powerEngineering/fourthB";

export function fourthClassLessons(paper: "4A" | "4B"): StudyLesson[] {
  if (paper !== "4A" && paper !== "4B")
    throw new Error("Unknown Fourth Class paper");
  const notes = paper === "4A" ? fourthANotes : fourthBNotes;
  const formulas = paper === "4A" ? fourthAFormulas : fourthBFormulas;
  return notes.map(t => {
    const entries = formulas
      .filter(f => f.code === t.code)
      .map(f => ({
        name: f.title,
        formula: f.formula,
        note: [f.units, f.example, f.mistake].join(" "),
      }));
    return {
      area: t.code,
      title: t.title,
      objectives: [t.goal],
      lesson: t.facts,
      workedExample: t.example,
      mistakes: [t.mistake],
      takeaway: t.facts[0],
      ...(entries.length ? { formulas: entries } : {}),
    };
  });
}

type Source = Parameters<typeof validateCourseSuiteSources>[1];
type Topic = {
  key: string;
  section: string;
  subject: string;
  title: string;
  goal: string;
  principle: string;
  analysis: string;
  example: string;
  mistake: string;
};

function required(text: string) {
  if (typeof text !== "string" || !text.trim())
    throw new Error("Incomplete Power Engineering note");
  return text;
}

function areaFor(paper: Paper, key: string) {
  if (paperFormat(paper).level === 4 || paper === "5th") return key;
  const section = key.match(/^\d+/)?.[0];
  if (!section) throw new Error("Missing syllabus section");
  return section;
}

// Topics keep their own goals and examples inside a numbered syllabus section.
// Fourth Class already has notes by section and uses its own drawing references.
export function sectionLessons(
  paper: Paper,
  topics: readonly Topic[]
): StudyLesson[] {
  if (paperFormat(paper).level === 4)
    throw new Error("Use the Fourth Class section notes");
  const index = new Map(topics.map(t => [t.key, t]));
  if (topics.length !== syllabus[paper].length || index.size !== topics.length)
    throw new Error("Invalid topic count");

  const groups = new Map<string, Topic[]>();
  for (const [key] of syllabus[paper]) {
    const topic = index.get(key);
    if (!topic) throw new Error("Missing syllabus topic");
    const area = required(topic.section);
    const expected = areaFor(paper, key);
    if (area !== expected) throw new Error("Topic in wrong section");
    const group = groups.get(area) ?? [];
    if (group.length && group[0].subject !== topic.subject)
      throw new Error("Inconsistent section title");
    group.push(topic);
    groups.set(area, group);
  }

  return Array.from(groups, ([area, group]) => ({
    area,
    title: required(group[0].subject),
    summary: group[0].goal,
    objectives: group.map(t => required(t.goal)),
    lesson: group.map(t => required(t.analysis)),
    topics: group.map((t, i) => ({
      heading: required(t.title),
      points:
        i === 0
          ? [required(t.principle)]
          : [required(t.principle), required(t.example)],
    })),
    workedExample: required(group[0].example),
    mistakes: group.map(t => required(t.mistake)),
    takeaway: group[0].principle,
  }));
}

// Offline shape check only. The caller must independently verify package hashes,
// grades and scope. Never return a source object or bind a course here.
export function checkStudySources(
  paper: Paper,
  declaration: CourseSuiteDefinition,
  source: Source
) {
  const format = paperFormat(paper);
  if (format.kind !== "multiple-choice")
    throw new Error("Use the written assessment format");
  const def = defineCourseSuite(declaration);
  if (
    def.subject !== "power-engineering" ||
    def.family !== "signed-split" ||
    def.locale !== "en" ||
    def.practiceCount !== format.practiceTarget ||
    def.exam.pool !== "reserved" ||
    def.exam.poolSize !== format.reservedTarget ||
    def.exam.questions !== format.presented ||
    def.exam.durationMinutes !== format.minutes ||
    def.exam.passPercent !== format.passPercent
  )
    throw new Error("Incompatible Power Engineering profile");
  const topics = new Map<string, string>();
  for (const [key] of syllabus[paper]) topics.set(key, areaFor(paper, key));
  const areas = [...new Set(topics.values())];
  if (
    areas.length !== def.sections.length ||
    areas.some((k, i) => !k || k !== def.sections[i])
  )
    throw new Error("Unexpected Power Engineering sections");
  const checkId = (id: string, marker: string) => {
    const prefix = "PE-" + paper + "-" + marker + "-";
    const suffix = id.slice(prefix.length);
    if (!id.startsWith(prefix) || !/^\d{4}$/.test(suffix) || suffix === "0000")
      throw new Error("Unexpected paper or pool");
  };
  const cardCounts = new Map<string, number>();
  for (const card of source.cards) {
    checkId(card.id, "F");
    cardCounts.set(card.area, (cardCounts.get(card.area) ?? 0) + 1);
  }
  if (def.sections.some(area => (cardCounts.get(area) ?? 0) < 6))
    throw new Error("Each section requires six study cards");
  for (const [pool, marker] of [
    ["practice", "P"],
    ["mock", "M"],
  ] as const) {
    const represented = new Set<string>();
    for (const item of source[pool]) {
      checkId(item.id, marker);
      if (
        Object.keys(item).some(
          k => !["id", "area", "stem", "options", "topic"].includes(k)
        )
      )
        throw new Error("Unexpected prompt field");
      if (
        !item.topic ||
        !topics.has(item.topic) ||
        topics.get(item.topic) !== item.area
      )
        throw new Error("Missing or misfiled syllabus topic");
      represented.add(item.topic);
    }
    if (represented.size !== topics.size)
      throw new Error("Unrepresented " + pool + " topic");
  }
  validateCourseSuiteSources(def, source);
}
