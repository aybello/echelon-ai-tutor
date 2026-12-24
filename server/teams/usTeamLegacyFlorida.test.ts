import { describe, expect, it, vi } from "vitest";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { usSeatKeys } from "./usTeamAccess";

vi.mock("../../shared/usTeamLibrary", () => ({
  US_TEAM_LIBRARY: {
    "stream-wastewater": ["fl-wastewater-treatment-a"],
    "all-access": ["fl-wastewater-treatment-a"],
    "stream-water": ["fl-water-treatment-a"],
  },
}));
vi.mock("../commercialAvailability", () => ({
  MINIMUM_LIVE_QUESTION_COUNT: 100,
  currentUsTeamKeys: async (tier: keyof typeof US_TEAM_LIBRARY) => US_TEAM_LIBRARY[tier].slice(),
}));

const key = "fl-wastewater-treatment";
const email = "learner@example.test";
const now = new Date("2026-12-24T12:00:00Z");
const org = {
  province: "united-states", billingType: "stripe-us-12m", seatsTotal: 2,
  tier: "stream-wastewater", status: "active", stripeCustomerId: "cus_test", stripeSubscriptionId: "sub_test",
  termStart: new Date(+now - 60000), termEnd: new Date(+now + 60000),
};
const seat = {
  email, role: "operator", status: "assigned", revokedAt: null, courseKey: key,
  courseKeys: JSON.stringify([key]),
} as const;
function inventory(questionCount: number | string = 100, bankKey = key) {
  const groupBy = async () => [{ bankKey, questionCount }];
  return { select: vi.fn(() => ({ from: () => ({ where: () => ({ groupBy }) }) })) };
}

describe("combined Florida wastewater assignments after retirement from sale", () => {
  it.each(["stream-wastewater", "all-access"])("preserves only explicitly assigned keys in %s", async tier => {
    expect(await usSeatKeys(inventory("100"), { ...org, tier }, seat, email, now)).toEqual([key]);
    const mixed = { ...seat, courseKeys: JSON.stringify([key, key + "-a", key, key + "-b"]) };
    expect(await usSeatKeys(inventory(), { ...org, tier }, mixed, email, now)).toEqual([key + "-a", key]);
  });
  it("keeps the inventory threshold and rejects unrelated counts", async () => {
    for (const db of [inventory(99), inventory("NaN"), inventory(500, key + "-a")]) {
      expect(await usSeatKeys(db, org, seat, email, now)).toEqual([]);
    }
  });
  it("does not query the old bank without a paid, verified and explicit assignment", async () => {
    const db = inventory();
    for (const membership of [
      { ...seat, revokedAt: now }, { ...seat, courseKeys: null }, { ...seat, email: "other@example.test" },
      { ...seat, courseKey: key + "-a" }, { ...seat, courseKeys: "invalid" },
    ]) expect(await usSeatKeys(db, org, membership, email, now)).toEqual([]);
    for (const change of [{ tier: "stream-water" }, { termEnd: now }, { status: "past_due" }]) {
      expect(await usSeatKeys(db, { ...org, ...change }, seat, email, now)).toEqual([]);
    }
    expect(db.select).not.toHaveBeenCalled();
  });
});
