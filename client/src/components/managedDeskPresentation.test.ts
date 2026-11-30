import { describe, expect, it } from "vitest";
import { getAllCourses, getCourseByKey } from "@shared/courseRegistry";
import type { DeskPlan } from "@shared/managedDesk";
import { eligibleCourses, toggleMember, EMPTY_SCOPE, type DeskData } from "./managedDeskHelpers";
import { deskCourseLabel, deskTaskSourceLabel } from "./managedDeskPresentation";

const planId = "44444444-4444-4444-8444-444444444444";
const now = new Date("2026-11-29T00:00:00Z");
const makeData = (): DeskData => ({
  orgId: 7,
  actorEmail: "manager@example.test",
  organizationName: "Private Utility",
  pricing: "free",
  delivery: "in_app_only",
  account: null,
  members: [{ id: 1, name: "Operator", email: "operator@example.test", courseKeys: ["oit"] }],
  plans: [{
    id: planId, orgId: 7, memberId: 1, courseKey: "oit", version: 2,
    goal: "Practise safe sampling", plannedWork: "Review the saved sampling checklist", weeklyMinutes: 60,
    targetDate: null, nextReviewAt: now, status: "active", notes: "", createdAt: now, updatedAt: now,
  }],
  tasks: [],
  certificates: [{ id: 987654321, version: 5, certificateType: "Water Treatment Class 1", expiresAt: new Date("2027-02-03T00:00:00Z"), followUpStatus: "open" }],
  briefs: [],
  internalHelpPending: false,
});

