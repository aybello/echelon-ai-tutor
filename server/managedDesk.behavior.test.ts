import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createAuditSqlDatabase } from "./teams/auditSqlHarness";
import {
  organizations,
  organizationMembers,
  users,
  certificates,
  managedDeskAccounts,
  managedDeskPlans,
  managedDeskTasks,
  managedDeskBriefs,
  managedDeskRevisions,
  managedDeskFeedback,
  subscriptions,
} from "../drizzle/schema";
import { managedDeskRouter } from "./routers/managedDeskRouter";
import type { TrpcContext } from "./_core/context";
import type { DeskScope } from "../shared/managedDesk";

const fixture = vi.hoisted(() => ({ db: null as any, track: vi.fn() }));
vi.mock("./db", () => ({ getDb: async () => fixture.db }));
vi.mock("./analytics", () => ({ trackEvent: fixture.track }));
// mysql2 decodes native JSON values; SQLite/proxy returns text instead.
for (const column of [managedDeskAccounts.scope, managedDeskBriefs.sourceSnapshot, managedDeskRevisions.snapshot]) {
  column.mapFromDriverValue = (value: unknown) => (typeof value === "string" ? JSON.parse(value) : value);
}
const OWNER = "manager@example.test",
  ADMIN = "desk@example.test";
const context = (email: string | null = OWNER, extra: Record<string, unknown> = {}) =>
  ({ user: null, studentEmail: email, req: { headers: {}, cookies: {} }, res: {}, ...extra }) as unknown as TrpcContext;
const manager = () => managedDeskRouter.createCaller(context());
const admin = (id = 11) =>
  managedDeskRouter.createCaller(context(null, { user: { id, email: id === 11 ? ADMIN : "other-admin@example.test", role: "admin" } })).admin;
