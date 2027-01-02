import { paperFormat, papersByClass, type Paper } from "./papers";
import {
  nationalStudyNotes,
  provinceGuides,
  type ProvinceCode,
  type ProvinceRule,
} from "./provinces";

export type RuleEntry = { key: string; rule: ProvinceRule };
const classNames = ["", "First", "Second", "Third", "Fourth", "Fifth"];

export function paperLabel(paper: Paper) {
  const name = classNames[paperFormat(paper).level] + " Class";
  return paper === "5th" ? name : name + " · " + paper;
}

function nationalGuidance(paper: Paper) {
  const format = paperFormat(paper);
  const keys: (keyof typeof nationalStudyNotes)[] = [];
  if (format.kind === "written") keys.push("written");
  if (paper === "1B3" || paper === "1B4") keys.push("changes");
  if (format.level === 4) keys.push("code");
  keys.push("papers", "syllabus", "day", "transfer");

  const summary =
    format.kind === "written"
      ? `Written paper. Answer ${format.attempt} of ${format.presented} questions, each worth ${format.marksEach} marks. Allow ${format.minutes} minutes.`
      : [
          `${format.presented} multiple-choice questions.`,
          format.durationSource ?? `Allow ${format.minutes} minutes.`,
          format.note,
        ]
          .filter(Boolean)
          .join(" ");
  return {
    summary,
    notes: keys.map(key => ({ key, rule: nationalStudyNotes[key] })),
  };
}

export function provinceSelection(code: ProvinceCode, requested = "") {
  const guide = provinceGuides[code];
  // A local class listing alone does not establish access to national papers.
  const papers: Paper[] = [];
  if (guide.examSystem === "SOPEEC") {
    for (const level of guide.classes) papers.push(...papersByClass[level]);
  }
  const paper = papers.find(id => id === requested);
  const level = paper && paperFormat(paper).level;
  const confirm: RuleEntry[] = [];
  const study: RuleEntry[] = [];
  const mapped: RuleEntry[] = [];

  const local = Object.entries(guide.rules);
  const classes = Object.entries(guide.byClass ?? {}).filter(
    ([key]) => !level || Number(key) === level
  );
  // Lead with the selected class. Keep every local entry in the overview.
  const entries = level ? [...classes, ...local] : [...local, ...classes];
  for (const [key, rule] of entries) {
    if (paper) {
      // The four national guides with a local format note cover First Class.
      if (key === "format" && level !== 1) continue;
      if (key === "study" && code === "ON" && level !== 3 && paper !== "2A1")
        continue;
      if (key === "study" && code === "SK" && !["3A-1", "3A-2"].includes(paper))
        continue;
    }
    if (rule.status === "confirm") confirm.push({ key, rule });
    else if (key === "study" || rule.status === "practice")
      study.push({ key, rule });
    else mapped.push({ key, rule });
  }

  return {
    guide,
    papers,
    paper,
    confirm,
    study,
    mapped,
    national: paper ? nationalGuidance(paper) : undefined,
  };
}
