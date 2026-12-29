import { observable } from "@trpc/server/observable";
import type { TRPCLink } from "@trpc/client";
import type { AppRouter } from "../../server/routers";
import { previewResult } from "./fixtures";

const allowedMutations = new Set([
  "ceu.save", "quiz.logAttempt", "flashcard.updateProgress", "exam.startMock",
]);

/** Preview-only transport. Every client captures its own immutable lifetime. */
export function createAppTrpcLinks(isCurrent?: () => boolean): TRPCLink<AppRouter>[] {
  const assertCurrent = () => {
    if (isCurrent && !isCurrent()) {
      throw new DOMException("This account session has retired.", "AbortError");
    }
  };
  return [() => ({ op }) => observable(observer => {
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
  })];
}
