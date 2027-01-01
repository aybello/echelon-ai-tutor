/**
 * Electrician courses share one design: a practice bank, a reserved mock pool that
 * practice never shows, written flashcards, and one fixed free preview. Their
 * questions are sold, so the text lives in a private package and the database,
 * never in this public repository.
 *
 * This file imports nothing, because small server bundles only need the keys.
 */
export const ELECTRICIAN_COURSE_KEYS = ["electrician-309a", "tx-journeyman-electrician"] as const;
export type ElectricianCourseKey = (typeof ELECTRICIAN_COURSE_KEYS)[number];

export const isElectricianCourse = (key?: string | null): key is ElectricianCourseKey =>
  (ELECTRICIAN_COURSE_KEYS as readonly string[]).includes(key ?? "");
