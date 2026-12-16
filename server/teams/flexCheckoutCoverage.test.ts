import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
const m = vi.hoisted(() => ({ resolve: vi.fn(), list: vi.fn(), db: vi.fn(), stripe: vi.fn() }));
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
  return teamFlexRouter.createCaller({ user: null, studentEmail: email, req: { headers: {} }, res: {} } as TrpcContext);
}
beforeEach(() => { vi.clearAllMocks(); });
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
