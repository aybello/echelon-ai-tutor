import { observable } from "@trpc/server/observable";
import type { OperationContext, TRPCLink } from "@trpc/client";
import type { AppRouter } from "../../server/routers";
import { previewResult } from "./fixtures";

type DispatchAuthority = () => boolean;
type GuardedOperationContext = OperationContext & {
  echelonDispatchAuthority: (input: unknown) => DispatchAuthority | undefined;
};

/** Match the app API locally: each caller privately owns the first input binding. */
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

const allowedMutations = new Set([
  "ceu.save", "quiz.logAttempt", "flashcard.updateProgress", "exam.startMock",
]);

/** Preview-only transport. Every client captures its own immutable lifetime. */
export function createAppTrpcLinks(isCurrent?: () => boolean): TRPCLink<AppRouter>[] {
  return [() => ({ op }) => {
    const resolve = op.context.echelonDispatchAuthority as GuardedOperationContext["echelonDispatchAuthority"] | undefined;
    // Capture once; queued work must not adopt a replacement context or owner.
    const canDispatch = typeof resolve === "function" ? resolve(op.input) : undefined;
    const assertCurrent = () => {
      if (isCurrent && !isCurrent()) {
        throw new DOMException("This account session has retired.", "AbortError");
      }
      if (typeof resolve === "function" && !canDispatch?.()) {
        throw new DOMException("Practice delivery paused or owner retired.", "AbortError");
      }
    };
    return observable(observer => {
      try {
        assertCurrent();
        if (op.signal?.aborted) throw new DOMException("The operation was aborted.", "AbortError");
      } catch (error) {
        observer.error(error as any);
        return;
      }
      const timer = setTimeout(() => {
        try {
          // A queued save must not mutate even the sample record after retirement.
          assertCurrent();
          if (op.type === "mutation" && !allowedMutations.has(op.path)) {
            throw new Error("Preview only. External actions are disabled.");
          }
          const data = previewResult(op.path, op.input);
          assertCurrent();
          observer.next({ result: { data } });
          observer.complete();
        } catch (error) {
          observer.error(error as any);
        }
      }, 90);
      const abort = () => {
        clearTimeout(timer);
        observer.error(new DOMException("The operation was aborted.", "AbortError") as any);
      };
      op.signal?.addEventListener("abort", abort, { once: true });
      return () => {
        clearTimeout(timer);
        op.signal?.removeEventListener("abort", abort);
      };
    });
  }];
}
