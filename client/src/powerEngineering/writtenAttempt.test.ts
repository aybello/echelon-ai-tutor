import { describe, expect, it } from "vitest";
import {
  selfMarkWrittenAttempt,
  startWrittenAttempt,
  updateWrittenAttempt,
  type WrittenAction,
  type WrittenAttempt,
} from "./writtenAttempt";

const ids = ["a", "b", "c", "d", "e", "f", "g"];
const prompts = ids.map(id => ({ id }));
const attemptId = "run-1";
const start = 1_000;
const deadline = start + 210 * 60_000;
const resume = { type: "resume", attemptId } as const;

function begin() {
  return startWrittenAttempt(attemptId, prompts, start);
}

function attempt(state: WrittenAttempt, id: string) {
  return updateWrittenAttempt(
    state,
    {
      type: "attempt",
      id,
      attemptId,
      expectedRevision: state.revision,
    },
    state.updatedAtMs
  );
}

function edit(
  state: WrittenAttempt,
  id: string,
  revisionId: string,
  medium: "typed" | "sketch" = "typed"
) {
  return {
    type: "edit",
    id,
    attemptId,
    revisionId,
    medium,
    expectedRevision: state.revision,
  } as const;
}

function submit(state: WrittenAttempt) {
  return {
    type: "submit",
    attemptId,
    expectedRevision: state.revision,
  } as const;
}

function complete() {
  return ["f", "a", "g", "d", "c"].reduce(attempt, begin());
}

// Separate the read from the compare-and-swap so tests can interleave writes.
function syntheticHost(initial: WrittenAttempt, clock: () => number) {
  let stored = initial;
  let writes = 0;
  function prepare(action: WrittenAction): () => WrittenAttempt {
    const original = stored;
    const next = updateWrittenAttempt(original, action, clock());
    return () => {
      if (stored.revision !== original.revision) {
        // Reconcile the winning revision with a fresh clock reading.
        return prepare({ type: "resume", attemptId: action.attemptId })();
      }
      if (next !== original) {
        stored = next;
        writes++;
      }
      return stored;
    };
  }
  return {
    prepare,
    reload() {
      stored = JSON.parse(JSON.stringify(stored));
    },
    get writes() {
      return writes;
    },
  };
}

describe("written attempt selection", () => {
  it("copies just seven distinct IDs and explicit compulsory flags", () => {
    const source = ids.map(id => ({ id, compulsory: id === "g", extra: 42 }));
    const state = startWrittenAttempt(attemptId, source, start);
    source[6].compulsory = false;
    expect(state.prompts[6]).toEqual({ id: "g", compulsory: true });
    expect(begin().prompts.every(p => !p.compulsory)).toBe(true);
    expect(state.work).toEqual([]);
    for (const invalid of [
      prompts.slice(1),
      [...prompts, { id: "h" }],
      [...prompts.slice(1), { id: "g" }],
      [...prompts.slice(1), { id: " " }],
      prompts.map((p, i) => ({ ...p, compulsory: i < 6 })),
    ]) {
      expect(() => startWrittenAttempt(attemptId, invalid, start)).toThrow();
    }
    expect(() => attempt(state, "unknown")).toThrow("Unknown prompt");
  });

  it.each([1, 2, 3, 4, 5])(
    "reserves %i compulsory places before optional attempts",
    count => {
      const form = prompts.map((p, i) => ({
        ...p,
        compulsory: i >= 7 - count,
      }));
      let state = startWrittenAttempt(attemptId, form, start);
      const optional = ids.slice(0, 5 - count);
      const required = ids.slice(-count).reverse();
      const extra = ids[optional.length];
      state = optional.reduce(attempt, state);
      expect(() => attempt(state, extra)).toThrow("compulsory");
      expect(() =>
        updateWrittenAttempt(state, edit(state, extra, "r"), start + 2)
      ).toThrow("compulsory");
      state = required.reduce(attempt, state);
      expect(state.work.map(w => w.id)).toEqual([...optional, ...required]);
      expect(
        updateWrittenAttempt(state, submit(state), start + 2).submission?.reason
      ).toBe("manual");
    }
  );

  it("preserves attempt order across paper, typed and sketch work and never replaces a used slot", () => {
    const empty = begin();
    const first = updateWrittenAttempt(
      empty,
      edit(empty, "f", "s1", "sketch"),
      start
    );
    const second = updateWrittenAttempt(first, edit(first, "g", "t1"), start);
    const full = ["b", "d", "e"].reduce(attempt, second);
    expect(attempt(full, "d")).toBe(full);
    expect(() => attempt(full, "a")).toThrow("Five attempts used");
    expect(() =>
      updateWrittenAttempt(full, edit(full, "c", "t2"), start + 2)
    ).toThrow();
    const typed = updateWrittenAttempt(full, edit(full, "f", "t3"), start + 2);
    const cleared = updateWrittenAttempt(
      typed,
      edit(typed, "f", "s2", "sketch"),
      start + 3
    );
    expect(cleared.work.map(w => w.id)).toEqual(["f", "g", "b", "d", "e"]);
    expect(cleared.work[0]).toEqual({
      id: "f",
      typedRevisionId: "t3",
      sketchRevisionId: "s2",
    });
    expect(full.work[0]).toEqual({
      id: "f",
      typedRevisionId: null,
      sketchRevisionId: "s1",
    });
    expect(empty.work).toEqual([]);
    expect(() => attempt(cleared, "c")).toThrow("Five attempts used");
  });

  it("rejects cross-attempt, invalid and stale changes without overwriting either medium", () => {
    const state = complete();
    const change = edit(state, "a", "r1");
    for (const invalid of [
      { ...change, attemptId: "run-2" },
      { ...change, revisionId: "" },
    ]) {
      expect(() => updateWrittenAttempt(state, invalid, start + 2)).toThrow();
    }
    const saved = updateWrittenAttempt(state, change, start + 2);
    expect(updateWrittenAttempt(saved, edit(saved, "a", "r1"), start + 3)).toBe(
      saved
    );
    expect(() =>
      updateWrittenAttempt(saved, edit(state, "a", "late"), start + 3)
    ).toThrow("Stale");
    expect(() => updateWrittenAttempt(saved, submit(state), start + 3)).toThrow(
      "Stale"
    );
    expect(saved.work[1].typedRevisionId).toBe("r1");
  });
});

