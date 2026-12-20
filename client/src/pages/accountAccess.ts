import { getCourseByKey, type CourseEntry } from "@shared/courseRegistry";
import { hostnameFromAuthority, siteForHostname } from "@shared/sitePolicy";
import { getStateByCode, sharedUSCourses, usCourseHref } from "@shared/usExamRouting";
import { readUSStudyContext, withUSStudyContext } from "@shared/usStudyContext";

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

/** Only carry an explicit regional wastewater selection to a matching course.
 * The query is advisory and never selects the pass or grants access. */
export function regionalWpiStudySearch(course: CourseEntry | undefined, search: string) {
  if (course?.examFamily !== "western" || !course.track.startsWith("wastewater-")) return;
  const params = new URLSearchParams(search);
  if (params.getAll("country").length !== 1 || params.getAll("state").length !== 1 || params.has("province")) return;
  const state = readUSStudyContext(search).state?.code;
  if ((state === "OR" || state === "NV") && usCourseHref(course, "mock", state)) return `country=US&state=${state}`;
}

/** Restore US study links only for WPI courses listed on the US site. */
export function sharedWpiStudyLinks(courseKey: string, authority?: string, search = "") {
  if (siteForHostname(hostnameFromAuthority(authority))?.region !== "US") return;
  const course = sharedUSCourses().find(item => item.examFamily === "western" && item.courseKey === courseKey);
  if (!course) return;
  const context = regionalWpiStudySearch(course, search) ?? "country=US";
  const studyPath = (path: string) => withUSStudyContext(path, courseKey, context);
  return {
    quizPath: studyPath(course.quizPath),
    mockPath: studyPath(course.mockExamPath),
    flashcardPath: course.flashcardPath ? studyPath(course.flashcardPath) : undefined,
    // Distribution and collection share sheets with treatment courses.
    formulaPath: course.formulaPath ? studyPath(`${course.formulaPath}?course=${encodeURIComponent(courseKey)}`) : undefined,
  };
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
    links: [
      { label: `${course.displayName} — Practice Quiz`, path: practice ?? study?.quizPath ?? course.quizPath },
      { label: `${course.displayName} — Mock Exam`, path: mock ?? study?.mockPath ?? course.mockExamPath },
    ],
  };
}
