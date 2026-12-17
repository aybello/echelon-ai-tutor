/**
 * The certificate codes of the live Quebec courses ("OPA", "ORD", ...), read
 * from the course registry so menus and page titles pick up a newly activated
 * certificate without further edits.
 */
import { getCoursesForFamily, type CourseEntry } from "./courseRegistry";

export function quebecCourseCodes(courses: readonly CourseEntry[] = getCoursesForFamily("qc-state")): string[] {
  return courses.filter(course => course.isActive)
    .map(course => /\(([^)]+)\)/.exec(course.displayName)?.[1] ?? course.shortName);
}

/** "OPA", "OPA et ORD", "OPA, ORD et OTUFD"; a count once the list gets long. */
export function frenchCodeList(codes: readonly string[]): string {
  if (codes.length === 0) return "";
  if (codes.length > 4) return `${codes.length} certificats`;
  return codes.length === 1 ? codes[0] : `${codes.slice(0, -1).join(", ")} et ${codes[codes.length - 1]}`;
}
