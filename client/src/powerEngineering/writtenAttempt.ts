// Pure practice rules. The host owns identity, content, authorization and time.
// Apply only to host-held snapshots. Persist changes atomically by attempt ID
// and revision. On conflict or lost acknowledgement, reload the latest state
// and apply resume with fresh host time before returning it to the learner.
export const WRITTEN_RULES = {
  offered: 7,
  limit: 5,
  marksPerProblem: 20,
  durationMs: 210 * 60_000,
  nationalMark: 65,
  nunavutPracticeTarget: 70,
} as const;

export type WrittenPrompt = {
  readonly id: string;
  readonly compulsory?: boolean;
};

type Work = {
  readonly id: string;
  readonly typedRevisionId: string | null;
  readonly sketchRevisionId: string | null;
};

export type WrittenAttempt = {
  readonly attemptId: string;
  readonly prompts: readonly Required<WrittenPrompt>[];
  readonly work: readonly Work[];
  readonly revision: number;
  readonly updatedAtMs: number;
  readonly deadlineMs: number;
  readonly submission: {
    readonly atMs: number;
    readonly reason: "manual" | "deadline";
  } | null;
};

export type WrittenAction = { attemptId: string } & (
  | { type: "resume" }
  | ({ expectedRevision: number } & (
      | { type: "submit" }
      | { type: "attempt"; id: string }
      | {
          type: "edit";
          id: string;
          medium: "typed" | "sketch";
          revisionId: string;
        }
    ))
);

function validId(id: string) {
  return typeof id === "string" && id.length > 0 && id === id.trim();
}

function checkTime(nowMs: number, earliest: number) {
  if (!Number.isSafeInteger(nowMs) || nowMs < earliest) {
    throw new RangeError("Invalid host time");
  }
}

export function startWrittenAttempt(
  attemptId: string,
  prompts: readonly WrittenPrompt[],
  nowMs: number
): WrittenAttempt {
  checkTime(nowMs, 0);
  const deadlineMs = nowMs + WRITTEN_RULES.durationMs;
  checkTime(deadlineMs, nowMs);
  if (!validId(attemptId) || prompts.length !== WRITTEN_RULES.offered) {
    throw new Error("Expected an attempt ID and seven prompts");
  }

  // Copy just the IDs and flags, even if the host supplies richer objects.
  const offered = Array.from(prompts, ({ id, compulsory = false }) => {
    if (!validId(id) || typeof compulsory !== "boolean") {
      throw new Error("Invalid prompt");
    }
    return { id, compulsory };
  });
  if (new Set(offered.map(p => p.id)).size !== offered.length) {
    throw new Error("Duplicate prompt");
  }
  if (offered.filter(p => p.compulsory).length > WRITTEN_RULES.limit) {
    throw new Error("Too many compulsory prompts");
  }

  return {
    attemptId,
    prompts: offered,
    work: [],
    revision: 0,
    updatedAtMs: nowMs,
    deadlineMs,
    submission: null,
  };
}

// An explicit attempt supports paper work. Otherwise the first saved edit
// starts an attempt. Even clearing work creates a new immutable revision ID.
// Viewing a prompt is not an attempt. Once used, a position cannot be freed.
export function updateWrittenAttempt(
  state: WrittenAttempt,
  action: WrittenAction,
  nowMs: number
): WrittenAttempt {
  if (state.attemptId !== action.attemptId) throw new Error("Wrong attempt");
  checkTime(nowMs, state.updatedAtMs);
  if (state.submission) {
    if (action.type === "resume" || action.type === "submit") return state;
    throw new Error("Already submitted");
  }

  const expired = nowMs >= state.deadlineMs;
  if (!expired) {
    if (action.type === "resume") return state;
    if (action.expectedRevision !== state.revision)
      throw new Error("Stale revision");
  }

  const revision = state.revision + 1;
  if (expired || action.type === "submit") {
    if (!expired && state.work.length < WRITTEN_RULES.limit) {
      throw new Error("Five attempts required");
    }
    const atMs = expired ? state.deadlineMs : nowMs;
    const reason = expired ? "deadline" : "manual";
    return {
      ...state,
      revision,
      updatedAtMs: atMs,
      submission: { atMs, reason },
    };
  }

  if (action.type !== "edit" && action.type !== "attempt") {
    throw new Error("Unknown action");
  }
  const prompt = state.prompts.find(p => p.id === action.id);
  if (!prompt) throw new Error("Unknown prompt");
  const work = state.work.slice();
  const index = work.findIndex(w => w.id === prompt.id);
  if (index < 0) {
    const reserved = state.prompts.filter(
      p => p.compulsory && !work.some(w => w.id === p.id)
    ).length;
    if (work.length >= WRITTEN_RULES.limit)
      throw new Error("Five attempts used");
    if (!prompt.compulsory && work.length + reserved >= WRITTEN_RULES.limit) {
      throw new Error("Remaining places are compulsory");
    }
    work.push({ id: prompt.id, typedRevisionId: null, sketchRevisionId: null });
  } else if (action.type === "attempt") {
    return state;
  }

  if (action.type === "edit") {
    if (
      !validId(action.revisionId) ||
      (action.medium !== "typed" && action.medium !== "sketch")
    ) {
      throw new Error("Invalid edit");
    }
    const at = index < 0 ? work.length - 1 : index;
    const key =
      action.medium === "typed" ? "typedRevisionId" : "sketchRevisionId";
    if (work[at][key] === action.revisionId) return state;
    work[at] = { ...work[at], [key]: action.revisionId };
  }
  return { ...state, work, revision, updatedAtMs: nowMs };
}

/** Each self-mark is in increments of 0.01 points, with no rounding of input. */
export function selfMarkWrittenAttempt(
  state: WrittenAttempt,
  marks: readonly { id: string; points: number }[]
) {
  if (!state.submission) throw new Error("Submit before self-marking");
  const byId = new Map(marks.map(m => [m.id, m.points]));
  if (marks.length !== state.work.length || byId.size !== marks.length) {
    throw new Error("Expected one mark per attempted prompt");
  }
  let totalHundredths = 0;
  const attempted = state.work.map(({ id }) => {
    const points = byId.get(id);
    if (
      points === undefined ||
      !Number.isFinite(points) ||
      points < 0 ||
      points > WRITTEN_RULES.marksPerProblem
    ) {
      throw new Error("Expected a mark from zero to twenty for each attempt");
    }
    // Round-trip each input because even valid hundredths can have an
    // inexact product with 100 in binary floating point.
    const hundredths = Math.round(points * 100);
    if (hundredths / 100 !== points) {
      throw new Error("Marks must have at most two decimal places");
    }
    totalHundredths += hundredths;
    return { id, points };
  });
  const total = totalHundredths / 100;
  return {
    attemptId: state.attemptId,
    attempted,
    omitted: state.prompts.filter(p => !byId.has(p.id)),
    total,
    maximum: WRITTEN_RULES.limit * WRITTEN_RULES.marksPerProblem,
    meetsNationalMark: total >= WRITTEN_RULES.nationalMark,
    // Provisional study target only, independent of national scoring.
    meetsNunavutPracticeTarget: total >= WRITTEN_RULES.nunavutPracticeTarget,
  };
}
