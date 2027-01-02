import { getAllCourses, resolveCourseKey, type CourseEntry, type TrackType } from "./courseRegistry";
import { SITE_ORIGINS, siteForHostname, type SiteRegion } from "./sitePolicy";

/**
 * The trades Echelon teaches.
 *
 * A trade organizes the site: names, icons, links and which study tools make
 * sense. It never decides price, checkout, access, currency or team seats. Those
 * stay with the product, the purchase and the course.
 *
 * Do not add a trade here until the owner has approved it for the public site.
 * There is no "hidden" switch, because a hidden entry still reaches pages,
 * search and price lists that build themselves from shared data.
 */
export type TradeId = "water" | "electrician" | "machinist";

export interface Trade {
  id: TradeId;
  name: { en: string; fr: string };
  /** One short line under the name. */
  detail: { en: string; fr: string };
  /** Where a visitor starts. Water starts in the course finder on the homepage. */
  start: string;
  /** Links for the menu and footer on this trade's pages. Water keeps the site's full menus. */
  links: readonly { label: { en: string; fr: string }; detail: { en: string; fr: string }; href: string }[];
}

export const TRADES: readonly Trade[] = [
  {
    id: "water",
    name: { en: "Water & wastewater", fr: "Eau potable et eaux usées" },
    detail: { en: "OIT to Class 4, WPI and Québec", fr: "OIT à la classe 4, WPI et Québec" },
    start: "/#find-course",
    links: [],
  },
  {
    id: "electrician",
    name: { en: "Electrician", fr: "Électricien" },
    detail: { en: "Red Seal · Across Canada", fr: "Sceau rouge · Partout au Canada (anglais)" },
    start: "/courses/electrician-309a",
    links: [
      { label: { en: "About the electrician course", fr: "À propos du cours d’électricien" }, detail: { en: "Exam facts, price and what is included", fr: "Examen, prix et contenu (en anglais)" }, href: "/courses/electrician-309a" },
      { label: { en: "Practise free", fr: "Exercices gratuits" }, detail: { en: "15 questions with no account", fr: "15 questions sans compte (en anglais)" }, href: "/electrician-309a" },
      { label: { en: "Electrician formula sheet", fr: "Formules pour électriciens" }, detail: { en: "Free, with worked examples", fr: "Gratuit, avec exemples (en anglais)" }, href: "/electrician-309a-formulas" },
    ],
  },
  {
    // A free course with its own page and questions. It has no product or registry entry.
    id: "machinist",
    name: { en: "Machinist", fr: "Machiniste" },
    detail: { en: "Ontario 429A · Free", fr: "Ontario 429A · Gratuit (anglais)" },
    start: "/machinist-429a",
    links: [
      { label: { en: "Machinist 429A course", fr: "Cours de machiniste 429A" }, detail: { en: "Lessons, practice and a mock exam, all free", fr: "Leçons, exercices et examen blanc gratuits (en anglais)" }, href: "/machinist-429a" },
    ],
  },
];

/** The trades with a US course. Same rules as above. The US site is in English, so the French words are only a fallback. */
export const US_TRADES: readonly Trade[] = [
  {
    id: "water",
    name: { en: "Water & wastewater", fr: "Eau potable et eaux usées" },
    detail: { en: "Operator exams by state", fr: "Examens d’opérateur par État (anglais)" },
    start: "/#find-course",
    links: [],
  },
  {
    id: "electrician",
    name: { en: "Electrician", fr: "Électricien" },
    detail: { en: "Texas · Journeyman", fr: "Texas · Compagnon (anglais)" },
    start: "/courses/tx-journeyman-electrician",
    links: [
      { label: { en: "Texas Journeyman Electrician", fr: "Électricien compagnon du Texas" }, detail: { en: "Exam facts, price and what is included", fr: "Examen, prix et contenu (en anglais)" }, href: "/courses/tx-journeyman-electrician" },
      { label: { en: "Practice free", fr: "Exercices gratuits" }, detail: { en: "15 questions with no account", fr: "15 questions sans compte (en anglais)" }, href: "/us/texas-electrician" },
      { label: { en: "Electrician formula sheet", fr: "Formules pour électriciens" }, detail: { en: "Free, with worked examples", fr: "Gratuit, avec exemples (en anglais)" }, href: "/us/texas-electrician-formulas" },
    ],
  },
];

/**
 * Where a trade's own page opens. A Canadian course belongs on the Canadian site and a US course on the US site,
 * so a link shown on the other site goes across. A preview copy is neither, and keeps the visitor where they are.
 */
export function tradePageHref(trade: Trade, region: SiteRegion, hostname?: string): string {
  const here = siteForHostname(hostname)?.region;
  return here && here !== region ? SITE_ORIGINS[region] + trade.start : trade.start;
}

/**
 * Every exam track belongs to one trade. This is the only place that says which,
 * so a new track does not compile until someone decides. Province and class
 * cannot answer it: Ontario and level zero describe both OIT and 309A.
 */
const TRADE_OF_TRACK: Record<TrackType, TradeId> = {
  "water-treatment": "water",
  "wastewater-treatment": "water",
  "water-distribution": "water",
  "wastewater-collection": "water",
  "water-quality": "water",
  oit: "water",
  "construction-electrician": "electrician",
};

export function tradeOf(course: Pick<CourseEntry, "track">): TradeId {
  return TRADE_OF_TRACK[course.track];
}

/** Accepts a course key or an old alias. An unknown course has no trade. */
export function tradeForCourse(key?: string | null): TradeId | undefined {
  const course = key ? resolveCourseKey(key) : undefined;
  return course && tradeOf(course);
}

/**
 * Operator guides, the process lab, equipment lessons, the community and the
 * operator question counts are about water. Ask for water by name, so the next
 * trade does not inherit them.
 */
export function isWaterCourse(course?: Pick<CourseEntry, "track"> | null): boolean {
  return !!course && tradeOf(course) === "water";
}

function courseForPage(page: string): CourseEntry | undefined {
  const courseKey = /^\/courses\/([a-z0-9-]+)(?:\/|$)/.exec(page)?.[1];
  if (courseKey) return resolveCourseKey(courseKey);
  return getAllCourses().find(entry =>
    [entry.quizPath, entry.mockExamPath, entry.flashcardPath, entry.formulaPath].includes(page) || page === `${entry.quizPath}-games`);
}

const pageOf = (path: string) => path.split(/[?#]/)[0].replace(/\/$/, "") || "/";

/** The trade a page belongs to, from its address. A page about no single course has none. */
export function tradeForPath(path: string): TradeId | undefined {
  const page = pageOf(path);
  const start = TRADES.find(trade => trade.start === page);
  if (start) return start.id;
  const course = courseForPage(page);
  return course && tradeOf(course);
}

/**
 * The menu and footer for a page of another trade, in the country it belongs to.
 * Water pages have none, because they keep the site's full menus.
 */
export function tradeMenuForPath(path: string): { trade: Trade; us: boolean } | undefined {
  const id = tradeForPath(path);
  if (!id || id === "water") return undefined;
  const family = courseForPage(pageOf(path))?.examFamily;
  const us = family === "us-state" || family === "us-wpi";
  const trade = (us ? US_TRADES : TRADES).find(item => item.id === id);
  return trade && { trade, us };
}
