import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, eq } from "drizzle-orm";
import type { z } from "zod";
import {
  certificates,
  organizations,
  organizationMembers,
  teamFlexLicences,
  users,
  managedDeskAccounts as accounts,
  managedDeskPlans as plans,
  managedDeskTasks as tasks,
  managedDeskBriefs as briefs,
  managedDeskRevisions as revisions,
  managedDeskFeedback as feedback,
  type OrganizationMember,
} from "../../drizzle/schema";
import {
  MANAGED_DESK_POLICY,
  type DeskAccount,
  type DeskBriefSources,
  type DeskScope,
  deskSaveScopeInput,
  deskStateInput,
  deskCreatePlanInput,
  deskUpdatePlanInput,
  deskCreateTaskInput,
  deskUpdateTaskInput,
  deskDraftBriefInput,
  deskUpdateBriefInput,
  deskPublishBriefInput,
  deskFeedbackInput,
} from "../../shared/managedDesk";
import type { TrpcContext } from "../_core/context";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { identityEmail, resolveVerifiedIdentity, normalizeEmail } from "../_core/accessService";
import { resolveManagedOrganization, managerOrganizationIsCurrent } from "../teams/resolveManagerOrganization";
import { DELEGATED_MANAGER_ROLE } from "../teams/delegatedManagers";
import { getDb } from "../db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Mode = "manager" | "admin";
type Organization = typeof organizations.$inferSelect;
type State = { tx: Tx; org: Organization; account: DeskAccount | null; email: string; ctx: TrpcContext };
const fail = (code: "FORBIDDEN" | "UNAUTHORIZED" | "CONFLICT" | "NOT_FOUND" | "PRECONDITION_FAILED" | "BAD_REQUEST", message: string): never => {
  throw new TRPCError({ code, message });
};
function identity(ctx: TrpcContext): string {
  assertLearnerStateAllowed(ctx);
  const email = identityEmail(resolveVerifiedIdentity(ctx));
  if (!email) return fail("UNAUTHORIZED", "Sign in with a verified identity.");
  return email;
}
async function dbOrFail() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Managed desk storage is unavailable. No changes were saved." });
  return db;
}
function adminIdentity(ctx: TrpcContext) {
  const email = identity(ctx);
  if (!ctx.user || ctx.user.role !== "admin") return fail("FORBIDDEN", "Administrator authority is required.");
  return email;
}
async function currentAdmin(tx: Tx, ctx: TrpcContext, email: string) {
  const [user] = await tx.select().from(users).where(eq(users.id, ctx.user!.id)).limit(1).for("share");
  if (!user || user.role !== "admin" || normalizeEmail(user.email) !== email) fail("FORBIDDEN", "Administrator authority has changed. Sign in again.");
}
/** All scoped operations reauthorize under org -> account locks. No outbound calls occur in these transactions. */
async function scoped<T>(ctx: TrpcContext, orgId: number, mode: Mode, work: (state: State) => Promise<T>, claim = false): Promise<T> {
  const email = mode === "admin" ? adminIdentity(ctx) : identity(ctx);
  // The shared resolver is the normal manager authority, not an admin orgId override.
  if (mode === "manager") await resolveManagedOrganization(ctx, { orgId });
  const db = await dbOrFail();
  return db.transaction(
    async tx => {
      const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1).for("update");
      if (!org) return fail("NOT_FOUND", "Organization not found.");
      const flex = await tx.select().from(teamFlexLicences).where(eq(teamFlexLicences.organizationId, orgId)).for("share");
      if (!managerOrganizationIsCurrent(org, new Date(), flex)) return fail("FORBIDDEN", "This organization has no current service/reporting lifecycle.");
      if (mode === "admin") await currentAdmin(tx, ctx, email);
      else if (normalizeEmail(org.managerEmail) !== email) {
        const [member] = await tx
          .select()
          .from(organizationMembers)
          .where(and(eq(organizationMembers.orgId, orgId), eq(organizationMembers.email, email)))
          .limit(1)
          .for("share");
        if (!member || member.role !== DELEGATED_MANAGER_ROLE || member.status !== "assigned" || member.courseKey !== null || member.courseKeys !== null)
          return fail("FORBIDDEN", "Manager membership has changed.");
      }
      const [account] = await tx.select().from(accounts).where(eq(accounts.orgId, orgId)).limit(1).for("update");
      if (mode === "admin" && !claim && (!account || account.serviceOwnerUserId !== ctx.user!.id))
        return fail("FORBIDDEN", "Explicit service-owner assignment is required before accessing account records.");
      return work({ tx, org, account: account ?? null, email, ctx });
    },
    { isolationLevel: "read committed" }
  );
}
/** The rendered identity is a precondition only, never a source of authority. */
function writeScoped<T>(ctx: TrpcContext, input: { orgId: number; expectedActorEmail: string }, mode: Mode, work: (state: State) => Promise<T>, claim = false): Promise<T> {
  const email = mode === "admin" ? adminIdentity(ctx) : identity(ctx);
  if (typeof input.expectedActorEmail !== "string" || normalizeEmail(input.expectedActorEmail) !== email)
    return Promise.reject(new TRPCError({ code: "FORBIDDEN", message: "Your signed-in account has changed. Reload the desk before saving." }));
  return scoped(ctx, input.orgId, mode, work, claim);
}
function expected(entity: { version: number } | null | undefined, version: number) {
  if ((entity?.version ?? 0) !== version) fail("CONFLICT", "This record has changed. Reload before saving.");
}
async function revision(s: State, entityType: string, entityId: string, entity: { version: number }, action: string) {
  // JSON round trip creates a durable value snapshot (including ISO timestamps), not a mutable source reference.
  await s.tx
    .insert(revisions)
    .values({
      id: randomUUID(),
      orgId: s.org.id,
      entityType,
      entityId,
      version: entity.version,
      actorEmail: s.email,
      action,
      snapshot: JSON.parse(JSON.stringify(entity)),
      createdAt: new Date(),
    });
}
function newAccount(orgId: number): DeskAccount {
  const now = new Date();
  return {
    orgId,
    serviceOwnerUserId: null,
    serviceOwnerEmail: null,
    state: "pending_scope",
    scope: null,
    scopeConfirmedAt: null,
    scopeConfirmedByEmail: null,
    version: 0,
    createdAt: now,
    updatedAt: now,
  };
}
async function saveAccount(s: State, patch: Partial<DeskAccount>, action: string) {
  const value: DeskAccount = { ...(s.account ?? newAccount(s.org.id)), ...patch, version: (s.account?.version ?? 0) + 1, updatedAt: new Date() };
  if (s.account)
    await s.tx
      .update(accounts)
      .set(value)
      .where(and(eq(accounts.orgId, s.org.id), eq(accounts.version, s.account.version)));
  else await s.tx.insert(accounts).values(value);
  await revision(s, "account", String(s.org.id), value, action);
  return value;
}
/** Never expand null/default seats into all-access. Course assignment remains owned by the existing seat tools. */
export function assignedCourseKeys(member: Pick<OrganizationMember, "courseKeys" | "courseKey">): string[] {
  if (member.courseKeys !== null) {
    try {
      const keys: unknown = JSON.parse(member.courseKeys);
      return Array.isArray(keys) && keys.every(k => typeof k === "string" && k.length > 0) ? [...new Set(keys)] : [];
    } catch {
      return [];
    }
  }
  return member.courseKey ? [member.courseKey] : [];
}
async function operators(s: State) {
  return s.tx
    .select()
    .from(organizationMembers)
    .where(and(eq(organizationMembers.orgId, s.org.id), eq(organizationMembers.role, "operator"), eq(organizationMembers.status, "assigned")))
    .orderBy(asc(organizationMembers.id))
    .for("share");
}
async function validateScope(s: State, scope: DeskScope) {
  const members = await operators(s);
  const covered = scope.coveredMemberIds.map(id => members.find(m => m.id === id));
  if (covered.some(m => !m)) fail("BAD_REQUEST", "Scope includes an operator not currently assigned to this organization.");
  if (covered.some(m => !assignedCourseKeys(m!).some(k => scope.coveredCourseKeys.includes(k))))
    fail("BAD_REQUEST", "Each covered operator needs an explicitly assigned covered course.");
  if (scope.coveredCourseKeys.some(k => !covered.some(m => assignedCourseKeys(m!).includes(k))))
    fail("BAD_REQUEST", "Scope includes a course not assigned to a covered operator.");
  return covered as OrganizationMember[];
}
async function active(s: State) {
  if (!s.account || s.account.state !== "active" || !s.account.scopeConfirmedAt || !s.account.scope)
    return fail("PRECONDITION_FAILED", "Confirm an active service scope first. Paused service does not run managed follow-ups.");
  const covered = await validateScope(s, s.account.scope);
  return { scope: s.account.scope, covered };
}
async function validatePlan(s: State, memberId: number, courseKey: string) {
  const { scope, covered } = await active(s);
  const member = covered.find(m => m.id === memberId);
  if (!member || !scope.coveredCourseKeys.includes(courseKey) || !assignedCourseKeys(member).includes(courseKey))
    fail("BAD_REQUEST", "Plan requires a covered, currently assigned operator and their explicitly assigned course.");
}
async function validateOwner(s: State, ownerEmail: string) {
  const { covered } = await active(s);
  if (![normalizeEmail(s.org.managerEmail), s.account?.serviceOwnerEmail, ...covered.map(m => normalizeEmail(m.email))].includes(ownerEmail)) {
    const [delegate] = await s.tx
      .select()
      .from(organizationMembers)
      .where(and(eq(organizationMembers.orgId, s.org.id), eq(organizationMembers.email, ownerEmail)))
      .limit(1)
      .for("share");
    if (!delegate || delegate.role !== DELEGATED_MANAGER_ROLE || delegate.status !== "assigned" || delegate.courseKey !== null || delegate.courseKeys !== null)
      fail("BAD_REQUEST", "Task owner must be a covered operator, current manager or assigned service owner.");
  }
}
async function validateSource(s: State, sourceType: string, sourceId: string | null) {
  if (sourceType === "general") return;
  if (sourceType === "plan") {
    const [plan] = await s.tx
      .select()
      .from(plans)
      .where(and(eq(plans.orgId, s.org.id), eq(plans.id, sourceId!)))
      .limit(1)
      .for("share");
    if (!plan) return fail("NOT_FOUND", "Plan source not found in this organization.");
    await validatePlan(s, plan.memberId, plan.courseKey);
  } else {
    const [cert] = await s.tx
      .select({ id: certificates.id })
      .from(certificates)
      .where(and(eq(certificates.organizationId, s.org.id), eq(certificates.id, Number(sourceId))))
      .limit(1)
      .for("share");
    if (!cert) fail("NOT_FOUND", "Certificate source not found in this organization.");
  }
}
async function certificateSummary(s: State) {
  return s.tx
    .select({
      id: certificates.id,
      version: certificates.version,
      certificateType: certificates.certificateType,
      expiresAt: certificates.expiresAt,
      followUpStatus: certificates.followUpStatus,
    })
    .from(certificates)
    .where(eq(certificates.organizationId, s.org.id))
    .orderBy(asc(certificates.id))
    .for("share");
}
async function overview(s: State, admin: boolean) {
  const members = (await operators(s)).map(m => ({ id: m.id, name: m.name, email: m.email, courseKeys: assignedCourseKeys(m) }));
  const accountPlans = await s.tx.select().from(plans).where(eq(plans.orgId, s.org.id)).orderBy(asc(plans.id));
  const accountTasks = await s.tx.select().from(tasks).where(eq(tasks.orgId, s.org.id)).orderBy(asc(tasks.dueAt));
  const accountBriefs = await s.tx
    .select()
    .from(briefs)
    .where(admin ? eq(briefs.orgId, s.org.id) : and(eq(briefs.orgId, s.org.id), eq(briefs.status, "published")))
    .orderBy(asc(briefs.period));
  return {
    orgId: s.org.id,
    actorEmail: s.email,
    organizationName: s.org.name,
    ...MANAGED_DESK_POLICY,
    account: s.account,
    members,
    plans: accountPlans,
    tasks: accountTasks,
    briefs: accountBriefs,
    certificates: await certificateSummary(s),
    internalHelpPending: !s.account?.serviceOwnerUserId,
  };
}
export const dashboard = (ctx: TrpcContext, orgId: number) => scoped(ctx, orgId, "manager", s => overview(s, false));
async function schemaReady(s: State) {
  // Validate the exact model projection for every additive table without reading
  // customer rows. A partial deployment cannot advertise an available desk.
  await s.tx.select().from(accounts).limit(0);
  await s.tx.select().from(plans).limit(0);
  await s.tx.select().from(tasks).limit(0);
  await s.tx.select().from(briefs).limit(0);
  await s.tx.select().from(revisions).limit(0);
  await s.tx.select().from(feedback).limit(0);
}
export const status = (ctx: TrpcContext, orgId: number) =>
  scoped(ctx, orgId, "manager", async s => {
    await schemaReady(s);
    return { orgId, actorEmail: s.email, available: true as const };
  });
