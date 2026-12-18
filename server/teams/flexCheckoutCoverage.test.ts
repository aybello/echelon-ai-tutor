import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
const m = vi.hoisted(() => ({ resolve: vi.fn(), list: vi.fn(), db: vi.fn(), stripe: vi.fn(), availability: vi.fn() }));
vi.mock("../commercialAvailability", () => ({ ORGANIZATION_COMMERCE_ENABLED: true, getCommercialAvailability: m.availability }));
vi.mock("../_core/env", () => ({ ENV: { appBaseUrl: "https://echeloninstitute.ca", isProduction: false } }));
vi.mock("../db", () => ({ getDb: m.db }));
vi.mock("../stripe/stripe", () => ({ stripe: { checkout: { sessions: { create: m.stripe } } } }));
vi.mock("./resolveManagerOrganization", () => ({
  managerEmailForContext: (ctx: any) => (ctx.user?.email ?? ctx.studentEmail ?? "").trim().toLowerCase(),
  listManagedOrganizations: m.list,
  resolveManagedOrganization: m.resolve,
}));
import { teamFlexRouter } from "../routers/teamFlexRouter";
import { allowedCourseKeysForOrg } from "../stripe/subscriptionProducts";
function caller(email: string | null = null) {
  return teamFlexRouter.createCaller({ user: null, studentEmail: email, req: { headers: { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca" } }, res: {} } as TrpcContext);
}
beforeEach(() => { vi.clearAllMocks(); });
describe("Flex terms for new purchases", () => {
  it.each(["ontario", "western", "nova-scotia"] as const)("advertises only six-month prices in %s", async province => {
    const { prices } = await caller().getFlexPricing({ province });
    expect(prices.class1).toEqual({ sixMonthCents: province === "ontario" ? 7900 : 11900 });
    for (const band of Object.values(prices)) expect(Object.keys(band)).toEqual(["sixMonthCents"]);
  });

  it.each([3, 12, undefined])("rejects a stale or missing term (%s) before creating any order", async termMonths => {
    await expect(caller().createOrder({
      organizationName: "Synthetic utility",
      managerEmail: "manager@echelon.test",
      province: "ontario",
      items: [
        { courseKey: "class1-ww", termMonths: 6, quantity: 1 },
        // @ts-expect-error Simulate an old client submitting an unsupported term.
        { courseKey: "class2-ww", termMonths, quantity: 1 },
      ],
    })).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringMatching(/six-month term/) });
    expect(m.db).not.toHaveBeenCalled();
    expect(m.stripe).not.toHaveBeenCalled();
  });
});

describe("read-only Flex checkout coverage", () => {
  it("does not discover organizations for a guest", async () => {
    expect(await caller().checkoutOrganizations()).toEqual([]);
    expect(m.list).not.toHaveBeenCalled(); expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("discovers only owned organizations and returns minimal picker fields", async () => {
    m.list.mockResolvedValue([{ id: 41, name: "Synthetic utility", status: "active", managerEmail: "private@echelon.test", stripeCustomerId: "private" }]);
    expect(await caller("manager@echelon.test").checkoutOrganizations()).toEqual([{ id: 41, name: "Synthetic utility", status: "active" }]);
    expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ studentEmail: "manager@echelon.test" }), { ownerOnly: true });
    expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("returns no organization data to a guest", async () => {
    expect(await caller().checkoutCoverage({})).toBeNull();
    expect(m.resolve).not.toHaveBeenCalled(); expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("rejects a guest-supplied organization before resolving it", async () => {
    await expect(caller().checkoutCoverage({ orgId: 41 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(m.resolve).not.toHaveBeenCalled();
  });
  it("uses the exact checkout owner-only resolver and returns only necessary coverage", async () => {
    m.resolve.mockResolvedValue({ id: 41, province: "ontario", tier: "stream-water", name: "Private utility", managerEmail: "private@echelon.test" });
    const result = await caller("manager@echelon.test").checkoutCoverage({ orgId: 41 });
    expect(m.resolve).toHaveBeenCalledWith(expect.objectContaining({ studentEmail: "manager@echelon.test" }), { orgId: 41, allowMissing: true, ownerOnly: true });
    expect(result).toEqual({ orgId: 41, province: "ontario", allowedCourseKeys: allowedCourseKeysForOrg("stream-water", "ontario") });
    expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("preserves resolver denials instead of returning guest coverage", async () => {
    const { TRPCError } = await import("@trpc/server");
    m.resolve.mockRejectedValue(new TRPCError({ code: "FORBIDDEN", message: "Not the organization owner" }));
    await expect(caller("delegate@echelon.test").checkoutCoverage({ orgId: 41 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("permits an authenticated new purchaser only when the resolver confirms no organization", async () => {
    m.resolve.mockResolvedValue(null);
    expect(await caller("new@echelon.test").checkoutCoverage({})).toBeNull();
    expect(m.resolve).toHaveBeenCalledWith(expect.anything(), { orgId: undefined, allowMissing: true, ownerOnly: true });
  });
});

describe("Flex reviewed new-recipient boundary", () => {
  it.each([
    { email: null, expected: false },
    { email: "manager@echelon.test", expected: true },
    { email: null, expected: undefined },
    { email: "manager@echelon.test", expected: undefined },
  ])("preserves matching or legacy buyer expectation $expected for $email", async ({ email, expected }) => {
    m.resolve.mockResolvedValue(null); m.db.mockResolvedValue(null);
    await expect(caller(email).createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }], expectVerifiedManager: expected })).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    expect(m.resolve).toHaveBeenCalledTimes(email ? 1 : 0); expect(m.db).toHaveBeenCalledOnce(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("rejects a guest-reviewed purchase after the same email becomes verified before any resolution or write", async () => {
    m.resolve.mockResolvedValue(null); m.db.mockResolvedValue(null);
    await expect(caller("manager@echelon.test").createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }], expectVerifiedManager: false, expectNewOrganization: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(m.resolve).not.toHaveBeenCalled(); expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("rejects changed verified buyer with an identity-refresh error before writes", async () => {
    await expect(caller("next@echelon.test").createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }], expectVerifiedManager: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(m.resolve).not.toHaveBeenCalled(); expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("rejects owner discovery for a different displayed manager before reading names", async () => {
    m.list.mockResolvedValue([{ id: 8, name: "Next private team", status: "active" }]);
    await expect((caller("next@echelon.test").checkoutOrganizations as any)({ expectedManagerEmail: "manager@echelon.test" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(m.list).not.toHaveBeenCalled();
  });
  it("rejects an expired verified session before treating reviewed checkout as guest procurement", async () => {
    m.db.mockResolvedValue(null);
    await expect(caller().createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }], ...{ expectVerifiedManager: true } })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(m.resolve).not.toHaveBeenCalled(); expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it("rejects a newly resolved existing team before database or Stripe writes", async () => {
    m.resolve.mockResolvedValue({ id: 41, province: "ontario", tier: "course-pass" });
    m.db.mockResolvedValue(null);
    await expect(caller("manager@echelon.test").createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }], ...{ expectNewOrganization: true } })).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringMatching(/recipient.*changed/i) });
    expect(m.db).not.toHaveBeenCalled(); expect(m.stripe).not.toHaveBeenCalled();
  });
  it.each([
    { expected: true, owned: null },
    { expected: undefined, owned: { id: 41, province: "ontario" } },
    { expected: false, owned: { id: 41, province: "ontario" } },
  ])("preserves unchanged processing for expectation $expected and matching or legacy resolution", async ({ expected, owned }) => {
    m.resolve.mockResolvedValue(owned); m.db.mockResolvedValue(null);
    await expect(caller("manager@echelon.test").createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }], expectNewOrganization: expected })).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    expect(m.db).toHaveBeenCalledOnce(); expect(m.stripe).not.toHaveBeenCalled();
  });

});

describe("Flex reviewed overlap snapshot", () => {
  it("rejects newly overlapping keys before a transaction when the tier changed after review", async () => {
    m.resolve.mockResolvedValue({id:41,province:"ontario",tier:"all-access"});m.availability.mockResolvedValue([{key:"oit"},{key:"class1-ww"}]);
    const db={select:vi.fn(),from:vi.fn(),where:vi.fn(),limit:vi.fn().mockResolvedValue([{id:41,province:"ontario",tier:"all-access"}]),transaction:vi.fn()};db.select.mockReturnValue(db);db.from.mockReturnValue(db);db.where.mockReturnValue(db);m.db.mockResolvedValue(db);
    await expect(caller("manager@echelon.test").createOrder({organizationName:"Synthetic utility",managerEmail:"manager@echelon.test",orgId:41,province:"ontario",items:[{courseKey:"oit",termMonths:6,quantity:1},{courseKey:"class1-ww",termMonths:6,quantity:1}],overlapAcknowledged:true,...{acknowledgedOverlapCourseKeys:["oit"]}})).rejects.toMatchObject({code:"PRECONDITION_FAILED",message:expect.stringMatching(/coverage.*changed/i)});
    expect(db.transaction).not.toHaveBeenCalled();expect(m.stripe).not.toHaveBeenCalled();
  });
  it.each([
    { tier: "all-access", reviewed: [], reachesTransaction: false },
    { tier: "course-pass", reviewed: ["oit"], reachesTransaction: false },
    { tier: "all-access", reviewed: ["class1-ww", "oit", "oit"], reachesTransaction: true },
    { tier: "course-pass", reviewed: [], reachesTransaction: true },
    { tier: "all-access", reviewed: undefined, reachesTransaction: true },
  ])("checks the reviewed set for tier $tier and keys $reviewed", async ({ tier, reviewed, reachesTransaction }) => {
    m.resolve.mockResolvedValue({ id: 41, province: "ontario", tier });
    m.availability.mockResolvedValue([{ key: "oit" }, { key: "class1-ww" }]);
    const db = { select: vi.fn(), from: vi.fn(), where: vi.fn(), limit: vi.fn().mockResolvedValue([{ id: 41, province: "ontario", tier }]), transaction: vi.fn().mockRejectedValue(new Error("Synthetic transaction boundary, no writes")) };
    db.select.mockReturnValue(db); db.from.mockReturnValue(db); db.where.mockReturnValue(db); m.db.mockResolvedValue(db);
    await expect(caller("manager@echelon.test").createOrder({ organizationName: "Synthetic utility", managerEmail: "manager@echelon.test", orgId: 41, province: "ontario", items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }, { courseKey: "class1-ww", termMonths: 6, quantity: 1 }], overlapAcknowledged: true, acknowledgedOverlapCourseKeys: reviewed })).rejects.toMatchObject({ code: reachesTransaction ? "INTERNAL_SERVER_ERROR" : "PRECONDITION_FAILED" });
    expect(db.transaction).toHaveBeenCalledTimes(reachesTransaction ? 1 : 0);
    expect(m.stripe).not.toHaveBeenCalled();
  });
});
