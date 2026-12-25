import { teamPostQuery } from "../../../shared/teamRequestTransport";
import { httpBatchLink, splitLink, type TRPCLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";
import { learnerActivityPreference } from "./learnerActivityPreference";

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
    condition: op => op.type === "query" && teamPostQuery(op.path),
    // Keep concurrent owner reads on the exact path accepted by the server.
    true: httpBatchLink({ ...options, methodOverride: "POST", maxItems: 1 }),
    false: httpBatchLink(options),
  })];
}
