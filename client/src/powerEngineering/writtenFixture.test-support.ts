import { isSketch, type Sketch } from "./SketchPad";
import {
  startWrittenAttempt,
  updateWrittenAttempt,
  WRITTEN_RULES,
} from "./writtenAttempt";
import type {
  WrittenHost,
  WrittenRequest,
  WrittenSnapshot,
} from "./writtenHost";

// One isolated owner and one synthetic attempt per test fixture.
export function createWrittenFixture(now: () => number): WrittenHost {
  const prompts = Array.from({ length: WRITTEN_RULES.offered }, (_, i) => ({
    id: "p" + (i + 1),
    text: "Sample area " + (i + 1),
  }));
  let state = startWrittenAttempt(
    "trial",
    prompts.map(({ id }) => ({ id, compulsory: id === "p7" })),
    now()
  );
  const entries = prompts.map(({ id }) => ({
    id,
    typed: "",
    sketch: [] as Sketch,
  }));

  function save(
    { id, typed, sketch }: Extract<WrittenRequest, { type: "save" }>,
    nowMs: number
  ) {
    if (state.submission) throw new Error("Already submitted");
    const index = entries.findIndex(entry => entry.id === id);
    if (index < 0) throw new Error("Unknown prompt");
    if (typeof typed !== "string" || typed.length > 20_000)
      throw new Error("Invalid typed entry");
    if (!isSketch(sketch)) throw new Error("Invalid sketch");

    const previous = entries[index];
    const copy = structuredClone(sketch);
    let next = state;
    for (const medium of ["typed", "sketch"] as const) {
      const changed =
        medium === "typed"
          ? typed !== previous.typed
          : JSON.stringify(copy) !== JSON.stringify(previous.sketch);
      if (!changed) continue;
      next = updateWrittenAttempt(
        next,
        {
          type: "edit",
          medium,
          id,
          attemptId: state.attemptId,
          expectedRevision: next.revision,
          revisionId: medium + "-" + (next.revision + 1),
        },
        nowMs
      );
    }
    // Neither change is visible until both have succeeded.
    entries[index] = { id, typed, sketch: copy };
    state = next;
  }

  return async request => {
    // No await between reading the clock and returning a detached snapshot.
    const nowMs = now();
    const before = state;
    state = updateWrittenAttempt(
      before,
      { type: "resume", attemptId: request.attemptId },
      nowMs
    );
    const conflict =
      request.type !== "resume" && request.expectedRevision !== before.revision;
    // A deadline transition wins even against a stale or invalid save.
    if (state === before && !conflict) {
      switch (request.type) {
        case "resume":
          break;
        case "attempt":
        case "submit":
          state = updateWrittenAttempt(state, request, nowMs);
          break;
        case "save":
          save(request, nowMs);
          break;
        default:
          throw new Error("Unknown request");
      }
    }
    const snapshot: WrittenSnapshot = { state, nowMs, prompts, entries };
    if (state.submission) {
      snapshot.guides = state.work.map(({ id }) => ({
        id,
        text: "Guide " + id.slice(1),
      }));
    }
    return { snapshot: structuredClone(snapshot), conflict };
  };
}
