import { TRPCError } from "@trpc/server";

/** A stale webhook mirror must never turn an increase into a live reduction. */
export function resolveTeamSeatChange(requested: number, stored: number, live: number, used: number): "unchanged" | "increase" {
  if (![requested, stored, live, used].every(Number.isSafeInteger) || live < 1 || used < 0) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Could not confirm the current team quantity." });
  }
  if (requested < Math.max(stored, live, used)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Seat reductions take effect at renewal. Contact support if the renewal quantity needs to change." });
  }
  return requested === live ? "unchanged" : "increase";
}
