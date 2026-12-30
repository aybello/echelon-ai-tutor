import { teamPostQuery } from "../../../shared/teamRequestTransport";
import { httpBatchLink, httpLink, splitLink, type OperationContext, type TRPCLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";
import { learnerActivityPreference } from "./learnerActivityPreference";

type DispatchAuthority = () => boolean;
type GuardedOperationContext = OperationContext & {
  echelonDispatchAuthority: (input: unknown) => DispatchAuthority | undefined;
};

/** Mutation options are hook-scoped in tRPC React Query. Bind each exact input
 * to its ORIGINAL authority instead of consulting a mutable "latest owner".
 * The WeakMap is private to this hook/client caller, never a global batch guard.
 */
export function createOperationDispatchGuard() {
  const authorities = new WeakMap<object, DispatchAuthority>();
  const context: GuardedOperationContext = {
    echelonDispatchAuthority: input => input !== null && typeof input === "object" ? authorities.get(input) : undefined,
  };
  return {
    trpc: { context },
    bind<T extends object>(input: T, canDispatch: DispatchAuthority): T {
      if (!authorities.has(input)) authorities.set(input, canDispatch);
      return input;
    },
  };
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

  const guarded: TRPCLink<AppRouter> = runtime => props => {
    const resolve = props.op.context.echelonDispatchAuthority as GuardedOperationContext["echelonDispatchAuthority"];
    const canDispatch = resolve(props.op.input);
    // Each operation owns its own httpLink/fetch closure. Resolving once keeps
    // queued or offline-resumed work from adopting a replacement owner/guard.
    return httpLink<AppRouter>({
      ...options,
      fetch(input, init) {
        if (!canDispatch?.()) {
          throw new DOMException("Practice delivery paused or owner retired.", "AbortError");
        }
        return options.fetch(input, init);
      },
    })(runtime)(props);
  };
  return [splitLink<AppRouter>({
    condition: op => typeof op.context.echelonDispatchAuthority === "function",
    true: guarded,
    false: splitLink<AppRouter>({
      condition: op => op.type === "query" && teamPostQuery(op.path),
      // Keep concurrent owner reads on the exact path accepted by the server.
      true: httpBatchLink({ ...options, methodOverride: "POST", maxItems: 1 }),
      false: httpBatchLink(options),
    }),
  })];
}