export const authorizeAnnouncement = (ctx: TrpcContext, orgId: number) =>
  scoped(ctx, orgId, "manager", async s => {
    await schemaReady(s);
    return { email: s.email };
  });
export const getAccount = (ctx: TrpcContext, orgId: number) =>
  scoped(ctx, orgId, "admin", async s => ({
    ...(await overview(s, true)),
    feedback: await s.tx.select().from(feedback).where(eq(feedback.orgId, s.org.id)).orderBy(asc(feedback.createdAt)),
  }));
export async function listAccounts(ctx: TrpcContext) {
  const email = adminIdentity(ctx),
    db = await dbOrFail();
  return db.transaction(async tx => {
    await currentAdmin(tx, ctx, email);
    // Deliberately select only account routing metadata, never learner identities.
    const orgs = await tx
      .select({ orgId: organizations.id, organizationName: organizations.name, organizationStatus: organizations.status })
      .from(organizations)
      .orderBy(asc(organizations.id));
    const rows = await tx
      .select({
        orgId: accounts.orgId,
        state: accounts.state,
        serviceOwnerUserId: accounts.serviceOwnerUserId,
        serviceOwnerEmail: accounts.serviceOwnerEmail,
        version: accounts.version,
      })
      .from(accounts);
    return orgs.map(org => ({
      ...org,
      ...(rows.find(a => a.orgId === org.orgId) ?? { state: "not_started" as const, serviceOwnerUserId: null, serviceOwnerEmail: null, version: 0 }),
    }));
  });
}
export const claimAccount = (ctx: TrpcContext, input: { orgId: number; expectedActorEmail: string; expectedVersion: number }) =>
  writeScoped(
    ctx,
    input,
    "admin",
    async s => {
      expected(s.account, input.expectedVersion);
      if (s.account?.serviceOwnerUserId && s.account.serviceOwnerUserId !== ctx.user!.id)
        return fail("CONFLICT", "Another service owner is assigned. Account takeover is not supported.");
      return saveAccount(s, { serviceOwnerUserId: ctx.user!.id, serviceOwnerEmail: s.email }, "claim");
    },
    true
  );
