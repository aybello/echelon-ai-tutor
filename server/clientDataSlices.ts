import type { Plugin } from "vite";
import { CEU_COURSES } from "../shared/ceuCourses";
import { equipmentRoutes } from "../shared/equipmentRegistry";
import { US_EXAM_RESEARCH } from "../shared/usExamResearch";
import type { USStateResearch } from "../shared/usExamRouting";
import { US_LEARNER_NOTE_PROGRAMS } from "../shared/usLearnerNotes";

/**
 * Every page needs a few fields from some very large records: which exam a state
 * uses, which addresses exist, how many courses there are. Importing the records
 * themselves put about 800 KB of citations, lesson outlines and equipment text in
 * the first download of every visit, Canadian homepage included.
 *
 * Each slice below is computed from the full record at build time and replaces it
 * for one named importer only. The record stays the single source of truth, the
 * server keeps importing it whole, and a page that shows the detail imports the
 * original and pays for it there.
 */
export function routingResearch(): USStateResearch[] {
  return US_EXAM_RESEARCH.map(state => ({
    code: state.code,
    name: state.name,
    dedicatedCourseNeeds: [],
    limits: [],
    streams: state.streams.map(program => ({
      ...program,
      systemReview: undefined, // Audit evidence belongs to the full record.
      note: program.formatReviewedAt || US_LEARNER_NOTE_PROGRAMS.has(`${state.code}:${program.stream}`) ? program.note : "",
      // Routing asks only whether a program is cited at all.
      sources: program.sources.length ? [{ url: "", title: "", evidence: "" }] : [],
    })),
  }));
}

export const HOMEPAGE_CEU_KEYS = ["ceu-basic-hydraulics", "ceu-chlorination-principles", "ceu-supervisor-essentials"];

const json = (value: unknown) => JSON.stringify(value);
export const CLIENT_DATA_SLICES: readonly { importer: string; module: string; code: () => string }[] = [
  { importer: "/shared/usExamRouting.ts", module: "usExamResearch", code: () => `export const US_EXAM_RESEARCH = ${json(routingResearch())};` },
  { importer: "/shared/appRoutes.ts", module: "ceuCourses", code: () => `export const CEU_COURSES = ${json(CEU_COURSES.map(({ key }) => ({ key })))};` },
  { importer: "/shared/appRoutes.ts", module: "equipmentRegistry", code: () => `const routes = ${json(equipmentRoutes())};\nexport const equipmentRoutes = () => [...routes];` },
  { importer: "/client/src/pages/Landing.tsx", module: "ceuCourses", code: () => `export const CEU_COURSES = ${json(CEU_COURSES.map(course => HOMEPAGE_CEU_KEYS.includes(course.key) ? { key: course.key, shortTitle: course.shortTitle } : { key: course.key }))};` },
];

const PREFIX = "\0echelon-data-slice:";
export function clientDataSlices(): Plugin {
  return {
    name: "echelon-client-data-slices",
    enforce: "pre",
    resolveId(source, importer) {
      const from = importer?.split("?", 1)[0].replaceAll("\\", "/");
      // Vite resolves the @shared alias before this hook, so compare file names.
      const wanted = source.replaceAll("\\", "/").split("/").pop()?.replace(/\.ts$/, "");
      const index = CLIENT_DATA_SLICES.findIndex(slice => slice.module === wanted && !!from?.endsWith(slice.importer));
      return index < 0 ? null : `${PREFIX}${index}`;
    },
    load(id) {
      return id.startsWith(PREFIX) ? CLIENT_DATA_SLICES[Number(id.slice(PREFIX.length))].code() : null;
    },
  };
}
