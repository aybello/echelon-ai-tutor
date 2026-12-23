import { describe, it, expect } from "vitest";
import {
  assertDevice,
  transferForm,
  unpackTransfer,
  transferInput,
} from "./mockHandoff";
import {
  issueMockSession,
  mockOwner,
  mockSpecification,
} from "./mockExamSession";

const owner = mockOwner({ userId: 7, studentEmail: null });
const spec = mockSpecification("class1-water");
const form = transferForm(spec.courseKey);
const items = Array.from({ length: spec.count }, (_, i) => ({
  questionNum: i + 1,
  module: "Sampling",
  topic: null,
  difficulty: null,
  question: "Practice " + i,
  options: ["A", "B", "C", "D"],
  correctIndex: 1,
  explanation: "Restricted until marking",
  steps: null,
  tip: null,
  isCalc: false,
  diagramId: "clarifier",
}));
const progress = {
  currentIdx: 63,
  flagged: [3, 4],
  selected: items.map((_, i) => (i < 63 ? 1 : null)),
};
const issued = issueMockSession({
  ...spec,
  owner,
  preview: false,
  questionNums: items.map(q => q.questionNum),
  issuedQuestions: items,
  transferForm: form,
});
describe("signed mock handoff", () => {
  it("preserves question order, diagrams, place and original deadline without disclosing review data", () => {
    const loaded = unpackTransfer(owner, form, issued.token, progress);
    expect(loaded.deadline).toBe(issued.manifest.deadline);
    expect(loaded.progress).toEqual(progress);
    expect(loaded.questions[63]).toEqual({
      id: 64,
      module: "Sampling",
      options: items[63].options,
      question: "Practice 63",
      diagramId: "clarifier",
      diagramAlt: undefined,
    });
    expect(JSON.stringify(loaded.questions)).not.toMatch(
      /correctIndex|explanation|Restricted|scored/
    );
  });
  it("refuses wrong owners, scopes, deadlines, options, answer lengths, flags and keys", () => {
    expect(() =>
      unpackTransfer(
        mockOwner({ userId: 8, studentEmail: null }),
        form,
        issued.token,
        progress
      )
    ).toThrow();
    for (const wrong of [
      transferForm(spec.courseKey, "AZ"),
      transferForm(spec.courseKey, undefined, "D"),
      transferForm(spec.courseKey, undefined, undefined, true),
    ]) {
      expect(() =>
        unpackTransfer(owner, wrong, issued.token, progress)
      ).toThrow();
    }
    expect(() =>
      unpackTransfer(
        owner,
        form,
        issued.token,
        progress,
        issued.manifest.deadline
      )
    ).toThrow();
    for (const change of [
      { selected: [1] },
      { selected: items.map(() => 4) },
      { flagged: [1, 1] },
      { flagged: [100] },
      { currentIdx: 100 },
      { correctIndex: 2 },
    ])
      expect(() =>
        unpackTransfer(owner, form, issued.token, { ...progress, ...change })
      ).toThrow();
    expect(
      transferInput.safeParse({
        action: "save",
        progress,
        sessionToken: issued.token,
        courseKey: spec.courseKey,
        deadline: Date.now(),
      }).success
    ).toBe(false);
  });
  it("permits local or claimed sessions only on the current device and blocks stale submissions", () => {
    expect(() => assertDevice(undefined)).not.toThrow();
    expect(() => assertDevice({ device: null })).toThrow();
    expect(() => assertDevice({ device: "next" })).toThrow();
    expect(() => assertDevice({ device: "next" }, "stale")).toThrow();
    expect(() => assertDevice({ device: "next" }, "next")).not.toThrow();
    expect(() => assertDevice(undefined, "next")).toThrow();
  });
});