export const saveScope = (ctx: TrpcContext, input: z.infer<typeof deskSaveScopeInput>, mode: Mode = "manager") =>
  writeScoped(ctx, input, mode, async s => {
    expected(s.account, input.expectedVersion);
    await validateScope(s, input.scope);
    return saveAccount(
      s,
      { scope: input.scope, state: s.account?.state === "paused" ? "paused" : "pending_scope", scopeConfirmedAt: null, scopeConfirmedByEmail: null },
      "scope_saved"
    );
  });
export const confirmScope = (ctx: TrpcContext, input: { orgId: number; expectedActorEmail: string; expectedVersion: number }) =>
  writeScoped(ctx, input, "manager", async s => {
    expected(s.account, input.expectedVersion);
    if (!s.account?.scope) return fail("PRECONDITION_FAILED", "Save the service scope before confirming it.");
    await validateScope(s, s.account.scope);
    return saveAccount(s, { state: "active", scopeConfirmedAt: new Date(), scopeConfirmedByEmail: s.email }, "scope_confirmed");
  });
export const setServiceState = (ctx: TrpcContext, input: z.infer<typeof deskStateInput>, mode: Mode = "manager") =>
  writeScoped(ctx, input, mode, async s => {
    expected(s.account, input.expectedVersion);
    if (!s.account) return fail("PRECONDITION_FAILED", "Save a service scope first.");
    return saveAccount(s, { state: input.state, scopeConfirmedAt: null, scopeConfirmedByEmail: null }, input.state);
  });
