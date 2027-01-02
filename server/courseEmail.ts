import { resolveCourseKey, type CourseEntry } from "../shared/courseRegistry";
import { courseEmailOrigin, SITE_ORIGINS, type SiteRegion } from "../shared/sitePolicy";
import { localeForCourse, type StudyLocale } from "../shared/studyLocale";
import { tradeOf, type TradeId } from "../shared/trades";

/**
 * Everything an automatic email needs to know about the course it is about. One email is about one course: its name,
 * site, language and trade all come from here, so they can never disagree.
 */
export type CourseEmail = {
  course: CourseEntry;
  name: string;
  region: SiteRegion;
  origin: string;
  locale: StudyLocale;
  lang: "en-CA" | "en-US" | "fr-CA";
  trade: TradeId;
  /** Opens this course's own dashboard. */
  dashboardUrl: string;
};

export function courseEmail(courseKey?: string | null): CourseEmail | undefined {
  const course = resolveCourseKey(courseKey ?? "");
  if (!course) return undefined;
  // Shared WPI courses are sold in both countries and stay on the Canadian site, as in the welcome email.
  const origin = courseEmailOrigin(course.examFamily), region: SiteRegion = origin === SITE_ORIGINS.US ? "US" : "CA";
  const locale = localeForCourse(course);
  return {
    course, region, origin, locale, trade: tradeOf(course), name: course.displayName,
    lang: locale === "fr" ? "fr-CA" : region === "US" ? "en-US" : "en-CA",
    dashboardUrl: `${origin}/dashboard?course=${encodeURIComponent(course.courseKey)}`,
  };
}

/** The line under every study email. */
export function courseEmailTagline(email: CourseEmail): string {
  const place = email.region === "US" ? "" : "Canada's ";
  return email.trade === "water" ? `${place}AI-powered exam prep for water & wastewater operators` : `${place}AI-powered exam prep for skilled trades`;
}
