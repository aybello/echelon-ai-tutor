import { useEffect, useMemo } from "react";
import { watchIdentityChanges } from "@shared/identityChange";
import { getUnlockedExamTypes } from "@shared/products";
import { normalizeLearnerEmail } from "@/lib/managerLearnerAccess";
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

/**
 * When access to each course ends, from the learner's active passes. A course
 * opened by two passes keeps the later date, and a pass without an end date
 * outlasts every dated one. The old bundles open several courses each, so this
 * uses the same course list that opens them.
 *
 * Pass `sharedCourses` to leave out what a team or subscription also opens:
 * there the learner's own date would look like an ending that is not coming.
 */
export function accessEndByCourse(passes: readonly PassTerm[], sharedCourses: readonly string[] = []): Map<string, Date | null> {
  const ends = new Map<string, Date | null>();
  const shared = new Set(sharedCourses);
  for (const pass of passes) {
    if (pass.state !== "active") continue;
    const end = pass.endsAt === null ? null : new Date(pass.endsAt);
    for (const course of getUnlockedExamTypes(pass.productKey)) {
      if (shared.has(course)) continue;
      const known = ends.get(course);
      if (known === null) continue;
      if (end === null || known === undefined || end > known) ends.set(course, end);
    }
  }
  return ends;
}

/** Passes that have ended, unless every course in them is open some other way. */
export function endedPasses(passes: readonly PassTerm[], openCourses: readonly string[]): PassTerm[] {
  const open = new Set(openCourses);
  return passes.filter(pass => pass.state === "ended" && pass.endsAt !== null &&
    !getUnlockedExamTypes(pass.productKey).every(course => open.has(course)));
}

/** The last pass that used to open a course, for a learner now stopped at its paywall. */
export function endedPassFor(passes: readonly PassTerm[], productKey: string): PassTerm | undefined {
  const wanted = new Set(getUnlockedExamTypes(productKey));
  return passes
    .filter(pass => pass.state === "ended" && pass.endsAt !== null && getUnlockedExamTypes(pass.productKey).some(course => wanted.has(course)))
    .sort((a, b) => new Date(b.endsAt!).getTime() - new Date(a.endsAt!).getTime())[0];
}

type IdentityRead = { data?: unknown; isLoading?: boolean; isFetching?: boolean; isError?: boolean; fetchStatus?: string };
const settled = (read: IdentityRead) => read.data !== undefined && !read.isLoading && !read.isFetching && !read.isError &&
  (read.fetchStatus === undefined || read.fetchStatus === "idle");

export type LearnerPasses = {
  passes: PassTerm[]; openCourses: string[]; sharedCourses: string[];
  /** True while there is an answer to wait for, so a page can keep its layout still. */
  checking: boolean;
};

/**
 * The signed-in learner's passes and what they can open.
 *
 * Two people can share a browser. The second may sign in from another tab while
 * this one still holds the first person's answer. So nothing is returned while
 * the account is being checked, and an answer is used only when the server says
 * it belongs to the account on screen. Nothing is requested for a visitor.
 */
export function usePassTerms(enabled: boolean): LearnerPasses {
  // Watch the page's own account checks without starting another when this turns
  // on, but always ask again when someone comes back to the tab.
  const watching = { enabled, retry: false, refetchOnMount: false, staleTime: Infinity, refetchOnWindowFocus: "always" } as const;
  const account = trpc.auth.me.useQuery(undefined, watching);
  const email = trpc.dashboardAuth.me.useQuery(undefined, watching);
  const utils = trpc.useUtils();
  const emailSettledOrFailed = settled(email) || (email.isError && !email.isFetching && email.fetchStatus === "idle");
  const confirmed = enabled && settled(account) && (account.data ? emailSettledOrFailed : settled(email));
  // The same order as the server: a full sign-in outranks an emailed code.
  const learner = !confirmed ? null
    : account.data ? `user:${account.data.id}`
    : email.data?.email ? `email:${normalizeLearnerEmail(email.data.email)}` : null;

  useEffect(() => {
    if (!enabled) return;
    // Another tab signed in or out. Ask again who this is; the passes stay hidden until then.
    return watchIdentityChanges(() => {
      void utils.auth.me.invalidate();
      void utils.dashboardAuth.me.invalidate();
    });
  }, [enabled, utils]);

  const query = trpc.access.myPassTerms.useQuery(undefined, { enabled: learner !== null, retry: false, staleTime: 60_000 });
  const mine = learner !== null && query.data?.learner === learner;
  const someoneElses = learner !== null && query.data !== undefined && !mine;
  const { refetch } = query;
  // An answer for someone else is asked for again once. If it still does not
  // match, the next account check settles it.
  useEffect(() => { if (someoneElses) void refetch(); }, [someoneElses, learner, refetch]);

  const answer = mine ? query.data : undefined;
  const failed = account.isError || (!account.data && email.isError) || query.isError;
  const waiting = enabled && !answer && !failed && (!confirmed || (learner !== null && query.isFetching !== false));
  return useMemo(() => ({
    passes: answer?.passes ?? [],
    openCourses: answer?.openCourses ?? [],
    sharedCourses: answer?.sharedCourses ?? [],
    checking: waiting,
  }), [answer, waiting]);
}
