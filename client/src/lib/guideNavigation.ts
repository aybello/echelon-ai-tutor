import { combinedUSWaterPracticeScope } from "@shared/usExamRouting";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { regionalDiscoverySearch, siteForHostname } from "@shared/sitePolicy";
import { resolveCourseKey } from "@shared/courseRegistry";
import { readUSStudyContext } from "@shared/usStudyContext";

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
  if (!courseKey || !combinedUSWaterPracticeScope(courseKey)) return;
  const query = new URLSearchParams(search);
  if (query.has("province") || query.getAll("country").length !== 1 || query.getAll("state").length !== 1
    || query.getAll("stream").length > 1) return;
  const { state } = readUSStudyContext(search);
  const stream = query.get("stream") ?? "water-treatment";
  if (!state || state.code !== statePracticeBank(courseKey)?.stateCode
    || (stream !== "water-treatment" && stream !== "water-distribution")) return;
  return { course: courseKey, country: "US", state: state.code, stream } as const;
}
