import { dualStreamWaterState, getStateByCode, usCatalogueCourses } from "@shared/usExamRouting";
import { regionalDiscoverySearch, siteForHostname } from "@shared/sitePolicy";
import { resolveCourseKey, type CourseEntry } from "@shared/courseRegistry";
import { mockStudyState } from "@shared/usMockFormat";
import { readUSStudyContext } from "@shared/usStudyContext";
import { getPracticePath, type GuideJurisdiction, type GuideStream } from "./guideRegistry";
import { funnelProvince, wastewaterStudyGrade } from "@shared/funnelNavigation";
import { wastewaterEdition, wastewaterStreamForProduct } from "@shared/wastewaterPaths";
import { isNovaScotiaCourseSupported } from "@shared/novaScotiaPreparation";

// A public guide can carry the originating edition's display choice, never
// a generic grade filter, a signed question, a session or a return URL.
export function guideEditionGrade(course: string | undefined, search: string) {
  if (!course) return;
  const stream = wastewaterStreamForProduct(course);
  if (!stream) return;
  const q = new URLSearchParams(search);
  if (["course", "stream", "editionGrade"].some(key => q.getAll(key).length !== 1)
    || q.get("course") !== course || q.get("stream") !== "wastewater-" + stream
    || ["grade", "product", "usProduct", "lesson"].some(key => q.has(key))) return;
  const edition = wastewaterEdition(stream, mockStudyState(search));
  if (edition) return wastewaterStudyGrade(edition, q.get("editionGrade"));
}

/** Preserve allowlisted course/region context, never arbitrary link parameters. */
export function guideNavigation(search: string, hostname?: string) {
  const source = new URLSearchParams(search);
  const courseHints = source.getAll("course");
  const candidate = courseHints.length === 1 ? resolveCourseKey(courseHints[0]) : undefined;
  const originCourse = candidate?.isActive && candidate.track !== "construction-electrician"
    ? candidate : undefined;
  const hostOrHintUS = readUSStudyContext(search).isUS || siteForHostname(hostname)?.region === "US";
  const isUS = originCourse && originCourse.examFamily !== "western"
    ? originCourse.provinceOrRegion === "united-states"
    : hostOrHintUS;
  const context = new URLSearchParams(isUS ? regionalDiscoverySearch("/guides", search) : "");
  if (isUS) context.set("country", "US");
  if (originCourse) context.set("course", originCourse.courseKey);
  const editionGrade = guideEditionGrade(originCourse?.courseKey, search);
  if (editionGrade) context.set("editionGrade", editionGrade);
  const link = (route: string, resume = false, step?: string) => {
    const query = new URLSearchParams(context);
    if (resume || step) query.set("resume", "1");
    if (step) query.set("step", step);
    return query.size ? route + "?" + query : route;
  };
  const lab = (tab: "turbidity" | "settling" | "residual" | "oxygen" | "probes") =>
    "/lab?tab=" + tab + (context.size ? "&" + context : "");
  return {
    isUS, link, lab, originCourse, state: readUSStudyContext(context.toString()).state,
    turbidityLab: lab("turbidity"), settlingLab: lab("settling"),
  };
}

/** A combined supply bank serves two guides. Only trust the stream when
 * the course and explicit US state agree. Treatment is its default. */
export function supplyGuideContext(courseKey: string | undefined, search: string) {
  if (!courseKey || !dualStreamWaterState(courseKey)) return;
  const query = new URLSearchParams(search);
  if (query.has("province") || query.getAll("country").length !== 1 || query.getAll("state").length !== 1
    || query.getAll("stream").length > 1) return;
  const { state } = readUSStudyContext(search);
  const stream = query.get("stream") ?? "water-treatment";
  if (!state || state.code !== dualStreamWaterState(courseKey)
    || (stream !== "water-treatment" && stream !== "water-distribution")) return;
  return { course: courseKey, country: "US", state: state.code, stream } as const;
}

/** A receipt can open the combined course with no study filters. Only its
 * own U.S. quiz identifies a single state. Keep the usual treatment guide
 * default without treating it as a purchase or a saved stream preference. */
export function combinedQuizContext(
  course: CourseEntry | undefined, path: string, search: string, hostname?: string,
) {
  const explicit = supplyGuideContext(course?.courseKey, search);
  if (explicit) return explicit;
  if (!course?.isActive || path !== course.quizPath || siteForHostname(hostname)?.region !== "US") return;
  const code = dualStreamWaterState(course.courseKey);
  if (!code) return;
  const query = new URLSearchParams(search);
  if (["state", "stream", "province", "grade", "course", "product", "usProduct"].some(key => query.has(key))
    || (query.has("country") && (query.getAll("country").length !== 1 || query.get("country") !== "US"))) return;
  return supplyGuideContext(course.courseKey, "country=US&state=" + code);
}

/** Single-stream quizzes know their course from the route. A guide may only
 * restore that choice with an explicit, matching stream and state listing. */
export function practiceGuideContext(course: CourseEntry | undefined, search: string, guideStream?: GuideStream) {
  if (!course?.isActive || dualStreamWaterState(course.courseKey)) return;
  const state = getStateByCode(mockStudyState(search));
  if (!state) return;
  const query = new URLSearchParams(search);
  const stream = course.track;
  if (query.has("grade") || (guideStream && query.get("stream") !== guideStream)) return;
  for (const [key, value] of [["stream", stream], ["course", course.courseKey], ["usProduct", course.courseKey]]) {
    if (query.has(key) && (query.getAll(key).length !== 1 || query.get(key) !== value)) return;
  }
  // On the guide the picker already checks membership in this exact list.
  if (!guideStream && !usCatalogueCourses(state, stream).some(item => item.courseKey === course.courseKey)) return;
  return { course: course.courseKey, country: "US", state: state.code, stream } as const;
}

/** Canadian quiz feedback may preselect an exact picker entry. Never infer
 * Ontario or WPI from a US state or a conflicting product hint. */
export function canadianGuideSelection(course: CourseEntry | undefined, search: string, hostname?: string) {
  if (!course?.isActive || siteForHostname(hostname)?.region !== "CA"
    || (course.examFamily !== "ontario" && course.examFamily !== "western")) return;
  const query = new URLSearchParams(search);
  if (query.has("state") || query.has("grade") || query.has("usProduct")
    || query.getAll("province").length > 1 || query.getAll("country").length > 1
    || (query.has("country") && query.get("country") !== "CA")) return;
  const jurisdiction: GuideJurisdiction = course.examFamily === "western" ? "wpi" : "ontario";
  const province = funnelProvince(query.get("province"));
  if (query.has("province") && (!province || (province === "ON") !== (jurisdiction === "ontario")
    || (province === "NS" && !isNovaScotiaCourseSupported(course.courseKey)))) return;
  const track = course.track === "oit" ? (course.courseKey === "oit-ww" ? "wastewater-treatment" : "water-treatment") : course.track;
  if (track !== "water-treatment" && track !== "water-distribution"
    && track !== "wastewater-treatment" && track !== "wastewater-collection") return;
  for (const [key, value] of [["course", course.courseKey], ["product", course.productKey], ["stream", track]]) {
    if (query.has(key) && (query.getAll(key).length !== 1 || query.get(key) !== value)) return;
  }
  const level = (["oit", "1", "2", "3", "4"] as const)[course.classLevel];
  if (!level || getPracticePath(track, jurisdiction, level) !== course.quizPath) return;
  return { jurisdiction, level, stream: track, province } as const;
}
