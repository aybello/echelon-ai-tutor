import { describe, expect, it } from "vitest";
import {
  cases,
  caseIds,
  cells,
  checkTolerance,
  evaluate,
  formatResidual as mg,
  residualReducer as send,
  start,
  type CaseId,
  type ResidualState,
} from "./residual";

const measure = (trial: CaseId) =>
  cells.reduce(
    (state, cell) => send(state, { type: "read", cell }),
    start(trial),
  );
const enter = (state: ResidualState, value: string) =>
  send(send(state, { type: "input", value }), { type: "check" });

describe("DPD field comparison", () => {
  it("keeps inspection independent from the blank, free and total reading sequence", () => {
    const first = start("mismatch");
    expect(send(first, { type: "input", value: "0.18" })).toBe(first);
    const wrong = send(first, { type: "select", cell: "total" });
    expect(send(wrong, { type: "read", cell: "total" })).toBe(wrong);
    expect(send(wrong, { type: "read", cell: "blank" })).toBe(wrong);
    const blank = send(first, { type: "read", cell: "blank" });
    expect(evaluate(blank)).toMatchObject({
      free: null,
      total: null,
      combined: null,
      delta: null,
      next: "free",
    });
    expect(send(blank, { type: "read", cell: "blank" })).toBe(blank);
    const free = send(blank, { type: "read", cell: "free" });
    expect(evaluate(free)).toMatchObject({
      free: 86,
      total: null,
      combined: null,
      delta: null,
      next: "total",
    });
    expect(send(free, { type: "answer", index: 1 })).toBe(free);
    const final = send(free, { type: "read", cell: "total" });
    expect(evaluate(final)).toMatchObject({
      free: 86,
      total: 104,
      combined: 18,
      delta: 44,
      unlocked: false,
    });
    expect(send(final, { type: "read", cell: "total" })).toBe(final);
  });
  it.each([
    "",
    "-0.18",
    "0.180",
    "18",
    "1.90",
    "0.1.8",
    "1.8e-1",
    "0.18mg/L",
    "0.179",
    "0,19",
    "NaN",
    "Infinity",
  ])("rejects %j as the first case answer", (value) => {
    const state = enter(measure("mismatch"), value);
    expect(evaluate(state).unlocked).toBe(false);
    expect(send(state, { type: "answer", index: 1 })).toBe(state);
  });
  it.each(["0.18", " 0,18 ", ".18", ",18"])(
    "accepts %j and exposes the free discrepancy",
    (value) => {
      const state = enter(measure("mismatch"), value);
      const e = evaluate(state);
      expect(e.unlocked).toBe(true);
      expect(e.delta).toBeGreaterThan(checkTolerance);
      expect(mg(e.delta!)).toBe("0.44");
      expect(e.trial.actions[e.trial.correct]).toContain("sample line");
      expect(send(state, { type: "input", value: "0" })).toBe(state);
    },
  );
  it("compares total to total for the chloraminated station", () => {
    const state = enter(measure("chloramine"), "1.65");
    expect(evaluate(state)).toMatchObject({
      online: 168,
      total: 172,
      free: 7,
      delta: 4,
      combined: 165,
      unlocked: true,
    });
    expect(evaluate(state).delta).toBeLessThanOrEqual(checkTolerance);
  });
  it("requires line delay alignment even after solving the difference", () => {
    const state = enter(measure("lag"), "0.08");
    expect(evaluate(state)).toMatchObject({
      online: 79,
      delta: null,
      unlocked: false,
      solved: true,
    });
    expect(evaluate(send(state, { type: "align" }))).toMatchObject({
      online: 120,
      delta: 3,
      unlocked: true,
      solved: true,
    });
  });
  it("holds an inverted pair without reporting zero or passing the comparison", () => {
    const state = measure("reversed");
    expect(evaluate(state)).toMatchObject({
      ready: true,
      reversed: true,
      combined: null,
      delta: null,
      unlocked: true,
    });
    expect(enter(state, "-0.22")).toBe(state);
    expect(enter(state, "0.00")).toBe(state);
    expect(cases.reversed.actions[cases.reversed.correct]).toContain("Hold");
  });
  it.each(caseIds)(
    "supports retries, locks a correct call and clears results on restart for %s",
    (id) => {
      const trial = cases[id];
      const state = enter(
        send(measure(id), { type: "align" }),
        mg(trial.total - trial.free),
      );
      expect(evaluate(state).unlocked).toBe(true);
      for (const index of [1.5, 3, -1, NaN])
        expect(send(state, { type: "answer", index })).toBe(state);
      const wrong = send(state, {
        type: "answer",
        index: (trial.correct + 1) % 3,
      });
      expect(wrong.choice).not.toBeNull();
      expect(wrong.choice).not.toBe(trial.correct);
      const done = send(wrong, { type: "answer", index: trial.correct });
      expect(done.choice).toBe(trial.correct);
      expect(send(done, { type: "answer", index: wrong.choice! })).toBe(done);
      expect(send(done, { type: "restart", trial: "lag" })).toEqual(
        start("lag"),
      );
    },
  );
});