describe("managed desk display-only labels", () => {
  it("uses the canonical registry display name for every known course", () => {
    for (const course of getAllCourses()) {
      expect(deskCourseLabel(course.courseKey)).toBe(course.displayName.replace(/\s*[—–]\s*/g, " · "));
    }
    expect(deskCourseLabel("oit")).toBe("OIT · Water Treatment");
    expect(deskCourseLabel("class1-water")).toBe("Class 1 Water Treatment");
  });

  it("does not guess names or expose unknown course keys, including noncanonical aliases", () => {
    for (const key of ["", "stale-course-private-key", "<script>private-key</script>", "class1"]) {
      expect(getCourseByKey(key)).toBeUndefined();
      expect(deskCourseLabel(key)).toBe("Course no longer in catalogue");
    }
  });

  it("does not alter assignment, scope, or eligibility when formatting canonical or unknown keys", () => {
    const members = [
      { id: 1, name: "Assigned", email: "assigned@example.test", courseKeys: ["oit", "stale-course"] },
      { id: 2, name: "Unselected", email: "unselected@example.test", courseKeys: ["class1-water"] },
      { id: 3, name: "No courses", email: "none@example.test", courseKeys: [] },
    ];
    const scope = { ...EMPTY_SCOPE, coveredMemberIds: [1], coveredCourseKeys: ["oit", "stale-course"] };
    const before = structuredClone({ members, scope });
    expect(eligibleCourses(members, [1])).toEqual(["oit", "stale-course"]);
    expect(eligibleCourses(members, [])).toEqual([]);
    for (const key of ["oit", "stale-course", "class1-water"]) deskCourseLabel(key);
    expect({ members, scope }).toEqual(before);
    expect(eligibleCourses(members, [1])).toEqual(["oit", "stale-course"]);
    expect(eligibleCourses(members, [])).toEqual([]);
    expect(toggleMember(scope, 3, members)).toBe(scope);
    expect(toggleMember(scope, 1, members)).toMatchObject({ coveredMemberIds: [], coveredCourseKeys: [] });
    expect(scope).toEqual(before.scope);
  });

  it("labels general work without requiring a linked record", () => {
    expect(deskTaskSourceLabel({ sourceType: "general", sourceId: null }, makeData())).toBe("General work");
  });

  it("resolves a study plan from this workspace's saved goal, not its ID or member ID", () => {
    const data = makeData();
    const source = { sourceType: "plan", sourceId: planId } as const;
    const label = deskTaskSourceLabel(source, data);
    expect(label).toBe("Study plan: Operator · OIT · Water Treatment · Practise safe sampling");
    expect(label).not.toContain(planId);
    const otherWorkspace = { ...makeData(), orgId: 8, plans: [{ ...data.plans[0], orgId: 8, goal: "Other workspace goal" } as DeskPlan] };
    expect(deskTaskSourceLabel(source, otherWorkspace)).toBe("Study plan: Operator · OIT · Water Treatment · Other workspace goal");
    expect(deskTaskSourceLabel(source, { ...data, plans: [] })).toBe("Linked study plan no longer available");
    expect(deskTaskSourceLabel(source, data)).toBe(label);
  });

  it("distinguishes matching plan goals by their saved operator and canonical course", () => {
    const data = makeData();
    data.members.push({ id: 2, name: "Second operator", email: "second@example.test", courseKeys: ["oit"] });
    data.plans.push(
      { ...data.plans[0], id: "55555555-5555-4555-8555-555555555555", memberId: 2 },
      { ...data.plans[0], id: "66666666-6666-4666-8666-666666666666", courseKey: "class1-water" },
    );
    const labels = data.plans.map(plan => deskTaskSourceLabel({ sourceType: "plan", sourceId: plan.id }, data));
    expect(new Set(labels).size).toBe(3);
    expect(labels).toEqual([
      "Study plan: Operator · OIT · Water Treatment · Practise safe sampling",
      "Study plan: Second operator · OIT · Water Treatment · Practise safe sampling",
      "Study plan: Operator · Class 1 Water Treatment · Practise safe sampling",
    ]);
    for (const plan of data.plans) for (const label of labels) expect(label).not.toContain(plan.id);
  });

  it("uses readable member-email and unavailable-context fallbacks without exposing raw IDs", () => {
    const data = makeData();
    data.members[0].name = null;
    expect(deskTaskSourceLabel({ sourceType: "plan", sourceId: planId }, data)).toBe("Study plan: operator@example.test · OIT · Water Treatment · Practise safe sampling");
    data.members = [];
    data.plans[0].courseKey = "private-old-course-key";
    expect(deskTaskSourceLabel({ sourceType: "plan", sourceId: planId }, data)).toBe("Study plan: Operator no longer assigned · Course no longer in catalogue · Practise safe sampling");
  });

  it("distinguishes visually identical plans without displaying their IDs, consistently across list order", () => {
    const data = makeData();
    const secondId = "55555555-5555-4555-8555-555555555555";
    data.plans.push({ ...data.plans[0], id: secondId });
    const first = { sourceType: "plan", sourceId: planId } as const;
    const second = { sourceType: "plan", sourceId: secondId } as const;
    const firstLabel = deskTaskSourceLabel(first, data);
    const secondLabel = deskTaskSourceLabel(second, data);
    expect(firstLabel).toBe("Study plan: Operator · OIT · Water Treatment · Practise safe sampling · Matching record 1 of 2");
    expect(secondLabel).toBe("Study plan: Operator · OIT · Water Treatment · Practise safe sampling · Matching record 2 of 2");
    expect(firstLabel).not.toBe(secondLabel);
    data.plans.reverse();
    expect(deskTaskSourceLabel(first, data)).toBe(firstLabel);
    expect(deskTaskSourceLabel(second, data)).toBe(secondLabel);
    for (const id of [planId, secondId]) {
      expect(firstLabel).not.toContain(id);
      expect(secondLabel).not.toContain(id);
    }
  });

  it("resolves a licence from the current register type and UTC expiry without its raw ID", () => {
    const data = makeData();
    const label = deskTaskSourceLabel({ sourceType: "certificate", sourceId: "987654321" }, data);
    expect(label).toBe("Water Treatment Class 1 · expiry Feb 3, 2027");
    expect(label).not.toContain("987654321");
    expect(data.certificates[0]).toMatchObject({ id: 987654321, version: 5, expiresAt: new Date("2027-02-03T00:00:00Z"), followUpStatus: "open" });
  });

  it("keeps final labels unique when a written goal copies a generated collision suffix", () => {
    const data = makeData();
    data.plans[0].goal = "Review";
    data.plans.push(
      { ...data.plans[0], id: "55555555-5555-4555-8555-555555555555" },
      { ...data.plans[0], id: "66666666-6666-4666-8666-666666666666", goal: "Review · Matching record 1 of 2" },
      { ...data.plans[0], id: "77777777-7777-4777-8777-777777777777", goal: "Review · Matching record 1 of 2 · Saved option 1" },
    );
    const labels = data.plans.map(plan => deskTaskSourceLabel({ sourceType: "plan", sourceId: plan.id }, data));
    expect(new Set(labels).size).toBe(data.plans.length);
    const before = new Map(data.plans.map((plan, index) => [plan.id, labels[index]]));
    data.plans.reverse();
    for (const plan of data.plans) expect(deskTaskSourceLabel({ sourceType: "plan", sourceId: plan.id }, data)).toBe(before.get(plan.id));
  });

  it("distinguishes identical licence types and expiries without raw IDs, consistently across list order", () => {
    const data = makeData();
    data.certificates.push({ ...data.certificates[0], id: 987654322 });
    const first = { sourceType: "certificate", sourceId: "987654321" } as const;
    const second = { sourceType: "certificate", sourceId: "987654322" } as const;
    const firstLabel = deskTaskSourceLabel(first, data);
    const secondLabel = deskTaskSourceLabel(second, data);
    expect(firstLabel).toBe("Water Treatment Class 1 · expiry Feb 3, 2027 · Matching record 1 of 2");
    expect(secondLabel).toBe("Water Treatment Class 1 · expiry Feb 3, 2027 · Matching record 2 of 2");
    expect(firstLabel).not.toBe(secondLabel);
    data.certificates.reverse();
    expect(deskTaskSourceLabel(first, data)).toBe(firstLabel);
    expect(deskTaskSourceLabel(second, data)).toBe(secondLabel);
    for (const id of ["987654321", "987654322"]) {
      expect(firstLabel).not.toContain(id);
      expect(secondLabel).not.toContain(id);
    }
  });

  it.each([null, "", "private-missing-record-id"])("uses explicit unavailable labels for missing source %j, without raw IDs", sourceId => {
    const data = makeData();
    expect(deskTaskSourceLabel({ sourceType: "plan", sourceId }, data)).toBe("Linked study plan no longer available");
    expect(deskTaskSourceLabel({ sourceType: "certificate", sourceId }, data)).toBe("Linked licence record no longer available");
  });

  it("does not mutate source records or versions while resolving labels", () => {
    const data = makeData();
    const before = structuredClone(data);
    deskTaskSourceLabel({ sourceType: "plan", sourceId: planId }, data);
    deskTaskSourceLabel({ sourceType: "certificate", sourceId: "987654321" }, data);
    deskTaskSourceLabel({ sourceType: "plan", sourceId: "missing" }, data);
    expect(data).toEqual(before);
  });
});