describe("trusted time and submission recovery", () => {
  it("rejects unusable clocks and manual submission before five choices", () => {
    for (const time of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
      expect(() => startWrittenAttempt(attemptId, prompts, time)).toThrow(
        "time"
      );
    }
    const state = begin();
    expect(() => updateWrittenAttempt(state, resume, start - 1)).toThrow(
      "time"
    );
    expect(() => updateWrittenAttempt(state, submit(state), start)).toThrow(
      "Five attempts required"
    );
    expect(state.submission).toBeNull();
  });

  it("restores the original deadline after interruption and freezes at exactly 210 minutes", () => {
    const initial = begin();
    const saved = updateWrittenAttempt(
      initial,
      edit(initial, "g", "id-1"),
      deadline - 1
    );
    const restored: WrittenAttempt = JSON.parse(JSON.stringify(saved));
    expect(restored.deadlineMs).toBe(deadline);
    expect(updateWrittenAttempt(restored, resume, deadline - 1)).toBe(restored);
    const late = updateWrittenAttempt(
      restored,
      edit(restored, "g", "id-2"),
      deadline
    );
    expect(late.submission).toEqual({ atMs: deadline, reason: "deadline" });
    expect(late.work[0].typedRevisionId).toBe("id-1");
    expect(updateWrittenAttempt(restored, resume, deadline + 600_000)).toEqual(
      late
    );
    expect(updateWrittenAttempt(restored, submit(restored), deadline)).toEqual(
      late
    );
    expect(updateWrittenAttempt(late, resume, deadline + 1)).toBe(late);
    expect(() =>
      updateWrittenAttempt(late, edit(late, "g", "id-3"), deadline + 1)
    ).toThrow("submitted");
  });

  it("retries an interrupted submit and a lost acknowledgement with one host write", () => {
    const initial = complete();
    const request = submit(initial);
    let now = deadline - 10;
    const host = syntheticHost(initial, () => now);
    host.prepare(request); // Interrupted before persistence.
    expect(host.writes).toBe(0);
    now = deadline - 5;
    const retry = host.prepare(request);
    now = deadline - 2;
    const competing = host.prepare(request);
    retry(); // Committed, acknowledgement lost.
    host.reload();
    now = deadline + 10;
    const recovered = host.prepare(request)();
    expect(competing()).toBe(recovered);
    expect(recovered.attemptId).toBe(attemptId);
    expect(recovered.submission).toEqual({
      atMs: deadline - 5,
      reason: "manual",
    });
    expect(recovered.work.map(w => w.id)).toEqual(["f", "a", "g", "d", "c"]);
    expect(host.writes).toBe(1);
    expect(() => host.prepare({ ...request, attemptId: "other" })).toThrow(
      "Wrong attempt"
    );
  });

  it.each([deadline - 1, deadline])(
    "rechecks time after an earlier edit wins a conflict with the read at %i",
    readAt => {
      const initial = complete();
      let now = deadline - 2;
      const host = syntheticHost(initial, () => now);
      const save = host.prepare(edit(initial, "a", "r2", "sketch"));
      now = readAt;
      const finalize = host.prepare(
        readAt < deadline ? submit(initial) : resume
      );
      save();
      now = deadline + 1;
      const result = finalize();
      expect(result.submission).toEqual({ atMs: deadline, reason: "deadline" });
      expect(result.work[1].sketchRevisionId).toBe("r2");
      expect(result.revision).toBe(initial.revision + 2);
      host.reload();
      expect(host.prepare(submit(initial))()).toEqual(result);
      expect(host.writes).toBe(2);
    }
  );
});

