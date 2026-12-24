import { getCourseByKey } from "@shared/courseRegistry";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { usCourseHref } from "@shared/usExamRouting";
import { usMockFormat } from "@shared/usMockFormat";
import { municipalMock } from "@shared/municipalMock";
import type { CoursePaths, StudyPath } from "./types";
import { waterPracticeContext, waterPracticeForCourse } from "@shared/usWaterPractice";

// Bind each plan to a single independent bank. Other passes can
// have the same subject and level but have different chapters and permissions.
const courses = new Set([
  ...["co", "ia", "mo", "ms", "vt", "nd"].flatMap(code => [
    code + "-water-treatment", code + "-water-distribution",
    code + "-wastewater-treatment", code + "-wastewater-collection",
  ]),
  "ar-wastewater-treatment", "ks-wastewater-treatment", "ks-water-supply",
  "mn-wastewater-treatment", "mn-wastewater-collection", "mn-water-supply",
  "newea-collection-grade-1", "ri-wastewater-treatment",
  "abc-water-treatment", "abc-water-distribution", "abc-wastewater-treatment", "abc-wastewater-collection",
  "de-water-treatment", "de-water-distribution", "de-wastewater-treatment",
  "ne-water-treatment", "ne-water-operator-grade-iv", "ne-wastewater-treatment",
  "wv-water-treatment", "wv-water-distribution", "wv-wastewater-treatment",
  "nm-water-treatment", "nm-water-distribution-ds1", "nm-wastewater-treatment", "nm-cs1-wastewater-collection",
  "ok-water-treatment", "ok-water-distribution", "ok-wastewater-treatment", "ok-wastewater-collection",
  "ut-water-treatment", "ut-water-distribution-d1", "ut-wastewater-treatment", "ut-wastewater-collection",
  "pa-class-e-water-distribution", "pa-wastewater-collection-e4", "pa-wastewater-treatment-part1-general", "pa-water-treatment",
  "ky-water-treatment-groundwater", "ky-water-treatment-surface", "ky-water-distribution", "ky-wastewater-treatment", "ky-wastewater-collection",
  "la-water-treatment", "la-water-distribution", "la-wastewater-treatment", "la-wastewater-collection",
  "in-water-treatment", "in-water-distribution", "in-wastewater-treatment",
  "mi-water-treatment", "mi-water-distribution", "mi-wastewater-treatment",
  "wi-water-treatment", "wi-water-distribution", "wi-wastewater-general", "wi-wastewater-ss-basic",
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
    case "CO":
    case "IA":
    case "MO":
      if (key.endsWith("-water-distribution")) data = (await import("./distributionCentral")).default;
      else if (key.endsWith("-wastewater-collection")) data = (await import("./collectionCentral")).default;
      else if (key.endsWith("-wastewater-treatment")) data = (await import("./wastewaterCentral")).default;
      else data = (await import("./waterCentral")).default;
      break;
    case "MS":
    case "VT":
    case "ND":
      if (key.endsWith("-water-distribution")) data = (await import("./distributionMsVtNd")).default;
      else if (key.endsWith("-wastewater-collection")) data = (await import("./collectionMsVtNd")).default;
      else if (key.endsWith("-wastewater-treatment")) data = (await import("./wastewaterMsVtNd")).default;
      else data = (await import("./waterMsVtNd")).default;
      break;
    case "AR":
    case "KS":
    case "MN":
    case "NH":
    case "RI":
    case "US":
      if (bank.track === "wastewater-collection") data = (await import("./collectionRemaining")).default;
      else if (bank.track === "water-treatment") data = (await import("./waterRemaining")).default;
      else if (bank.stateCode === "US") data = (await import("./abcOperations")).default;
      else data = (await import("./wastewaterRemaining")).default;
      break;
    case "DE":
    case "NE":
    case "WV":
      if (bank.track === "wastewater-treatment") data = (await import("./wastewaterDeNeWv")).default;
      else if (bank.track === "water-treatment") data = (await import("./waterDeNeWv")).default;
      else if (bank.stateCode === "DE") data = (await import("./distributionDe")).default;
      else data = (await import("./distributionNeWv")).default;
      break;
    case "NM":
    case "OK":
    case "UT":
      if (bank.track === "wastewater-collection") data = (await import("./collectionNmOkUt")).default;
      else if (bank.track === "wastewater-treatment") data = (await import("./wastewaterNmOkUt")).default;
      else if (bank.track === "water-treatment") data = (await import("./waterNmOkUt")).default;
      else if (bank.stateCode === "NM") data = (await import("./distributionNm")).default;
      else if (bank.stateCode === "OK") data = (await import("./distributionOk")).default;
      else data = (await import("./distributionUt")).default;
      break;
    case "PA":
    case "KY":
    case "LA":
      if (bank.track === "water-distribution") data = bank.stateCode === "PA"
        ? (await import("./distributionPa")).default
        : (await import("./distributionKyLa")).default;
      else if (bank.track === "wastewater-collection") data = (await import("./collectionPaKyLa")).default;
      else if (bank.track === "wastewater-treatment") data = (await import("./wastewaterPaKyLa")).default;
      else data = (await import("./waterPaKyLa")).default;
      break;
    case "IN": data = (await import("./in")).default; break;
    case "MI": data = (await import("./mi")).default; break;
    case "WI": data = (await import("./wi")).default; break;
    case "OH": data = (await import("./oh")).default; break;
    case "IL": data = (await import("./il")).default; break;
    case "NC": data = (await import("./nc")).default; break;
    default: return [];
  }
  return data[key] ?? [];
}

