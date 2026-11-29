import { describe, expect, it } from "vitest";
import {
  FEATURE_ANNOUNCEMENTS,
  TRAINING_DESK_ANNOUNCEMENT,
  selectFeatureAnnouncement,
  type FeatureAnnouncement,
} from "./featureAnnouncements";

const now = Date.parse("2026-11-29T12:00:00.000Z");
const candidate = (changes: Partial<FeatureAnnouncement> = {}): FeatureAnnouncement => ({ ...TRAINING_DESK_ANNOUNCEMENT, ...changes });

describe("feature announcement selection", () => {
  it("defines exactly one manager discovery announcement, not public release history", () => {
    expect(FEATURE_ANNOUNCEMENTS).toHaveLength(1);
    expect(selectFeatureAnnouncement({ audience: "manager", now })).toEqual(TRAINING_DESK_ANNOUNCEMENT);
    expect(TRAINING_DESK_ANNOUNCEMENT.target).toBe("/team?view=desk");
    expect(TRAINING_DESK_ANNOUNCEMENT.reassurance).toMatch(/free initially.*No surprise charges.*paid course access does not change/s);
    expect(Object.values(TRAINING_DESK_ANNOUNCEMENT).join(" ")).not.toMatch(/pilot|individual plan|automatically|automation/i);
  });

  it("does not invent learner features or allow unsupported applicant audiences", () => {
    expect(selectFeatureAnnouncement({ audience: "learner", now })).toBeNull();
    expect(selectFeatureAnnouncement({ audience: "applicant" as "manager", now })).toBeNull();
  });

  it("requires the caller's availability gate", () => {
    expect(selectFeatureAnnouncement({ audience: "manager", available: false, now })).toBeNull();
  });

  it.each([
    { active: false },
    { available: false },
    { startsAt: "2026-11-30T00:00:00Z" },
    { startsAt: "not-a-date" },
    { endsAt: "not-a-date" },
    { endsAt: new Date(now).toISOString() },
    { endsAt: "2026-11-28T00:00:00Z" },
    { audience: "learner" as const },
  ])("excludes ineligible entry %j", changes => {
    expect(selectFeatureAnnouncement({ audience: "manager", now, announcements: [candidate(changes)] })).toBeNull();
  });

  it("includes the exact start and excludes the exact end", () => {
    const entry = candidate({ startsAt: new Date(now).toISOString(), endsAt: new Date(now + 1).toISOString() });
    expect(selectFeatureAnnouncement({ audience: "manager", now, announcements: [entry] })).toEqual(entry);
    expect(selectFeatureAnnouncement({ audience: "manager", now: now + 1, announcements: [entry] })).toBeNull();
    expect(selectFeatureAnnouncement({ audience: "manager", now: NaN })).toBeNull();
  });

  it("selects the latest eligible entry without mutating its source", () => {
    const entries = [candidate({ id: "old", startsAt: "2026-11-28T00:00:00Z" }), candidate({ id: "new" }), candidate({ id: "future", startsAt: "2027-01-01T00:00:00Z" })];
    const original = [...entries];
    expect(selectFeatureAnnouncement({ audience: "manager", now, announcements: entries })?.id).toBe("new");
    expect(entries).toEqual(original);
  });
});
