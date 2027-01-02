import type { SuitePrompt } from "../../shared/courseSuite";
import {
  paperFormat,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import {
  areaFor,
  practiceTopics,
} from "../../client/src/powerEngineering/practiceTopics";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { practiceScope, nonblank, type PracticeGrant } from "./practiceScope";
import { practiceBookmarks, type BookmarkMapping } from "./bookmarks";
import { assessmentFigure } from "./assessmentFigure";

type PracticeSource = {
  paper: Paper;
  version: string;
  practice: readonly {
    id: string;
    pool: string;
    syllabusLabel: string;
    stem: string;
    options: readonly string[];
    diagram: string | null;
  }[];
  previewIds: readonly string[];
  drawings: readonly { id: string; diagram: string }[];
  assets: readonly {
    record: Parameters<typeof assessmentFigure>[3];
    image: Uint8Array;
  }[];
};

type Drawing =
  | { kind: "boiler" }
  | ({ kind: "figure" } & ReturnType<typeof assessmentFigure>);

// The source rows and the independently pinned drawing index must agree in
// both directions. Do not silently turn an incomplete exercise into a text item.
function bindDrawings({ paper, practice, drawings, assets }: PracticeSource) {
  if (!Array.isArray(drawings) || !Array.isArray(assets))
    throw new Error("Invalid drawing sources");
  const expected = new Map<string, string>();
  for (const { id, diagram } of drawings) {
    if (!nonblank(diagram) || expected.has(id))
      throw new Error("Invalid drawing index");
    expected.set(id, diagram);
  }
  const figures = new Map<string, Drawing>();
  if (paper === "2A2" || paper === "2B1") {
    const seen = new Set<string>();
    for (const { record, image } of assets) {
      if (seen.has(record.id) || !record.questionIds.length)
        throw new Error("Invalid practice figure");
      seen.add(record.id);
      for (const id of record.questionIds) {
        if (figures.has(id) || expected.get(id) !== record.id)
          throw new Error("Unexpected practice figure");
        const data = assessmentFigure(
          paper,
          "practice",
          { id, diagram: record.id },
          record,
          image
        );
        figures.set(id, { kind: "figure", ...data });
      }
    }
  } else if (assets.length) throw new Error("Unexpected drawing assets");
  for (const { id, diagram } of practice) {
    if (diagram === null && !expected.has(id)) continue;
    if (!nonblank(diagram) || expected.get(id) !== diagram)
      throw new Error("Missing or inconsistent drawing");
    if (paper === "4A" && diagram === "natural-circulation")
      figures.set(id, { kind: "boiler" });
    if (!figures.has(id)) throw new Error("Missing practice figure");
    expected.delete(id);
  }
  if (expected.size) throw new Error("Orphaned drawing reference");
  return figures;
}

// Offline server adapter. Bind once per verified package and its fixed, private
// preview list. The host supplies fresh server authorization for every call.
// No learner records, grading keys, routes or client-selected membership here.
export function practiceCatalog(source: PracticeSource) {
  const { paper, version, practice, previewIds } = source;
  if (
    typeof paper !== "string" ||
    !Object.hasOwn(syllabus, paper) ||
    !nonblank(version)
  )
    throw new Error("Invalid practice source");
  const format = paperFormat(paper);
  if (
    format.kind !== "multiple-choice" ||
    !Array.isArray(practice) ||
    practice.length !== format.practiceTarget
  )
    throw new Error("Incomplete multiple-choice paper");
  const all: (SuitePrompt & { topic: string })[] = practice.map(
    ({ id, pool, syllabusLabel: topic, stem, options }) => {
      if (
        pool !== "practice" ||
        !nonblank(id) ||
        !nonblank(topic) ||
        !nonblank(stem) ||
        !Array.isArray(options) ||
        options.length !== format.practiceChoices ||
        ![...options].every(nonblank)
      )
        throw new Error("Invalid practice row");
      return {
        id,
        area: areaFor(paper, topic),
        topic,
        stem,
        options: [...options],
      };
    }
  );
  if (practiceTopics(paper, all).options.length !== syllabus[paper].length)
    throw new Error("Incomplete practice topics");
  const access = practiceScope(paper, version, all, previewIds);
  const figures = bindDrawings(source);

  return {
    bookmarks(mapping: BookmarkMapping) {
      return practiceBookmarks(access, mapping);
    },
    list(grant: PracticeGrant) {
      const rows = access.rows(grant);
      const drawings = rows.flatMap(({ id }) => {
        const ref = figures.get(id);
        return ref ? [{ id, kind: ref.kind }] : [];
      });
      return {
        practice: rows.map(q => ({ ...q, options: [...q.options] })),
        drawings,
      };
    },
    drawing(grant: PracticeGrant, id: string): Drawing {
      access.requireItem(grant, id);
      const figure = figures.get(id);
      if (!figure) throw new Error("Unavailable practice drawing");
      return figure.kind === "boiler"
        ? { kind: "boiler" }
        : { ...figure, image: figure.image.slice() };
    },
    // Feed this selection to the existing grader in the same authorized operation.
    forGrading(grant: PracticeGrant, id: string, choice: number) {
      access.requireItem(grant, id);
      if (
        !Number.isInteger(choice) ||
        choice < 0 ||
        choice >= format.practiceChoices
      )
        throw new Error("Invalid practice choice");
      return { id, choice };
    },
  };
}
