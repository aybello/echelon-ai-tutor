import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import {
  evaluateCanonicalDecisions,
  fallbackDebrief,
} from "./routers/incidentCommandRouter";
import { getStudyUtilityPageMeta } from "./studyUtilityPageMeta";

const optimalCedarRun = [
  { stepId: "source-shift", choiceId: "verify-optimize" },
  { stepId: "filter-breakthrough", choiceId: "isolate-filter" },
  { stepId: "disinfection-risk", choiceId: "ct-verify" },
  { stepId: "confirmation", choiceId: "escalate-document" },
  { stepId: "stabilize-controlled", choiceId: "recovery-gate" },
];

describe("Echelon Command canonical incident evaluation", () => {
  it("computes a perfect score only from server-owned scenario data", () => {
    const result = evaluateCanonicalDecisions("cedar-ridge-storm", optimalCedarRun);

    expect(result.commandScore).toBe(100);
    expect(result.optimalCalls).toBe(5);
    expect(result.decisions[0]).toMatchObject({
      stepTitle: "The source water changes",
      points: 20,
    });
  });

  it("requires the final development that matches the previous judgment branch", () => {
    const recordGapRun = [
      ...optimalCedarRun.slice(0, 3),
      { stepId: "confirmation", choiceId: "log-later" },
      { stepId: "stabilize-record-gap", choiceId: "reconstruct-escalate" },
    ];
    const result = evaluateCanonicalDecisions("cedar-ridge-storm", recordGapRun);

    expect(result.commandScore).toBe(86);
    expect(result.decisions[4].stepTitle).toBe("Leadership finds a record gap");
  });

  it("rejects a final step copied from a different branch", () => {
    const impossibleRun = [
      ...optimalCedarRun.slice(0, 3),
      { stepId: "confirmation", choiceId: "delete-alarm" },
      { stepId: "stabilize-controlled", choiceId: "recovery-gate" },
    ];

    expect(() => evaluateCanonicalDecisions("cedar-ridge-storm", impossibleRun)).toThrow(TRPCError);
  });

  it("rejects incomplete incident records", () => {
    expect(() => evaluateCanonicalDecisions("cedar-ridge-storm", optimalCedarRun.slice(0, 4))).toThrow("incomplete");
  });

  it("produces a complete deterministic, record-grounded fallback", () => {
    const evaluation = evaluateCanonicalDecisions("cedar-ridge-storm", optimalCedarRun);
    const result = fallbackDebrief(evaluation);

    expect(result.generatedBy).toBe("rules-engine");
    expect(result.verification.label).toBe("Deterministic record-grounded review");
    expect(result.summary).toContain("5 of 5 decisions");
    expect(result.summary).not.toMatch(/ready|remediation|improvement opportunity/i);
    expect(result.strengths).toHaveLength(2);
    expect(result.improvements).toHaveLength(2);
    for (const decision of evaluation.decisions) {
      expect(result.improvements.join(" ")).not.toContain(decision.consequence);
    }
    expect(result.nextDrill).toBe("Cedar Ridge Storm Response · Controlled recovery gate");
  });

  it("never presents a poor decision as a strength, including an all-zero run", () => {
    const evaluation = evaluateCanonicalDecisions("cedar-ridge-storm", [
      { stepId: "source-shift", choiceId: "wait" },
      { stepId: "filter-breakthrough", choiceId: "reduce-alarm" },
      { stepId: "disinfection-risk", choiceId: "trust-downstream" },
      { stepId: "confirmation", choiceId: "delete-alarm" },
      { stepId: "stabilize-audit-loss", choiceId: "omit-deletion" },
    ]);
    const review = fallbackDebrief(evaluation);
    expect(review.commandScore).toBe(0);
    expect(review.summary).toContain("0 of 5 decisions");
    expect(review.summary).not.toMatch(/strongest|ready|remediation/i);
    expect(review.strengths).toEqual([]);
    expect(review.improvements[0]).toContain(evaluation.decisions[0].consequence);
    expect(review.nextDrill).toBe("Cedar Ridge Storm Response · The source water changes");
  });

  it("coaches the weakest decision on the actual branch without reordering the record", () => {
    const evaluation = evaluateCanonicalDecisions("cedar-ridge-storm", [
      ...optimalCedarRun.slice(0, 3),
      { stepId: "confirmation", choiceId: "log-later" },
      { stepId: "stabilize-record-gap", choiceId: "process-only" },
    ]);
    const original = [...evaluation.decisions];
    const review = fallbackDebrief(evaluation);
    expect(review.decisions).toEqual(original);
    expect(review.strengths).toEqual(original.slice(0, 2).map(d => d.consequence));
    expect(review.improvements[0]).toContain(original[4].consequence);
    expect(review.improvements[1]).toContain("reconstruct the timeline from system records");
    expect(review.nextDrill).toBe("Cedar Ridge Storm Response · Leadership finds a record gap");
  });

  it("describes only the four available drinking water incidents on the public route", () => {
    const page = getStudyUtilityPageMeta().find(page => page.path === "/command")!;
    expect(page.description).toContain("four drinking water incidents");
    for (const topic of ["storm-related turbidity", "chemical dosing failure", "water main break", "boil water advisory"]) {
      expect(page.bodyHtml).toContain(topic);
    }
    expect(page.description + page.bodyHtml).not.toMatch(/wastewater|outages|checklists|underlying regulations/i);
  });
});
