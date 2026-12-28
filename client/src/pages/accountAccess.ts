import { regionalWpiStudySearch } from "@/lib/courseNavigation";
import { getCourseByKey } from "@shared/courseRegistry";
import { hostnameFromAuthority, siteForHostname } from "@shared/sitePolicy";
import { getStateByCode, sharedUSCourses, usCourseHref } from "@shared/usExamRouting";
import { billingStudySuffix, receiptState, safeCurrentDestination, sharedWpiCheckoutState } from "@shared/funnelNavigation";
import { wastewaterStreamForProduct, wastewaterStudyHref } from "@shared/wastewaterPaths";
import { waterPracticeForCourse, waterPracticeHref } from "@shared/usWaterPractice";
import { mockStudyState } from "@shared/usMockFormat";
import { withUSStudyContext } from "@shared/usStudyContext";

export { billingStudySuffix };

/** Keep sign-in destinations inside this application, including after URL decoding. */
export function sanitizeAccountNext(raw: string): string {
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\:\u0000-\u0020\u007f]/.test(raw)) return "";
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded.startsWith("//") || /[\\:\u0000-\u001f\u007f]/.test(decoded)) return "";
  } catch {
    return "";
  }
  return raw;
}

export function otpSuccessDestination(next: string, isManager: boolean): string {
  return sanitizeAccountNext(next) || (isManager ? "/team" : "/account");
}

export function billingStudyReturn(search: string, authority?: string) {
  const courses = new URLSearchParams(search).getAll("billingCourse");
  return courses.length === 1 ? billingStudySuffix(courses[0], mockStudyState(search), authority) : "";
}

/** Restore US study links only for WPI courses listed on the US site. */
export function sharedWpiStudyLinks(courseKey: string, authority?: string, search = "") {
  if (siteForHostname(hostnameFromAuthority(authority))?.region !== "US") return;
  const course = sharedUSCourses().find(item => item.courseKey === courseKey);
  if (!course) return;
  // A receipt for one pass must not retarget the other passes in the account.
  const courses = new URLSearchParams(search).getAll("billingCourse");
  const state = courses.length === 1 && courses[0] === courseKey
    ? sharedWpiCheckoutState(courseKey, mockStudyState(search), authority) : undefined;
  const regional = courses.length ? undefined : regionalWpiStudySearch(course, search);
  const context = state ? "country=US&state=" + state : regional ?? (course.examFamily === "western" ? "country=US" : undefined);
  if (!context) return;
  const studyPath = (path: string) => withUSStudyContext(path, courseKey, context);
  return {
    quizPath: studyPath(course.quizPath),
    mockPath: studyPath(course.mockExamPath),
    flashcardPath: course.flashcardPath ? studyPath(course.flashcardPath) : undefined,
    // Distribution and collection share sheets with treatment courses.
    formulaPath: course.formulaPath ? studyPath(`${course.formulaPath}?course=${encodeURIComponent(courseKey)}`) : undefined,
  };
}

/** Called only for a pass already present in the signed learner's account. */
export function editionStudyLinks(
  courseKey: string, authority: string | undefined, search: string, source: "receipt" | "return" = "receipt",
) {
  const query = new URLSearchParams(search);
  const stream = wastewaterStreamForProduct(courseKey);
  let code: string | undefined;
  let gradeSuffix = "";
  if (source === "receipt") {
    const requested = query.getAll("billingCourse");
    if (requested.length !== 1 || requested[0] !== courseKey) return;
    code = mockStudyState(search);
  } else {
    // My account must include employer-funded passes. Reuse the same validated
    // edition and grade as sign-in, without switching into personal billing.
    const next = query.get("next");
    if (!stream || !next || query.size !== 1 || !next.startsWith(wastewaterStudyHref(stream) + "?")
        || safeCurrentDestination(next) !== next) return;
    const selected = new URLSearchParams(next.slice(next.indexOf("?") + 1));
    code = selected.get("state") ?? undefined;
    const grade = selected.get("grade");
    if (grade) gradeSuffix = "&grade=" + grade;
  }
  const course = getCourseByKey(courseKey);
  if (!course?.isActive || course.examFamily !== "us-state" || course.productKey !== courseKey) return;
  const state = getStateByCode(receiptState(courseKey, code, authority));
  if (!state) return;
  const quizPath = usCourseHref(course, "practice", state.code);
  const mockPath = usCourseHref(course, "mock", state.code);
  if (!quizPath || !mockPath) return;
  const flashcardPath = usCourseHref(course, "flashcards", state.code);
  const guide = waterPracticeForCourse(state.code, courseKey);
  return {
    quizPath: quizPath + gradeSuffix, mockPath: mockPath + gradeSuffix, gradeSuffix,
    guide: guide && { href: waterPracticeHref(guide), state: state.name },
    flashcardPath: flashcardPath ? flashcardPath + gradeSuffix : undefined,
    formulaPath: usCourseHref(course, "formula", state.code) ?? undefined,
    edition: stream ? wastewaterStudyHref(stream, state.code) : undefined,
  };
}

/** Only listed regional study paths and active shared WPI grades follow the learner through setup. */
export function waterStudySearch(courseKey: string, authority?: string, state?: string) {
  if (siteForHostname(hostnameFromAuthority(authority))?.region !== "US") return "";
  const code = waterPracticeForCourse(state, courseKey)?.state ?? sharedWpiCheckoutState(courseKey, state, authority);
  return code ? `?country=US&state=${code}` : "";
}

/** Presentation only: call with the server-verified purchase key, never to grant access. */
export function purchasedCourseNavigation(productKey: string, authority?: string, checkoutState?: string) {
  const course = getCourseByKey(productKey);
  if (!course || course.productKey !== productKey) return null;
  const study = sharedWpiStudyLinks(productKey, authority);
  // State from the verified session is advisory. Recheck the state/course
  // pairing so a stale mapping can never send a learner to a different pass.
  const state = siteForHostname(hostnameFromAuthority(authority))?.region === "US"
    ? getStateByCode(checkoutState)?.code : undefined;
  const practice = state && usCourseHref(course, "practice", state);
  const mock = state && usCourseHref(course, "mock", state);
  return {
    courseKey: course.courseKey,
    activationPath: `/activate/${encodeURIComponent(course.courseKey)}${waterStudySearch(course.courseKey, authority, state)}`,
    links: [
      { label: `${course.displayName} — Practice Quiz`, path: practice ?? study?.quizPath ?? course.quizPath },
      { label: `${course.displayName} — Mock Exam`, path: mock ?? study?.mockPath ?? course.mockExamPath },
    ],
  };
}
