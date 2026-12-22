import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { organizations, teamFlexLicences } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";
import { resolveEntitlementsByEmail } from "../_core/access";
import { getEntitlementsForIdentity, resolveAccessForRequest, resolveVerifiedIdentity } from "../_core/accessService";
import { getDb } from "../db";
import { stripeRouter } from "../routers/stripeRouter";
import { teamFlexRouter } from "../routers/teamFlexRouter";
import { activateFlexLicence, claimFlexLicence, listOperatorFlexLicences } from "./flexLicenceService";
import { checkExtensionEligibility } from "./flexExtensionService";
import { resolveTeamAccess } from "./resolveTeamAccess";

vi.mock("../db", () => ({ getDb: vi.fn() }));
vi.mock("../stripe/stripe", () => ({ stripe: {} }));
vi.mock("../_core/notification", () => ({ notifyOwner: vi.fn() }));
vi.mock("../analytics", () => ({ hashAnalyticsAnonymousId: vi.fn(), trackEvent: vi.fn() }));

const now = new Date("2027-01-09T12:00:00Z");
const later = new Date(now.getTime() + 86_400_000);
const mailbox = "operator@example.test";
const other = "other@example.test";
const alias = "wpi-class4-wastewater-coll";
const canonical = "wpi-class4-water-coll";
const update = vi.fn();
const selections: Array<{ fields: string[]; sql: string; params: unknown[] }> = [];
let licence: Record<string, unknown>;