const scope = (): DeskScope => ({
  coveredMemberIds: [101],
  coveredCourseKeys: ["class1-water"],
  supervisorName: "Synthetic supervisor",
  escalationContact: OWNER,
  contactCadence: "weekly",
  maxFollowUps: 1,
  workingHours: "Weekdays 9–5",
  responseCommitment: "Two business days; not emergency support",
  reportDay: 15,
  exclusions: "No exam guarantees, regulatory filings, or new course seats",
});
const planInput = (expectedActorEmail = OWNER) => ({
  orgId: 1, expectedActorEmail,
  memberId: 101,
  courseKey: "class1-water",
  goal: "Review calculations",
  plannedWork: "Three sets of ten practice questions",
  weeklyMinutes: 60,
  targetDate: null,
  nextReviewAt: new Date("2040-02-01T12:00:00Z"),
  status: "not_assessed" as const,
  notes: "No current evidence assessed",
});
const taskInput = (expectedActorEmail = OWNER) => ({
  orgId: 1, expectedActorEmail,
  title: "Review the agreed work",
  ownerEmail: OWNER,
  dueAt: new Date("2040-02-01T12:00:00Z"),
  status: "open" as const,
  notes: "",
  sourceType: "general" as const,
  sourceId: null,
});
let close: () => void;
let locks: string[];
let beforeLockedOrg: (() => Promise<void>) | undefined;
beforeEach(async () => {
  const isolated = createAuditSqlDatabase();
  fixture.db = isolated.db;
  close = isolated.close;
  locks = [];
  beforeLockedOrg = undefined;
  fixture.track.mockReset();
  // Keep real Drizzle-generated predicates, transactions, JSON/date mapping and
  // uniqueness. Only unsupported SQLite lock syntax is removed. This does not
  // claim to validate MySQL row-lock isolation; a separate MySQL suite does.
  const session = (fixture.db as any).session,
    execute = session.client;
  session.client = async (query: string, params: unknown[], method: string) => {
    if (/for (share|update)/i.test(query)) locks.push(query);
    if (beforeLockedOrg && /from `organizations`.*for update/i.test(query)) {
      const hook = beforeLockedOrg;
      beforeLockedOrg = undefined;
      await hook();
    }
    try {
      return await execute(query.replace(/ for (share|update)\s*$/i, ""), params, method);
    } catch (error) {
      console.error("SQL adapter failure", error);
      throw error;
    }
  };
  for (const id of [1, 2])
    await fixture.db
      .insert(organizations)
      .values({
        id,
        name: `Synthetic utility ${id}`,
        managerEmail: id === 1 ? OWNER : "other@example.test",
        province: "ontario",
        tier: "all-access",
        status: "active",
        seatsTotal: 2,
        termEnd: new Date("2041-01-01T00:00:00Z"),
        billingType: "invoice",
      });
  await fixture.db.insert(users).values([
    { id: 11, openId: "synthetic-admin", email: ADMIN, role: "admin" },
    { id: 12, openId: "synthetic-other-admin", email: "other-admin@example.test", role: "admin" },
  ]);
  await fixture.db.insert(organizationMembers).values([
    { id: 101, orgId: 1, email: "operator@example.test", name: "Synthetic operator", role: "operator", status: "assigned", courseKey: "class1-water" },
    { id: 201, orgId: 2, email: "foreign@example.test", role: "operator", status: "assigned", courseKey: "class1-water" },
  ]);
  await fixture.db.insert(certificates).values([
    {
      id: 301,
      organizationId: 1,
      operatorName: "Synthetic",
      certificateType: "Water",
      certificateNumber: "TEST-1",
      expiresAt: new Date("2040-03-01T00:00:00Z"),
    },
    {
      id: 302,
      organizationId: 2,
      operatorName: "Foreign",
      certificateType: "Foreign private",
      certificateNumber: "TEST-2",
      expiresAt: new Date("2040-03-01T00:00:00Z"),
    },
  ]);
});
afterEach(() => {
  close();
  vi.clearAllMocks();
});
async function activate() {
  const account = await manager().saveScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 0, scope: scope() });
  return manager().confirmScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: account.version });
}
async function claimed() {
  await activate();
  return admin().claimAccount({ orgId: 1, expectedActorEmail: ADMIN, expectedVersion: 2 });
}
describe("managed desk actual SQL behavior", () => {
  it("rejects anonymous and assessment-only identities before any data access", async () => {
    await expect(managedDeskRouter.createCaller(context(null)).dashboard({ orgId: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const applicant = context(OWNER, { assessmentOnlySession: { candidateEmail: OWNER }, assessmentOnlyHasLearnerAccess: false });
    await expect(managedDeskRouter.createCaller(applicant).saveScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 0, scope: scope() })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(managedDeskRouter.createCaller(applicant).admin.accounts({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("allows a manager to initialize, confirm and work without assigning internal help or changing seats", async () => {
    const members = await fixture.db.select().from(organizationMembers);
    expect(await manager().dashboard({ orgId: 1 })).toMatchObject({ account: null, internalHelpPending: true, pricing: "free", delivery: "in_app_only" });
    const active = await activate();
    expect(active).toMatchObject({ state: "active", version: 2, serviceOwnerUserId: null, scopeConfirmedByEmail: OWNER });
    expect(active.scopeConfirmedAt).toBeInstanceOf(Date);
    const plan = await manager().createPlan(planInput());
    expect(plan).toMatchObject({ version: 1, memberId: 101 });
    expect((await manager().createTask({ ...taskInput(), sourceType: "plan", sourceId: plan.id })).createdAt).toBeInstanceOf(Date);
    expect(await fixture.db.select().from(organizationMembers)).toEqual(members);
    expect(await fixture.db.select().from(subscriptions)).toEqual([]);
    expect(locks.some(q => /organizations.*for update/.test(q))).toBe(true);
  });
  it("rejects cross-org manager selectors and scope member/course IDs", async () => {
    await expect(manager().dashboard({ orgId: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(manager().saveScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 0, scope: { ...scope(), coveredMemberIds: [201] } })).rejects.toThrow(/operator/);
    await expect(manager().saveScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 0, scope: { ...scope(), coveredCourseKeys: ["class4-water"] } })).rejects.toThrow(/course/);
    expect(await fixture.db.select().from(managedDeskAccounts)).toEqual([]);
  });
  it("never infers courses from default seats or malformed explicit assignments", async () => {
    await fixture.db.update(organizationMembers).set({ courseKey: null, courseKeys: null }).where(eq(organizationMembers.id, 101));
    await expect(activate()).rejects.toThrow(/course/);
    await fixture.db.update(organizationMembers).set({ courseKey: "class1-water", courseKeys: "invalid json" }).where(eq(organizationMembers.id, 101));
    await expect(activate()).rejects.toThrow(/course/);
  });
  it("requires manager confirmation and resets it when scope changes", async () => {
    const account = await activate();
    await manager().saveScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: account.version, scope: scope() });
    await expect(manager().createPlan(planInput())).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });
  it("rejects stale plan writes and inserts immutable revision history only on success", async () => {
    await activate();
    const plan = await manager().createPlan(planInput());
    const { memberId: _, courseKey: __, ...fields } = planInput();
    await manager().updatePlan({ ...fields, id: plan.id, expectedVersion: 1, goal: "Reviewed goal" });
    await expect(manager().updatePlan({ ...fields, id: plan.id, expectedVersion: 1, goal: "Stale overwrite" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await fixture.db.select().from(managedDeskPlans))[0]).toMatchObject({ goal: "Reviewed goal", version: 2 });
    const history = await fixture.db.select().from(managedDeskRevisions).where(eq(managedDeskRevisions.entityType, "plan"));
    expect(history.map((r: any) => r.version)).toEqual([1, 2]);
    expect(history[0].snapshot.goal).toBe("Review calculations");
  });
  it("rechecks organization ownership/lifecycle under lock after normal manager resolution", async () => {
    await activate();
    beforeLockedOrg = () => fixture.db.update(organizations).set({ managerEmail: "changed@example.test" }).where(eq(organizations.id, 1));
    await expect(manager().createPlan(planInput())).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await fixture.db.select().from(managedDeskPlans)).toEqual([]);
  });
  it("rechecks delegated membership under lock and permits a valid course-free delegate", async () => {
    await fixture.db
      .insert(organizationMembers)
      .values({ id: 111, orgId: 1, email: "delegate@example.test", role: "delegated_manager", status: "assigned", courseKey: null, courseKeys: null });
    const delegate = managedDeskRouter.createCaller(context("delegate@example.test"));
    expect((await delegate.dashboard({ orgId: 1 })).orgId).toBe(1);
    beforeLockedOrg = () => fixture.db.update(organizationMembers).set({ status: "revoked" }).where(eq(organizationMembers.id, 111));
    await expect(delegate.saveScope({ orgId: 1, expectedActorEmail: "delegate@example.test", expectedVersion: 0, scope: scope() })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it.each(["revoked", "course_removed"])("rejects a plan write after current membership becomes %s", async state => {
    await activate();
    await fixture.db
      .update(organizationMembers)
      .set(state === "revoked" ? { status: "revoked" } : { courseKey: "class4-water" })
      .where(eq(organizationMembers.id, 101));
    await expect(manager().createPlan(planInput())).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("pauses managed work but leaves independent courses/members intact and can reconfirm", async () => {
    await activate();
    const plan = await manager().createPlan(planInput());
    const members = await fixture.db.select().from(organizationMembers);
    const paused = await manager().setServiceState({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 2, state: "paused" });
    expect(paused.scopeConfirmedAt).toBeNull();
    await expect(manager().createTask(taskInput())).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(manager().createPlan(planInput())).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(await fixture.db.select().from(organizationMembers)).toEqual(members);
    expect((await fixture.db.select().from(managedDeskPlans))[0].id).toBe(plan.id);
    expect((await manager().confirmScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 3 })).state).toBe("active");
  });
  it("restricts task owners and all foreign source/entity IDs", async () => {
    await activate();
    await expect(manager().createTask({ ...taskInput(), ownerEmail: "arbitrary@example.test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(manager().createTask({ ...taskInput(), sourceType: "certificate", sourceId: "302" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const { sourceType: _, sourceId: __, ...fields } = taskInput();
    await fixture.db
      .insert(managedDeskTasks)
      .values({ ...taskInput(), id: "00000000-0000-4000-8000-000000000001", orgId: 2, version: 1, createdAt: new Date(), updatedAt: new Date() });
    await expect(manager().updateTask({ ...fields, id: "00000000-0000-4000-8000-000000000001", expectedVersion: 1 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(manager().updatePlan({ ...planInput(), id: "00000000-0000-4000-8000-000000000002", expectedVersion: 1 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect((await manager().createTask({ ...taskInput(), sourceType: "certificate", sourceId: "301" })).sourceId).toBe("301");
  });
  it("discloses only account routing metadata to unassigned admins, never learner PII", async () => {
    await activate();
    const rows = await admin().accounts({});
    expect(Object.keys(rows[0]).sort()).toEqual(
      ["orgId", "organizationName", "organizationStatus", "state", "serviceOwnerUserId", "serviceOwnerEmail", "version"].sort()
    );
    expect(JSON.stringify(rows)).not.toContain("operator@example.test");
    await expect(admin().getAccount({ orgId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(admin().createPlan(planInput(ADMIN))).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(admin().saveScope({ orgId: 1, expectedActorEmail: ADMIN, expectedVersion: 2, scope: scope() })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const claim = await admin().claimAccount({ orgId: 1, expectedActorEmail: ADMIN, expectedVersion: 2 });
    expect(claim.serviceOwnerUserId).toBe(11);
    await expect(admin(12).claimAccount({ orgId: 1, expectedActorEmail: "other-admin@example.test", expectedVersion: 3 })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(admin(12).getAccount({ orgId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("rechecks the current DB admin role for previously assigned staff", async () => {
    await claimed();
    await fixture.db.update(users).set({ role: "user" }).where(eq(users.id, 11));
    await expect(admin().getAccount({ orgId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(admin().createTask(taskInput(ADMIN))).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(admin().accounts({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("publishes only reviewed in-app text with frozen source/approved version readback", async () => {
    await claimed();
    await manager().createPlan(planInput());
    await manager().createTask(taskInput());
    const draft = await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" });
    expect(draft.body).toContain("not an exam-readiness decision");
    expect(draft.sourceSnapshot.certificates.map(c => c.id)).toEqual([301]);
    expect((await manager().dashboard({ orgId: 1 })).briefs).toEqual([]);
    const edited = await admin().updateBrief({ orgId: 1, expectedActorEmail: ADMIN, id: draft.id, expectedVersion: 1, body: "Reviewed: please confirm the study schedule." });
    const published = await admin().publishBrief({ orgId: 1, expectedActorEmail: ADMIN, id: draft.id, expectedVersion: edited.version, approved: true });
    expect(published).toMatchObject({ status: "published", version: 3, approvedByEmail: ADMIN, body: edited.body });
    expect(published.publishedAt).toBeInstanceOf(Date);
    await fixture.db
      .update(certificates)
      .set({ expiresAt: new Date("2042-01-01T00:00:00Z") })
      .where(eq(certificates.id, 301));
    await expect(admin().updateBrief({ orgId: 1, expectedActorEmail: ADMIN, id: draft.id, expectedVersion: 3, body: "Forbidden overwrite" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(admin().publishBrief({ orgId: 1, expectedActorEmail: ADMIN, id: draft.id, expectedVersion: 3, approved: true })).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await manager().dashboard({ orgId: 1 })).briefs[0]).toEqual(published);
    await expect(admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("blocks stale or paused publication and keeps manager feedback assigned-admin-only", async () => {
    await claimed();
    const draft = await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" });
    await expect(admin().publishBrief({ orgId: 1, expectedActorEmail: ADMIN, id: draft.id, expectedVersion: 0, approved: true })).rejects.toMatchObject({ code: "CONFLICT" });
    await manager().setServiceState({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 3, state: "paused" });
    await expect(admin().publishBrief({ orgId: 1, expectedActorEmail: ADMIN, id: draft.id, expectedVersion: 1, approved: true })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await manager().feedback({ orgId: 1, expectedActorEmail: OWNER, rating: 4, comment: "Useful source references" });
    expect((await admin().getAccount({ orgId: 1 })).feedback[0]).toMatchObject({ actorEmail: OWNER, rating: 4 });
    expect(await manager().dashboard({ orgId: 1 })).not.toHaveProperty("feedback");
  });
  it("records controlled announcement events only after scoped manager authorization", async () => {
    const event = { orgId: 1, event: "exposure" as const, source: "card" as const, announcementId: "training-desk-v1" as const };
    expect(await manager().announcementEvent(event)).toEqual({ accepted: true });
    expect(fixture.track).toHaveBeenCalledWith("feature_announcement_exposure", expect.objectContaining({ orgId: 1, email: OWNER }));
    await expect(manager().announcementEvent({ ...event, orgId: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(manager().announcementEvent({ ...event, email: "spoof@example.test" } as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(fixture.track).toHaveBeenCalledTimes(1);
  });
  it("rolls back entity updates when revision insert fails and sanitizes unavailable storage errors", async () => {
    await activate();
    const session = (fixture.db as any).session,
      execute = session.client;
    session.client = (query: string, params: unknown[], method: string) => {
      if (/insert into `managed_desk_revisions`/.test(query)) throw new Error("private DB location");
      return execute(query, params, method);
    };
    await expect(manager().createPlan(planInput())).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", message: expect.not.stringContaining("private") });
    expect(await fixture.db.select().from(managedDeskPlans)).toEqual([]);
  });
  it("returns the authorized actor on private reads for owner, delegate and assigned admin", async () => {
    await claimed();
    await fixture.db
      .insert(organizationMembers)
      .values({ id: 111, orgId: 1, email: "delegate@example.test", role: "delegated_manager", status: "assigned", courseKey: null, courseKeys: null });
    expect((await manager().dashboard({ orgId: 1 })).actorEmail).toBe(OWNER);
    expect((await managedDeskRouter.createCaller(context("delegate@example.test")).dashboard({ orgId: 1 })).actorEmail).toBe("delegate@example.test");
    expect((await admin().getAccount({ orgId: 1 })).actorEmail).toBe(ADMIN);
  });
  it("rejects every A-render/B-submit manager write before feedback, confirmation or revision changes", async () => {
    await claimed();
    const plan = await manager().createPlan(planInput());
    const task = await manager().createTask(taskInput());
    await fixture.db.insert(organizationMembers).values({ id: 111, orgId: 1, email: "delegate@example.test", role: "delegated_manager", status: "assigned", courseKey: null, courseKeys: null });
    const rendered = await manager().dashboard({ orgId: 1 });
    const b = managedDeskRouter.createCaller(context("delegate@example.test"));
    expect((await b.dashboard({ orgId: 1 })).actorEmail).toBe("delegate@example.test");
    const before = await Promise.all([managedDeskAccounts, managedDeskPlans, managedDeskTasks, managedDeskBriefs, managedDeskRevisions, managedDeskFeedback].map(table => fixture.db.select().from(table)));
    const binding = { orgId: 1, expectedActorEmail: rendered.actorEmail, expectedVersion: rendered.account!.version };
    const writes = [
      () => b.feedback({ ...binding, rating: 5, comment: "A's unsent draft" }),
      () => b.confirmScope(binding),
      () => b.saveScope({ ...binding, scope: scope() }),
      () => b.setServiceState({ ...binding, state: "paused" }),
      () => b.createPlan(planInput(rendered.actorEmail)),
      () => b.updatePlan({ ...planInput(rendered.actorEmail), id: plan.id, expectedVersion: plan.version }),
      () => b.createTask(taskInput(rendered.actorEmail)),
      () => b.updateTask({ ...taskInput(rendered.actorEmail), id: task.id, expectedVersion: task.version }),
    ];
    for (const write of writes) await expect(write()).rejects.toMatchObject({ code: "FORBIDDEN", message: expect.stringContaining("account has changed") });
    expect(await Promise.all([managedDeskAccounts, managedDeskPlans, managedDeskTasks, managedDeskBriefs, managedDeskRevisions, managedDeskFeedback].map(table => fixture.db.select().from(table)))).toEqual(before);
    // A fresh B read permits B's own write, never grants authority from A's input.
    await b.feedback({ orgId: 1, expectedActorEmail: "delegate@example.test", rating: 4, comment: "B's fresh feedback" });
    expect((await fixture.db.select().from(managedDeskFeedback))[0].actorEmail).toBe("delegate@example.test");
  });
  it("requires an explicit matching actor on every admin write and strips the precondition from stored records", async () => {
    await claimed();
    const plan = await manager().createPlan(planInput());
    const task = await manager().createTask(taskInput());
    const brief = await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" });
    const binding = { orgId: 1, expectedActorEmail: "old-admin@example.test", expectedVersion: 3 };
    const before = await Promise.all([managedDeskAccounts, managedDeskPlans, managedDeskTasks, managedDeskBriefs, managedDeskRevisions, managedDeskFeedback].map(table => fixture.db.select().from(table)));
    const writes = [
      () => admin().claimAccount(binding),
      () => admin().saveScope({ ...binding, scope: scope() }),
      () => admin().setServiceState({ ...binding, state: "paused" }),
      () => admin().createPlan(planInput(binding.expectedActorEmail)),
      () => admin().updatePlan({ ...planInput(binding.expectedActorEmail), id: plan.id, expectedVersion: plan.version }),
      () => admin().createTask(taskInput(binding.expectedActorEmail)),
      () => admin().updateTask({ ...taskInput(binding.expectedActorEmail), id: task.id, expectedVersion: task.version }),
      () => admin().draftBrief({ ...binding, period: "2040-02" }),
      () => admin().updateBrief({ ...binding, id: brief.id, expectedVersion: brief.version, body: "Old actor draft" }),
      () => admin().publishBrief({ ...binding, id: brief.id, expectedVersion: brief.version, approved: true }),
    ];
    for (const write of writes) await expect(write()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(manager().feedback({ orgId: 1, rating: 5, comment: "Missing identity" } as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await Promise.all([managedDeskAccounts, managedDeskPlans, managedDeskTasks, managedDeskBriefs, managedDeskRevisions, managedDeskFeedback].map(table => fixture.db.select().from(table)))).toEqual(before);
    expect(plan).not.toHaveProperty("expectedActorEmail");
    expect(task).not.toHaveProperty("expectedActorEmail");
    expect(JSON.stringify(before[4])).not.toContain("expectedActorEmail");
  });
  it("drafts despite more than twenty thousand characters of old closed history", async () => {
    await claimed();
    for (let i = 0; i < 50; i++) {
      const task = await manager().createTask({ ...taskInput(), title: `${i} ${"Closed work ".repeat(40)}`, status: "completed" });
      await fixture.db
        .update(managedDeskTasks)
        .set({ updatedAt: new Date("2039-12-01T12:00:00Z") })
        .where(eq(managedDeskTasks.id, task.id));
    }
    const draft = await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" });
    expect(draft.body.length).toBeLessThanOrEqual(20000);
    expect(draft.sourceSnapshot.tasks).toEqual([]);
  });
  it("bounds prose independently while retaining all included current source references", async () => {
    await claimed();
    for (let i = 0; i < 50; i++) await manager().createTask({ ...taskInput(), title: `${i} ${"Active work ".repeat(40)}` });
    const draft = await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" });
    expect(draft.body.length).toBeLessThanOrEqual(20000);
    expect(draft.body).toContain("Narrative shortened");
    expect(draft.sourceSnapshot.tasks).toHaveLength(50);
  });
  it("excludes a plan-linked task after scope narrows and excludes old closed records", async () => {
    await fixture.db
      .insert(organizationMembers)
      .values({ id: 102, orgId: 1, email: "second@example.test", role: "operator", status: "assigned", courseKey: "class2-water" });
    const both = await manager().saveScope({
      orgId: 1, expectedActorEmail: OWNER,
      expectedVersion: 0,
      scope: { ...scope(), coveredMemberIds: [101, 102], coveredCourseKeys: ["class1-water", "class2-water"] },
    });
    await manager().confirmScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: both.version });
    await admin().claimAccount({ orgId: 1, expectedActorEmail: ADMIN, expectedVersion: 2 });
    const excluded = await manager().createPlan({ ...planInput(), memberId: 102, courseKey: "class2-water" });
    const task = await manager().createTask({ ...taskInput(), title: "Excluded operator private task", sourceType: "plan", sourceId: excluded.id });
    const closed = await manager().createTask({ ...taskInput(), title: "Completed this month", status: "completed" });
    await fixture.db
      .update(managedDeskTasks)
      .set({ updatedAt: new Date("2040-01-10T12:00:00Z") })
      .where(eq(managedDeskTasks.id, closed.id));
    const narrow = await manager().saveScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: 3, scope: scope() });
    await manager().confirmScope({ orgId: 1, expectedActorEmail: OWNER, expectedVersion: narrow.version });
    const draft = await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-01" });
    expect(draft.sourceSnapshot.plans.some(p => p.id === excluded.id)).toBe(false);
    expect(draft.sourceSnapshot.tasks.some(t => t.id === task.id)).toBe(false);
    expect(draft.sourceSnapshot.tasks.map(t => t.id)).toEqual([closed.id]);
    expect(draft.body).not.toContain("Excluded operator");
    expect((await admin().draftBrief({ orgId: 1, expectedActorEmail: ADMIN, period: "2040-02" })).sourceSnapshot.tasks).toEqual([]);
  });
});