describe("post-submission self-marking", () => {
  it.each([
    [12.8, 65, false],
    [17.8, 70, true],
  ] as const)(
    "sums decimal marks at the threshold with %s points",
    (fourth, total, local) => {
      const state = complete();
      const final = updateWrittenAttempt(state, submit(state), deadline - 1);
      const scores = [10, 10.2, 16.4, fourth, 15.6];
      const marks = state.work.map(({ id }, i) => ({ id, points: scores[i] }));
      expect(selfMarkWrittenAttempt(final, marks)).toMatchObject({
        total,
        meetsNationalMark: true,
        meetsNunavutPracticeTarget: local,
      });
    }
  );

  it("accepts exact hundredths and rejects extra precision without rounding up", () => {
    const final = updateWrittenAttempt(complete(), resume, deadline);
    const points = [10.29, 12.2, 14.4, 12.5, 15.6];
    const marks = final.work.map(({ id }, i) => ({ id, points: points[i] }));
    expect(selfMarkWrittenAttempt(final, marks)).toMatchObject({
      total: 64.99,
      meetsNationalMark: false,
    });
    marks[0].points = 10.299;
    expect(() => selfMarkWrittenAttempt(final, marks)).toThrow(
      "at most two decimal places"
    );
  });

  it.each([
    [64.5, false, false],
    [65, true, false],
    [69.5, true, false],
    [70, true, true],
    [100, true, true],
  ] as const)(
    "compares %s marks with the separate practice thresholds",
    (total, national, local) => {
      const state = complete();
      const submitted = updateWrittenAttempt(
        state,
        submit(state),
        deadline - 1
      );
      const marks = state.work.map(({ id }, i) => ({
        id,
        points: Math.min(20, Math.max(0, total - 20 * i)),
      }));
      expect(() => selfMarkWrittenAttempt(state, marks)).toThrow(
        "Submit before"
      );
      const score = selfMarkWrittenAttempt(submitted, [...marks].reverse());
      expect(score).toMatchObject({
        attemptId,
        total,
        maximum: 100,
        attempted: marks,
        meetsNationalMark: national,
        meetsNunavutPracticeTarget: local,
      });
      expect(score.omitted.map(p => p.id)).toEqual(["b", "e"]);
    }
  );

  it("keeps omissions out of the marking list without reducing the denominator", () => {
    const form = prompts.map(p => ({ ...p, compulsory: p.id === "g" }));
    const blank = startWrittenAttempt(attemptId, form, start);
    const partial = attempt(blank, "c");
    const final = updateWrittenAttempt(partial, resume, deadline);
    const score = selfMarkWrittenAttempt(final, [{ id: "c", points: 20 }]);
    expect(score).toMatchObject({ total: 20, maximum: 100 });
    expect(score.omitted).toContainEqual({ id: "g", compulsory: true });
    expect(
      selfMarkWrittenAttempt(updateWrittenAttempt(blank, resume, deadline), [])
        .total
    ).toBe(0);
  });

  it("rejects missing, duplicate, unattempted and out-of-range marks", () => {
    const state = complete();
    const submitted = updateWrittenAttempt(state, submit(state), deadline - 1);
    const rest = state.work.slice(1).map(({ id }) => ({ id, points: 10 }));
    for (const invalid of [
      rest,
      [...rest, rest[0]],
      [...rest, { id: "b", points: 10 }],
      ...[-1, 21, NaN, Infinity].map(points => [...rest, { id: "f", points }]),
    ]) {
      expect(() => selfMarkWrittenAttempt(submitted, invalid)).toThrow();
    }
  });
});
