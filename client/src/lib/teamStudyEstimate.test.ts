import { describe, expect, it } from "vitest";
import { teamStudyEstimate } from "./teamStudyEstimate";

describe("the team's average study estimate", () => {
  it("says there is no practice only when there is none", () => {
    expect(teamStudyEstimate({ avgReadiness: 0, practiceRecorded: false })).toEqual({ value: "—", sub: "No practice recorded yet", accent: "text-slate-500" });
  });

  it("keeps a real 0% when one operator on a large team has started", () => {
    // One light session among 60 operators averages to zero, but it did happen.
    expect(teamStudyEstimate({ avgReadiness: 0, practiceRecorded: true })).toEqual({ value: "0%", sub: "across all operators", accent: "text-slate-500" });
  });

  it.each([[1, "text-red-600"], [49, "text-red-600"], [50, "text-amber-600"], [74, "text-amber-600"], [75, "text-green-600"], [100, "text-green-600"]])("colours %i%%", (avgReadiness, accent) => {
    expect(teamStudyEstimate({ avgReadiness, practiceRecorded: true })).toEqual({ value: `${avgReadiness}%`, sub: "across all operators", accent });
  });
});