export const createPlan = (ctx: TrpcContext, input: z.infer<typeof deskCreatePlanInput>, mode: Mode = "manager") =>
  writeScoped(ctx, input, mode, async s => {
    await validatePlan(s, input.memberId, input.courseKey);
    const { expectedActorEmail: _, ...fields } = input;
    const now = new Date(),
      value = { ...fields, id: randomUUID(), version: 1, createdAt: now, updatedAt: now };
    await s.tx.insert(plans).values(value);
    await revision(s, "plan", value.id, value, "created");
    return value;
  });
export const updatePlan = (ctx: TrpcContext, input: z.infer<typeof deskUpdatePlanInput>, mode: Mode = "manager") =>
  writeScoped(ctx, input, mode, async s => {
    const [current] = await s.tx
      .select()
      .from(plans)
      .where(and(eq(plans.orgId, s.org.id), eq(plans.id, input.id)))
      .limit(1)
      .for("update");
    if (!current) return fail("NOT_FOUND", "Plan not found in this organization.");
    expected(current, input.expectedVersion);
    await validatePlan(s, current.memberId, current.courseKey);
    const { expectedVersion: _, expectedActorEmail: __, ...fields } = input,
      value = { ...current, ...fields, version: current.version + 1, updatedAt: new Date() };
    await s.tx
      .update(plans)
      .set(value)
      .where(and(eq(plans.orgId, s.org.id), eq(plans.id, current.id), eq(plans.version, current.version)));
    await revision(s, "plan", value.id, value, "updated");
    return value;
  });
