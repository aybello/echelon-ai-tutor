import {
  defineCourseSuite,
  validateCourseSuiteSources,
  type CourseSuiteDefinition,
  type StudyFormula,
  type StudyLesson,
} from "../../shared/courseSuite";
import {
  paperFormat,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import {
  areaFor,
  checkPaperId,
} from "../../client/src/powerEngineering/practiceTopics";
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

export type FormulaSheet = {
  paper: string;
  version: string;
  entries: readonly {
    key: string;
    title: string;
    formula: string;
    units: string;
    use: string;
    example: string;
    mistake: string;
  }[];
};

// These sheet keys cover topics that the syllabus combines or subdivides.
// Resolve them once per section, never once per matching subtopic.
const formulaAliases: Partial<Record<Paper, readonly string[]>> = {
  "3A-2": ["7d", "7e", "8d", "10a", "10b", "10c", "10d", "10e", "10f"],
  "3B-1": ["13e", "15a", "15b"],
  "3B-2": ["19a", "19b", "22b"],
  "2B2": ["16g"],
  "1A1": ["1c", "1d", "1e", "1f", "1h", "1l"],
  "1A2": ["2i", "2j"],
  "1B2": ["6g"],
};

function sectionFormulas(
  paper: Paper,
  sheet: FormulaSheet | undefined,
  groups: ReadonlyMap<string, Topic[]>
) {
  const formulas = new Map<string, StudyFormula[]>();
  if (sheet === undefined) return formulas;
  if (
    paper === "1B1" ||
    sheet?.paper !== paper ||
    typeof sheet.version !== "string" ||
    !sheet.version.trim() ||
    !Array.isArray(sheet.entries) ||
    !sheet.entries.length
  )
    throw new Error("Invalid Power Engineering formula sheet");

  const allowed = new Set<string>([
    ...syllabus[paper].map(([key]) => key),
    ...(formulaAliases[paper] ?? []),
  ]);
  const seen = new Set<string>();
  for (const entry of sheet.entries) {
    const key = required(entry?.key);
    const topic = /^(.+)-(?:0[1-9]|[1-9]\d)$/.exec(key)?.[1];
    if (!topic || !allowed.has(topic) || seen.has(key))
      throw new Error("Invalid or duplicate formula key");
    seen.add(key);
    const area = areaFor(paper, topic);
    if (!groups.has(area)) throw new Error("Missing formula section");
    const entries = formulas.get(area) ?? [];
    entries.push({
      name: required(entry.title),
      formula: required(entry.formula),
      note: [
        `Units: ${required(entry.units)}`,
        `Use: ${required(entry.use)}`,
        `Example: ${required(entry.example)}`,
        `Mistake: ${required(entry.mistake)}`,
      ].join(" "),
    });
    formulas.set(area, entries);
  }
  return formulas;
}

// Topics keep their own goals and examples inside a numbered syllabus section.
// Fourth Class already has notes by section and uses its own drawing references.
export function sectionLessons(
  paper: Paper,
  topics: readonly Topic[],
  sheet?: FormulaSheet
): StudyLesson[] {
  if (!Object.hasOwn(syllabus, paper))
    throw new Error("Unknown Power Engineering paper");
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

  const formulas = sectionFormulas(paper, sheet, groups);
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
    ...(formulas.has(area) ? { formulas: formulas.get(area)! } : {}),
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
  const cardCounts = new Map<string, number>();
  for (const card of source.cards) {
    checkPaperId(paper, card.id, "F");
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
      checkPaperId(paper, item.id, marker);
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
