import { ALL_PRODUCTS } from "@shared/products";
import { trpc } from "@/lib/trpc";

/** One paid pass and the date its access ends or ended. Null means no end date. */
export type PassTerm = { productKey: string; endsAt: Date | string | null; state: "active" | "ended" };

const DAY = 24 * 60 * 60 * 1000;

/** "March 3, 2027", or the French form, in the reader's own time zone. */
export function passDate(value: Date | string, french = false): string {
  return new Date(value).toLocaleDateString(french ? "fr-CA" : "en-CA", { year: "numeric", month: "long", day: "numeric" });
}

/** Whole days of access left, never negative. */
export function passDaysLeft(value: Date | string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(value).getTime() - now) / DAY));
}

const coursesOf = (productKey: string): readonly string[] =>
  ALL_PRODUCTS.find(product => product.key === productKey)?.examTypes ?? [productKey];

/**
 * When access to each course ends, from the learner's active passes. A course
 * opened by two passes keeps the later date, and a pass without an end date
 * outlasts every dated one.
 */
export function accessEndByCourse(passes: readonly PassTerm[]): Map<string, Date | null> {
  const ends = new Map<string, Date | null>();
  for (const pass of passes) {
    if (pass.state !== "active") continue;
    const end = pass.endsAt === null ? null : new Date(pass.endsAt);
    for (const course of coursesOf(pass.productKey)) {
      const known = ends.get(course);
      if (known === null) continue;
      if (end === null || known === undefined || end > known) ends.set(course, end);
    }
  }
  return ends;
}

/** Passes that have ended and whose courses are not open some other way. */
export function endedPasses(passes: readonly PassTerm[], openCourses: readonly string[]): PassTerm[] {
  const open = new Set(openCourses);
  return passes.filter(pass => pass.state === "ended" && pass.endsAt !== null &&
    !coursesOf(pass.productKey).every(course => open.has(course)));
}

/** The signed-in learner's pass terms. Nothing is requested for a visitor. */
export function usePassTerms(enabled: boolean): PassTerm[] {
  const query = trpc.access.myPassTerms.useQuery(undefined, { enabled, retry: false, staleTime: 60_000 });
  return enabled ? query.data?.passes ?? [] : [];
}
