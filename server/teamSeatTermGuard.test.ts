import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { organizations, organizationTermUsage } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  resolve: vi.fn(), getDb: vi.fn(), retrieve: vi.fn(), update: vi.fn(),
}));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./stripe/stripe", () => ({ stripe: { subscriptions: { retrieve: mocks.retrieve, update: mocks.update } } }));
vi.mock("./teams/resolveManagerOrganization", () => ({
  managerEmailForContext: (ctx: TrpcContext) => ctx.user?.email ?? "",
  resolveManagedOrganization: mocks.resolve,
}));
import { stripeRouter } from "./routers/stripeRouter";

const NOW = new Date("2026-10-17T16:00:00Z");
const context = { user: { id: 1, email: "owner@example.test" }, studentEmail: null, req: { headers: {} }, res: {} } as TrpcContext;
const organization = () => ({
  id: 7, managerEmail: "owner@example.test", status: "active", seatsTotal: 10,
  stripeSubscriptionId: "sub_synthetic", termStart: new Date("2026-01-01Z"),
  termEnd: new Date("2027-01-01Z"),
});
let lockedOrg: ReturnType<typeof organization> | null;
let used: number;
const caller = () => stripeRouter.createCaller(context);

function mockedDatabase() {
  const dialect = new MySqlDialect();
  let inTransaction = false;
  let rowLocked = false;
  const lock = vi.fn((mode: string) => {
    if (!inTransaction || mode !== "update") throw new Error("Expected a transaction-scoped FOR UPDATE lock");
    rowLocked = true;
  });
  const tx = {
    select: vi.fn(() => ({ from: vi.fn((table: unknown) => {
      let condition: any;
      let limit: number | undefined;
      const result = () => {
        if (!inTransaction) throw new Error("Transaction query escaped its callback");
        const { params } = dialect.sqlToQuery(condition);
        if (table === organizations) {
          if (!rowLocked || limit !== 1) throw new Error("Organization must be locked with limit(1)");
          return lockedOrg && params[0] === lockedOrg.id ? [{ ...lockedOrg }] : [];
        }
        if (table === organizationTermUsage) {
          if (!rowLocked || params[0] !== lockedOrg?.id) throw new Error("Usage must follow the organization lock");
          expect(params[1]).toBe(dialect.sqlToQuery(eq(organizationTermUsage.termStart, lockedOrg!.termStart)).params[0]);
          return [{ cnt: used }];
        }
        throw new Error("Unexpected transaction table");
      };
      const query = {
        where: vi.fn((value: any) => { condition = value; return query; }),
        limit: vi.fn((value: number) => { limit = value; return query; }),
        for: vi.fn((mode: string) => {
          if (table !== organizations) throw new Error("Unexpected locked table");
          lock(mode); return query;
        }),
        then: (resolve: any, reject: any) => Promise.resolve().then(result).then(resolve, reject),
      };
      return query;
    }) })),
    update: vi.fn(), insert: vi.fn(), delete: vi.fn(),
  };
  const db = {
    select: vi.fn(), update: vi.fn(), insert: vi.fn(), delete: vi.fn(),
    transaction: vi.fn(async (run: (transaction: typeof tx) => Promise<unknown>) => {
      if (inTransaction) throw new Error("Unexpected nested transaction");
      const before = structuredClone(lockedOrg);
      inTransaction = true; rowLocked = false;
      try { return await run(tx); }
      catch (error) { lockedOrg = before; throw error; }
      finally { inTransaction = false; }
    }),
  };
  return { ...db, tx, lock };
}
let db: ReturnType<typeof mockedDatabase>;
function noWrites() {
  expect(mocks.update).not.toHaveBeenCalled();
  for (const target of [db, db.tx]) {
    expect(target.update).not.toHaveBeenCalled();
    expect(target.insert).not.toHaveBeenCalled();
    expect(target.delete).not.toHaveBeenCalled();
  }
}
function noEffects() {
  expect(mocks.retrieve).not.toHaveBeenCalled();
  noWrites();
}
function lockedRead() {
  expect(db.select).not.toHaveBeenCalled();
  expect(db.transaction).toHaveBeenCalledTimes(1);
  expect(db.lock).toHaveBeenCalledTimes(1);
  expect(db.lock).toHaveBeenCalledWith("update");
  expect(db.tx.select).toHaveBeenCalledTimes(2);
  expect(mocks.retrieve).toHaveBeenCalledTimes(1);
  expect(mocks.retrieve).toHaveBeenCalledWith("sub_synthetic");
  expect(db.lock.mock.invocationCallOrder[0]).toBeLessThan(mocks.retrieve.mock.invocationCallOrder[0]);
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  used = 5;
  lockedOrg = organization();
  db = mockedDatabase();
  mocks.getDb.mockResolvedValue(db);
  // The resolver is a verified-owner resolution; paid Flex reporting must not
  // authorize Annual billing after its contract has ended.
  mocks.resolve.mockResolvedValue(organization());
  mocks.retrieve.mockResolvedValue({ items: { data: [{ id: "si_synthetic", quantity: 10 }] } });
  mocks.update.mockResolvedValue({});
});
afterEach(() => vi.useRealTimers());

