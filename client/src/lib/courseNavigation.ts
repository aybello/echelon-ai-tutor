import { getAllCourses, resolveCourseKey, wastewaterStreamForProduct, type CourseEntry } from "@shared/courseRegistry";
import { canadianPracticeHref, courseProvinceHref, distributionPracticeHref, funnelProvince, individualCheckoutState, practiceHref, sharedWpiCheckoutState } from "@shared/funnelNavigation";
import { isSharedUSBank, readUSStudyContext, usCatalogueHref, withUSStudyContext } from "@shared/usStudyContext";
import { usCourseHref } from "@shared/usExamRouting";
import { mockStudyState, regionalMockState } from "@shared/usMockFormat";
import { isInteractiveCourseEligible } from "@shared/interactiveEligibility";
import { waterPracticeContext } from "@shared/usWaterPractice";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";

/** Only carry an explicit regional mock selection to a matching course.
 * The query is advisory and never selects the pass or grants access. */
export function regionalWpiStudySearch(course: CourseEntry | undefined, search: string) {
  if (!course?.isActive) return;
  const state = regionalMockState(course.courseKey, mockStudyState(search));
  if (state) return `country=US&state=${state}`;
}

/** A shared course can have a state catalogue listing without a custom
 * mock format. Keep that selection on the dashboard's own study links. */
