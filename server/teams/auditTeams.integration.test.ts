import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq, inArray, or } from "drizzle-orm";
import { organizations, organizationMembers, teamFlexLicences, questionAttempts, subscriptions, questions, purchases, studentProfiles, examOutcomes, examResults, learnerOnboarding, diagnosticSessions, examDates, teamFlexOrders, teamFlexOrderItems } from "../../drizzle/schema";
import { safeSupervisorCsvCell } from "../../shared/supervisorActionPlan";
import { getDb } from "../db";
import { sendCoursePassInvitationEmail, sendManagerOnboardingEmail } from "../email";
import { fulfilFlexOrder } from "./fulfilFlexOrder";
import { addUtcCalendarMonths } from "./flexLicenceService";
import { createIsolatedAuditDatabase } from "./auditSqlHarness";
import { appRouter } from "../routers";
import type { TrpcContext } from "../_core/context";

const isolated = vi.hoisted(() => ({ db: null as any }));
vi.mock("../db", () => ({ getDb: async () => isolated.db }));
const external = vi.hoisted(() => {
  let checkoutSequence = 0;
  const checkoutRun = Date.now();
  return { portal: vi.fn().mockResolvedValue({ url: "https://billing.example.test" }), update: vi.fn().mockResolvedValue({}), checkout: vi.fn().mockImplementation(async () => ({ id: `cs_audit_${checkoutRun}_${++checkoutSequence}`, url: "https://checkout.example.test" })) };
});
vi.mock("../stripe/stripe", () => ({ stripe: { billingPortal: { sessions: { create: external.portal } }, subscriptions: { retrieve: vi.fn().mockResolvedValue({ items: { data: [{ id: "si_audit", quantity: 5 }] } }), update: external.update }, checkout: { sessions: { create: external.checkout } } } }));
vi.mock("../email", () => ({ sendTeamEnrollmentEmail: vi.fn(), sendWelcomeOnboardingEmail: vi.fn(), sendConfirmationEmail: vi.fn(), sendOperatorStudyReminderEmail: vi.fn(), sendCoursePassInvitationEmail: vi.fn(), sendManagerOnboardingEmail: vi.fn() }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock("../_core/notification", () => ({ notifyOwner: vi.fn() }));
const suffix = randomUUID();
const manager = `manager-${suffix}@example.test`, learner = `learner-${suffix}@example.test`, revoked = `revoked-${suffix}@example.test`;
const paidEmail = `paid-${suffix}@example.test`;
const annualEmail = `annual-${suffix}@example.test`;
const newManagers = [`new-manager-${suffix}@example.test`, `new-oauth-manager-${suffix}@example.test`];
const passManager = `pass-manager-${suffix}@example.test`;
const passItems = [
  { courseKey: "class1-ww", termMonths: 6 as const, quantity: 3 },
  { courseKey: "class2-ww", termMonths: 6 as const, quantity: 3 },
  { courseKey: "class3-ww", termMonths: 6 as const, quantity: 1 },
];
const passRows = passItems.flatMap(({ courseKey, quantity }) => Array.from({ length: quantity }, (_, i) => ({
  courseKey, clientRowId: `${courseKey}-${i}`, operatorEmail: `${courseKey}-${i}-${suffix}@example.test`,
})));
const syntheticModule = `Synthetic paid module ${suffix}`;
vi.mock("../commercialAvailability", () => ({ ORGANIZATION_COMMERCE_ENABLED: true, ORGANIZATION_COMMERCE_HOLD_MESSAGE: "Synthetic hold", getCommercialAvailability: vi.fn().mockResolvedValue([{ key: "class3-water-dist" }, { key: "class1-ww" }, { key: "class2-ww" }, { key: "class3-ww" }]) }));
const course = "class3-water-dist";
const now = new Date();
const past = new Date(now.getTime() - 5 * 86400000), future = new Date(now.getTime() + 90 * 86400000);
const ctx = (email: string | null, userId?: number): TrpcContext => ({ user: userId ? { id: userId, email, openId: `audit-${userId}`, role: "user" } : null, studentEmail: userId ? null : email, req: { headers: { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca" }, cookies: {} }, res: { cookie: vi.fn() } }) as any;
const suite = process.env.AUDIT_INTEGRATION_TEST_DB === "1" ? describe : describe.skip;
let close: () => void | Promise<void>;
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
let orgId: number, lapsedId: number, memberId: number, revokedId: number, licenceId: number;
suite("October 3 team boundary regressions (isolated synthetic database)", () => {
  beforeAll(async () => {
    const database = await createIsolatedAuditDatabase();
    db = database.db as any; isolated.db = db; close = database.close;
    const [o] = await db.insert(organizations).values({ name: "Synthetic current team", managerEmail: manager, province: "ontario", tier: "all-access", seatsTotal: 5, status: "active", termStart: past, termEnd: future, billingType: "stripe", stripeCustomerId: "cus_audit_team", stripeSubscriptionId: "sub_audit_team" }); orgId = Number(o.insertId);
    const [old] = await db.insert(organizations).values({ name: "Synthetic lapsed team", managerEmail: manager, province: "ontario", tier: "all-access", seatsTotal: 5, status: "expired", termStart: new Date(now.getTime() - 400 * 86400000), termEnd: past, billingType: "stripe", stripeCustomerId: "cus_audit_lapsed", stripeSubscriptionId: "sub_audit_lapsed" }); lapsedId = Number(old.insertId);
    await db.insert(organizationMembers).values({ orgId: lapsedId, email: manager, role: "manager", status: "assigned" });
    const [m] = await db.insert(organizationMembers).values({ orgId, email: learner, role: "operator", status: "assigned", courseKey: course }); memberId = Number(m.insertId);
    const [r] = await db.insert(organizationMembers).values({ orgId, email: revoked, role: "operator", status: "revoked", courseKey: course }); revokedId = Number(r.insertId);
    const [l] = await db.insert(teamFlexLicences).values({ organizationId: orgId, orderItemId: 999001, courseKey: course, termMonths: 3, invitedEmail: learner, status: "active", activatedAt: past, startsAt: past, accessEndsAt: future, activationDeadline: future }); licenceId = Number(l.insertId);
    await db.insert(questionAttempts).values([
      { studentEmail: learner, examType: course, courseKey: course, bankKey: course, questionId: 999001, correct: "yes", topic: "Synthetic", orgId: null, createdAt: now },
      { studentEmail: learner, examType: course, courseKey: course, bankKey: course, questionId: 999002, correct: "yes", topic: "Synthetic", orgId: lapsedId, createdAt: now },
      { studentEmail: revoked, examType: course, questionId: 999003, correct: "yes", topic: "Synthetic", orgId, organizationMemberId: revokedId, createdAt: now },
    ]);
    await db.insert(subscriptions).values({ email: manager, tier: "all-access", province: "ontario", orgId: null, stripeSubscriptionId: `sub_personal_${suffix}`, stripeCustomerId: "cus_audit_personal", status: "active", currentPeriodStart: past, currentPeriodEnd: future });
  });
  afterAll(async () => {
    if (!db) return;
    try {
      const emails = [manager, learner, revoked, paidEmail, annualEmail, ...newManagers, passManager, ...passRows.map(row => row.operatorEmail)];
      const ownedOrgs = await db.select({ id: organizations.id }).from(organizations).where(inArray(organizations.managerEmail, [manager, ...newManagers, passManager]));
      const orgIds = ownedOrgs.map(row => row.id);
      await db.delete(questionAttempts).where(inArray(questionAttempts.studentEmail, emails));
      await db.delete(examResults).where(inArray(examResults.studentEmail, emails));
      if (orgIds.length) await db.delete(examOutcomes).where(and(inArray(examOutcomes.orgId, orgIds), inArray(examOutcomes.memberEmail, emails)));
      await db.delete(purchases).where(eq(purchases.email, paidEmail));
      await db.delete(studentProfiles).where(or(inArray(studentProfiles.studentEmail, [paidEmail, annualEmail, ...passRows.map(row => row.operatorEmail)]), eq(studentProfiles.userId, 801)));
      await db.delete(examDates).where(eq(examDates.email, annualEmail));
      await db.delete(questions).where(eq(questions.module, syntheticModule));
      await db.delete(subscriptions).where(inArray(subscriptions.email, emails));
      if (orgIds.length) {
        const orders = await db.select({ id: teamFlexOrders.id }).from(teamFlexOrders).where(inArray(teamFlexOrders.organizationId, orgIds));
        if (orders.length) await db.delete(teamFlexOrderItems).where(inArray(teamFlexOrderItems.orderId, orders.map(row => row.id)));
        await db.delete(teamFlexLicences).where(inArray(teamFlexLicences.organizationId, orgIds));
        await db.delete(teamFlexOrders).where(inArray(teamFlexOrders.organizationId, orgIds));
        await db.delete(organizationMembers).where(inArray(organizationMembers.orgId, orgIds));
        await db.delete(organizations).where(inArray(organizations.id, orgIds));
      }
    } finally { await close(); }
  });
  it("does not include personal or other-employer attempts in Flex progress or readiness", async () => {
    const [progress] = await appRouter.createCaller(ctx(manager)).teamFlex.getFlexProgress({ orgId });
    expect(progress.totalAttempts).toBe(0); expect(progress.readinessScore).toBe(0); expect(progress.lastActiveAt).toBeNull(); expect(progress.daysActive30).toBe(0);
  });
  it("seat increases target the displayed current organization even without a manager membership", async () => {
    external.update.mockClear();
    const caller = appRouter.createCaller(ctx(manager));
    expect((await caller.org.getOrgOverview()).orgId).toBe(orgId);
    await caller.stripe.updateTeamSeats({ seats: 6 });
    expect(external.update).toHaveBeenCalledWith("sub_audit_team", expect.anything());
  });
  it("lapsed team portal uses the team customer, never the personal fallback", async () => {
    await db.update(organizations).set({ status: "expired", termEnd: past }).where(eq(organizations.id, orgId));
    try {
      external.portal.mockClear();
      await appRouter.createCaller(ctx(manager)).stripe.createBillingPortalSession({ orgId } as any);
      expect(external.portal).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_audit_team" }));
    } finally { await db.update(organizations).set({ status: "active", termEnd: future }).where(eq(organizations.id, orgId)); }
  });
  it("Annual activity numerators exclude revoked members from the assigned cohort", async () => {
    const caller = appRouter.createCaller(ctx(manager));
    expect((await caller.org.getOrgOverview()).activeThisWeek).toBe(0);
    const intel = await caller.orgIntel.getTeamReadinessSummary();
    expect(intel).toMatchObject({ seatsAssigned: 1, activeThisWeek: 0, activeThirtyDays: 0, learningActivated: 0, activationRate: 0, totalQuestions: 0 });
  });
  it("rejects a signed-in purchaser naming another manager before checkout or order creation", async () => {
    external.checkout.mockClear();
    await expect(appRouter.createCaller(ctx(manager)).teamFlex.createOrder({ organizationName: "Synthetic procurement", managerEmail: "different@example.test", billingEmail: "billing@example.test", province: "ontario", items: [{ courseKey: course, termMonths: 6, quantity: 1 }] })).rejects.toThrow(/manager|signed.in/i);
    expect(external.checkout).not.toHaveBeenCalled();
  });
  it("requires explicit selection for multiple active owned organizations and never grants a legacy member ownership", async () => {
    await db.update(organizations).set({ status: "active", termEnd: future }).where(eq(organizations.id, lapsedId));
    try {
      const caller = appRouter.createCaller(ctx(manager));
      await expect(caller.org.getOrgOverview()).rejects.toThrow("Choose the organization");
      await expect(caller.stripe.updateTeamSeats({ seats: 6 })).rejects.toThrow("Choose the organization");
      await expect(caller.stripe.createBillingPortalSession({})).rejects.toThrow("Choose the organization");
      expect((await caller.org.getOrgOverview({ orgId })).orgId).toBe(orgId);
      external.update.mockClear(); await caller.stripe.updateTeamSeats({ orgId, seats: 6 });
      expect(external.update).toHaveBeenCalledWith("sub_audit_team", expect.anything());
      expect(await caller.org.listMembers({ orgId: lapsedId })).toEqual([]);
      expect((await caller.orgIntel.getTeamReadinessSummary({ orgId })).seatsAssigned).toBe(1);
      await caller.org.revokeSeat({ orgId: lapsedId, email: learner });
      expect((await db.select().from(organizationMembers).where(eq(organizationMembers.id, memberId)))[0].status).toBe("assigned");
      await db.insert(organizationMembers).values({ orgId, email: "not-owner@example.test", role: "manager", status: "assigned" });
      await expect(appRouter.createCaller(ctx("not-owner@example.test")).org.getOrgOverview({ orgId })).rejects.toThrow("not a manager");
    } finally { await db.update(organizations).set({ status: "expired", termEnd: past }).where(eq(organizations.id, lapsedId)); }
  });
  it("uses the verified OAuth account rather than a simultaneous email session for team and billing ownership", async () => {
    const mixed = { ...ctx(learner, 802), studentEmail: manager };
    const caller = appRouter.createCaller(mixed);
    await expect(caller.org.getOrgOverview({ orgId })).rejects.toThrow("not a manager");
    external.portal.mockClear();
    await expect(caller.stripe.createBillingPortalSession({})).rejects.toThrow("No Stripe customer found");
    expect(external.portal).not.toHaveBeenCalled();
  });
  it.each(["pending", "cancelled", "expired"])("denies dashboard/seat changes for %s while completed lapsed billing stays recoverable", async status => {
    await db.update(organizations).set({ status, termEnd: past }).where(eq(organizations.id, orgId));
    try {
      const caller = appRouter.createCaller(ctx(manager));
      // Both routes reject in the shared manager resolver before Annual writes.
      const unavailable = { code: "FORBIDDEN", message: "This team has no current contract, activation, or reporting window. Manage team billing to renew; learner access is unchanged." };
      await expect(caller.org.getOrgOverview({ orgId })).rejects.toMatchObject(unavailable);
      external.update.mockClear(); await expect(caller.stripe.updateTeamSeats({ orgId, seats: 6 })).rejects.toMatchObject(unavailable);
      expect(external.update).not.toHaveBeenCalled();
      if (status === "pending") await expect(caller.stripe.createBillingPortalSession({ orgId })).rejects.toThrow("completed billing");
      else { external.portal.mockClear(); await caller.stripe.createBillingPortalSession({ orgId }); expect(external.portal).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_audit_team" })); }
    } finally { await db.update(organizations).set({ status: "active", termEnd: future }).where(eq(organizations.id, orgId)); }
  });
  it("denies anonymous and non-owner Flex report requests", async () => {
    await expect(appRouter.createCaller(ctx(null)).teamFlex.getFlexProgress({ orgId })).rejects.toThrow("sign in");
    await expect(appRouter.createCaller(ctx(learner)).teamFlex.getFlexProgress({ orgId })).rejects.toThrow("not a manager");
  });
  it("supports guest procurement as a new pending organization without transferring an existing team", async () => {
    const result = await appRouter.createCaller(ctx(null)).teamFlex.createOrder({ organizationName: "Synthetic guest procurement", managerEmail: manager, billingEmail: "procurement@example.test", province: "ontario", items: [{ courseKey: course, termMonths: 6, quantity: 1 }] });
    const [order] = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, result.orderId));
    expect(order.managerEmail).toBe(manager); expect(order.organizationId).not.toBe(orgId); expect(order.purchaserUserId).toBeNull();
    const [newOrg] = await db.select().from(organizations).where(eq(organizations.id, order.organizationId));
    expect(newOrg).toMatchObject({ status: "pending", seatsTotal: 0, managerEmail: manager });
    expect((await db.select().from(organizations).where(eq(organizations.id, orgId)))[0].managerEmail).toBe(manager);
  });
  it("saves and quotes the same seven six-month course passes in the order and Stripe checkout", async () => {
    external.checkout.mockClear();
    const result = await appRouter.createCaller(ctx(null)).teamFlex.createOrder({
      organizationName: "Synthetic training cohort",
      managerEmail: manager,
      province: "ontario",
      items: passItems,
    });
    const [order] = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, result.orderId));
    expect(order).toMatchObject({ totalLicences: 7, totalBeforeTaxCents: 79300, status: "pending" });
    const rows = await db.select().from(teamFlexOrderItems).where(eq(teamFlexOrderItems.orderId, result.orderId));
    expect(rows).toHaveLength(3);
    expect(rows.every(row => row.termMonths === 6)).toBe(true);
    expect(external.checkout).toHaveBeenCalledOnce();
    expect(external.checkout).toHaveBeenCalledWith(expect.objectContaining({
      line_items: [[3, 7900], [3, 11900], [1, 19900]].map(([quantity, unit_amount]) => ({
        quantity,
        price_data: expect.objectContaining({ currency: "cad", unit_amount }),
      })),
    }));
  });
  it("unlocks only the assigned Ontario wastewater class for each of seven activated six-month passes", async () => {
    const guest = appRouter.createCaller(ctx(null));
    const { orderId } = await guest.teamFlex.createOrder({
      organizationName: "Synthetic pass cohort", managerEmail: passManager, province: "ontario", items: passItems,
    });
    const [order] = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, orderId));
    const org = { orgId: order.organizationId };
    const payment = {
      id: order.stripeCheckoutSessionId!, payment_intent: `pi_${suffix}`, customer: `cus_${suffix}`,
      payment_status: "paid", currency: "cad", amount_subtotal: 79300, amount_tax: 10309, amount_total: 89609,
    };
    expect(await fulfilFlexOrder(payment, orderId)).toMatchObject({ success: true, licencesCreated: 7 });
    expect(await fulfilFlexOrder(payment, orderId)).toMatchObject({ success: true, licencesCreated: 0 });
    expect(sendManagerOnboardingEmail).toHaveBeenCalledOnce();

    const managerCaller = appRouter.createCaller(ctx(passManager));
    const batch = { ...org, rows: passRows };
    expect(await managerCaller.teamFlex.previewBulkOnboarding(batch)).toMatchObject({ valid: true, requested: 7, available: 7 });
    const { results } = await managerCaller.teamFlex.bulkInviteLicences(batch);
    expect(results.filter(row => row.invitationSent)).toHaveLength(7);
    expect(new Set(results.map(row => row.licenceId)).size).toBe(7);
    const invitations = vi.mocked(sendCoursePassInvitationEmail).mock.calls.map(([payload]) => payload);
    expect(invitations).toHaveLength(7);
    expect((await managerCaller.teamFlex.bulkInviteLicences(batch)).results).toHaveLength(0);
    expect(sendCoursePassInvitationEmail).toHaveBeenCalledTimes(7);

    // Sixteen questions distinguish a full pass from a fifteen-question preview.
    const bank = (key: string) => key.replace("-ww", "-wastewater");
    await db.insert(questions).values(passItems.flatMap(({ courseKey }) => Array.from({ length: 16 }, (_, i) => ({
      bankKey: bank(courseKey), questionNum: 980001 + i, module: syntheticModule,
      question: "Synthetic question", options: '["A","B","C","D"]', correctIndex: 0,
      explanation: "Synthetic explanation", reviewStatus: "approved" as const,
    }))));
    for (const [index, { courseKey, operatorEmail }] of passRows.entries()) {
      const mail = invitations.find(item => item.email === operatorEmail)!;
      const token = new URL(mail.claimUrl).searchParams.get("token")!;
      const invitation = await guest.teamFlex.getInvitation({ token });
      expect(invitation).toMatchObject({ courseKey, termMonths: 6, quizPath: `/${courseKey}` });
      const licence = { licenceId: invitation.licenceId };
      const operator = appRouter.createCaller(ctx(operatorEmail, index % 2 ? 8200 + index : undefined));
      // A separate OTP cookie cannot supply the identity of an email-less OAuth account.
      const mixed = appRouter.createCaller({ ...ctx(null, 8299), studentEmail: operatorEmail });
      await expect(mixed.teamFlex.claimInvitation({ token })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(managerCaller.teamFlex.claimInvitation({ token })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(operator.teamFlex.activateLicence(licence)).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(await operator.teamFlex.claimInvitation({ token })).toEqual({ ...licence, courseKey });
      await expect(operator.teamFlex.claimInvitation({ token })).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(await operator.teamFlex.myLicences()).toMatchObject([{ status: "assigned", startsAt: null, courseKey }]);
      const query = { bankKey: bank(courseKey), module: syntheticModule, limit: 16 };
      const preview = await operator.quiz.getRandomQuestions(query);
      expect(preview.locked).toBe(true);
      expect(preview.questions.length).toBeLessThanOrEqual(15);
      const active = await operator.teamFlex.activateLicence(licence);
      expect(active.accessEndsAt).toEqual(addUtcCalendarMonths(active.startsAt, 6));
      expect(await operator.teamFlex.activateLicence(licence)).toEqual(active);
      expect((await operator.access.auditMyEntitlements()).unlockedExamTypes).toEqual([courseKey]);
      const full = await operator.quiz.getRandomQuestions(query);
      expect(full.locked).toBe(false);
      expect(full.questions).toHaveLength(16);
      const other = passItems.find(item => item.courseKey !== courseKey)!;
      expect((await operator.quiz.getRandomQuestions({ ...query, bankKey: bank(other.courseKey) })).locked).toBe(true);
      const question = full.questions[0];
      expect(await operator.quiz.logAttempt({
        bankKey: query.bankKey, examType: courseKey, questionId: question.id,
        selectedIndex: 0, attemptToken: question.attemptToken, sessionId: randomUUID(),
      })).toEqual({ success: true, correct: true });
      // The reporting window outlives study access, even before the expiry job runs.
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(active.accessEndsAt.getTime() + 1000);
        expect((await operator.quiz.getRandomQuestions(query)).locked).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    }
    const progress = await managerCaller.teamFlex.getFlexProgress(org);
    expect(progress).toHaveLength(7);
    for (const { courseKey, operatorEmail } of passRows) {
      expect(progress.find(row => row.operatorEmail === operatorEmail)).toMatchObject({
        courseKey, status: "active", totalAttempts: 1, correctAttempts: 1,
      });
    }
  }, 30_000);
  it("honors a new signed-in manager with a separate billing contact and rejects OAuth/email manager mismatch", async () => {
    for (const identity of [ctx(newManagers[0]), ctx(newManagers[1], 800)]) {
      await expect(appRouter.createCaller(identity).teamFlex.createOrder({ organizationName: "Synthetic buyer", managerEmail: "different@example.test", province: "ontario", items: [{ courseKey: course, termMonths: 6, quantity: 1 }] })).rejects.toThrow("Signed-in checkout");
      const email = identity.user?.email ?? identity.studentEmail!;
      const result = await appRouter.createCaller(identity).teamFlex.createOrder({ organizationName: "Synthetic buyer", managerEmail: email!, billingEmail: "billing@example.test", province: "ontario", items: [{ courseKey: course, termMonths: 6, quantity: 1 }] });
      const [order] = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, result.orderId));
      expect(order.managerEmail).toBe(email); expect(order.purchaserUserId).toBe(identity.user?.id ?? null);
    }
  });
  it("attributes unlinked email then linked OAuth practice and mocks, excluding stale email, wrong IDs and unrelated licences", async () => {
    const [lic] = await db.insert(teamFlexLicences).values({ organizationId: orgId, orderItemId: 999002, courseKey: course, termMonths: 3, invitedEmail: paidEmail, operatorUserId: null, status: "active", activatedAt: past, startsAt: past, accessEndsAt: future, activationDeadline: future });
    const paidLicenceId = Number(lic.insertId);
    await db.insert(questions).values(Array.from({ length: 125 }, (_, i) => ({ bankKey: course, questionNum: 990001 + i, module: syntheticModule, topic: "Synthetic paid topic", question: "Synthetic question", options: '["A","B","C","D"]', correctIndex: 0, explanation: "Synthetic explanation", reviewStatus: "approved" as const })));
    for (const actor of [ctx(paidEmail), ctx(paidEmail, 801)]) {
      if (actor.user) {
        await db.update(teamFlexLicences).set({ operatorUserId: actor.user.id }).where(eq(teamFlexLicences.id, paidLicenceId));
        for (const rejected of [ctx(paidEmail), ctx(paidEmail, 802)]) {
          const denied = appRouter.createCaller(rejected);
          expect((await denied.quiz.getRandomQuestions({ bankKey: course, limit: 1 })).locked).toBe(true);
          expect((await denied.access.auditMyEntitlements()).unlockedExamTypes).not.toContain(course);
        }
      }
      const caller = appRouter.createCaller(actor);
      const issued = await caller.quiz.getRandomQuestions({ bankKey: course, limit: 1 });
      expect(issued.locked).toBe(false);
      const question = issued.questions[0]; const sessionId = randomUUID();
      expect(await caller.quiz.logAttempt({ bankKey: course, examType: course, questionId: question.id, selectedIndex: 0, attemptToken: question.attemptToken, sessionId })).toEqual({ success: true, correct: true });
      const [attempt] = await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, sessionId));
      expect(attempt).toMatchObject({ orgId, organizationMemberId: null, flexLicenceId: paidLicenceId, studentEmail: paidEmail });
    }
    const caller = appRouter.createCaller(ctx(paidEmail, 801));
    const issuedMock = await caller.exam.startMock({ courseKey: course });
    const mockInput = { sessionId: issuedMock.sessionId, sessionToken: issuedMock.token, examType: issuedMock.examType, bankKey: course, answers: issuedMock.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    await caller.exam.submitMock(mockInput);
    await caller.exam.submitMock(mockInput);
    const attempts = await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, issuedMock.sessionId));
    expect(attempts).toHaveLength(100); expect(attempts.every(row => row.flexLicenceId === paidLicenceId && row.orgId === orgId)).toBe(true);
    const base = { studentEmail: paidEmail, userId: 801, examType: course, courseKey: course, questionId: 990001, correct: "no" as const, topic: "Synthetic paid topic" };
    await db.insert(questionAttempts).values([
      { ...base, orgId, flexLicenceId: null }, // ambiguous legacy
      { ...base, orgId: null, flexLicenceId: null }, // personal
      { ...base, orgId: lapsedId, flexLicenceId: paidLicenceId }, // other employer
      { ...base, orgId, flexLicenceId: licenceId }, // other licence
      { ...base, orgId, flexLicenceId: paidLicenceId, createdAt: new Date(past.getTime() - 86400000) }, // before activation
      { ...base, orgId, flexLicenceId: paidLicenceId, createdAt: new Date(future.getTime() + 86400000) }, // after expiry
    ]);
    const progress = (await appRouter.createCaller(ctx(manager)).teamFlex.getFlexProgress({ orgId })).find(row => row.licenceId === paidLicenceId)!;
    expect(progress).toMatchObject({ totalAttempts: 102, correctAttempts: 102, accuracy: 100, daysActive30: 1 });
    expect(progress.readinessScore).toBeGreaterThan(0);
    // A second active employer makes issuance unreportable, not arbitrarily owned.
    const [ambiguous] = await db.insert(teamFlexLicences).values({ organizationId: lapsedId, orderItemId: 999003, courseKey: course, termMonths: 3, invitedEmail: paidEmail, status: "active", activatedAt: past, startsAt: past, accessEndsAt: future, activationDeadline: future });
    const question = (await caller.quiz.getRandomQuestions({ bankKey: course, limit: 1 })).questions[0]; const ambiguousSession = randomUUID();
    await caller.quiz.logAttempt({ bankKey: course, examType: course, questionId: question.id, selectedIndex: 0, attemptToken: question.attemptToken, sessionId: ambiguousSession });
    expect((await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, ambiguousSession)))[0]).toMatchObject({ orgId: null, flexLicenceId: null });
    await db.delete(teamFlexLicences).where(eq(teamFlexLicences.id, Number(ambiguous.insertId)));
    // Even with a unique team grant, a personal pass must not silently feed team reporting.
    await db.insert(purchases).values({ email: paidEmail, productKey: course, productName: "Synthetic personal pass", amountCAD: 29900, stripeSessionId: `cs_personal_${suffix}`, accessExpiresAt: future });
    const personalQuestion = (await caller.quiz.getRandomQuestions({ bankKey: course, limit: 1 })).questions[0]; const personalSession = randomUUID();
    await caller.quiz.logAttempt({ bankKey: course, examType: course, questionId: personalQuestion.id, selectedIndex: 0, attemptToken: personalQuestion.attemptToken, sessionId: personalSession });
    expect((await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, personalSession)))[0]).toMatchObject({ orgId: null, flexLicenceId: null });
    expect((await appRouter.createCaller(ctx(manager)).teamFlex.getFlexProgress({ orgId })).find(row => row.licenceId === paidLicenceId)!.totalAttempts).toBe(102);
  });

  it("preserves unique Annual course attribution and learner history without assigning revoked receipts to a team", async () => {
    const [member] = await db.insert(organizationMembers).values({ orgId, email: annualEmail, role: "operator", status: "assigned", courseKey: course });
    const annualMemberId = Number(member.insertId);
    const caller = appRouter.createCaller(ctx(annualEmail));
    const question = (await caller.quiz.getRandomQuestions({ bankKey: course, limit: 1 })).questions[0];
    const sessionId = randomUUID();
    await caller.quiz.logAttempt({ bankKey: course, examType: course, questionId: question.id, selectedIndex: 0, attemptToken: question.attemptToken, sessionId });
    expect((await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, sessionId)))[0]).toMatchObject({ orgId, organizationMemberId: annualMemberId, flexLicenceId: null });
    // This existing date upsert uses native MySQL SQL; verify it only against
    // the assigned real database rather than emulating its dialect in SQLite.
    if (process.env.AUDIT_INTEGRATION_TEST_DB === "1") {
      await caller.examDate.set({ email: annualEmail, productKey: course, examDate: "2030-06-01" });
      expect((await db.select().from(examDates).where(eq(examDates.email, annualEmail)))[0]).toMatchObject({ orgId, organizationMemberId: annualMemberId });
    }
    const stale = (await caller.quiz.getRandomQuestions({ bankKey: course, limit: 1 })).questions[0];
    await db.update(organizationMembers).set({ status: "revoked" }).where(eq(organizationMembers.id, annualMemberId));
    await db.insert(subscriptions).values({ email: annualEmail, tier: "all-access", province: "ontario", orgId: null, stripeSubscriptionId: `sub_annual_personal_${suffix}`, status: "active", currentPeriodStart: past, currentPeriodEnd: future });
    const revokedSession = randomUUID();
    expect(await caller.quiz.logAttempt({ bankKey: course, examType: course, questionId: stale.id, selectedIndex: 0, attemptToken: stale.attemptToken, sessionId: revokedSession })).toEqual({ success: true, correct: true });
    expect((await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, revokedSession)))[0]).toMatchObject({ orgId: null, organizationMemberId: null, flexLicenceId: null });
    expect((await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, sessionId)))[0]).toMatchObject({ orgId, organizationMemberId: annualMemberId });
  });

  it("uses weighted full-mock accuracy across manager views while keeping mock count as engagement evidence", async () => {
    const mockSessionIds = Array.from({ length: 5 }, () => randomUUID());
    const scoredMocks = [
      { sessionId: mockSessionIds[0], score: 100, total: 100, createdAt: new Date(now.getTime() - 5000) },
      { sessionId: mockSessionIds[1], score: 0, total: 100, createdAt: new Date(now.getTime() - 4000) },
      { sessionId: mockSessionIds[2], score: 0, total: 300, createdAt: new Date(now.getTime() - 3000) },
    ];
    await db.insert(questionAttempts).values(Array.from({ length: 200 }, (_, index) => ({
      studentEmail: learner,
      examType: course,
      courseKey: course,
      bankKey: course,
      questionId: 992000 + index,
      correct: index < 160 ? "yes" as const : "no" as const,
      topic: syntheticModule,
      quizMode: "mock",
      sessionId: mockSessionIds[Math.floor(index / 40)],
      orgId,
      organizationMemberId: memberId,
      createdAt: now,
    })));
    await db.insert(examResults).values(scoredMocks.map((mock, index) => ({
      sessionId: mock.sessionId,
      studentEmail: learner,
      examType: course,
      courseKey: course,
      bankKey: course,
      score: mock.score,
      total: mock.total,
      passed: index === 0 ? "yes" as const : "no" as const,
      calcOnly: "no" as const,
      orgId,
      organizationMemberId: memberId,
      createdAt: mock.createdAt,
    })));

    // These high scores must not alter manager readiness unless they belong to
    // the active member in this organization and are a full mock. The other
    // course row is valid organization-wide readiness evidence, but outcome
    // snapshots are deliberately course-specific.
    await db.insert(examResults).values([
      { sessionId: randomUUID(), studentEmail: learner, examType: course, courseKey: course, bankKey: course, score: 100, total: 100, passed: "yes", calcOnly: "no", createdAt: now },
      { sessionId: randomUUID(), studentEmail: learner, examType: course, courseKey: course, bankKey: course, score: 100, total: 100, passed: "yes", calcOnly: "no", orgId, organizationMemberId: revokedId, createdAt: now },
      { sessionId: randomUUID(), studentEmail: learner, examType: course, courseKey: course, bankKey: course, score: 100, total: 100, passed: "yes", calcOnly: "no", orgId: lapsedId, organizationMemberId: revokedId, createdAt: now },
      { sessionId: randomUUID(), studentEmail: learner, examType: "class3-wastewater", courseKey: "class3-wastewater", bankKey: "class3-wastewater", score: 100, total: 100, passed: "yes", calcOnly: "no", orgId, organizationMemberId: memberId, createdAt: now },
      { sessionId: randomUUID(), studentEmail: learner, examType: course, courseKey: course, bankKey: course, score: 100, total: 100, passed: "yes", calcOnly: "yes", orgId, organizationMemberId: memberId, createdAt: now },
    ]);
    await db.insert(questionAttempts).values([
      { studentEmail: learner, examType: course, courseKey: course, bankKey: course, questionId: 993001, correct: "yes", topic: syntheticModule, orgId: null, createdAt: now },
      { studentEmail: learner, examType: course, courseKey: course, bankKey: course, questionId: 993002, correct: "yes", topic: syntheticModule, orgId, organizationMemberId: revokedId, createdAt: now },
      { studentEmail: learner, examType: course, courseKey: course, bankKey: course, questionId: 993003, correct: "yes", topic: syntheticModule, orgId: lapsedId, organizationMemberId: revokedId, createdAt: now },
      { studentEmail: learner, examType: "class3-wastewater", courseKey: "class3-wastewater", bankKey: "class3-wastewater", questionId: 993004, correct: "yes", topic: syntheticModule, orgId, organizationMemberId: memberId, createdAt: now },
    ]);
    const caller = appRouter.createCaller(ctx(manager));
    // Organization-wide readiness includes the operator's valid 100/100 mock
    // in another assigned course: 161/201 × 50% + 200/600 × 25% + 15% + 10% = 73%.
    expect(await caller.org.getOrgOverview({ orgId })).toMatchObject({ avgReadiness: 73, practiceRecorded: true, onTrackCount: 0 });
    expect(await caller.orgIntel.getTeamReadinessSummary({ orgId })).toMatchObject({ avgReadiness: 73, examReadyCount: 0 });
    expect((await caller.orgIntel.getOperatorReadiness({ orgId })).operators).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: memberId, readinessScore: 73, mockExamsCompleted: 5, operatorStatus: "active" }),
      // Revoked operators retain their historical measurement but are never active.
      expect.objectContaining({ id: revokedId, memberStatus: "revoked", readinessScore: 85, operatorStatus: "not_started" }),
    ]));
    const { csv } = await caller.orgIntel.exportTeamCSV({ orgId });
    const [header, ...rows] = csv.split("\n").map(row => row.split(","));
    const learnerRow = rows.find(row => row[header.indexOf("Email")] === safeSupervisorCsvCell(learner));
    if (!learnerRow) throw new Error("Synthetic learner missing from Team CSV");
    expect(learnerRow[header.indexOf("Readiness Score")]).toBe("73%");
    expect(learnerRow[header.indexOf("Mock Exams")]).toBe("5");
    expect(learnerRow[header.indexOf("Status")]).toBe("Active");

    await caller.org.recordExamOutcome({ orgId, memberEmail: learner, courseKey: course, result: "passed" });
    const [outcome] = await db.select().from(examOutcomes).where(and(
      eq(examOutcomes.orgId, orgId),
      eq(examOutcomes.memberEmail, learner),
      eq(examOutcomes.courseKey, course),
    ));
    // The manager did not supply an exam day. Current activity cannot prove pre-exam performance.
    expect(outcome).toMatchObject({ readinessScoreAtOutcome: null, readinessModelVersion: null });
  });

});