export const createTask = (ctx: TrpcContext, input: z.infer<typeof deskCreateTaskInput>, mode: Mode = "manager") =>
  writeScoped(ctx, input, mode, async s => {
    await validateOwner(s, input.ownerEmail);
    await validateSource(s, input.sourceType, input.sourceId);
    const { expectedActorEmail: _, ...fields } = input;
    const now = new Date(),
      value = { ...fields, id: randomUUID(), version: 1, createdAt: now, updatedAt: now };
    await s.tx.insert(tasks).values(value);
    await revision(s, "task", value.id, value, "created");
    return value;
  });
export const updateTask = (ctx: TrpcContext, input: z.infer<typeof deskUpdateTaskInput>, mode: Mode = "manager") =>
  writeScoped(ctx, input, mode, async s => {
    const [current] = await s.tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.orgId, s.org.id), eq(tasks.id, input.id)))
      .limit(1)
      .for("update");
    if (!current) return fail("NOT_FOUND", "Task not found in this organization.");
    expected(current, input.expectedVersion);
    await validateOwner(s, input.ownerEmail);
    await validateSource(s, current.sourceType, current.sourceId);
    const { expectedVersion: _, expectedActorEmail: __, ...fields } = input,
      value = { ...current, ...fields, version: current.version + 1, updatedAt: new Date() };
    await s.tx
      .update(tasks)
      .set(value)
      .where(and(eq(tasks.orgId, s.org.id), eq(tasks.id, current.id), eq(tasks.version, current.version)));
    await revision(s, "task", value.id, value, "updated");
    return value;
  });