export function dashboardStudyHref(
  path: string, course: CourseEntry | undefined, search: string, authority?: string,
) {
  if (!course?.isActive) return path;
  const [target] = path.split(/[?#]/, 1);
  if (target !== course.quizPath && target !== course.mockExamPath && target !== "/account") return path;

  const distribution = distributionPracticeHref(path, course.courseKey, search);
  if (distribution) return distribution;
  if (target === course.mockExamPath) {
    const canadian = canadianPracticeHref(path, course.courseKey, search);
    if (canadian) return canadian;
  }

  // A shared bank can run in either market, even on the opposite host.
  // Carry an explicit pool choice without converting province into a US state.
  if (target === course.quizPath && isSharedUSBank(course.questionBankKey)) {
    const query = new URLSearchParams(search);
    const canadian = canadianPracticeHref(path, course.courseKey, search);
    if (canadian) return canadian;
    // Review queries use the explicitly selected practice pool on either
    // host. The host restriction below still applies to account links.
    const review = new URL(path, "https://echelon.invalid").searchParams;
    const mode = review.get("mode");
    const studyAction = mode === "missed" || mode === "bookmarked" || mode === "low-confidence"
      || mode === "standard" || review.get("topic")?.trim() || !review.size;
    if (studyAction && individualCheckoutState(course.productKey, mockStudyState(search))) {
      return withUSStudyContext(path, course.courseKey, search);
    }
    if (!query.has("state") && !query.has("province") && query.getAll("country").length === 1
      && query.get("country") === "US") return withUSStudyContext(path, course.courseKey, search);
  }
  // A dedicated bank has one home state. The ABC courses can also appear
  // in several validated state guides. Neither changes account routing.
  if (target !== "/account" && course.examFamily === "us-state") {
    const bank = statePracticeBank(course.courseKey);
    const selected = mockStudyState(search);
    if (bank && selected && (bank.stateCode === selected || waterPracticeContext(search, course.courseKey))) {
      return withUSStudyContext(path, course.courseKey, search);
    }
  }
  const regional = regionalWpiStudySearch(course, search);
  if (regional) return withUSStudyContext(path, course.courseKey, regional);
  const state = sharedWpiCheckoutState(course.courseKey, mockStudyState(search), authority);
  return state ? withUSStudyContext(path, course.courseKey, `country=US&state=${state}`) : path;
}

/** Use the quiz's registry key, never a derived label or path, for the activity surface. */
export function getCourseInteractiveHref(courseKey: string | undefined, search: string): string | undefined {
  const course = resolveCourseKey(courseKey ?? "");
  if (!course || !isInteractiveCourseEligible(course.courseKey)) return undefined;
  const province = funnelProvince(new URLSearchParams(search).get("province"));
  const query = new URLSearchParams();
  if (province) query.set("province", province);
  const path = `/courses/${encodeURIComponent(course.courseKey)}/interactive${query.size ? `?${query}` : ""}`;
  return practiceHref(path, course.courseKey, search);
}

/** Game shortcuts follow the same course and regional limits as the study links beside them. */
export function courseGamesShortcut(courseKey: string | undefined, search: string, authority?: string, focused = false) {
  const bare = getCourseInteractiveHref(courseKey, "");
  const course = courseKey && resolveCourseKey(courseKey);
  if (!bare || !course || (course.examFamily !== "us-wpi" && !isSharedUSBank(course.questionBankKey))) return bare;
  const query = new URLSearchParams(search);
  const selected = [...query.getAll("billingCourse"), ...query.getAll("course")];
  if (selected.length > 1 || (selected.length === 1 && selected[0] !== course.courseKey)) return bare;
  // My courses can supply just the state. Like its Practice link, apply it
  // only to a pass with that regional mock. A receipt targets one pass.
  const accountRegion = !selected.length && !focused;
  if (accountRegion || query.has("billingCourse") || course.examFamily === "us-wpi") {
    const state = sharedWpiCheckoutState(course.courseKey, mockStudyState(search), authority);
    if (accountRegion && !regionalMockState(course.courseKey, state)) return bare;
    return state ? withUSStudyContext(bare, course.courseKey, "country=US&state=" + state) : bare;
  }
  const canadian = canadianPracticeHref(bare, course.courseKey, search);
  if (canadian) return canadian;
  const validState = individualCheckoutState(course.productKey, mockStudyState(search));
  const countryOnly = !query.has("state") && !query.has("province")
    && query.getAll("country").length === 1 && query.get("country") === "US";
  return validState || countryOnly ? withUSStudyContext(bare, course.courseKey, search) : bare;
}

/** Separate generated bank drills from the published interactive catalogue. */
function courseGamesPath(course: CourseEntry): string | undefined {
  if (!course.isActive) return undefined;
  if (wastewaterStreamForProduct(course.courseKey)) return course.quizPath + "?tab=games";
  if (course.courseKey === "limited-surface-water") return "/limited-surface-water-games";
  if (statePracticeBank(course.courseKey)) return `/us/games/${course.courseKey}`;
  return getCourseInteractiveHref(course.courseKey, "");
}

export type CourseWorkspaceTab = {
  label: string;
  href: string;
  kind: "practice" | "mock" | "flashcards" | "games" | "notes" | "formulas" | "tutor" | "progress";
};

const MOBILE_PRIMARY_TOOL_KINDS: CourseWorkspaceTab["kind"][] = ["practice", "mock", "flashcards"];

function cleanPath(path: string): string {
  return path.split("?")[0].split("#")[0].replace(/\/$/, "") || "/";
}

/** Query context may disambiguate a formula sheet, never override another study page. */
export function getCourseForPath(path: string, search = path.split("?")[1]?.split("#")[0] ?? ""): CourseEntry | undefined {
  const current = cleanPath(path);
  const gameKey = /^\/us\/games\/([a-z0-9-]+)$/.exec(current)?.[1]
    ?? /^\/courses\/([a-z0-9-]+)\/interactive$/.exec(current)?.[1]
    ?? (current === "/limited-surface-water-games" ? "limited-surface-water" : undefined);
  if (gameKey) {
    const course = resolveCourseKey(gameKey);
    return course && courseGamesPath(course) === current ? course : undefined;
  }
  const candidates = getAllCourses().filter((course) =>
    course.isActive && [
      course.quizPath,
      course.mockExamPath,
      course.flashcardPath,
      course.formulaPath,
    ].filter(Boolean).some((candidate) => cleanPath(candidate!) === current),
  );
  const courseKeys = new URLSearchParams(search).getAll("course");
  const context = courseKeys.length === 1 ? resolveCourseKey(courseKeys[0]) : undefined;
  if (context?.isActive && context.formulaPath && cleanPath(context.formulaPath) === current) {
    return context;
  }
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function isSharedFormulaPath(path: string): boolean {
  return getAllCourses().filter((course) =>
    course.isActive && course.formulaPath && cleanPath(course.formulaPath) === cleanPath(path),
  ).length > 1;
}

/** Shared sheets' own practice/mock buttons must not send distribution/collection to treatment. */
export function getFormulaStudyLinks(path: string, search: string) {
  const course = getCourseForPath(path, search);
  const context = readUSStudyContext(search);
  const fallback = context.isUS || cleanPath(path).startsWith("/formulas-us-")
    ? usCatalogueHref(context.state?.code) : "/wpi";
  const province = new URLSearchParams(search).get("province");
  const returnHref = (tool: "practice" | "mock") => {
    if (!course) return fallback;
    const target = tool === "practice" ? course.quizPath : course.mockExamPath;
    // State banks have their own catalogue, outside the provincial pass list.
    // A stale state must never send the learner to another course.
    if (course.examFamily === "us-state" || course.examFamily === "us-wpi") {
      if (context.isUS) return usCourseHref(course, tool, context.state?.code) ?? usCourseHref(course, tool) ?? fallback;
      if (!province) return target;
    }
    return courseProvinceHref(target, course.courseKey, province, search);
  };
  return {
    course,
    practiceHref: returnHref("practice"),
    mockHref: returnHref("mock"),
    practiceLabel: course ? "Practice Quiz →" : "Choose a course →",
    mockLabel: course ? "Mock Exam →" : "Choose a course for mock exams →",
  };
}

export function getCourseWorkspaceTabs(course: CourseEntry): CourseWorkspaceTab[] {
  const tabs: CourseWorkspaceTab[] = [
    { label: "Practice", href: course.quizPath, kind: "practice" },
    { label: "Mock Exam", href: course.mockExamPath, kind: "mock" },
  ];

  if (course.flashcardPath) {
    tabs.push({ label: "Flashcards", href: course.flashcardPath, kind: "flashcards" });
  }

  const gamesHref = courseGamesPath(course);
  if (gamesHref) tabs.push({ label: "Games", href: gamesHref, kind: "games" });

  if (wastewaterStreamForProduct(course.courseKey)) {
    tabs.push({ label: "Notes", href: course.quizPath + "?tab=notes", kind: "notes" });
    return tabs;
  }
  tabs.push({ label: "Notes", href: `${course.quizPath}?panel=notes`, kind: "notes" });

  if (course.formulaPath) {
    const url = new URL(course.formulaPath, "https://echelon.invalid");
    url.searchParams.set("course", course.courseKey);
    tabs.push({ label: "Formulas", href: `${url.pathname}${url.search}${url.hash}`, kind: "formulas" });
  }

  tabs.push(
    { label: "AI Tutor", href: `${course.quizPath}?panel=tutor`, kind: "tutor" },
    { label: "Progress", href: `/dashboard?course=${encodeURIComponent(course.courseKey)}`, kind: "progress" },
  );

  return tabs;
}

/** Keep the highest-frequency study actions visible on narrow screens. */
export function getMobileWorkspaceTabs<T extends Pick<CourseWorkspaceTab, "kind">>(tabs: readonly T[]) {
  return {
    primaryTabs: tabs.filter((tab) => MOBILE_PRIMARY_TOOL_KINDS.includes(tab.kind)),
    secondaryTabs: tabs.filter((tab) => !MOBILE_PRIMARY_TOOL_KINDS.includes(tab.kind)),
  };
}

export function getActiveWorkspaceTab(path: string, course: CourseEntry, search?: string): CourseWorkspaceTab["kind"] | null {
  const current = cleanPath(path);
  // A full link carries its own query. Routers may instead supply a bare path
  // and the current search separately, including during server rendering.
  const inline = path.split("#")[0].split("?")[1];
  const params = new URLSearchParams(inline ?? search ?? globalThis.window?.location?.search);
  if (wastewaterStreamForProduct(course.courseKey) && current === cleanPath(course.quizPath)) {
    const tabs = params.getAll("tab");
    const tab = tabs.length === 1 ? tabs[0] : undefined;
    return tab === "mock" || tab === "games" || tab === "notes" || tab === "flashcards" ? tab : "practice";
  }
  if (current === cleanPath(course.quizPath) && params.get("panel") === "notes") return "notes";
  if (current === cleanPath(course.quizPath) && params.get("panel") === "tutor") return "tutor";
  if (current === cleanPath(course.quizPath)) return "practice";
  if (current === cleanPath(course.mockExamPath)) return "mock";
  if (course.flashcardPath && current === cleanPath(course.flashcardPath)) return "flashcards";
  if (course.formulaPath && current === cleanPath(course.formulaPath)) return "formulas";
  if (current === courseGamesPath(course)) return "games";
  if (current === "/dashboard") return "progress";
  return null;
}
