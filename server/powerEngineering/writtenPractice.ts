import {
  paperFormat,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { nonblank, practiceScope, type PracticeGrant } from "./practiceScope";

type Part = { kind: string; marks: number; task: string };
type Prompt = {
  id: string;
  title: string;
  scenario: string;
  parts: readonly Part[];
};
type WrittenPracticeSource = {
  paper: Paper;
  version: string;
  practice: readonly Prompt[];
  slots: readonly {
    slotId: string;
    position: number;
    paper: string;
    pool: string;
    form: string | null;
    mapRow: string;
    marks: number;
    compulsory: boolean;
  }[];
  previewIds: readonly string[];
};

function project(
  { id, title, scenario, parts }: Prompt,
  topic: string,
  total: number
) {
  if (
    !nonblank(title) ||
    !nonblank(scenario) ||
    !Array.isArray(parts) ||
    !parts.length
  )
    throw new Error("Incomplete written practice");
  const visible = Array.from(parts, ({ kind, marks, task }: Part) => {
    if (
      !["calculation", "explanation", "sketch"].includes(kind) ||
      !nonblank(task) ||
      !Number.isInteger(marks) ||
      marks <= 0
    )
      throw new Error("Invalid written part");
    return { kind, marks, task };
  });
  if (visible.reduce((sum, part) => sum + part.marks, 0) !== total)
    throw new Error("Inconsistent written marks");
  return { id, topic, title, scenario, parts: visible };
}

// Offline individual practice only. Timed offers, work, submissions and
// marking guides use a separate attempt lifecycle.
export function writtenPracticeCatalog(source: WrittenPracticeSource) {
  const { paper, version, practice, slots, previewIds } = source;
  if (
    typeof paper !== "string" ||
    !Object.hasOwn(syllabus, paper) ||
    !nonblank(version)
  )
    throw new Error("Invalid written practice source");
  const format = paperFormat(paper);
  if (
    format.kind !== "written" ||
    !Array.isArray(slots) ||
    !Array.isArray(practice) ||
    slots.length !== format.practiceTarget ||
    practice.length !== format.practiceTarget
  )
    throw new Error("Incomplete written practice paper");
  const topics = new Set<string>(syllabus[paper].map(([key]) => key));
  const rows = new Map<string, Prompt>();
  for (const item of practice) rows.set(item.id, item);
  const ordered = [...slots].sort((a, b) => a.position - b.position);
  const all = ordered.map((slot, index) => {
    if (
      slot.paper !== paper ||
      slot.pool !== "practice" ||
      slot.position !== index + 1 ||
      slot.slotId !== paper + "-P" + String(index + 1).padStart(2, "0") ||
      slot.form !== null ||
      slot.compulsory !== false ||
      slot.marks !== format.marksEach ||
      !topics.has(slot.mapRow)
    )
      throw new Error("Inconsistent written practice slot");
    const prompt = rows.get("PE-W-" + slot.slotId);
    if (!prompt) throw new Error("Missing written practice prompt");
    return project(prompt, slot.mapRow, format.marksEach);
  });
  if (new Set(all.map(item => item.topic)).size !== topics.size)
    throw new Error("Incomplete written topics");
  const access = practiceScope(paper, version, all, previewIds);
  return {
    list(grant: PracticeGrant) {
      return access
        .rows(grant)
        .map(item => ({
          ...item,
          parts: item.parts.map(part => ({ ...part })),
        }));
    },
  };
}
