import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import { managedDeskRouter } from "../routers/managedDeskRouter";
import { organizations, organizationMembers, users, certificates, managedDeskRevisions, managedDeskAccounts, managedDeskPlans, managedDeskFeedback } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";
import type { DeskScope } from "../../shared/managedDesk";

// No service, authorization, SQL builder, transaction, transport, or DB mocks.
// The parent runner must create a fresh disposable InnoDB echelon_ci database.
const enabled = !!process.env.DATABASE_URL && process.env.ECHELON_TEST_DATABASE === "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE";
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
let db: Db;
const DAY = 86_400_000;
const context = (email: string | null, user: Record<string, unknown> | null = null) => ({ user, studentEmail: email, req: { headers: {}, cookies: {} }, res: {}, assessmentOnlySession: null }) as unknown as TrpcContext;
async function fixture() {
  const token = randomUUID(), email = `manager-${token}@example.test`, operator = `operator-${token}@example.test`, adminEmail = `admin-${token}@example.test`;
  const [{ id: orgId }] = await db.insert(organizations).values({ name: "Disposable synthetic managed desk", managerEmail: email, province: "ontario", status: "active", billingType: "invoice", seatsTotal: 1, termEnd: new Date(Date.now() + 30 * DAY) }).$returningId();
  const [{ id: memberId }] = await db.insert(organizationMembers).values({ orgId, email: operator, role: "operator", status: "assigned", courseKey: "class1-water" }).$returningId();
  const [{ id: adminId }] = await db.insert(users).values({ openId: `managed-test-${token}`, email: adminEmail, role: "admin" }).$returningId();
  const [{ id: certificateId }] = await db.insert(certificates).values({ organizationId: orgId, operatorMemberId: memberId, operatorName: "Synthetic operator", certificateType: "Water", certificateNumber: `TEST-${token}`, expiresAt: new Date(Date.now() + 45 * DAY) }).$returningId();
  const ctx = context(email), adminCtx = context(null, { id: adminId, email: adminEmail, role: "admin" });
  const manager = managedDeskRouter.createCaller(ctx), admin = managedDeskRouter.createCaller(adminCtx).admin;
  const scope: DeskScope = { coveredMemberIds: [memberId], coveredCourseKeys: ["class1-water"], supervisorName: "Synthetic supervisor", escalationContact: email, contactCadence: "weekly", maxFollowUps: 1, workingHours: "Weekdays 9–5", responseCommitment: "Two business days; no emergency support", reportDay: 15, exclusions: "No additional seats, regulatory filings or exam guarantees" };
  const plan = { orgId, expectedActorEmail: email, memberId, courseKey: "class1-water", goal: "Review calculations", plannedWork: "Three practice sets", weeklyMinutes: 60, targetDate: null, nextReviewAt: new Date(Date.now() + DAY), status: "not_assessed" as const, notes: "No readiness judgment" };
  const task = { orgId, expectedActorEmail: email, title: "Review next action", ownerEmail: email, dueAt: new Date(Date.now() + DAY), status: "open" as const, notes: "", sourceType: "certificate" as const, sourceId: String(certificateId) };
  return { orgId, memberId, adminId, certificateId, email, adminEmail, ctx, adminCtx, manager, admin, scope, plan, task };
}
type Fixture = Awaited<ReturnType<typeof fixture>>;
async function activate(f: Fixture) {
  await f.manager.saveScope({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 0, scope: f.scope });
  return f.manager.confirmScope({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 1 });
}
async function claim(f: Fixture) { await activate(f); return f.admin.claimAccount({ orgId: f.orgId, expectedActorEmail: f.adminEmail, expectedVersion: 2 }); }

