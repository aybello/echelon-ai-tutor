import { syllabus } from "./topics";
import { isSketch } from "./sketch";
import { updateWrittenAttempt, type WrittenAttempt } from "./writtenAttempt";
import type {
  WrittenHost,
  WrittenRequest,
  WrittenSnapshot,
} from "./writtenHost";

export type WrittenScope = Readonly<{
  owner: string;
  paper: "1A1" | "1A2" | "1A3" | "1A4" | "1B1" | "1B2";
  version: string;
  attemptId: string;
}>;
export type WrittenRecord = {
  state: WrittenAttempt;
  entries: WrittenSnapshot["entries"];
};

// Server-side contract, disconnected from routes. Authorize on each operation,
// lock and read the complete scoped record (never upsert on a miss), invoke
// change once, and return that exact record only after the transaction commits.
// Exceptions in change must roll back both media and the attempt revision.
export type WrittenStore = {
  transact(
    scope: WrittenScope,
    change: (before: WrittenRecord) => WrittenRecord
  ): Promise<WrittenRecord>;
};

function save(
  before: WrittenRecord,
  { id, typed, sketch }: Extract<WrittenRequest, { type: "save" }>,
  nowMs: number
): WrittenRecord {
  if (before.state.submission) throw new Error("Already submitted");
  const index = before.entries.findIndex(entry => entry.id === id);
  if (index < 0) throw new Error("Unknown prompt");
  if (typeof typed !== "string" || typed.length > 20_000)
    throw new Error("Invalid typed entry");
  if (!isSketch(sketch)) throw new Error("Invalid sketch");

  const previous = before.entries[index];
  let state = before.state;
  for (const medium of ["typed", "sketch"] as const) {
    const changed =
      medium === "typed"
        ? typed !== previous.typed
        : JSON.stringify(sketch) !== JSON.stringify(previous.sketch);
    if (!changed) continue;
    state = updateWrittenAttempt(
      state,
      {
        type: "edit",
        medium,
        id,
        attemptId: state.attemptId,
        expectedRevision: state.revision,
        revisionId: medium + "-" + (state.revision + 1),
      },
      nowMs
    );
  }
  if (state === before.state) return before;
  const entries = before.entries.slice();
  entries[index] = { id, typed, sketch };
  return { state, entries };
}

// Bind trusted identity and version-specific content outside the request.
// Do not pass this implementation or its guide callbacks into a browser.
export function bindWrittenHost(
  scope: WrittenScope,
  store: WrittenStore,
  now: () => number,
  content: {
    prompt(id: string): string;
    guide(id: string): string;
    section?(id: string): string | undefined;
  }
): WrittenHost {
  const key = Object.freeze({ ...scope });
  if (
    !/^1(?:A[1-4]|B[12])$/.test(key.paper) ||
    [key.owner, key.version, key.attemptId].some(
      v => typeof v !== "string" || !v || v !== v.trim()
    )
  )
    throw new Error("Invalid written scope");
  const { prompt, guide, section } = content;

  return async input => {
    if (input.attemptId !== key.attemptId) throw new Error("Wrong attempt");
    // The caller may continue typing while a write waits for the lock.
    const request = structuredClone(input);
    let nowMs = 0;
    let conflict = false;
    const committed = await store.transact(key, before => {
      const { state, entries } = before;
      if (state.attemptId !== key.attemptId) throw new Error("Wrong attempt");
      if (
        entries.length !== state.prompts.length ||
        entries.some((e, i) => e.id !== state.prompts[i].id)
      )
        throw new Error("Incomplete written record");
      nowMs = now();
      const resumed = updateWrittenAttempt(
        state,
        { type: "resume", attemptId: key.attemptId },
        nowMs
      );
      conflict =
        request.type !== "resume" &&
        request.expectedRevision !== state.revision;
      // Close at the deadline even if this request was stale or malformed.
      if (resumed !== state) return { state: resumed, entries };
      if (conflict || request.type === "resume") return before;
      if (request.type === "save") return save(before, request, nowMs);
      if (request.type !== "attempt" && request.type !== "submit")
        throw new Error("Unknown request");
      const next = updateWrittenAttempt(state, request, nowMs);
      return next === state ? before : { state: next, entries };
    });

    const { state, entries } = committed;
    const snapshot: WrittenSnapshot = {
      state,
      nowMs,
      entries,
      prompts: state.prompts.map(({ id }) => ({ id, text: prompt(id) })),
    };
    if (state.submission) {
      const guides = state.work.map(({ id }) => ({ id, text: guide(id) }));
      snapshot.guides = guides;
      if (section) {
        // Optional syllabus data must not strand a committed submission.
        // Guide delivery and transaction failures still propagate.
        try {
          snapshot.guides = guides.map(item => {
            const code = section(item.id);
            return code && syllabus[key.paper].some(([k]) => k === code)
              ? { ...item, section: code }
              : item;
          });
        } catch {
          snapshot.guides = guides;
        }
      }
    }
    return { snapshot: structuredClone(snapshot), conflict };
  };
}