describe("updateTeamSeats Annual term guard", () => {
  it.each([
    ["expired", "active", new Date(NOW.getTime() - 1)],
    ["equal boundary", "active", NOW],
    ["missing term", "active", null],
    ["pending", "pending", new Date("2027-01-01Z")],
    ["cancelled", "cancelled", new Date("2027-01-01Z")],
    ["checkout failed", "checkout_failed", new Date("2027-01-01Z")],
    ["expired past due", "past_due", new Date(NOW.getTime() - 1)],
  ])("rejects %s before any Stripe call, usage query, or DB write", async (_label, status, termEnd) => {
    mocks.resolve.mockResolvedValue({ ...organization(), status, termEnd });
    await expect(caller().updateTeamSeats({ orgId: 7, seats: 15 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.resolve).toHaveBeenCalledWith(context, { orgId: 7, ownerOnly: true });
    expect(db.select).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
    expect(db.tx.select).not.toHaveBeenCalled();
    noEffects();
  });

  it.each(["active", "past_due"])("preserves current %s increases and proration", async status => {
    lockedOrg = { ...organization(), status, termEnd: new Date(NOW.getTime() + 1) };
    mocks.resolve.mockResolvedValue({ ...lockedOrg });
    await expect(caller().updateTeamSeats({ orgId: 7, seats: 15 })).resolves.toEqual({ success: true, seats: 15 });
    lockedRead();
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith("sub_synthetic", {
      items: [{ id: "si_synthetic", quantity: 15 }], proration_behavior: "create_prorations",
    });
    expect(db.update).not.toHaveBeenCalled();
    expect(db.tx.update).not.toHaveBeenCalled();
    expect(lockedOrg.seatsTotal).toBe(10);
  });

  it("increases the existing CA$549 annual subscription without replacing its Price", async () => {
    mocks.retrieve.mockResolvedValue({ items: { data: [{
      id: "si_grandfathered", quantity: 10,
      price: { id: "price_prior", lookup_key: "echelon_teams_annual_all-access_54900_20260921" },
    }] } });
    await caller().updateTeamSeats({ orgId: 7, seats: 12 });
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith("sub_synthetic", {
      items: [{ id: "si_grandfathered", quantity: 12 }], proration_behavior: "create_prorations",
    });
  });

  it("preserves the five-seat minimum", async () => {
    await expect(caller().updateTeamSeats({ seats: 4 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(db.transaction).not.toHaveBeenCalled();
    noEffects();
  });
  it("preserves named licences used floor before Stripe retrieval", async () => {
    used = 16;
    await expect(caller().updateTeamSeats({ seats: 15 })).rejects.toThrow("already been used this term");
    expect(db.lock).toHaveBeenCalledTimes(1);
    expect(db.lock).toHaveBeenCalledWith("update");
    expect(db.tx.select).toHaveBeenCalledTimes(2);
    noEffects();
  });
  it("preserves current-term reduction rejection without a Stripe write", async () => {
    await expect(caller().updateTeamSeats({ seats: 8 })).rejects.toThrow("Seat reductions take effect at renewal");
    lockedRead();
    noWrites();
  });
  it("confirms unchanged quantities against Stripe without a write", async () => {
    await expect(caller().updateTeamSeats({ seats: 10 })).resolves.toEqual({ success: true, seats: 10, unchanged: true });
    lockedRead();
    noWrites();
  });
  it("preserves missing-subscription rejection", async () => {
    mocks.resolve.mockResolvedValue({ ...organization(), stripeSubscriptionId: null });
    await expect(caller().updateTeamSeats({ seats: 15 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(db.transaction).not.toHaveBeenCalled();
    noEffects();
  });
  it("rechecks a term that expires between owner resolution and row locking", async () => {
    lockedOrg = { ...organization(), termEnd: NOW };
    await expect(caller().updateTeamSeats({ seats: 15 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.lock).toHaveBeenCalledTimes(1);
    expect(db.lock).toHaveBeenCalledWith("update");
    expect(db.tx.select).toHaveBeenCalledTimes(1);
    noEffects();
  });
  it("uses the locked stored quantity instead of the earlier resolver snapshot", async () => {
    lockedOrg = { ...organization(), seatsTotal: 20 };
    await expect(caller().updateTeamSeats({ seats: 15 })).rejects.toThrow("Seat reductions take effect at renewal");
    lockedRead();
    noWrites();
  });

  describe("stale database 10 and live Stripe 20", () => {
    beforeEach(() => {
      mocks.retrieve.mockResolvedValue({ items: { data: [{ id: "si_synthetic", quantity: 20 }] } });
    });
    it.each([15, 10])("rejects requested %i without lowering the live quantity", async seats => {
      await expect(caller().updateTeamSeats({ orgId: 7, seats })).rejects.toThrow("Seat reductions take effect at renewal");
      lockedRead();
      noWrites();
      expect(lockedOrg?.seatsTotal).toBe(10);
    });
    it("treats requested 20 as already applied without a lower Stripe write", async () => {
      await expect(caller().updateTeamSeats({ orgId: 7, seats: 20 })).resolves.toEqual({ success: true, seats: 20, unchanged: true });
      lockedRead();
      noWrites();
      expect(lockedOrg?.seatsTotal).toBe(10);
    });
    it("permits requested 25 only as a prorated increase", async () => {
      await expect(caller().updateTeamSeats({ orgId: 7, seats: 25 })).resolves.toEqual({ success: true, seats: 25 });
      lockedRead();
      expect(mocks.update).toHaveBeenCalledTimes(1);
      expect(mocks.update).toHaveBeenCalledWith("sub_synthetic", {
        items: [{ id: "si_synthetic", quantity: 25 }], proration_behavior: "create_prorations",
      });
      expect(db.update).not.toHaveBeenCalled();
      expect(db.tx.update).not.toHaveBeenCalled();
      expect(lockedOrg?.seatsTotal).toBe(10);
    });
  });
});
