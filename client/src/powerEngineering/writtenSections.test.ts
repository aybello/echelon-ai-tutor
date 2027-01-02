import { describe, expect, it } from "vitest";
import {
  selfMarkWrittenAttempt,
  startWrittenAttempt,
  updateWrittenAttempt,
  WRITTEN_RULES as rules,
} from "./writtenAttempt";
import { writtenSections } from "./writtenSections";

function submitted(...marks: number[]) {
  const attemptId = "example";
  const prompts = Array.from({ length: rules.offered }, (_, i) => ({
    id: String(i),
  }));
  let state = startWrittenAttempt(attemptId, prompts, 0);
  const attempts = marks.map((points, i) => ({ id: String(i), points }));
  for (const { id } of attempts) {
    state = updateWrittenAttempt(
      state,
      { type: "attempt", attemptId, id, expectedRevision: state.revision },
      1
    );
  }
  const final = updateWrittenAttempt(
    state,
    { type: "resume", attemptId },
    state.deadlineMs
  );
  return selfMarkWrittenAttempt(final, attempts);
}

const guides = (...codes: string[]) =>
  codes.map((section, i) => ({ id: String(i), section }));

describe("written syllabus feedback", () => {
  it("joins by ID and compares proportions across repeated and grouped topics", () => {
    const score = submitted(12.01, 10.29, 0.01, 20, 20);
    const metadata = guides("1g", "1c and 1d", "1c and 1d", "1g", "1a");
    const result = writtenSections(score, metadata.reverse());
    expect(result?.rows.map(r => r.code)).toEqual(["1a", "1c and 1d", "1g"]);
    expect(result?.revisit).toEqual({
      code: "1c and 1d",
      title: "Non-flow processes for steam",
      points: 10.3,
      maximum: 40,
      attempts: 2,
    });
    expect(result?.rows[2].points).toBe(32.01);
    expect(result?.missing).toBe(0);
    expect(score.total).toBe(62.31);
  });

  it("picks the lower proportion even if that section earned more points", () => {
    const score = submitted(12, 10, 9);
    const result = writtenSections(score, guides("2c", "2a", "2a"));
    expect(result?.revisit?.code).toBe("2a");
    expect(result?.missing).toBe(2);
    expect(score.maximum).toBe(100);
    expect(score.omitted).toHaveLength(4);
  });

  it("breaks ties by syllabus order regardless of attempt order", () => {
    const result = writtenSections(
      submitted(11.09, 10.29, 11.89),
      guides("3d-1", "3b-2", "3b-2")
    );
    expect(result?.revisit?.code).toBe("3b-2");
  });

  it("distinguishes a skipped place from an attempted zero", () => {
    expect(writtenSections(submitted(), [])).toEqual({ rows: [], missing: 5 });
    const partial = writtenSections(submitted(0), guides("4b"));
    expect(partial?.missing).toBe(4);
    expect(partial?.revisit).toMatchObject({ code: "4b", points: 0 });
  });

  it("never flags a perfect section, including on an incomplete paper", () => {
    const perfect = writtenSections(submitted(20, 20), guides("5a", "5b"));
    expect(perfect?.rows).toHaveLength(2);
    expect(perfect?.missing).toBe(3);
    expect(perfect?.revisit).toBeUndefined();
    const full = writtenSections(
      submitted(20, 20, 20, 20, 20),
      guides("6a", "6d", "6g and 6h", "6g and 6h", "6j")
    );
    expect(full?.missing).toBe(0);
    expect(full?.revisit).toBeUndefined();
  });

  it("withholds partial or mismatched feedback without changing the score", () => {
    const score = submitted(10, 12);
    expect(writtenSections(null, guides("1a", "1b"))).toBeUndefined();
    expect(writtenSections(score)).toBeUndefined();
    for (const metadata of [
      [{ id: "0" }, { id: "1", section: "1b" }],
      guides("1a"),
      guides("1a", "1b", "1g"),
      guides("1a", "unknown"),
      guides("1a", "2a"),
      guides("7a", "7b"),
      [...guides("1a"), ...guides("1b")],
      [...guides("1a"), { id: "5", section: "1b" }],
    ]) {
      expect(writtenSections(score, metadata)).toBeUndefined();
    }
    expect(score.total).toBe(22);
  });
});
