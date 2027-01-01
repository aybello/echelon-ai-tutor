import { usJournalSlugs } from "./usJournalSlugs";
import { COURSE_SEO_PAGES, REGION_SEO_PAGES } from "./seoCatalog";
import { CEU_COURSES } from "./ceuCourses";
import { plantTourIds, tourPath } from "./plantTourRoutes";
import { equipmentRoutes } from "./equipmentRegistry";
import { US_STATE_NAMES } from "./usStateNames";
import { statePracticeBank } from "./pennsylvaniaBanks";
import { quebecStudyBank } from "./quebecStudyBanks";
import { getCourseByKey } from "./courseRegistry";
import { wastewaterPaths } from "./wastewaterPaths";

/** App.tsx route contract. The drift test must pass when routes are added. */
export const PUBLIC_APP_PATHS = ["/community", "/crew-challenge", "/us/resources", "/us/formulas", "/us/teams", "/us/jobs", "/us/blog", "/machinist-429a", "/", "/quiz", "/oit", "/guides", "/process-lab", "/process", "/wastewater", "/plant-tours", "/career", "/pumping", "/instrumentation", "/mock-exam", "/chem-calc", "/math-practice", "/lab", "/equipment-lab", "/command", "/formulas", "/about", "/changelog", "/partnerships", "/municipal-solutions", "/class1", "/class1-mock", "/wqa", "/wqa-mock", "/oit-mock", "/oit-ww", "/oit-ww-mock", "/class1-water", "/class1-water-mock", "/class2-water", "/class2-water-mock", "/class1-ww", "/class1-ww-mock", "/class2-ww", "/class2-ww-mock", "/formulas-water1", "/formulas-water2", "/formulas-ww1", "/formulas-ww2", "/class3-water", "/class3-water-mock", "/formulas-water3", "/class4-water", "/class4-water-mock", "/formulas-water4", "/class3-ww", "/class3-ww-mock", "/formulas-ww3", "/class4-ww", "/class4-ww-mock", "/formulas-ww4", "/wpi-class1-water", "/wpi-class1-water-mock", "/us-class1-water", "/us-class1-water-mock", "/us-class1-water-flashcards", "/us-class1-water-dist", "/us-class1-water-dist-mock", "/us-class1-water-dist-flashcards", "/us-texas-class-d-water", "/us-texas-class-d-water-mock", "/us-texas-class-d-water-flashcards", "/formulas-us-texas-class-d-water", "/formulas-us-class1", "/formulas-wpi-class1", "/wpi-class2-water", "/wpi-class2-water-mock", "/wpi", "/formulas-wpi-class2", "/wpi-class3-water", "/wpi-class3-water-mock", "/formulas-wpi-class3", "/wpi-class4-water", "/wpi-class4-water-mock", "/formulas-wpi-class4", "/wpi-class1-wastewater", "/wpi-class1-wastewater-mock", "/formulas-wpi-class1-ww", "/wpi-class2-wastewater", "/wpi-class2-wastewater-mock", "/formulas-wpi-class2-ww", "/wpi-class3-wastewater", "/wpi-class3-wastewater-mock", "/formulas-wpi-class3-ww", "/wpi-class4-wastewater", "/wpi-class4-wastewater-mock", "/formulas-wpi-class4-ww", "/formulas-wqa", "/formulas-wpi-class1-dist", "/formulas-wpi-class2-dist", "/formulas-wpi-class3-dist", "/formulas-wpi-class4-dist", "/formulas-wpi-class1-coll", "/formulas-wpi-class2-coll", "/formulas-wpi-class3-coll", "/formulas-wpi-class4-coll", "/oit-water-flashcards", "/oit-ww-flashcards", "/class1-water-flashcards", "/class1-ww-flashcards", "/class2-water-flashcards", "/class2-ww-flashcards", "/class3-water-flashcards", "/class3-ww-flashcards", "/class4-water-flashcards", "/class4-ww-flashcards", "/wqa-flashcards", "/wpi-class1-water-flashcards", "/wpi-class1-wastewater-flashcards", "/wpi-class2-water-flashcards", "/wpi-class2-wastewater-flashcards", "/wpi-class3-water-flashcards", "/wpi-class3-wastewater-flashcards", "/wpi-class4-water-flashcards", "/wpi-class4-wastewater-flashcards", "/wpi-class1-water-dist", "/wpi-class1-water-dist-flashcards", "/wpi-class1-water-dist-mock", "/wpi-class2-water-dist", "/wpi-class2-water-dist-flashcards", "/wpi-class2-water-dist-mock", "/wpi-class3-water-dist", "/wpi-class3-water-dist-flashcards", "/wpi-class3-water-dist-mock", "/wpi-class4-water-dist", "/wpi-class4-water-dist-flashcards", "/wpi-class4-water-dist-mock", "/wpi-class1-water-coll", "/wpi-class1-water-coll-flashcards", "/wpi-class1-water-coll-mock", "/wpi-class2-water-coll", "/wpi-class2-water-coll-flashcards", "/wpi-class2-water-coll-mock", "/wpi-class3-water-coll", "/wpi-class3-water-coll-flashcards", "/wpi-class3-water-coll-mock", "/wpi-class4-water-coll", "/wpi-class4-water-coll-flashcards", "/wpi-class4-water-coll-mock", "/class1-water-dist", "/class1-water-dist-mock", "/class1-water-dist-flashcards", "/limited-surface-water", "/limited-surface-water-mock", "/limited-surface-water-flashcards", "/limited-surface-water-games", "/class2-water-dist", "/class2-water-dist-mock", "/class2-water-dist-flashcards", "/class3-water-dist", "/class3-water-dist-mock", "/class3-water-dist-flashcards", "/class4-water-dist", "/class4-water-dist-mock", "/class4-water-dist-flashcards", "/class1-wastewater-coll", "/class1-wastewater-coll-mock", "/class1-wastewater-coll-flashcards", "/class2-wastewater-coll", "/class2-wastewater-coll-mock", "/class2-wastewater-coll-flashcards", "/class3-wastewater-coll", "/class3-wastewater-coll-mock", "/class3-wastewater-coll-flashcards", "/class4-wastewater-coll", "/class4-wastewater-coll-mock", "/class4-wastewater-coll-flashcards", "/distribution-guide", "/collection-guide", "/electrician-309a", "/electrician-309a-mock", "/electrician-309a-flashcards", "/electrician-309a-games", "/electrician-309a-formulas", "/pricing", "/interactive-learning", "/continuing-education-demo", "/continuing-education", "/teams", "/blog/eocp-wastewater-operator-certification-ontario-guide", "/blog", "/jobs", "/privacy", "/terms", "/refund", "/faq", "/us", "/us/states", "/us/courses", "/quebec"] as const;
export const PRIVATE_APP_PATTERNS = ["/us/wastewater/treatment", "/us/wastewater/collection", "/admin", "/admin/course-review/machinist-429a", "/admin/course-review/wastewater", "/admin/course-review/wastewater/:course", "/purchase-success", "/subscription-success", "/account", "/login", "/auth/magic", "/login/otp", "/dashboard", "/quick-10", "/training-hours", "/training-hours/records/:reportId", "/team/login", "/team", "/team/training-hours", "/course-pass/claim", "/activate/:courseKey", "/preview", "/recruitment/:assignmentId"] as const;
export const DYNAMIC_PUBLIC_PATTERNS = ["/plant-tours/:slug", "/us/practice/:courseKey", "/us/mock/:courseKey", "/us/flashcards/:courseKey", "/us/games/:courseKey", "/us/formula/:courseKey", "/blog/:slug", "/us/blog/:slug", "/courses/:courseKey/interactive", "/courses/:courseKey", "/canada/:regionSlug", "/us/states/:slug", "/continuing-education/:courseKey", "/equipment-lab/:slug", "/quebec/pratique/:courseKey", "/quebec/examen/:courseKey", "/quebec/cartes/:courseKey"] as const;
const publicPaths = new Set<string>(PUBLIC_APP_PATHS);
const privatePaths = new Set<string>(PRIVATE_APP_PATTERNS.filter(path => !path.includes(":")));
const privateWastewaterPaths = new Set(wastewaterPaths.map(path => path.route));
const cataloguePaths = new Set([
  ...COURSE_SEO_PAGES.map(page => page.path), ...REGION_SEO_PAGES.map(page => page.path),
  ...CEU_COURSES.map(course => `/continuing-education/${course.key}`),
  ...Object.values(usJournalSlugs).map(slug => `/us/blog/${slug}`),
  ...US_STATE_NAMES.map(state => `/us/states/${state.slug}`),
  ...equipmentRoutes(),
  ...plantTourIds.map(tourPath),
]);
export type AppRoute = { kind: "public" | "private" | "not-found"; path: string };
export function classifyAppRoute(url: string): AppRoute {
  // Never decode encoded path separators into a different registered route.
  const raw = url.split(/[?#]/, 1)[0];
  const path = raw !== "/" ? raw.replace(/\/$/, "") : raw;
  if (privatePaths.has(path) || privateWastewaterPaths.has(path) || /^\/(?:activate\/[^/]+|training-hours\/records\/[^/]+|recruitment\/[^/]+)$/.test(path)) return { kind: "private", path };
  if (publicPaths.has(path) || cataloguePaths.has(path) || /^\/blog\/[a-z0-9-]{1,200}$/.test(path)) return { kind: "public", path };
  const paTool = /^\/us\/(?:practice|mock|flashcards|games|formula)\/([a-z0-9-]+)$/.exec(path);
  if (paTool && statePracticeBank(paTool[1]) && getCourseByKey(paTool[1])?.isActive) return { kind: "public", path };
  // Quebec study tools resolve only through Quebec banks, so a US or Ontario key
  // can never reach them, and an unreleased Quebec course stays not-found.
  const qcTool = /^\/quebec\/(?:pratique|examen|cartes)\/([a-z0-9-]+)$/.exec(path);
  if (qcTool && quebecStudyBank(qcTool[1]) && getCourseByKey(qcTool[1])?.isActive) return { kind: "public", path };
  const activityCourse = /^\/courses\/([a-z0-9-]+)\/interactive$/.exec(path);
  if (activityCourse && getCourseByKey(activityCourse[1])?.isActive) return { kind: "public", path };
  return { kind: "not-found", path };
}
