import { usesPostQuery } from "../../../shared/teamRequestTransport";
import { httpBatchLink, splitLink, type TRPCLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";
import { learnerActivityPreference } from "./learnerActivityPreference";

// Catalogue cards can share a batched read when only the public course key
// is supplied. Send any credentials or unfamiliar fields in the request body.
function isCourseOnlyCheck(path: string, input: unknown) {
  if (path !== "stripe.checkAccess" || !input || typeof input !== "object" ||
      !("examType" in input) || typeof input.examType !== "string") return false;
  return Object.entries(input).every(([key, value]) =>
    key === "examType" || ((key === "email" || key === "accessToken") && value === undefined));
}

export function createAppTrpcLinks(isCurrent?: () => boolean): TRPCLink<AppRouter>[] {
  const options = {
    url: "/api/trpc",
    transformer: superjson,
    headers: () => ({ "x-echelon-activity": learnerActivityPreference() }),
    fetch(input, init) {
      // httpBatchLink queues operations and awaits headers before reaching here.
      // Capture one lifetime per client; never substitute the latest generation.
      if (isCurrent && !isCurrent()) {
        throw new DOMException("This account session has retired.", "AbortError");
      }
      return globalThis.fetch(input, { ...(init ?? {}), credentials: "include" });
    },
  } satisfies Parameters<typeof httpBatchLink<AppRouter>>[0];

  return [splitLink<AppRouter>({
    condition: op => op.type === "query" && usesPostQuery(op.path) && !isCourseOnlyCheck(op.path, op.input),
    // Keep concurrent owner reads on the exact path accepted by the server.
    true: httpBatchLink({ ...options, methodOverride: "POST", maxItems: 1 }),
    false: httpBatchLink(options),
  })];
}