function context(studentEmail: string | null, user: { id: number; email: string } | null = null) {
  return { user, studentEmail, req: { headers: {} }, res: {} } as TrpcContext;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  selections.length = 0;
  licence = {
    id: 11, organizationId: 6, invitedEmail: mailbox, operatorUserId: null,
    courseKey: alias, status: "active", activatedAt: now, startsAt: now,
    revokedAt: null, suspendedAt: null, activationDeadline: later,
    accessEndsAt: later, reportingEndsAt: later,
  };
  vi.mocked(getDb).mockResolvedValue({
    update,
    select: (projection?: Record<string, unknown>) => ({ from: (table: unknown) => {
      const where = (condition: SQL) => {
        if (table === organizations && projection?.name) return { limit: async () => [{ name: "Test utility" }] };
        if (table !== teamFlexLicences) return [];
        const { sql, params } = new MySqlDialect().sqlToQuery(condition);
        if (projection) selections.push({ fields: Object.keys(projection), sql, params });
        // Project exactly what the resolver requested. Return even nonmatching
        // candidates so the ownership recheck is exercised independently of SQL.
        const row = projection ? Object.fromEntries(Object.keys(projection).map(key => [key, licence[key]])) : licence;
        return Object.assign([row], { limit: async () => [row] });
      };
      return { where, innerJoin: () => ({ where }) };
    } }),
  } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("verified Flex identity and access window", () => {
  it("grants an active email-only pass at the first second, using the canonical course", async () => {
    const verified = context("  Operator@Example.test  ");
    const entitlements = await getEntitlementsForIdentity(resolveVerifiedIdentity(verified));
    expect(entitlements.unlockedExamTypes).toEqual([canonical]);
    const federated = await resolveTeamAccess(null, " Operator@Example.test ", canonical);
    expect(federated.grants).toEqual([expect.objectContaining({ source: "flex", courseKey: canonical, licenceId: 11 })]);
    expect(federated.effectiveAccessEndsAt).toEqual(later);
    expect(selections).toHaveLength(2);
    for (const { fields, sql, params } of selections) {
      expect(fields).toEqual(expect.arrayContaining(["revokedAt", "suspendedAt", "startsAt", "accessEndsAt"]));
      expect(sql).toContain("`operatorUserId` is null");
      expect(params).toContain(mailbox);
    }
    expect(await resolveAccessForRequest(verified, alias)).toBe(true);
    expect(await resolveAccessForRequest(verified, canonical)).toBe(true);
    expect(await resolveAccessForRequest(verified, "class1-ww")).toBe(false);
    expect((await resolveTeamAccess(null, mailbox, "class1-ww")).hasAccess).toBe(false);
    licence.courseKey = canonical;
    expect((await resolveTeamAccess(null, mailbox, alias)).hasAccess).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });

  it("a linked user ID owns its direct assignment even without an invitation address", async () => {
    Object.assign(licence, { operatorUserId: 8, invitedEmail: null });
    const linked = context(null, { id: 8, email: other });
    expect((await getEntitlementsForIdentity(resolveVerifiedIdentity(linked))).unlockedExamTypes).toEqual([canonical]);
    expect((await resolveTeamAccess(8, other, alias)).hasAccess).toBe(true);
    expect(await resolveAccessForRequest(linked, canonical)).toBe(true);
    expect(await listOperatorFlexLicences(other, 8)).toHaveLength(1);
  });

  it("an old invitation cannot override a link in access, inventory, activation, claim or retake", async () => {
    licence.operatorUserId = 8;
    expect((await resolveTeamAccess(8, other, alias)).hasAccess).toBe(true);
    for (const id of [null, 9]) {
      expect((await resolveTeamAccess(id, mailbox, alias)).hasAccess).toBe(false);
      expect((await resolveEntitlementsByEmail(mailbox, id)).hasAnyAccess).toBe(false);
      expect(await listOperatorFlexLicences(mailbox, id)).toEqual([]);
      expect((await checkExtensionEligibility(11, { userId: id, email: mailbox })).eligible).toBe(false);
      await expect(activateFlexLicence(11, mailbox, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    licence.status = "invited";
    await expect(claimFlexLicence("a".repeat(64), mailbox, 9)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(update).not.toHaveBeenCalled();
  });

  it("disallows supplied email, a wrong address and combining two session subjects", async () => {
    const input = { examType: canonical, email: mailbox };
    for (const ctx of [context(null), context(other), context(mailbox, { id: 9, email: other })]) {
      expect((await stripeRouter.createCaller(ctx).checkAccess(input)).hasAccess).toBe(false);
    }
    expect((await stripeRouter.createCaller(context(mailbox)).checkAccess(input)).hasAccess).toBe(true);
    await expect(teamFlexRouter.createCaller(context(null)).myLicences()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(await teamFlexRouter.createCaller(context(mailbox, { id: 9, email: other })).myLicences()).toEqual([]);
    expect(await teamFlexRouter.createCaller(context(mailbox)).myLicences()).toHaveLength(1);
    expect(update).not.toHaveBeenCalled();
  });

  it.each(["invited", "assigned"])("keeps %s onboarding separate from course access", async status => {
    licence.status = status;
    const state = await resolveEntitlementsByEmail(mailbox);
    expect(state.hasAnyAccess).toBe(true);
    expect(state.unlockedExamTypes).toEqual([]);
    expect((await resolveTeamAccess(null, mailbox, canonical)).hasAccess).toBe(false);
    licence.suspendedAt = now;
    expect((await resolveEntitlementsByEmail(mailbox)).hasAnyAccess).toBe(false);
    await expect(activateFlexLicence(11, mailbox, null)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["future start", { startsAt: new Date(now.getTime() + 1) }],
    ["missing start", { startsAt: null }],
    ["missing end", { accessEndsAt: null }],
    ["invalid start", { startsAt: new Date(NaN) }],
    ["expiry boundary", { accessEndsAt: now }],
    ["after expiry", { accessEndsAt: new Date(now.getTime() - 1) }],
    ["revoked", { revokedAt: now }],
    ["suspended", { suspendedAt: now }],
    ["unknown status", { status: "other" }],
    ["unknown course", { courseKey: "unknown" }],
    ["missing identity", { invitedEmail: null }],
    ["expired invitation", { status: "invited", activationDeadline: now }],
  ] as const)("denies %s in both access paths", async (_, change) => {
    Object.assign(licence, change);
    const state = await resolveEntitlementsByEmail(mailbox);
    expect(state.hasAnyAccess).toBe(false);
    expect(state.unlockedExamTypes).toEqual([]);
    expect((await resolveTeamAccess(null, mailbox, canonical)).hasAccess).toBe(false);
  });
});
