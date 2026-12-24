import { getCourseByKey } from "@shared/courseRegistry";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { usCourseHref } from "@shared/usExamRouting";
import { municipalMock } from "@shared/municipalMock";
import type { CoursePaths, StudyPath } from "./types";

// Route only the individual state banks in this release. Shared passes can
// have the same subject and level but have different chapters and permissions.
const courses = new Set([
  "oh-water-treatment", "oh-water-distribution", "oh-wastewater-treatment", "oh-wastewater-collection",
  "il-water-supply", "il-wastewater-treatment", "il-wastewater-collection",
  "nc-water-treatment", "nc-water-distribution", "nc-wastewater-treatment", "nc-wastewater-collection",
]);

export function studyBank(key: string, state?: string) {
  if (!courses.has(key)) return;
  const bank = statePracticeBank(key);
  if (bank && (!state || bank.stateCode === state) && getCourseByKey(key)?.isActive) return bank;
}

export async function loadStudyPaths(key: string): Promise<StudyPath[]> {
  const bank = studyBank(key);
  if (!bank) return [];
  let data: CoursePaths;
  switch (bank.stateCode) {
    case "OH": data = (await import("./oh")).default; break;
    case "IL": data = (await import("./il")).default; break;
    case "NC": data = (await import("./nc")).default; break;
    default: return [];
  }
  return data[key] ?? [];
}

export function studyBase(key: string, tool: "mock" | "practice" = "practice") {
  const bank = studyBank(key);
  const course = getCourseByKey(key);
  return bank && bank.stateCode !== "US" && course ? usCourseHref(course, tool, bank.stateCode) : null;
}

export function pathHref(key: string, id = "choose", step = 1) {
  const base = studyBase(key);
  if (!base) return;
  const query = new URLSearchParams({ studyPath: id });
  if (step > 1) query.set("step", String(step));
  return base + "&" + query;
}

// The URL is a bookmark for a public lesson. Always resolve its path and
// step inside the current course. It cannot supply a module or grant access.
export function readPath(key: string, search: string, paths: StudyPath[]) {
  const query = new URLSearchParams(search);
  const bank = studyBank(key);
  const exact = (name: string, expected: string) => query.getAll(name).length === 1 && query.get(name) === expected;
  if (!bank || !exact("country", "US") || !exact("state", bank.stateCode) ||
    query.getAll("studyPath").length !== 1 || query.getAll("step").length > 1 ||
    ["province","grade","module","topic","usProduct","stream","fromStudyPath","revision","mode"].some(name => query.has(name))) return;
  const path = paths.find(item => item.id === query.get("studyPath"));
  const step = query.get("step") ?? "1";
  if (!path || !/^[1-9]\d*$/.test(step) || Number(step) > path.steps.length) return;
  return { path, index: Number(step) - 1 };
}

export function pathPractice(key: string, path: StudyPath, index: number) {
  const base = studyBase(key);
  const step = path.steps[index];
  if (!base || !step) return;
  return base + "&" + new URLSearchParams({ module: step.module, fromStudyPath: path.id, step: String(index+1) });
}

export function returnToPath(key: string, search: string) {
  const query = new URLSearchParams(search);
  const id = query.get("fromStudyPath");
  const step = query.get("step");
  if (!id || !/^[a-z0-9-]{1,48}$/.test(id) || query.getAll("fromStudyPath").length !== 1 ||
    !step || !/^[1-9]\d?$/.test(step) || query.getAll("step").length !== 1 || query.has("province") ||
    query.getAll("country").length !== 1 || query.get("country") !== "US" ||
    query.getAll("state").length !== 1 || query.get("state") !== studyBank(key)?.stateCode) return pathHref(key);
  return pathHref(key, id, Number(step));
}

// Only offer a specific exam when the course actually has that grade.
// Ohio IV management cases and the Illinois paths stay study-only.
export function pathMock(key: string, path: StudyPath) {
  const base = studyBase(key, "mock");
  if (!base) return;
  const grade = key.startsWith("oh-") ? "oh-" + path.id.split("-").at(-1) : path.id;
  const choice = municipalMock(key)?.choices.find(c => !c.written && c.grade.toLowerCase() === grade);
  if (choice && !choice.written) return { href: base + "&grade=" + choice.grade, count: choice.count };
}