// The national banks work without a state. Only the water routes in the
// catalogue can carry a local study context through a shared chapter.
function matchesState(key: string, query: URLSearchParams) {
  const bank = studyBank(key);
  const states = query.getAll("state");
  if (!bank) return false;
  if (bank.stateCode === "US") {
    return states.length === 0 || (states.length === 1 && !!waterPracticeForCourse(states[0], key));
  }
  return states.length === 1 && states[0] === bank.stateCode;
}

export function studyBase(key: string, tool: "mock" | "practice" = "practice", state?: string) {
  const bank = studyBank(key);
  const course = getCourseByKey(key);
  if (!bank || !course) return null;
  const context = bank.stateCode === "US" ? waterPracticeForCourse(state, key)?.state : bank.stateCode;
  return usCourseHref(course, tool, context);
}

export function pathHref(key: string, id = "choose", step = 1, state?: string) {
  const base = studyBase(key, "practice", state);
  if (!base) return;
  const query = new URLSearchParams({ studyPath: id });
  if (step > 1) query.set("step", String(step));
  return base + "&" + query;
}

// The URL is a bookmark for a public lesson. Always resolve its path and
// step inside the current course. It cannot supply a module or grant access.
export function readPath(key: string, search: string, paths: StudyPath[]) {
  const query = new URLSearchParams(search);
  const exact = (name: string, expected: string) => query.getAll(name).length === 1 && query.get(name) === expected;
  if (!exact("country", "US") || !matchesState(key, query) ||
    query.getAll("studyPath").length !== 1 || query.getAll("step").length > 1 ||
    ["province","grade","module","topic","usProduct","stream","fromStudyPath","revision","mode"].some(name => query.has(name))) return;
  const path = paths.find(item => item.id === query.get("studyPath"));
  const step = query.get("step") ?? "1";
  if (!path || !/^[1-9]\d*$/.test(step) || Number(step) > path.steps.length) return;
  return { path, index: Number(step) - 1 };
}

export function pathPractice(key: string, path: StudyPath, index: number, state?: string) {
  const base = studyBase(key, "practice", state);
  const step = path.steps[index];
  if (!base || !step) return;
  return base + "&" + new URLSearchParams({ module: step.module, fromStudyPath: path.id, step: String(index+1) });
}

function readBookmark(key: string, query: URLSearchParams) {
  const id = query.get("fromStudyPath");
  const step = query.get("step");
  if (!id || !/^[a-z0-9-]{1,48}$/.test(id) || query.getAll("fromStudyPath").length !== 1 ||
    !step || !/^[1-9]\d?$/.test(step) || query.getAll("step").length !== 1 || query.has("province") ||
    query.getAll("country").length !== 1 || query.get("country") !== "US" ||
    !matchesState(key, query)) return;
  return { id, step: Number(step) };
}

export function returnToPath(key: string, search: string) {
  const mark = readBookmark(key, new URLSearchParams(search));
  return pathHref(key, mark?.id, mark?.step, waterPracticeContext(search, key)?.state);
}

// Dedicated Wisconsin courses already resolve to one subject. Other states
// must map a study selection to a real choice on the same mock route.
const wisconsinPaths = new Map([
  ["wi-water-treatment", "subclass-s"], ["wi-water-distribution", "subclass-d"],
  ["wi-wastewater-general", "basic-general"], ["wi-wastewater-ss-basic", "ss-basic"],
]);
const ohioSubjects = new Map([
  ["oh-water-treatment", "supply"], ["oh-water-distribution", "distribution"],
  ["oh-wastewater-treatment", "reclamation"], ["oh-wastewater-collection", "collection"],
]);

export function pathMock(key: string, path: Pick<StudyPath, "id">) {
  const base = studyBase(key, "mock");
  if (!base) return;
  if ((key === "ok-water-distribution" || key === "ok-wastewater-collection") && path.id === "technician") {
    const format = usMockFormat(key);
    if (format) return { href: base, written: false, count: format.count,
      detail: "Combined distribution and collection practice. Aim for 35 of 50 correct (70 of 100 points)." };
    return;
  }
  if (wisconsinPaths.get(key) === path.id) {
    const format = usMockFormat(key);
    if (format) return { href: base, written: false, count: format.count,
      detail: "Aim for " + Math.ceil(format.count * format.passThreshold) + " of " + format.count +
        " correct (" + Math.round(format.passThreshold * 100) + "%). The three-hour practice timer covers one subject. A DNR paper session may include multiple exams." };
    return;
  }
  const subject = ohioSubjects.get(key);
  const choice = municipalMock(key)?.choices.find(c => {
    if (key === "ut-water-treatment") return path.id === c.grade.slice(3).toLowerCase();
    if (key === "vt-wastewater-collection") return path.id === "grade-" + c.grade.slice(3).toLowerCase();
    if (key === "il-wastewater-treatment") return path.id === "class-" + c.grade.slice(3);
    if (subject) return path.id === subject + "-" + c.grade.slice(3).toLowerCase();
    if (key === "in-wastewater-treatment" && c.grade.startsWith("IN-"))
      return c.grade.slice(3).toLowerCase() === path.id;
    return c.grade.toLowerCase() === path.id;
  });
  if (choice) return { href: base + "&grade=" + choice.grade, written: !!choice.written,
    count: choice.written ? undefined : choice.count, detail: choice.description };
}

// A chapter started from a plan should lead to the corresponding mock. A
// standalone quiz, conflicting URL or unknown selection keeps the normal link.
export function practiceMockHref(key: string, search: string) {
  const query = new URLSearchParams(search);
  if (!query.has("fromStudyPath") || query.has("grade") || query.has("mode") ||
      query.getAll("module").length !== 1 || !query.get("module")) return;
  const mark = readBookmark(key, query);
  if (mark) return pathMock(key, mark)?.href;
}
