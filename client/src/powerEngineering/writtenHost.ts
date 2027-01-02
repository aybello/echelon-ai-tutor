import type { Sketch } from "./SketchPad";
import type { WrittenAttempt } from "./writtenAttempt";

export type WrittenSnapshot = {
  state: WrittenAttempt;
  nowMs: number;
  prompts: readonly { id: string; text: string }[];
  entries: readonly { id: string; typed: string; sketch: Sketch }[];
  guides?: readonly { id: string; text: string; section?: string }[];
};

export type WrittenRequest =
  | { attemptId: string; type: "resume" }
  | ({ attemptId: string; expectedRevision: number } & (
      | { type: "attempt"; id: string }
      | { type: "save"; id: string; typed: string; sketch: Sketch }
      | { type: "submit" }
    ));

// The host supplies owner scope and time. A save replaces both media atomically.
// Use the returned revision even on conflict. Guides appear only after submission.
export type WrittenHost = (
  request: WrittenRequest
) => Promise<{ snapshot: WrittenSnapshot; conflict: boolean }>;
