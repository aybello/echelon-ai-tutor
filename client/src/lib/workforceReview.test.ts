import { describe, expect, it } from "vitest";
import {
  reviewWindow,
  upgradeReviews,
  workforceReview,
} from "./workforceReview";
describe("manager planning", () => {
  const op = {
    memberStatus: "assigned",
    totalAttempts: 12,
    mockExamsCompleted: 1,
    readinessScore: 85,
    weakestTopic: null,
  };
  it("prioritizes a course-specific exam risk before aggregate activity and drops revoked operators", () => {
    const result = workforceReview(
      [
        { ...op, id: 1, totalAttempts: 0 },
        { ...op, id: 2 },
        { ...op, id: 3, memberStatus: "revoked" },
      ],
      [
        { memberId: 2, daysUntilExam: 7, courseLabel: "Water" },
        { memberId: 2, daysUntilExam: 1, courseLabel: "Collection" },
      ]
    );
    expect(result.counts).toEqual([1, 1, 0, 0, 0]);
    expect(result.priorities[0].action).toContain("Collection");
  });
  const cert = {
    id: 1,
    operatorMemberId: 2,
    operatorName: "Operator",
    certificateType: "class-1-wastewater-treatment",
    certificateLabel: "Class 1",
    daysUntilExpiry: 4,
    rosterReviewStatus: "not_needed",
  };
  it("routes only linked, current credentials to the next level for the right province", () => {
    const records = [
      cert,
      { ...cert, id: 2, certificateType: "class-2-wastewater-treatment" },
    ];
    expect(
      upgradeReviews(records, new Set([2]), "on").map(x => x.href)
    ).toEqual(["/career?province=on&track=wastewater&level=class3"]);
    expect(upgradeReviews(records, new Set([1]), "on")).toEqual([]);
    expect(upgradeReviews(records, new Set([2]), "us")).toEqual([]);
    expect(
      upgradeReviews([{ ...cert, daysUntilExpiry: -1 }], new Set([2]), "on")
    ).toEqual([]);
    expect(
      upgradeReviews(
        [{ ...cert, rosterReviewStatus: "needs_review" }],
        new Set([2]),
        "on"
      )
    ).toEqual([]);
  });
  it("uses documented months only for planning", () => {
    expect(reviewWindow(36, "")).toContain("Confirm");
    expect(reviewWindow(36, "32")).toContain("4 mo");
    expect(reviewWindow(36, "36")).toContain("remaining requirements");
  });
});