/** This is a factual source draft, not an AI request or an official competency/compliance determination. */
export function deterministicBrief(period: string, source: DeskBriefSources): string {
  const lines = [
    `Supervisor brief — ${period}`,
    `Source snapshot generated ${source.generatedAt}. Human review required before in-app publication.`,
    "",
    "Learning plans (saved status; not an exam-readiness decision):",
  ];
  if (!source.plans.length) lines.push("No covered learning plans recorded. Learning evidence has not been assessed here.");
  for (const p of source.plans)
    lines.push(`- Plan ${p.id} v${p.version}; operator #${p.memberId}; ${p.courseKey}; ${p.status}; next review ${p.nextReviewAt}.`);
  lines.push("", "Follow-up tasks (recorded actions, not proof a message was sent):");
  if (!source.tasks.length) lines.push("No tasks recorded.");
  for (const t of source.tasks)
    lines.push(
      `- ${t.title} [task ${t.id} v${t.version}]; ${t.status}; owner ${t.ownerEmail}; due ${t.dueAt}; source ${t.sourceType}${t.sourceId ? `:${t.sourceId}` : ""}.`
    );
  lines.push("", "Existing certificate register references (not independently verified qualifications):");
  if (!source.certificates.length) lines.push("No certificate records available in the existing register.");
  for (const c of source.certificates)
    lines.push(`- Certificate #${c.id} v${c.version}; ${c.certificateType}; recorded expiry ${c.expiresAt}; follow-up ${c.followUpStatus}.`);
  lines.push("", "Supervisor decisions and corrections: add reviewed context before approving. This brief is published in app only; no email is sent.");
  const text = lines.join("\n");
  if (text.length <= 20000) return text;
  const note =
    "\n\nNarrative shortened to fit the reviewed brief. Inspect the complete frozen source snapshot for every included record before approval. No email is sent.";
  const prefix = text.slice(0, 20000 - note.length);
  return prefix.slice(0, prefix.lastIndexOf("\n")) + note;
}
export const draftBrief = (ctx: TrpcContext, input: z.infer<typeof deskDraftBriefInput>) =>
  writeScoped(ctx, input, "admin", async s => {
    const { scope, covered } = await active(s);
    const [existing] = await s.tx
      .select()
      .from(briefs)
      .where(and(eq(briefs.orgId, s.org.id), eq(briefs.period, input.period)))
      .limit(1)
      .for("update");
    if (existing) return fail("CONFLICT", "A brief already exists for this period. Edit its draft or read its approved version.");
    // Sources are current saved records, not reconstructed historical status.
    // Closed work is included only when its last recorded update falls in the
    // requested month. Open work remains visible; old closed history cannot grow
    // every subsequent brief forever.
    const monthStart = new Date(`${input.period}-01T00:00:00.000Z`);
    const monthEnd = new Date(monthStart);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
    const inPeriod = (updatedAt: Date) => updatedAt >= monthStart && updatedAt < monthEnd;
    const scopedPlans = (await s.tx.select().from(plans).where(eq(plans.orgId, s.org.id)).orderBy(asc(plans.id)).for("share")).filter(
      p => covered.some(m => m.id === p.memberId && assignedCourseKeys(m).includes(p.courseKey)) && scope.coveredCourseKeys.includes(p.courseKey)
    );
    const currentPlans = scopedPlans.filter(p => !["completed", "cancelled"].includes(p.status) || inPeriod(p.updatedAt));
    const ownerEmails = new Set([normalizeEmail(s.org.managerEmail), s.account?.serviceOwnerEmail, ...covered.map(m => normalizeEmail(m.email))]);
    const delegates = await s.tx
      .select()
      .from(organizationMembers)
      .where(and(eq(organizationMembers.orgId, s.org.id), eq(organizationMembers.role, DELEGATED_MANAGER_ROLE), eq(organizationMembers.status, "assigned")))
      .for("share");
    for (const d of delegates) if (d.courseKey === null && d.courseKeys === null) ownerEmails.add(normalizeEmail(d.email));
    const certs = await certificateSummary(s),
      now = new Date();
    const currentTasks = (await s.tx.select().from(tasks).where(eq(tasks.orgId, s.org.id)).orderBy(asc(tasks.id)).for("share")).filter(
      t =>
        ownerEmails.has(t.ownerEmail) &&
        (!["completed", "cancelled"].includes(t.status) || inPeriod(t.updatedAt)) &&
        (t.sourceType !== "plan" || scopedPlans.some(p => p.id === t.sourceId)) &&
        (t.sourceType !== "certificate" || certs.some(c => String(c.id) === t.sourceId))
    );
    const sourceSnapshot: DeskBriefSources = {
      generatedAt: now.toISOString(),
      plans: currentPlans.map(p => ({
        id: p.id,
        version: p.version,
        memberId: p.memberId,
        courseKey: p.courseKey,
        status: p.status,
        nextReviewAt: p.nextReviewAt.toISOString(),
      })),
      tasks: currentTasks.map(t => ({
        id: t.id,
        version: t.version,
        title: t.title,
        status: t.status,
        dueAt: t.dueAt.toISOString(),
        ownerEmail: t.ownerEmail,
        sourceType: t.sourceType,
        sourceId: t.sourceId,
      })),
      certificates: certs.map(c => ({ ...c, expiresAt: c.expiresAt.toISOString() })),
    };
    const value = {
      id: randomUUID(),
      orgId: s.org.id,
      period: input.period,
      body: deterministicBrief(input.period, sourceSnapshot),
      sourceSnapshot,
      generatedAt: now,
      status: "draft" as const,
      version: 1,
      publishedAt: null,
      approvedByEmail: null,
      createdAt: now,
      updatedAt: now,
    };
    await s.tx.insert(briefs).values(value);
    await revision(s, "brief", value.id, value, "drafted");
    return value;
  });