describe.skipIf(!enabled)("managed desk production service on disposable real MySQL/InnoDB", () => {
  beforeAll(async () => {
    if (!(globalThis as Record<string, unknown>).__echelonTestSafetyInstalled) throw new Error("Required safety preload missing");
    const target = new URL(process.env.DATABASE_URL!);
    if (target.protocol !== "mysql:" || target.hostname !== "127.0.0.1" || (target.port && target.port !== "3306") || target.pathname !== "/echelon_ci" || target.search || target.hash) throw new Error("Managed desk MySQL tests require disposable loopback echelon_ci only");
    const value = await getDb(); if (!value) throw new Error("Disposable MySQL unavailable"); db = value;
    const [rows] = await db.execute(sql`select TABLE_NAME as name, ENGINE as engine from information_schema.TABLES where TABLE_SCHEMA = database() and TABLE_NAME in ('organizations','managed_desk_accounts','managed_desk_plans','managed_desk_tasks','managed_desk_briefs','managed_desk_revisions','managed_desk_feedback')`);
    expect(rows).toHaveLength(7);
    expect((rows as unknown as { engine: string }[]).every(row => row.engine === "InnoDB")).toBe(true);
  }, 15_000);
  it("completes confirmed scope, plan, task, explicit owner, deterministic edit/review/publication and frozen readback", async () => {
    const f = await fixture(), members = await db.select().from(organizationMembers).where(eq(organizationMembers.orgId, f.orgId));
    await claim(f);
    const p = await f.manager.createPlan(f.plan); expect(p.createdAt).toBeInstanceOf(Date);
    const task = await f.manager.createTask(f.task); expect(task.sourceId).toBe(String(f.certificateId));
    const draft = await f.admin.draftBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, period: "2040-01" });
    expect(draft.sourceSnapshot.plans[0].id).toBe(p.id);
    expect(draft.sourceSnapshot.certificates[0].id).toBe(f.certificateId);
    expect((await f.manager.dashboard({ orgId: f.orgId })).briefs).toEqual([]);
    const edited = await f.admin.updateBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, id: draft.id, expectedVersion: 1, body: "Human reviewed supervisor decision: confirm schedule." });
    const published = await f.admin.publishBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, id: draft.id, expectedVersion: edited.version, approved: true });
    expect(published.publishedAt).toBeInstanceOf(Date);
    await db.update(certificates).set({ expiresAt: new Date(Date.now() + 365 * DAY) }).where(eq(certificates.id, f.certificateId));
    expect((await f.manager.dashboard({ orgId: f.orgId })).briefs).toEqual([published]);
    await expect(f.admin.updateBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, id: draft.id, expectedVersion: 3, body: "Forbidden" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(f.admin.publishBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, id: draft.id, expectedVersion: 3, approved: true })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await db.select().from(organizationMembers).where(eq(organizationMembers.orgId, f.orgId))).toEqual(members);
  });
  it("serializes concurrent same-version account edits so exactly one commits and one conflicts", async () => {
    const f = await fixture(); await activate(f);
    const result = await Promise.allSettled([
      f.manager.saveScope({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 2, scope: { ...f.scope, supervisorName: "First edit" } }),
      f.manager.saveScope({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 2, scope: { ...f.scope, supervisorName: "Second edit" } }),
    ]);
    expect(result.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(result.find(r => r.status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    expect((await db.select().from(managedDeskAccounts).where(eq(managedDeskAccounts.orgId, f.orgId)))[0].version).toBe(3);
    expect(await db.select().from(managedDeskRevisions).where(eq(managedDeskRevisions.orgId, f.orgId))).toHaveLength(3);
  });
  it("serializes concurrent same-version learning plan edits without losing revision history", async () => {
    const f = await fixture(); await activate(f); const plan = await f.manager.createPlan(f.plan);
    const edit = { ...f.plan, id: plan.id, expectedVersion: 1 };
    const result = await Promise.allSettled([f.manager.updatePlan({ ...edit, goal: "A" }), f.manager.updatePlan({ ...edit, goal: "B" })]);
    expect(result.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(result.find(r => r.status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    expect((await db.select().from(managedDeskPlans).where(eq(managedDeskPlans.id, plan.id)))[0].version).toBe(2);
  });
  it("requires current explicit service-owner assignment and rejects other or demoted admins", async () => {
    const f = await fixture(), other = await fixture(); await activate(f);
    await expect(f.admin.getAccount({ orgId: f.orgId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(f.admin.createTask({ ...f.task, expectedActorEmail: f.adminEmail })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await f.admin.claimAccount({ orgId: f.orgId, expectedActorEmail: f.adminEmail, expectedVersion: 2 });
    await expect(other.admin.getAccount({ orgId: f.orgId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(other.admin.claimAccount({ orgId: f.orgId, expectedActorEmail: other.adminEmail, expectedVersion: 3 })).rejects.toMatchObject({ code: "CONFLICT" });
    await db.update(users).set({ role: "user" }).where(eq(users.id, f.adminId));
    await expect(f.admin.createPlan({ ...f.plan, expectedActorEmail: f.adminEmail })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("never accepts foreign organization selectors, covered members, or certificate sources", async () => {
    const f = await fixture(), other = await fixture();
    await expect(f.manager.dashboard({ orgId: other.orgId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(f.manager.saveScope({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 0, scope: { ...f.scope, coveredMemberIds: [other.memberId] } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await activate(f);
    await expect(f.manager.createTask({ ...f.task, sourceId: String(other.certificateId) })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("rejects unauthenticated/applicant context and never exposes internal drafts through manager reads", async () => {
    const f = await fixture(); await claim(f); await f.admin.draftBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, period: "2040-02" });
    await expect(managedDeskRouter.createCaller(context(null)).status({ orgId: f.orgId })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const applicant = { ...f.ctx, assessmentOnlySession: { candidateEmail: f.email }, assessmentOnlyHasLearnerAccess: false } as unknown as TrpcContext;
    await expect(managedDeskRouter.createCaller(applicant).status({ orgId: f.orgId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await f.manager.dashboard({ orgId: f.orgId })).briefs).toEqual([]);
    expect(await f.manager.status({ orgId: f.orgId })).toEqual({ orgId: f.orgId, actorEmail: f.email, available: true });
  });
  it("rechecks lifecycle and revoked membership and preserves separately assigned seats when paused", async () => {
    const f = await fixture(); await claim(f);
    const draft = await f.admin.draftBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, period: "2040-03" });
    const members = await db.select().from(organizationMembers).where(eq(organizationMembers.orgId, f.orgId));
    await f.manager.setServiceState({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 3, state: "paused" });
    await expect(f.manager.createPlan(f.plan)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(f.admin.publishBrief({ orgId: f.orgId, expectedActorEmail: f.adminEmail, id: draft.id, expectedVersion: 1, approved: true })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(await db.select().from(organizationMembers).where(eq(organizationMembers.orgId, f.orgId))).toEqual(members);
    await f.manager.confirmScope({ orgId: f.orgId, expectedActorEmail: f.email, expectedVersion: 4 });
    await db.update(organizationMembers).set({ status: "revoked" }).where(eq(organizationMembers.id, f.memberId));
    await expect(f.manager.createPlan(f.plan)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await db.update(organizations).set({ status: "cancelled" }).where(eq(organizations.id, f.orgId));
    await expect(f.manager.feedback({ orgId: f.orgId, expectedActorEmail: f.email, rating: 3, comment: "" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("refuses A-render/B-submit feedback and confirmation without account, revision or feedback writes", async () => {
    const f = await fixture(); await activate(f);
    const email = `delegate-${randomUUID()}@example.test`;
    await db.insert(organizationMembers).values({ orgId: f.orgId, email, role: "delegated_manager", status: "assigned", courseKey: null, courseKeys: null });
    const rendered = await f.manager.dashboard({ orgId: f.orgId });
    const b = managedDeskRouter.createCaller(context(email));
    expect((await b.dashboard({ orgId: f.orgId })).actorEmail).toBe(email);
    const account = await db.select().from(managedDeskAccounts).where(eq(managedDeskAccounts.orgId, f.orgId));
    const revisions = await db.select().from(managedDeskRevisions).where(eq(managedDeskRevisions.orgId, f.orgId));
    const input = { orgId: f.orgId, expectedActorEmail: rendered.actorEmail, expectedVersion: rendered.account!.version };
    await expect(b.feedback({ ...input, rating: 5, comment: "Old actor private draft" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.confirmScope(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.select().from(managedDeskAccounts).where(eq(managedDeskAccounts.orgId, f.orgId))).toEqual(account);
    expect(await db.select().from(managedDeskRevisions).where(eq(managedDeskRevisions.orgId, f.orgId))).toEqual(revisions);
    expect(await db.select().from(managedDeskFeedback).where(eq(managedDeskFeedback.orgId, f.orgId))).toEqual([]);
    await b.feedback({ orgId: f.orgId, expectedActorEmail: email, rating: 4, comment: "Fresh B feedback" });
    expect((await db.select().from(managedDeskFeedback).where(eq(managedDeskFeedback.orgId, f.orgId)))[0].actorEmail).toBe(email);
  });
});
