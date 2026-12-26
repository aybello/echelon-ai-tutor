import { resolveCourseKey } from "@shared/courseRegistry";
import { siteForHostname } from "@shared/sitePolicy";
import { isSharedUSBank, preferUSCourseView } from "@shared/usStudyContext";

/**
 * Hint for fresh practice only. The server resolves access and checks the bank.
 * Quick 10 can omit the course and let the server select the learner's focus.
 */
export function usPracticeScope(
  courseKey: string | undefined,
  search: string,
  hostname = globalThis.window?.location?.hostname,
): true | undefined {
  if (courseKey !== undefined && !isSharedUSBank(resolveCourseKey(courseKey)?.questionBankKey ?? "")) return;
  return preferUSCourseView(search, siteForHostname(hostname)?.region === "US") ? true : undefined;
}