export const updateBrief = (ctx: TrpcContext, input: z.infer<typeof deskUpdateBriefInput>) =>
  writeScoped(ctx, input, "admin", async s => {
    await active(s);
    const [current] = await s.tx
      .select()
      .from(briefs)
      .where(and(eq(briefs.orgId, s.org.id), eq(briefs.id, input.id)))
      .limit(1)
      .for("update");
    if (!current) return fail("NOT_FOUND", "Brief not found in this organization.");
    expected(current, input.expectedVersion);
    if (current.status !== "draft") return fail("CONFLICT", "Published briefs are immutable. Their approved version cannot be edited.");
    const value = { ...current, body: input.body, version: current.version + 1, updatedAt: new Date() };
    await s.tx
      .update(briefs)
      .set(value)
      .where(and(eq(briefs.orgId, s.org.id), eq(briefs.id, current.id), eq(briefs.version, current.version), eq(briefs.status, "draft")));
    await revision(s, "brief", value.id, value, "edited");
    return value;
  });
export const publishBrief = (ctx: TrpcContext, input: z.infer<typeof deskPublishBriefInput>) =>
  writeScoped(ctx, input, "admin", async s => {
    await active(s);
    if (input.approved !== true) return fail("BAD_REQUEST", "Explicit human approval is required.");
    const [current] = await s.tx
      .select()
      .from(briefs)
      .where(and(eq(briefs.orgId, s.org.id), eq(briefs.id, input.id)))
      .limit(1)
      .for("update");
    if (!current) return fail("NOT_FOUND", "Brief not found in this organization.");
    expected(current, input.expectedVersion);
    if (current.status !== "draft") return fail("CONFLICT", "This brief has already been approved and published.");
    const now = new Date(),
      value = { ...current, status: "published" as const, version: current.version + 1, publishedAt: now, approvedByEmail: s.email, updatedAt: now };
    await s.tx
      .update(briefs)
      .set(value)
      .where(and(eq(briefs.orgId, s.org.id), eq(briefs.id, current.id), eq(briefs.version, current.version), eq(briefs.status, "draft")));
    await revision(s, "brief", value.id, value, "approved_in_app");
    return value;
  });
export const submitFeedback = (ctx: TrpcContext, input: z.infer<typeof deskFeedbackInput>) =>
  writeScoped(ctx, input, "manager", async s => {
    const value = { id: randomUUID(), orgId: s.org.id, actorEmail: s.email, rating: input.rating, comment: input.comment, createdAt: new Date() };
    await s.tx.insert(feedback).values(value);
    return { id: value.id, createdAt: value.createdAt };
  });
